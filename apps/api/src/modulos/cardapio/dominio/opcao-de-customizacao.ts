import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';

/**
 * Tipo da opção do catálogo. O meio a meio não é opção: o 2º sabor é outro item
 * do cardápio (decisão de 16/11/2026).
 */
export type TipoDeOpcao = 'Tamanho' | 'Borda' | 'Extra';

export interface DadosDaOpcao {
  id: string;
  nome: string;
  tipo: TipoDeOpcao;
  precoAdicional: Quantia;
  faixa?: string;
}

/**
 * Opção do catálogo do cardápio (associação Cataloga).
 * - Tamanho: `precoAdicional` é o preço final do item naquele tamanho. A `faixa`
 *   agrupa os tamanhos de uma linha de preço ("Tradicionais": P 43, M 46, G 49;
 *   "Especiais": P 60, M 64, G 69). O nome do tamanho se repete entre faixas, e é
 *   pelo nome que o 2º sabor do meio a meio acha o seu preço.
 * - Borda e Extra: `precoAdicional` é somado ao preço.
 */
export class OpcaoDeCustomizacao {
  private constructor(
    readonly id: string,
    readonly nome: string,
    readonly tipo: TipoDeOpcao,
    readonly precoAdicional: Quantia,
    readonly faixa: string | undefined,
  ) {}

  static criar(
    nome: string,
    tipo: TipoDeOpcao,
    precoAdicional: Quantia,
    faixa?: string,
  ): OpcaoDeCustomizacao {
    exigir(nome.trim().length > 0, 'NOME_OBRIGATORIO', 'Informe o nome da opção.');
    exigir(nome.trim().length <= 80, 'NOME_LONGO', 'O nome da opção tem no máximo 80 caracteres.');
    if (tipo === 'Tamanho') {
      exigir(!precoAdicional.ehZero(), 'PRECO_OBRIGATORIO', 'Informe o preço do item neste tamanho.');
    }
    const faixaLimpa = faixa?.trim() || undefined;
    exigir((faixaLimpa ?? '').length <= 40, 'FAIXA_LONGA', 'O nome da faixa tem no máximo 40 caracteres.');
    return new OpcaoDeCustomizacao(novoId(), nome.trim(), tipo, precoAdicional, faixaLimpa);
  }

  static reconstituir(dados: DadosDaOpcao): OpcaoDeCustomizacao {
    return new OpcaoDeCustomizacao(dados.id, dados.nome, dados.tipo, dados.precoAdicional, dados.faixa);
  }

  /** Aplica a opção a um preço: o tamanho troca o preço base; borda e extra somam. */
  aplicar(preco: Quantia): Quantia {
    return this.tipo === 'Tamanho' ? this.precoAdicional : preco.somar(this.precoAdicional);
  }
}
