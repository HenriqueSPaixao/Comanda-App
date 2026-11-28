export interface RegraDoLimite {
  /** Tentativas erradas na janela que bloqueiam o endereço. */
  maximo: number;
  janelaMs: number;
  bloqueioMs: number;
  /** Endereços guardados ao mesmo tempo; passou disso, sai o mais antigo. */
  chavesNoMaximo: number;
}

interface Registro {
  falhas: number[];
  bloqueadoAte?: number;
}

/**
 * Limite de tentativas erradas por endereço de rede (antes do piloto, 27/11/2026). Completa o
 * bloqueio por conta (5 erros): quem tenta muitos e-mails ou códigos de tablet do mesmo
 * endereço fica de fora por um tempo. Guarda em memória, o que basta com uma instância do app.
 */
export class LimiteDeTentativas {
  private readonly registros = new Map<string, Registro>();

  constructor(
    private readonly regra: RegraDoLimite,
    private readonly relogio: () => number = () => Date.now(),
  ) {}

  /** Quanto falta para o endereço poder tentar de novo; zero = pode. */
  esperaEmMs(chave: string): number {
    const ate = this.registros.get(chave)?.bloqueadoAte;
    return ate === undefined ? 0 : Math.max(0, ate - this.relogio());
  }

  registrarFalha(chave: string): void {
    const agora = this.relogio();
    const registro = this.registros.get(chave) ?? { falhas: [] };
    registro.falhas = registro.falhas.filter((t) => agora - t < this.regra.janelaMs);
    registro.falhas.push(agora);
    if (registro.falhas.length >= this.regra.maximo) {
      registro.bloqueadoAte = agora + this.regra.bloqueioMs;
      registro.falhas = [];
    }
    // Reinsere no fim: o Map guarda a ordem, e o mais antigo sai primeiro.
    this.registros.delete(chave);
    this.registros.set(chave, registro);
    while (this.registros.size > this.regra.chavesNoMaximo) {
      const maisAntigo = this.registros.keys().next().value;
      if (maisAntigo === undefined) break;
      this.registros.delete(maisAntigo);
    }
  }

  get enderecosGuardados(): number {
    return this.registros.size;
  }
}
