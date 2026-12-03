import {
  type CallHandler,
  type ExecutionContext,
  Inject,
  Injectable,
  Logger,
  type NestInterceptor,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Observable, mergeMap } from 'rxjs';
import { FUSO_DA_LOJA } from '../dominio/data';
import type { Acao } from '../dominio/permissoes';
import type { AlvoDaAcao, EntradaDoRegistro } from '../dominio/registro';
import { executarNoTenant, tenantAtual } from '../infra/contexto-do-tenant';
import { CHAVE_DA_ACAO, type RequisicaoComQuem } from './guarda-de-acesso';

export type { AlvoDaAcao, EntradaDoRegistro, QuemFez } from '../dominio/registro';

/**
 * Porta (artefato 18, regra R1): as rotas de todos os módulos registram quem fez o quê sem
 * importar nada da Plataforma. No monólito, quem implementa é o controlador do registro.
 */
export interface RegistroDeAcoes {
  registrar(entrada: EntradaDoRegistro): Promise<void>;
}
export const REGISTRO_DE_ACOES = 'RegistroDeAcoes';

/** O que a frase pode usar: o caminho, o corpo enviado e a resposta da rota. */
export interface ContextoDoRegistro<R> {
  params: Record<string, string>;
  corpo: Record<string, unknown>;
  resposta: R;
}
export type DescricaoDaAcao = string | { texto: string; alvo?: AlvoDaAcao } | undefined;
type Descrever = (c: ContextoDoRegistro<never>) => DescricaoDaAcao;

const CHAVE_DO_REGISTRO = 'comanda:registro';

/**
 * RF-74 (01/12/2026): a rota que muda algo registra quem fez o quê, depois de dar certo. A frase
 * nunca leva senha, código de tablet nem dado de pagamento: só o que a rota escolhe.
 * Ex.: `@Registra<VisaoDoPedido>(({ resposta }) => \`cancelou o pedido nº ${resposta.numero}\`)`.
 */
export const Registra = <R = unknown>(descrever: (c: ContextoDoRegistro<R>) => DescricaoDaAcao) =>
  SetMetadata(CHAVE_DO_REGISTRO, descrever);

/** A rota muda algo, mas não entra no registro (o motivo fica no código, para quem ler). */
export const NaoRegistra = (_motivo: string) => SetMetadata(CHAVE_DO_REGISTRO, false);

/** Para o teste de cobertura: a rota diz se registra (`true`), se não registra (`false`) ou nada (`undefined`). */
export function registroDaRota(handler: object): boolean | undefined {
  const valor: unknown = Reflect.getMetadata(CHAVE_DO_REGISTRO, handler);
  return valor === undefined ? undefined : valor !== false;
}

function comoObjeto(corpo: unknown): Record<string, unknown> {
  return corpo && typeof corpo === 'object' && !Array.isArray(corpo) && !Buffer.isBuffer(corpo) ? (corpo as Record<string, unknown>) : {};
}

/**
 * Interceptador global: depois que a rota com `@Registra` respondeu sem erro, grava a linha.
 * Fora da transação da ação (regra R6): se o registro falhar, a ação já valeu, e o erro vai
 * para o log; a resposta espera a gravação, que leva milissegundos.
 */
@Injectable()
export class InterceptadorDoRegistro implements NestInterceptor {
  private readonly log = new Logger('RegistroDeAcoes');

  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(REGISTRO_DE_ACOES) private readonly registro: RegistroDeAcoes,
  ) {}

  intercept(contexto: ExecutionContext, proximo: CallHandler): Observable<unknown> {
    if (contexto.getType() !== 'http') return proximo.handle();
    const descrever = this.reflector.get<Descrever | false | undefined>(CHAVE_DO_REGISTRO, contexto.getHandler());
    const acao = this.reflector.get<Acao | undefined>(CHAVE_DA_ACAO, contexto.getHandler());
    if (!descrever || !acao) return proximo.handle();
    const req = contexto.switchToHttp().getRequest<RequisicaoComQuem>();
    const loja = tenantAtual();
    return proximo.handle().pipe(
      mergeMap(async (resposta: unknown) => {
        await executarNoTenant(loja, () => this.anotar(req, acao, descrever, resposta));
        return resposta;
      }),
    );
  }

  private async anotar(req: RequisicaoComQuem, acao: Acao, descrever: Descrever, resposta: unknown): Promise<void> {
    const quem = req.quem;
    if (!quem) return;
    try {
      const d = descrever({ params: (req.params ?? {}) as Record<string, string>, corpo: comoObjeto(req.body), resposta: resposta as never });
      const descricao = typeof d === 'string' ? { texto: d } : d;
      if (!descricao) return;
      await this.registro.registrar({
        quem: { tipo: quem.tipo, id: quem.id, nome: quem.nome, papel: quem.papel },
        acao,
        texto: descricao.texto,
        ...(descricao.alvo ? { alvo: descricao.alvo } : {}),
      });
    } catch (erro) {
      this.log.error(`Não registrou "${acao}" de ${quem.nome}: ${erro instanceof Error ? erro.message : String(erro)}`);
    }
  }
}

/** Pedido nº 12 → o alvo e o número na frase. */
export function doPedido(id: string): AlvoDaAcao {
  return { tipo: 'Pedido', id };
}

/** R$ 1.234,50, como o painel mostra. */
export function emReais(centavos: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(centavos / 100).replace(/ /g, ' ');
}

/** "o pedido nº 12" (ou "um pedido", se ainda não tem número). */
export function oPedido(numero: number | undefined): string {
  return numero ? `o pedido nº ${numero}` : 'um pedido';
}

/** "o pedido nº 12" ou "os pedidos nº 12, 13 e 14". */
export function osPedidos(numeros: readonly number[]): string {
  if (numeros.length <= 1) return oPedido(numeros[0]);
  return `os pedidos nº ${numeros.slice(0, -1).join(', ')} e ${numeros.at(-1)}`;
}

const formatoDaHora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO_DA_LOJA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** 21:30, no fuso da loja. */
export function horaNaLoja(instante: string | Date): string {
  return formatoDaHora.format(new Date(instante));
}

export function nomeDoPapel(papel: string): string {
  return papel === 'Balcao' ? 'Balcão' : papel;
}
