import { randomInt } from 'node:crypto';
import { novoId } from '../../../comum/dominio/id';

const VALIDADE_MS = 10 * 60_000;
const TENTATIVAS = 5;

export interface EstadoDoCodigo {
  id: string;
  codigo: string;
  criadoEm: Date;
  expiraEm: Date;
  tentativas: number;
  usadoEm?: Date;
}

/**
 * Código para conectar um tablet da cozinha (rodada 6, decisão de 25/11/2026): o gestor gera
 * no painel, o tablet digita uma vez. 6 dígitos, 10 minutos, uso único; 5 erros invalidam,
 * para ninguém acertar por tentativa e erro.
 */
export class CodigoDeConexao {
  private constructor(private readonly estado: EstadoDoCodigo) {}

  static gerar(agora: Date): CodigoDeConexao {
    return new CodigoDeConexao({
      id: novoId(),
      codigo: String(randomInt(0, 1_000_000)).padStart(6, '0'),
      criadoEm: agora,
      expiraEm: new Date(agora.getTime() + VALIDADE_MS),
      tentativas: 0,
    });
  }

  static reconstituir(estado: EstadoDoCodigo): CodigoDeConexao {
    return new CodigoDeConexao({ ...estado });
  }

  get codigo(): string {
    return this.estado.codigo;
  }
  get expiraEm(): Date {
    return this.estado.expiraEm;
  }
  copiaDoEstado(): EstadoDoCodigo {
    return { ...this.estado };
  }

  vale(agora: Date): boolean {
    return this.estado.usadoEm === undefined && agora < this.estado.expiraEm && this.estado.tentativas < TENTATIVAS;
  }

  /** Certo e ainda valendo: marca como usado. Errado: conta a tentativa. */
  tentar(digitado: string, agora: Date): boolean {
    if (!this.vale(agora)) return false;
    if (digitado.trim() === this.estado.codigo) {
      this.estado.usadoEm = agora;
      return true;
    }
    this.estado.tentativas += 1;
    return false;
  }
}
