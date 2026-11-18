import { exigir } from './erro-de-dominio';

/** Telefone só com dígitos, com DDI (glossário: 12 a 13 dígitos, ex.: 5531999990000). */
export class Telefone {
  private constructor(readonly digitos: string) {}

  /** Aceita o que a pessoa digita: "(31) 99999-0000" vira "5531999990000". */
  static de(texto: string): Telefone {
    let digitos = texto.replace(/\D/g, '');
    if (digitos.length === 10 || digitos.length === 11) digitos = `55${digitos}`;
    exigir(/^[0-9]{12,13}$/.test(digitos), 'TELEFONE_INVALIDO', 'Telefone inválido. Informe DDD e número.');
    return new Telefone(digitos);
  }

  igual(outro: Telefone): boolean {
    return this.digitos === outro.digitos;
  }
}
