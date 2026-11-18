import type { ItemCotado } from '@comanda/contratos';
import { ErroDeDominio, exigir } from '../../../comum/dominio/erro-de-dominio';
import { mesmoTexto } from '../../../comum/dominio/data';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import { CategoriaDeCardapio, type VisaoDaCategoria } from './categoria-de-cardapio';
import type { DadosDoItem, ItemDeCardapio } from './item-de-cardapio';
import { OpcaoDeCustomizacao, type TipoDeOpcao } from './opcao-de-customizacao';

/** Como o meio a meio é cobrado. A Forneria cobra o sabor mais caro. */
export type RegraMeioAMeio = 'MaiorValor' | 'Media';

export interface VisaoDoCardapio {
  regraMeioAMeio: RegraMeioAMeio;
  categorias: VisaoDaCategoria[];
}

/** Cardápio da loja: categorias, itens e o catálogo de opções (Cataloga). */
export class Cardapio {
  private constructor(
    readonly id: string,
    readonly idTenant: string,
    private _regraMeioAMeio: RegraMeioAMeio,
    private readonly categorias: CategoriaDeCardapio[],
    private readonly opcoes: OpcaoDeCustomizacao[],
  ) {}

  /** DC-03: nasce vazio quando o tenant é provisionado. */
  static criar(idTenant: string): Cardapio {
    return new Cardapio(novoId(), idTenant, 'MaiorValor', [], []);
  }

  static reconstituir(dados: {
    id: string;
    idTenant: string;
    regraMeioAMeio: RegraMeioAMeio;
    categorias: CategoriaDeCardapio[];
    opcoes: OpcaoDeCustomizacao[];
  }): Cardapio {
    return new Cardapio(
      dados.id,
      dados.idTenant,
      dados.regraMeioAMeio,
      [...dados.categorias],
      [...dados.opcoes],
    );
  }

  get regraMeioAMeio(): RegraMeioAMeio {
    return this._regraMeioAMeio;
  }
  get todasAsCategorias(): readonly CategoriaDeCardapio[] {
    return this.categorias;
  }
  get catalogoDeOpcoes(): readonly OpcaoDeCustomizacao[] {
    return this.opcoes;
  }

  definirRegraMeioAMeio(regra: RegraMeioAMeio): void {
    this._regraMeioAMeio = regra;
  }

  /** DC-04: o que a loja e o painel mostram, categorias na ordem de exibição. */
  visao(): VisaoDoCardapio {
    return {
      regraMeioAMeio: this.regraMeioAMeio,
      categorias: [...this.categorias]
        .sort((a, b) => a.ordemExibicao - b.ordemExibicao)
        .map((c) => c.visao()),
    };
  }

  /** DC-05: cria (idCategoria ausente) ou edita uma categoria. */
  salvarCategoria(
    idCategoria: string | undefined,
    nome: string,
    ordemExibicao: number,
  ): CategoriaDeCardapio {
    const repetida = this.categorias.find(
      (c) => c.id !== idCategoria && mesmoTexto(c.nome, nome),
    );
    exigir(!repetida, 'CATEGORIA_REPETIDA', `Já existe a categoria ${nome.trim()}.`);
    if (idCategoria === undefined) {
      const categoria = CategoriaDeCardapio.criar(nome, ordemExibicao);
      this.categorias.push(categoria);
      return categoria;
    }
    const categoria = this.categoria(idCategoria);
    categoria.alterar(nome, ordemExibicao);
    return categoria;
  }

  /** Acrescenta uma opção ao catálogo (no Ciclo 1, pela carga inicial). */
  cadastrarOpcao(
    nome: string,
    tipo: TipoDeOpcao,
    preco: Quantia,
    faixa?: string,
  ): OpcaoDeCustomizacao {
    const repetida = this.opcoes.find(
      (o) =>
        o.tipo === tipo && mesmoTexto(o.nome, nome) && mesmoTexto(o.faixa ?? '', faixa ?? ''),
    );
    exigir(!repetida, 'OPCAO_REPETIDA', `Já existe a opção ${nome.trim()} (${tipo}) nesta faixa.`);
    const opcao = OpcaoDeCustomizacao.criar(nome, tipo, preco, faixa);
    this.opcoes.push(opcao);
    return opcao;
  }

  /** DC-06: cria ou edita um item, ligando as opções admitidas do catálogo. */
  salvarItem(
    idCategoria: string,
    idItem: string | undefined,
    dados: DadosDoItem,
  ): ItemDeCardapio {
    const categoria = this.categoria(idCategoria);
    const admitidas = [...new Set(dados.idsOpcoes)].map((id) => this.opcaoDoCatalogo(id));
    return categoria.salvarItem(idItem, dados, admitidas);
  }

  /** DC-07: localiza o item em qualquer categoria. */
  item(idItem: string): ItemDeCardapio {
    for (const categoria of this.categorias) {
      const item = categoria.buscar(idItem);
      if (item) return item;
    }
    throw new ErroDeDominio('ITEM_INEXISTENTE', 'Item não encontrado no cardápio.');
  }

  /**
   * DC-08: preço de uma unidade com as escolhas do cliente.
   * 1. Tamanho: o preço do tamanho substitui o preço base.
   * 2. Meio a meio: o 2º sabor entra com o preço dele no mesmo tamanho, pela regra da loja.
   * 3. Borda e extras: somam.
   */
  cotar(idItem: string, idsOpcoes: string[], idSegundoSabor?: string): ItemCotado {
    const item = this.item(idItem);
    exigir(item.disponivel, 'ITEM_INDISPONIVEL', `${item.nome} esgotou.`);

    const escolhidas = [...new Set(idsOpcoes)].map((id) => item.opcaoAdmitida(id));
    const tamanhos = escolhidas.filter((o) => o.tipo === 'Tamanho');
    exigir(tamanhos.length <= 1, 'MAIS_DE_UM_TAMANHO', 'Escolha um tamanho só.');
    const tamanho = tamanhos[0];
    if (item.tamanhos().length > 0) {
      exigir(tamanho, 'TAMANHO_OBRIGATORIO', `Escolha o tamanho de ${item.nome}.`);
    }

    let preco = tamanho ? tamanho.aplicar(item.preco) : item.preco;

    let segundoSabor: ItemDeCardapio | undefined;
    if (idSegundoSabor !== undefined) {
      exigir(item.admiteMeioAMeio, 'MEIO_A_MEIO_NAO_ADMITIDO', `${item.nome} não pode ser meio a meio.`);
      exigir(idSegundoSabor !== idItem, 'SEGUNDO_SABOR_IGUAL', 'Escolha um 2º sabor diferente.');
      segundoSabor = this.item(idSegundoSabor);
      exigir(segundoSabor.disponivel, 'ITEM_INDISPONIVEL', `${segundoSabor.nome} esgotou.`);
      exigir(
        segundoSabor.admiteMeioAMeio,
        'MEIO_A_MEIO_NAO_ADMITIDO',
        `${segundoSabor.nome} não pode ser meio a meio.`,
      );
      const precoDoSegundo = segundoSabor.precoNoTamanho(tamanho?.nome);
      preco =
        this.regraMeioAMeio === 'MaiorValor'
          ? Quantia.maior(preco, precoDoSegundo)
          : Quantia.media(preco, precoDoSegundo);
    }

    for (const opcao of escolhidas) {
      if (opcao.tipo !== 'Tamanho') preco = opcao.aplicar(preco);
    }

    const cotado: ItemCotado = {
      idItem: item.id,
      nome: item.nome,
      precoUnitarioCentavos: preco.centavos,
      opcoesAplicadas: escolhidas.map((o) => ({
        idOpcao: o.id,
        nome: o.nome,
        precoCobradoCentavos: o.precoAdicional.centavos,
      })),
    };
    if (segundoSabor) {
      cotado.idSegundoSabor = segundoSabor.id;
      cotado.nomeSegundoSabor = segundoSabor.nome;
    }
    return cotado;
  }

  private categoria(idCategoria: string): CategoriaDeCardapio {
    const categoria = this.categorias.find((c) => c.id === idCategoria);
    exigir(categoria, 'CATEGORIA_INEXISTENTE', 'Categoria não encontrada.');
    return categoria;
  }

  private opcaoDoCatalogo(idOpcao: string): OpcaoDeCustomizacao {
    const opcao = this.opcoes.find((o) => o.id === idOpcao);
    exigir(opcao, 'OPCAO_INEXISTENTE', 'Opção não encontrada no catálogo.');
    return opcao;
  }
}
