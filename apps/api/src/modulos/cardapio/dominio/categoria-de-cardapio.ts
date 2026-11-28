import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import type { OpcaoDeCustomizacao } from './opcao-de-customizacao';
import { ItemDeCardapio, type DadosDoItem, type ResumoDoItem } from './item-de-cardapio';

export interface VisaoDaCategoria {
  id: string;
  nome: string;
  ordemExibicao: number;
  itens: ResumoDoItem[];
}

export class CategoriaDeCardapio {
  private constructor(
    readonly id: string,
    private _nome: string,
    private _ordemExibicao: number,
    private readonly itens: ItemDeCardapio[],
  ) {}

  static criar(nome: string, ordemExibicao: number): CategoriaDeCardapio {
    const categoria = new CategoriaDeCardapio(novoId(), '', 0, []);
    categoria.alterar(nome, ordemExibicao);
    return categoria;
  }

  static reconstituir(dados: {
    id: string;
    nome: string;
    ordemExibicao: number;
    itens: ItemDeCardapio[];
  }): CategoriaDeCardapio {
    return new CategoriaDeCardapio(dados.id, dados.nome, dados.ordemExibicao, [...dados.itens]);
  }

  get nome(): string {
    return this._nome;
  }
  get ordemExibicao(): number {
    return this._ordemExibicao;
  }
  get todosOsItens(): readonly ItemDeCardapio[] {
    return this.itens;
  }

  alterar(nome: string, ordemExibicao: number): void {
    exigir(nome.trim().length > 0, 'NOME_OBRIGATORIO', 'Informe o nome da categoria.');
    exigir(nome.trim().length <= 60, 'NOME_LONGO', 'O nome da categoria tem no máximo 60 caracteres.');
    exigir(Number.isInteger(ordemExibicao), 'ORDEM_INVALIDA', 'A posição deve ser um número inteiro.');
    this._nome = nome.trim();
    this._ordemExibicao = ordemExibicao;
  }

  /** DC-06, 2.3: cria o item (idItem ausente) ou edita o existente. */
  salvarItem(
    idItem: string | undefined,
    dados: DadosDoItem,
    admitidas: OpcaoDeCustomizacao[],
  ): ItemDeCardapio {
    if (idItem === undefined) {
      const item = ItemDeCardapio.criar(dados, admitidas);
      this.itens.push(item);
      return item;
    }
    const item = this.buscar(idItem);
    exigir(item, 'ITEM_INEXISTENTE', 'Item não encontrado nesta categoria.');
    item.alterar(dados, admitidas);
    return item;
  }

  /** O item sai desta categoria para entrar noutra (o Cardápio é quem move). */
  retirar(idItem: string): void {
    const i = this.itens.findIndex((item) => item.id === idItem);
    if (i >= 0) this.itens.splice(i, 1);
  }

  receber(item: ItemDeCardapio): void {
    this.itens.push(item);
  }

  buscar(idItem: string): ItemDeCardapio | undefined {
    return this.itens.find((i) => i.id === idItem);
  }

  visao(): VisaoDaCategoria {
    return {
      id: this.id,
      nome: this.nome,
      ordemExibicao: this.ordemExibicao,
      itens: this.itens.map((i) => i.resumo()),
    };
  }
}
