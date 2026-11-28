import type { EventoDoComanda } from '@comanda/contratos';
import { Logger } from '@nestjs/common';
import { type Kysely, sql } from 'kysely';
import { executarNoTenant } from './contexto-do-tenant';

/**
 * Quem recebe eventos de outro módulo: o "callback" do padrão Observador entre
 * módulos (artefato 18 §3.3). Mora na camada api do módulo assinante.
 */
export interface AssinanteDeEventos {
  /** Módulo assinante; vai para a coluna `consumidor` da inbox dele. */
  readonly nome: string;
  readonly tipos: readonly EventoDoComanda['tipo'][];
  /**
   * Roda já no contexto do restaurante do evento. A entrega é "pelo menos uma vez":
   * receber o mesmo evento de novo não pode mudar nada (a inbox do módulo garante).
   */
  receber(evento: EventoDoComanda): Promise<void>;
}

/** Módulos que publicam eventos (uma outbox em cada schema, artefato 19). */
const SCHEMAS_COM_OUTBOX = ['plataforma', 'pedidos', 'pagamentos', 'cozinha', 'entregas'] as const;
export const MODULOS_COM_OUTBOX: readonly ModuloComOutbox[] = SCHEMAS_COM_OUTBOX;

/**
 * Tentativas por evento. Depois da falha n, a próxima espera 2^n segundos (2 s, 4 s,
 * 8 s… cerca de 17 min no total). Depois da última, o evento fica parado na outbox, com o
 * último erro, e aparece no console do provedor, que manda de novo depois de corrigir a
 * causa (migrações 0003 e 0016).
 */
const MAXIMO_DE_TENTATIVAS = 10;
const LOTE_POR_SCHEMA = 100;

interface LinhaDaOutbox {
  id: string;
  payload: EventoDoComanda | string;
  tentativas: number;
}

export type ModuloComOutbox = (typeof SCHEMAS_COM_OUTBOX)[number];

/** Evento que esgotou as tentativas, como o console do provedor mostra (27/11/2026). */
export interface MensagemComFalha {
  modulo: ModuloComOutbox;
  id: string;
  idTenant: string;
  tipo: string;
  tentativas: number;
  criadoEm: string;
  ultimoErro?: string;
}

/** O console mostra as mais antigas primeiro, no máximo estas. */
const LIMITE_DA_LISTA = 200;

/**
 * Distribuidor de eventos (artefato 18 §3.3; artefato 19, regra 5). Lê as outbox com o
 * papel `comanda_distribuidor`, que não enxerga nenhuma tabela de negócio, e entrega
 * cada evento aos assinantes do tipo. No monólito roda dentro do app; na implantação
 * distribuída, vira o publicador do RabbitMQ e a outbox continua igual.
 */
export class DistribuidorDeEventos {
  private readonly registro = new Logger('DistribuidorDeEventos');
  private readonly assinantes: AssinanteDeEventos[] = [];
  private rodando = false;
  private execucao: Promise<void> | undefined;
  private acordar: (() => void) | undefined;

  constructor(private readonly db: Kysely<unknown>) {}

  registrar(assinante: AssinanteDeEventos): void {
    if (this.assinantes.some((a) => a.nome === assinante.nome)) {
      throw new Error(`Assinante ${assinante.nome} registrado duas vezes.`);
    }
    this.assinantes.push(assinante);
  }

  /**
   * Entrega o que está pendente em todas as outbox e devolve quantos eventos foram
   * publicados. `idTenant` restringe a um restaurante (usado nos testes de integração).
   */
  async distribuirPendentes(filtro: { idTenant?: string } = {}): Promise<number> {
    let publicados = 0;
    for (const schema of SCHEMAS_COM_OUTBOX) {
      for (let i = 0; i < LOTE_POR_SCHEMA; i++) {
        const resultado = await this.distribuirUm(schema, filtro.idTenant);
        if (resultado === 'vazio') break;
        if (resultado === 'publicado') publicados++;
      }
    }
    return publicados;
  }

  /** Laço do app: procura eventos a cada `intervaloMs` enquanto não houver nada pendente. */
  iniciar(intervaloMs = 1000): void {
    if (this.rodando) return;
    this.rodando = true;
    this.execucao = (async () => {
      while (this.rodando) {
        let publicados = 0;
        try {
          publicados = await this.distribuirPendentes();
        } catch (erro) {
          this.registro.error(`Falha ao ler as outbox: ${String(erro)}`);
        }
        if (publicados === 0 && this.rodando) {
          await new Promise<void>((resolver) => {
            const t = setTimeout(resolver, intervaloMs);
            this.acordar = () => {
              clearTimeout(t);
              resolver();
            };
          });
        }
      }
    })();
  }

  async parar(): Promise<void> {
    this.rodando = false;
    this.acordar?.();
    await this.execucao;
  }

  /** Console do provedor: os eventos que esgotaram as tentativas, de todas as lojas, com o último erro. */
  async mensagensComFalha(): Promise<MensagemComFalha[]> {
    const todas: MensagemComFalha[] = [];
    for (const modulo of SCHEMAS_COM_OUTBOX) {
      const { rows } = await sql<{ id: string; tenant_id: string; tipo: string; tentativas: number; criado_em: Date; ultimo_erro: string | null }>`
        select id, tenant_id, tipo, tentativas, criado_em, ultimo_erro from ${sql.table(`${modulo}.outbox`)}
        where publicado_em is null and tentativas >= ${MAXIMO_DE_TENTATIVAS}
        order by criado_em
        limit ${LIMITE_DA_LISTA}`.execute(this.db);
      for (const l of rows) {
        todas.push({
          modulo,
          id: l.id,
          idTenant: l.tenant_id,
          tipo: l.tipo,
          tentativas: l.tentativas,
          criadoEm: new Date(l.criado_em).toISOString(),
          ...(l.ultimo_erro ? { ultimoErro: l.ultimo_erro } : {}),
        });
      }
    }
    return todas.sort((a, b) => a.criadoEm.localeCompare(b.criadoEm)).slice(0, LIMITE_DA_LISTA);
  }

  /**
   * Depois de corrigir a causa, o provedor manda de novo: as tentativas voltam a zero e o
   * laço acorda. Só vale para o evento que estava parado; devolve falso se não estava.
   */
  async tentarDeNovo(modulo: ModuloComOutbox, id: string): Promise<boolean> {
    if (!SCHEMAS_COM_OUTBOX.includes(modulo)) throw new Error(`Não há outbox no módulo ${String(modulo)}.`);
    const r = await sql`
      update ${sql.table(`${modulo}.outbox`)}
      set tentativas = 0, proxima_tentativa_em = null
      where id = ${id} and publicado_em is null and tentativas >= ${MAXIMO_DE_TENTATIVAS}`.execute(this.db);
    const voltou = (r.numAffectedRows ?? 0n) > 0n;
    if (voltou) this.acordar?.();
    return voltou;
  }

  /**
   * Um evento por transação: a linha fica travada (SKIP LOCKED) enquanto os assinantes
   * trabalham, então duas instâncias do app nunca entregam o mesmo evento ao mesmo tempo.
   */
  private distribuirUm(
    schema: (typeof SCHEMAS_COM_OUTBOX)[number],
    idTenant: string | undefined,
  ): Promise<'vazio' | 'publicado' | 'falhou'> {
    const outbox = sql.table(`${schema}.outbox`);
    return this.db.transaction().execute(async (trx) => {
      const { rows } = await sql<LinhaDaOutbox>`
        select id, payload, tentativas from ${outbox}
        where publicado_em is null
          and tentativas < ${MAXIMO_DE_TENTATIVAS}
          and (proxima_tentativa_em is null or proxima_tentativa_em <= now())
          ${idTenant ? sql`and tenant_id = ${idTenant}` : sql.raw('')}
        order by criado_em, id
        limit 1
        for update skip locked`.execute(trx);
      const linha = rows[0];
      if (!linha) return 'vazio';

      const evento = (typeof linha.payload === 'string' ? JSON.parse(linha.payload) : linha.payload) as EventoDoComanda;
      try {
        for (const assinante of this.assinantes) {
          if (!assinante.tipos.includes(evento.tipo)) continue;
          await executarNoTenant({ idTenant: evento.idTenant, nome: '', dominio: '' }, () => assinante.receber(evento));
        }
        await sql`update ${outbox} set publicado_em = now() where id = ${linha.id}`.execute(trx);
        return 'publicado';
      } catch (erro) {
        const tentativa = linha.tentativas + 1;
        const motivo = String(erro).slice(0, 500);
        await sql`
          update ${outbox}
          set tentativas = ${tentativa}, proxima_tentativa_em = now() + make_interval(secs => ${2 ** tentativa}), ultimo_erro = ${motivo}
          where id = ${linha.id}`.execute(trx);
        const desistiu = tentativa >= MAXIMO_DE_TENTATIVAS ? ' Última tentativa: o evento ficou parado na outbox.' : '';
        this.registro.error(`${evento.tipo} ${evento.id} (${schema}) falhou na tentativa ${tentativa}: ${String(erro)}.${desistiu}`);
        return 'falhou';
      }
    });
  }

  async onApplicationShutdown(): Promise<void> {
    await this.parar();
    await this.db.destroy();
  }
}
