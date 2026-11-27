import { createHash, randomBytes } from 'node:crypto';
import { novoId } from '../../../comum/dominio/id';
import type { PapelDeAcesso } from '../../../comum/dominio/permissoes';

/** Quem está do outro lado: uma pessoa da equipe ou um tablet da cozinha. */
export type QuemEntrou =
  | { tipo: 'Pessoa'; idConta: string; nome: string; papel: Exclude<PapelDeAcesso, 'Cozinha'> }
  | { tipo: 'Tablet'; idTablet: string; nome: string; papel: 'Cozinha' };

const HORA = 3_600_000;
const DIA = 24 * HORA;
/** Sem uso por esse tempo, a sessão acaba. */
const JANELA = { Pessoa: 12 * HORA, Tablet: 90 * DIA } as const;
/** Pessoa: mesmo em uso, entra de novo depois de 7 dias. Tablet: até o gestor desconectar. */
const MAXIMO = { Pessoa: 7 * DIA, Tablet: Number.POSITIVE_INFINITY } as const;
/** Renova no máximo a cada 5 minutos: não grava no banco a cada requisição. */
const RENOVAR_A_CADA = 5 * 60_000;

export interface EstadoDaSessao {
  id: string;
  idTenant: string;
  tokenHash: string;
  quem: QuemEntrou;
  criadaEm: Date;
  renovadaEm: Date;
  expiraEm: Date;
  encerradaEm?: Date;
}

/**
 * Sessão de acesso ao painel ou à cozinha (rodada 6). Fica no servidor: sair, desconectar
 * o tablet ou desativar a pessoa derruba o acesso na hora. O token vai só no cookie; no
 * banco fica o hash, para que um vazamento do banco não abra sessões.
 */
export class Sessao {
  private constructor(private readonly estado: EstadoDaSessao) {}

  static abrir(idTenant: string, quem: QuemEntrou, agora: Date): { sessao: Sessao; token: string } {
    const token = randomBytes(32).toString('base64url');
    const sessao = new Sessao({
      id: novoId(),
      idTenant,
      tokenHash: Sessao.hashDoToken(token),
      quem: { ...quem },
      criadaEm: agora,
      renovadaEm: agora,
      expiraEm: new Date(agora.getTime() + JANELA[quem.tipo]),
    });
    return { sessao, token };
  }

  static reconstituir(estado: EstadoDaSessao): Sessao {
    return new Sessao({ ...estado, quem: { ...estado.quem } });
  }

  static hashDoToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  get id(): string {
    return this.estado.id;
  }
  get tokenHash(): string {
    return this.estado.tokenHash;
  }
  get quem(): QuemEntrou {
    return this.estado.quem;
  }
  get expiraEm(): Date {
    return this.estado.expiraEm;
  }
  copiaDoEstado(): EstadoDaSessao {
    return { ...this.estado };
  }

  valida(agora: Date): boolean {
    return this.estado.encerradaEm === undefined && agora < this.estado.expiraEm;
  }

  /** A cada uso, a janela recomeça (no máximo a cada 5 min). Devolve se mudou, para gravar. */
  usar(agora: Date): boolean {
    if (!this.valida(agora)) return false;
    if (agora.getTime() - this.estado.renovadaEm.getTime() < RENOVAR_A_CADA) return false;
    const { tipo } = this.estado.quem;
    const limite = this.estado.criadaEm.getTime() + MAXIMO[tipo];
    this.estado.expiraEm = new Date(Math.min(agora.getTime() + JANELA[tipo], limite));
    this.estado.renovadaEm = agora;
    return true;
  }

  encerrar(agora: Date): void {
    if (this.estado.encerradaEm === undefined) this.estado.encerradaEm = agora;
  }
}
