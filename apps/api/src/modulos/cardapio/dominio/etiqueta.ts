import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';

/** Tamanho que cabe num selo do card e num filtro do cardápio. */
const TAMANHO_MAXIMO = 24;

/**
 * Etiqueta criada pela loja e marcada nos itens (Vegetariana, Picante, Novidade).
 * Cada etiqueta em uso vira um filtro do cardápio (RF-83, R1.12).
 */
export class Etiqueta {
  private constructor(
    readonly id: string,
    private _nome: string,
  ) {}

  static criar(nome: string): Etiqueta {
    return new Etiqueta(novoId(), Etiqueta.validar(nome));
  }

  static reconstituir(id: string, nome: string): Etiqueta {
    return new Etiqueta(id, nome);
  }

  get nome(): string {
    return this._nome;
  }

  renomear(nome: string): void {
    this._nome = Etiqueta.validar(nome);
  }

  private static validar(nome: string): string {
    const limpo = nome.trim().replace(/\s+/g, ' ');
    exigir(limpo.length > 0, 'NOME_OBRIGATORIO', 'Informe o nome da etiqueta.');
    exigir(limpo.length <= TAMANHO_MAXIMO, 'NOME_LONGO', `A etiqueta tem no máximo ${TAMANHO_MAXIMO} caracteres.`);
    return limpo;
  }
}
