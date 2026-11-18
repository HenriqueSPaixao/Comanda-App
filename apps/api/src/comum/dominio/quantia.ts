import { exigir } from './erro-de-dominio';

/**
 * Valor monetário em reais (tipo Quantia do glossário, Larman §11.4).
 * Guardado em centavos inteiros: somas de dinheiro não podem perder precisão.
 */
export class Quantia {
  static readonly ZERO = new Quantia(0);

  private constructor(readonly centavos: number) {}

  static deCentavos(centavos: number): Quantia {
    exigir(
      Number.isSafeInteger(centavos) && centavos >= 0,
      'QUANTIA_INVALIDA',
      'Valor em dinheiro deve ser um número de centavos inteiro e não negativo.',
    );
    return new Quantia(centavos);
  }

  static deReais(reais: number): Quantia {
    exigir(Number.isFinite(reais), 'QUANTIA_INVALIDA', 'Valor em dinheiro inválido.');
    return Quantia.deCentavos(Math.round(reais * 100));
  }

  static maior(a: Quantia, b: Quantia): Quantia {
    return a.centavos >= b.centavos ? a : b;
  }

  /** Média arredondada para o centavo mais próximo (meio centavo arredonda para cima). */
  static media(a: Quantia, b: Quantia): Quantia {
    return new Quantia(Math.round((a.centavos + b.centavos) / 2));
  }

  somar(outra: Quantia): Quantia {
    return new Quantia(this.centavos + outra.centavos);
  }

  subtrair(outra: Quantia): Quantia {
    exigir(this.centavos >= outra.centavos, 'QUANTIA_NEGATIVA', 'O resultado não pode ser negativo.');
    return new Quantia(this.centavos - outra.centavos);
  }

  /** Quanto falta para chegar a `alvo`; zero se já chegou. */
  faltaPara(alvo: Quantia): Quantia {
    return new Quantia(Math.max(0, alvo.centavos - this.centavos));
  }

  multiplicar(fator: number): Quantia {
    exigir(Number.isSafeInteger(fator) && fator >= 0, 'FATOR_INVALIDO', 'Fator deve ser inteiro e não negativo.');
    return new Quantia(this.centavos * fator);
  }

  ehZero(): boolean {
    return this.centavos === 0;
  }

  maiorQue(outra: Quantia): boolean {
    return this.centavos > outra.centavos;
  }

  menorQue(outra: Quantia): boolean {
    return this.centavos < outra.centavos;
  }

  igual(outra: Quantia): boolean {
    return this.centavos === outra.centavos;
  }

  formatar(): string {
    const reais = Math.floor(this.centavos / 100);
    const centavos = String(this.centavos % 100).padStart(2, '0');
    const milhar = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `R$ ${milhar},${centavos}`;
  }
}
