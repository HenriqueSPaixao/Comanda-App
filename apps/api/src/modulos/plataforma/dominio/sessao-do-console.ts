import { createHash, randomBytes } from 'node:crypto';
import { novoId } from '../../../comum/dominio/id';

const MINUTO = 60_000;
/** O console controla todas as lojas: sessão curta. */
const JANELA = { completa: 60 * MINUTO, configurando: 15 * MINUTO } as const;
const MAXIMO = { completa: 12 * 60 * MINUTO, configurando: 30 * MINUTO } as const;
const RENOVAR_A_CADA = 5 * MINUTO;

export interface EstadoDaSessaoDoConsole {
  id: string;
  idConta: string;
  tokenHash: string;
  /** Falsa no primeiro acesso: só serve para configurar a senha e o app autenticador. */
  completa: boolean;
  criadaEm: Date;
  renovadaEm: Date;
  expiraEm: Date;
  encerradaEm?: Date;
}

/**
 * Sessão do console do provedor (rodada 6, parte 2). Fica no servidor, como a da equipe, mas
 * curta: 1 h sem uso, no máximo 12 h. A de configuração vale 15 minutos.
 */
export class SessaoDoConsole {
  private constructor(private readonly estado: EstadoDaSessaoDoConsole) {}

  static abrir(idConta: string, completa: boolean, agora: Date): { sessao: SessaoDoConsole; token: string } {
    const token = randomBytes(32).toString('base64url');
    const tipo = completa ? 'completa' : 'configurando';
    const sessao = new SessaoDoConsole({
      id: novoId(),
      idConta,
      tokenHash: SessaoDoConsole.hashDoToken(token),
      completa,
      criadaEm: agora,
      renovadaEm: agora,
      expiraEm: new Date(agora.getTime() + JANELA[tipo]),
    });
    return { sessao, token };
  }

  static reconstituir(estado: EstadoDaSessaoDoConsole): SessaoDoConsole {
    return new SessaoDoConsole({ ...estado });
  }

  static hashDoToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  get id(): string {
    return this.estado.id;
  }
  get idConta(): string {
    return this.estado.idConta;
  }
  get tokenHash(): string {
    return this.estado.tokenHash;
  }
  get completa(): boolean {
    return this.estado.completa;
  }
  copiaDoEstado(): EstadoDaSessaoDoConsole {
    return { ...this.estado };
  }

  valida(agora: Date): boolean {
    return this.estado.encerradaEm === undefined && agora < this.estado.expiraEm;
  }

  usar(agora: Date): boolean {
    if (!this.valida(agora)) return false;
    if (agora.getTime() - this.estado.renovadaEm.getTime() < RENOVAR_A_CADA) return false;
    this.renovar(agora);
    return true;
  }

  /** A configuração terminou (senha nova e app ligado): vira uma sessão comum. */
  completar(agora: Date): void {
    this.estado.completa = true;
    this.estado.criadaEm = agora;
    this.renovar(agora);
  }

  encerrar(agora: Date): void {
    if (this.estado.encerradaEm === undefined) this.estado.encerradaEm = agora;
  }

  private renovar(agora: Date): void {
    const tipo = this.estado.completa ? 'completa' : 'configurando';
    const limite = this.estado.criadaEm.getTime() + MAXIMO[tipo];
    this.estado.expiraEm = new Date(Math.min(agora.getTime() + JANELA[tipo], limite));
    this.estado.renovadaEm = agora;
  }
}
