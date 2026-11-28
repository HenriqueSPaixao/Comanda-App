import type { ComponenteDoCombo, ItemCotado, OpcaoAplicada, PromocaoAplicada } from '@comanda/contratos';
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
  /** Preço da unidade antes da borda e dos extras (base da 2ª pizza). */
  precoBase: Quantia;
  /** Só quando uma promoção baixou o preço do item (RF-82). */
  precoSemPromocao?: Quantia;
  promocoes: PromocaoAplicada[];
  observacao?: string;
  opcoes: OpcaoAplicada[];
  /** Só no combo (RF-81): os itens escolhidos; `idItem` é o id do combo. */
  componentes?: ComponenteDoCombo[];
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
      precoBase: Quantia.deCentavos(cotado.precoBaseCentavos),
      promocoes: (cotado.promocoes ?? []).map((p) => ({ ...p })),
      opcoes: cotado.opcoesAplicadas.map((o) => ({ ...o })),
    };
    if (cotado.precoSemPromocaoCentavos !== undefined && cotado.precoSemPromocaoCentavos > cotado.precoUnitarioCentavos) {
      estado.precoSemPromocao = Quantia.deCentavos(cotado.precoSemPromocaoCentavos);
    }
    if (cotado.componentes) estado.componentes = cotado.componentes.map((c) => ({ ...c, detalhes: [...c.detalhes] }));
    if (cotado.idSegundoSabor && cotado.nomeSegundoSabor) {
      estado.idSegundoSabor = cotado.idSegundoSabor;
      estado.nomeSegundoSabor = cotado.nomeSegundoSabor;
    }
    if (observacao?.trim()) estado.observacao = observacao.trim();
    return new LinhaDeItem(estado);
  }

  static reconstituir(estado: EstadoDaLinha): LinhaDeItem {
    return new LinhaDeItem(LinhaDeItem.copia(estado));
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
  get idItem(): string {
    return this.estado.idItem;
  }
  get precoBase(): Quantia {
    return this.estado.precoBase;
  }
  get promocoes(): readonly PromocaoAplicada[] {
    return this.estado.promocoes;
  }
  /** Uma promoção de preço baixou o item. */
  get temPromocao(): boolean {
    return this.estado.precoSemPromocao !== undefined;
  }
  /** Todas as promoções do item foram marcadas pela loja para somar com as outras. */
  get promocaoAcumula(): boolean {
    return this.estado.promocoes.length > 0 && this.estado.promocoes.every((p) => p.acumula);
  }
  /** Preço da unidade sem a promoção do item; igual ao preço quando não há promoção. */
  get precoSemPromocao(): Quantia {
    return this.estado.precoSemPromocao ?? this.estado.precoUnitario;
  }
  /** Base da 2ª pizza sem a promoção do item: a borda e os extras não mudam. */
  get precoBaseSemPromocao(): Quantia {
    return this.estado.precoBase.somar(this.precoSemPromocao.subtrair(this.estado.precoUnitario));
  }

  /** "Calabresa / Guadalupe" no meio a meio; senão, o nome do item. */
  get nomeExibido(): string {
    return this.estado.nomeSegundoSabor
      ? `${this.estado.nomeItem} / ${this.estado.nomeSegundoSabor}`
      : this.estado.nomeItem;
  }

  /**
   * Subtotal da linha. `comPromocao` falso quando o pedido trocou a promoção do item
   * pela 2ª pizza, que deu um preço menor ao cliente.
   */
  subtotalLinha(comPromocao = true): Quantia {
    return (comPromocao ? this.estado.precoUnitario : this.precoSemPromocao).multiplicar(this.estado.quantidade);
  }

  /** Combo: um texto por item escolhido ("Calabresa (Grande) · Catupiry"). */
  get componentes(): readonly ComponenteDoCombo[] | undefined {
    return this.estado.componentes;
  }

  /** O que a sacola e a cozinha mostram embaixo do nome: as escolhas do combo ou as opções do item. */
  detalhes(): string[] {
    return this.estado.componentes
      ? this.estado.componentes.map((c) => [c.nome, ...c.detalhes].join(' · '))
      : this.estado.opcoes.map((o) => o.nome);
  }

  copiaDoEstado(): EstadoDaLinha {
    return LinhaDeItem.copia(this.estado);
  }

  /** "Fazer o pedido de novo" (26/11/2026): a mesma linha, com preço congelado, noutro carrinho. */
  copiaParaOutroPedido(): LinhaDeItem {
    return new LinhaDeItem({ ...LinhaDeItem.copia(this.estado), id: novoId() });
  }

  private static copia(estado: EstadoDaLinha): EstadoDaLinha {
    const copia: EstadoDaLinha = {
      ...estado,
      promocoes: estado.promocoes.map((p) => ({ ...p })),
      opcoes: estado.opcoes.map((o) => ({ ...o })),
    };
    if (estado.componentes) copia.componentes = estado.componentes.map((c) => ({ ...c, detalhes: [...c.detalhes] }));
    return copia;
  }
}
