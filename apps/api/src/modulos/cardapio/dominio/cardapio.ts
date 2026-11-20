import type { ItemCotado } from '@comanda/contratos';
import { ErroDeDominio, exigir } from '../../../comum/dominio/erro-de-dominio';
import { mesmoTexto } from '../../../comum/dominio/data';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import { CategoriaDeCardapio, type VisaoDaCategoria } from './categoria-de-cardapio';
import { Etiqueta } from './etiqueta';
import type { DadosDoItem, ItemDeCardapio } from './item-de-cardapio';
import { OpcaoDeCustomizacao, type TipoDeOpcao } from './opcao-de-customizacao';

/** Como o meio a meio é cobrado. A Forneria cobra o sabor mais caro. */
export type RegraMeioAMeio = 'MaiorValor' | 'Media';

export interface VisaoDoCardapio {
  regraMeioAMeio: RegraMeioAMeio;
  /** Etiquetas da loja em ordem alfabética; os itens trazem os ids das suas. */
  etiquetas: { id: string; nome: string }[];
  categorias: VisaoDaCategoria[];
}

/** Limites para os filtros e os selos caberem na tela do celular. */
const ETIQUETAS_POR_LOJA = 20;
const ETIQUETAS_POR_ITEM = 4;

/** Cardápio da loja: categorias, itens e o catálogo de opções (Cataloga). */
export class Cardapio {
  private constructor(
    readonly id: string,
    readonly idTenant: string,
    private _regraMeioAMeio: RegraMeioAMeio,
    private readonly categorias: CategoriaDeCardapio[],
    private readonly opcoes: OpcaoDeCustomizacao[],
    private readonly etiquetas: Etiqueta[],
  ) {}

  /** DC-03: nasce vazio quando o tenant é provisionado. */
  static criar(idTenant: string): Cardapio {
    return new Cardapio(novoId(), idTenant, 'MaiorValor', [], [], []);
  }

  static reconstituir(dados: {
    id: string;
    idTenant: string;
    regraMeioAMeio: RegraMeioAMeio;
    categorias: CategoriaDeCardapio[];
    opcoes: OpcaoDeCustomizacao[];
    etiquetas?: Etiqueta[];
  }): Cardapio {
    return new Cardapio(
      dados.id,
      dados.idTenant,
      dados.regraMeioAMeio,
      [...dados.categorias],
      [...dados.opcoes],
      [...(dados.etiquetas ?? [])],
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
  get todasAsEtiquetas(): readonly Etiqueta[] {
    return this.etiquetas;
  }

  definirRegraMeioAMeio(regra: RegraMeioAMeio): void {
    this._regraMeioAMeio = regra;
  }

  /** DC-04: o que a loja e o painel mostram, categorias na ordem de exibição. */
  visao(): VisaoDoCardapio {
    return {
      regraMeioAMeio: this.regraMeioAMeio,
      etiquetas: [...this.etiquetas]
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map((e) => ({ id: e.id, nome: e.nome })),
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

  /** RF-83: a loja cria a etiqueta; o nome não se repete (sem diferenciar acento nem maiúscula). */
  cadastrarEtiqueta(nome: string): Etiqueta {
    exigir(
      this.etiquetas.length < ETIQUETAS_POR_LOJA,
      'ETIQUETAS_DEMAIS',
      `A loja pode ter até ${ETIQUETAS_POR_LOJA} etiquetas. Remova uma que não usa mais.`,
    );
    const etiqueta = Etiqueta.criar(nome);
    this.exigirNomeLivre(etiqueta.nome);
    this.etiquetas.push(etiqueta);
    return etiqueta;
  }

  renomearEtiqueta(idEtiqueta: string, nome: string): Etiqueta {
    const etiqueta = this.etiqueta(idEtiqueta);
    this.exigirNomeLivre(nome, idEtiqueta);
    etiqueta.renomear(nome);
    return etiqueta;
  }

  /** Remove a etiqueta da loja e de todos os itens marcados com ela. */
  removerEtiqueta(idEtiqueta: string): void {
    const etiqueta = this.etiqueta(idEtiqueta);
    this.etiquetas.splice(this.etiquetas.indexOf(etiqueta), 1);
    for (const categoria of this.categorias) {
      for (const item of categoria.todosOsItens) item.tirarEtiqueta(idEtiqueta);
    }
  }

  /** Marca no item exatamente estas etiquetas (lista vazia tira todas). */
  marcarEtiquetas(idItem: string, idsEtiquetas: string[]): ItemDeCardapio {
    const item = this.item(idItem);
    const ids = [...new Set(idsEtiquetas)];
    exigir(
      ids.length <= ETIQUETAS_POR_ITEM,
      'ETIQUETAS_DEMAIS_NO_ITEM',
      `Um item pode ter até ${ETIQUETAS_POR_ITEM} etiquetas.`,
    );
    for (const id of ids) this.etiqueta(id);
    item.definirEtiquetas(ids);
    return item;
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

  private etiqueta(idEtiqueta: string): Etiqueta {
    const etiqueta = this.etiquetas.find((e) => e.id === idEtiqueta);
    exigir(etiqueta, 'ETIQUETA_INEXISTENTE', 'Etiqueta não encontrada.');
    return etiqueta;
  }

  private exigirNomeLivre(nome: string, idDaPropria?: string): void {
    const repetida = this.etiquetas.find((e) => e.id !== idDaPropria && mesmoTexto(e.nome, nome));
    exigir(!repetida, 'ETIQUETA_REPETIDA', `Já existe a etiqueta ${nome.trim()}.`);
  }

  private opcaoDoCatalogo(idOpcao: string): OpcaoDeCustomizacao {
    const opcao = this.opcoes.find((o) => o.id === idOpcao);
    exigir(opcao, 'OPCAO_INEXISTENTE', 'Opção não encontrada no catálogo.');
    return opcao;
  }
}
