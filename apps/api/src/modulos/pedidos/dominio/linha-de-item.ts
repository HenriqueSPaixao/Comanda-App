import type { ItemCotado, OpcaoAplicada } from '@comanda/contratos';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';

export interface EstadoDaLinha {
  id: string;
  idItem: string;
  nomeItem: string;
  idSegundoSabor?: string;
  nomeSegundoSabor?: string;
  quantidade: number;
  precoUnitario: Quantia;
  observacao?: string;
  opcoes: OpcaoAplicada[];
}

/**
 * Linha do pedido (CO-01). Preço, nomes e opções são cópias congeladas da cotação:
 * mudar o cardápio depois não muda o pedido. O item é guardado só pelo id (R3).
 */
export class LinhaDeItem {
  private constructor(private readonly estado: EstadoDaLinha) {}

  static criar(cotado: ItemCotado, quantidade: number, observacao?: string): LinhaDeItem {
    exigir(
      Number.isInteger(quantidade) && quantidade >= 1,
      'QUANTIDADE_INVALIDA',
      'A quantidade deve ser pelo menos 1.',
    );
    exigir((observacao ?? '').length <= 200, 'OBSERVACAO_LONGA', 'A observação tem no máximo 200 caracteres.');
    const estado: EstadoDaLinha = {
      id: novoId(),
      idItem: cotado.idItem,
      nomeItem: cotado.nome,
      quantidade,
      precoUnitario: Quantia.deCentavos(cotado.precoUnitarioCentavos),
      opcoes: cotado.opcoesAplicadas.map((o) => ({ ...o })),
    };
    if (cotado.idSegundoSabor && cotado.nomeSegundoSabor) {
      estado.idSegundoSabor = cotado.idSegundoSabor;
      estado.nomeSegundoSabor = cotado.nomeSegundoSabor;
    }
    if (observacao?.trim()) estado.observacao = observacao.trim();
    return new LinhaDeItem(estado);
  }

  static reconstituir(estado: EstadoDaLinha): LinhaDeItem {
    return new LinhaDeItem({ ...estado, opcoes: estado.opcoes.map((o) => ({ ...o })) });
  }

  get id(): string {
    return this.estado.id;
  }
  get quantidade(): number {
    return this.estado.quantidade;
  }
  get precoUnitario(): Quantia {
    return this.estado.precoUnitario;
  }
  get observacao(): string | undefined {
    return this.estado.observacao;
  }
  get opcoes(): readonly OpcaoAplicada[] {
    return this.estado.opcoes;
  }

  /** "Calabresa / Guadalupe" no meio a meio; senão, o nome do item. */
  get nomeExibido(): string {
    return this.estado.nomeSegundoSabor
      ? `${this.estado.nomeItem} / ${this.estado.nomeSegundoSabor}`
      : this.estado.nomeItem;
  }

  subtotalLinha(): Quantia {
    return this.estado.precoUnitario.multiplicar(this.estado.quantidade);
  }

  copiaDoEstado(): EstadoDaLinha {
    return { ...this.estado, opcoes: this.estado.opcoes.map((o) => ({ ...o })) };
  }
}
