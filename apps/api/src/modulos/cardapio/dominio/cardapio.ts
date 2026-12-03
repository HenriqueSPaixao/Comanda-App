import type { ComponenteDoCombo, EscolhaNoCombo, ItemCotado, OpcaoAplicada, PromocoesDoPedido } from '@comanda/contratos';
import { ErroDeDominio, exigir } from '../../../comum/dominio/erro-de-dominio';
import { type MomentoNaLoja, mesmoTexto, momentoNaLoja } from '../../../comum/dominio/data';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import { CategoriaDeCardapio, type VisaoDaCategoria } from './categoria-de-cardapio';
import { Combo, type DadosDoCombo, type EstadoDoCombo, type GrupoDoCombo } from './combo';
import { Etiqueta } from './etiqueta';
import type { DadosDoItem, ItemDeCardapio, ResumoDoItem } from './item-de-cardapio';
import { OpcaoDeCustomizacao, type TipoDeOpcao } from './opcao-de-customizacao';
import { type DadosDaPromocao, Promocao } from './promocao';

/** Como o meio a meio é cobrado. A Forneria cobra o sabor mais caro. */
export type RegraMeioAMeio = 'MaiorValor' | 'Media';

export interface VisaoDoCardapio {
  regraMeioAMeio: RegraMeioAMeio;
  /** Etiquetas da loja em ordem alfabética; os itens trazem os ids das suas. */
  etiquetas: { id: string; nome: string }[];
  categorias: VisaoDaCategoria[];
  /** Entrega grátis valendo agora (RF-82): a loja avisa no cardápio. */
  entregaGratis?: { nome: string; aPartirDeCentavos: number };
  /** Combos valendo agora e com escolha em todos os grupos (RF-81). */
  combos: VisaoDoComboNaLoja[];
}

/** Item que o cliente pode escolher num grupo do combo (LJ-02). */
export interface OpcaoDoGrupo {
  idItem: string;
  nome: string;
  acrescimoCentavos: number;
  admiteMeioAMeio: boolean;
  /** Borda e extras do item: somam ao preço do combo (regra 3). */
  opcoes: { id: string; nome: string; tipo: TipoDeOpcao; precoCentavos: number }[];
}

/** Combo como a loja mostra. */
export interface VisaoDoComboNaLoja {
  id: string;
  nome: string;
  descricao?: string;
  foto?: string;
  precoCentavos: number;
  /** Quando uma promoção de/por vale para o combo (RF-82). */
  precoPromocionalCentavos?: number;
  promocoes?: string[];
  grupos: { id: string; nome: string; quantidade: number; tamanho?: string; opcoes: OpcaoDoGrupo[] }[];
}

/** Combo como o painel lista e edita (PN-02). */
export interface VisaoDoComboNoPainel extends EstadoDoCombo {
  id: string;
  /** Vale neste momento, pelo relógio da loja. */
  valendoAgora: boolean;
  /** Grupos sem item disponível: com algum, o combo sai da loja sozinho (regra 4). */
  gruposSemEscolha: string[];
}

/** Promoção como o painel lista e edita (PN-02). */
export interface VisaoDaPromocao extends DadosDaPromocao {
  id: string;
  /** Vale neste momento, pelo relógio da loja. */
  valendoAgora: boolean;
  /** Selo que a loja mostra: "Promoção", "2ª pizza −50%", "Entrega grátis". */
  rotulo: string;
}

/** PN-01, "Fora do cardápio" (02/12/2026): o que saiu, do mais recente para o mais antigo, para voltar. */
export interface ForaDoCardapio {
  /** `itens`: quantos itens saíram junto com a categoria (os que não tinham saído um a um). */
  categorias: { id: string; nome: string; tiradaEm: string; itens: number }[];
  itens: { id: string; nome: string; idCategoria: string; categoria: string; tiradoEm: string }[];
}

/** Preço de um sabor num tamanho, com e sem as promoções de preço que valem agora. */
interface PrecoDoSabor {
  preco: Quantia;
  semPromocao: Quantia;
  aplicadas: Promocao[];
}

/** Limites para os filtros e os selos caberem na tela do celular. */
const ETIQUETAS_POR_LOJA = 20;
const ETIQUETAS_POR_ITEM = 4;
/** Mais que isso fica difícil de a loja acompanhar o que vale e quando. */
const PROMOCOES_POR_LOJA = 30;
const COMBOS_POR_LOJA = 20;

/** Cardápio da loja: categorias, itens e o catálogo de opções (Cataloga). */
export class Cardapio {
  private constructor(
    readonly id: string,
    readonly idTenant: string,
    private _regraMeioAMeio: RegraMeioAMeio,
    private readonly categorias: CategoriaDeCardapio[],
    private readonly opcoes: OpcaoDeCustomizacao[],
    private readonly etiquetas: Etiqueta[],
    private readonly promocoes: Promocao[],
    private readonly combos: Combo[],
  ) {}

  /** DC-03: nasce vazio quando o tenant é provisionado. */
  static criar(idTenant: string): Cardapio {
    return new Cardapio(novoId(), idTenant, 'MaiorValor', [], [], [], [], []);
  }

  static reconstituir(dados: {
    id: string;
    idTenant: string;
    regraMeioAMeio: RegraMeioAMeio;
    categorias: CategoriaDeCardapio[];
    opcoes: OpcaoDeCustomizacao[];
    etiquetas?: Etiqueta[];
    promocoes?: Promocao[];
    combos?: Combo[];
  }): Cardapio {
    return new Cardapio(
      dados.id,
      dados.idTenant,
      dados.regraMeioAMeio,
      [...dados.categorias],
      [...dados.opcoes],
      [...(dados.etiquetas ?? [])],
      [...(dados.promocoes ?? [])],
      [...(dados.combos ?? [])],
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
  get todasAsPromocoes(): readonly Promocao[] {
    return this.promocoes;
  }
  get todosOsCombos(): readonly Combo[] {
    return this.combos;
  }

  definirRegraMeioAMeio(regra: RegraMeioAMeio): void {
    this._regraMeioAMeio = regra;
  }

  /**
   * DC-04: o que a loja e o painel mostram, categorias na ordem de exibição, com os
   * preços das promoções que valem em `agora` (RF-82).
   */
  visao(agora: Date = new Date()): VisaoDoCardapio {
    const momento = momentoNaLoja(agora);
    const vigentes = this.vigentes(momento);
    const visao: VisaoDoCardapio = {
      regraMeioAMeio: this.regraMeioAMeio,
      etiquetas: [...this.etiquetas]
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map((e) => ({ id: e.id, nome: e.nome })),
      categorias: this.categorias
        .filter((c) => !c.foraDoCardapio)
        .sort((a, b) => a.ordemExibicao - b.ordemExibicao)
        .map((c) => ({ ...c.visao(), itens: c.itensNoCardapio.map((i) => this.resumoComPromocao(i, c.id, vigentes)) })),
      combos: this.combos
        .filter((c) => c.valeEm(momento))
        .map((c) => this.comboNaLoja(c, vigentes))
        .filter((c): c is VisaoDoComboNaLoja => c !== undefined),
    };
    const entregaGratis = this.entregaGratis(vigentes);
    if (entregaGratis) visao.entregaGratis = { nome: entregaGratis.nome, aPartirDeCentavos: entregaGratis.aPartirDe.centavos };
    return visao;
  }

  /** PN-02: as promoções da loja, em ordem alfabética, dizendo quais valem agora. */
  visaoDasPromocoes(agora: Date = new Date()): VisaoDaPromocao[] {
    const momento = momentoNaLoja(agora);
    return [...this.promocoes]
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      .map((p) => ({ id: p.id, ...p.estado(), valendoAgora: p.valeEm(momento), rotulo: p.rotulo() }));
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
    exigir(
      !repetida,
      'CATEGORIA_REPETIDA',
      repetida?.foraDoCardapio
        ? `Já existe a categoria ${nome.trim()}, fora do cardápio: volte com ela em "Fora do cardápio".`
        : `Já existe a categoria ${nome.trim()}.`,
    );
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

  /**
   * DC-06: cria ou edita um item, ligando as opções admitidas do catálogo. Editado com outra
   * categoria, o item muda de categoria e leva o id, o esgotado e as etiquetas (PN-02, 27/11/2026).
   */
  salvarItem(
    idCategoria: string,
    idItem: string | undefined,
    dados: DadosDoItem,
  ): ItemDeCardapio {
    const categoria = this.categoria(idCategoria);
    this.exigirCategoriaNoCardapio(categoria);
    const admitidas = [...new Set(dados.idsOpcoes)].map((id) => this.opcaoDoCatalogo(id));
    const origem = idItem === undefined ? undefined : this.categorias.find((c) => c.id !== categoria.id && c.buscar(idItem));
    if (!origem || idItem === undefined) return categoria.salvarItem(idItem, dados, admitidas);
    const item = origem.salvarItem(idItem, dados, admitidas); // valida antes de mover
    origem.retirar(idItem);
    categoria.receber(item);
    return item;
  }

  /**
   * 02/12/2026: o item sai do cardápio sem ser apagado. Some da loja, do lançamento manual, das
   * promoções e dos combos; os pedidos feitos guardam a cópia do nome e do preço.
   */
  tirarItem(idItem: string, agora: Date): ItemDeCardapio {
    const item = this.item(idItem);
    item.tirar(agora);
    return item;
  }

  voltarComItem(idItem: string): ItemDeCardapio {
    const { item, categoria } = this.localizar(idItem);
    this.exigirCategoriaNoCardapio(categoria);
    item.voltar();
    return item;
  }

  /** A categoria sai com os itens dela; ao voltar, voltam os que não tinham saído um a um. */
  tirarCategoria(idCategoria: string, agora: Date): CategoriaDeCardapio {
    const categoria = this.categoria(idCategoria);
    categoria.tirar(agora);
    return categoria;
  }

  voltarComCategoria(idCategoria: string): CategoriaDeCardapio {
    const categoria = this.categoria(idCategoria);
    categoria.voltar();
    return categoria;
  }

  /** PN-01: o que saiu do cardápio, para voltar. */
  foraDoCardapio(): ForaDoCardapio {
    const maisNovoPrimeiro = (a: string, b: string) => b.localeCompare(a);
    return {
      categorias: this.categorias
        .filter((c) => c.foraDoCardapio)
        .map((c) => ({ id: c.id, nome: c.nome, tiradaEm: c.tiradaEm?.toISOString() ?? '', itens: c.itensNoCardapio.length }))
        .sort((a, b) => maisNovoPrimeiro(a.tiradaEm, b.tiradaEm)),
      itens: this.categorias
        .flatMap((c) =>
          c.todosOsItens
            .filter((i) => i.foraDoCardapio)
            .map((i) => ({ id: i.id, nome: i.nome, idCategoria: c.id, categoria: c.nome, tiradoEm: i.tiradoEm?.toISOString() ?? '' })),
        )
        .sort((a, b) => maisNovoPrimeiro(a.tiradoEm, b.tiradoEm)),
    };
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
  removerEtiqueta(idEtiqueta: string): Etiqueta {
    const etiqueta = this.etiqueta(idEtiqueta);
    this.etiquetas.splice(this.etiquetas.indexOf(etiqueta), 1);
    for (const categoria of this.categorias) {
      for (const item of categoria.todosOsItens) item.tirarEtiqueta(idEtiqueta);
    }
    return etiqueta;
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

  /** RF-82: a loja cadastra a promoção; categorias, itens e tamanho têm de existir. */
  cadastrarPromocao(dados: DadosDaPromocao): Promocao {
    exigir(
      this.promocoes.length < PROMOCOES_POR_LOJA,
      'PROMOCOES_DEMAIS',
      `A loja pode ter até ${PROMOCOES_POR_LOJA} promoções. Apague as que já acabaram.`,
    );
    const promocao = Promocao.criar(dados);
    this.conferirAlvo(promocao);
    this.promocoes.push(promocao);
    return promocao;
  }

  /** Edita a promoção inteira (também serve para pausar e retomar). */
  alterarPromocao(idPromocao: string, dados: DadosDaPromocao): Promocao {
    const promocao = this.promocao(idPromocao);
    this.conferirAlvo(Promocao.criar(dados));
    promocao.alterar(dados);
    return promocao;
  }

  removerPromocao(idPromocao: string): Promocao {
    const promocao = this.promocao(idPromocao);
    this.promocoes.splice(this.promocoes.indexOf(promocao), 1);
    return promocao;
  }

  /**
   * Promoções sobre o pedido inteiro valendo em `agora` (RF-82): a 2ª pizza, com os
   * itens que contam como pizza, e a entrega grátis de menor valor mínimo.
   */
  promocoesDoPedido(agora: Date = new Date()): PromocoesDoPedido {
    const vigentes = this.vigentes(momentoNaLoja(agora));
    const resultado: PromocoesDoPedido = {
      segundaPizza: vigentes
        .filter((p) => p.tipo === 'SegundaPizza')
        .map((p) => ({
          id: p.id,
          nome: p.nome,
          acumula: p.acumula,
          idsItens: this.itensAlcancados(p).map((i) => i.id),
          forma: p.forma === 'ValorFixo' ? 'ValorFixo' : 'Percentual',
          valor: p.valor,
        })),
    };
    const entregaGratis = this.entregaGratis(vigentes);
    if (entregaGratis) {
      resultado.entregaGratis = { id: entregaGratis.id, nome: entregaGratis.nome, aPartirDeCentavos: entregaGratis.aPartirDe.centavos };
    }
    return resultado;
  }

  /** RF-81: a loja cadastra o combo; categorias, itens, tamanhos e acréscimos têm de existir. */
  cadastrarCombo(dados: DadosDoCombo): Combo {
    exigir(this.combos.length < COMBOS_POR_LOJA, 'COMBOS_DEMAIS', `A loja pode ter até ${COMBOS_POR_LOJA} combos.`);
    const combo = Combo.criar(dados);
    this.conferirCombo(combo);
    this.combos.push(combo);
    return combo;
  }

  /** Edita o combo inteiro (também serve para pausar e retomar). Pedidos já feitos não mudam. */
  alterarCombo(idCombo: string, dados: DadosDoCombo): Combo {
    const combo = this.combo(idCombo);
    this.conferirCombo(Combo.criar(dados));
    combo.alterar(dados);
    return combo;
  }

  /** Apaga o combo e tira ele das promoções de/por. */
  removerCombo(idCombo: string): Combo {
    const combo = this.combo(idCombo);
    this.combos.splice(this.combos.indexOf(combo), 1);
    for (const p of this.promocoes) p.tirarCombo(idCombo);
    return combo;
  }

  /** PN-02: os combos da loja, na ordem de cadastro, dizendo quais valem agora. */
  visaoDosCombos(agora: Date = new Date()): VisaoDoComboNoPainel[] {
    const momento = momentoNaLoja(agora);
    return this.combos.map((c) => ({
      id: c.id,
      ...c.copiaDoEstado(),
      valendoAgora: c.valeEm(momento),
      gruposSemEscolha: c.grupos.filter((g) => !this.opcoesDoGrupo(g).some((o) => o.item.disponivel)).map((g) => g.nome),
    }));
  }

  /**
   * RF-81: preço do combo com as escolhas do cliente. Preço fechado (com a promoção
   * de/por, se houver) + acréscimos dos itens escolhidos + borda e extras. No meio a
   * meio, o 2º sabor tem de estar no mesmo grupo, e o acréscimo segue a regra da loja.
   */
  cotarCombo(idCombo: string, escolhas: EscolhaNoCombo[], agora: Date = new Date()): ItemCotado {
    const combo = this.combo(idCombo);
    const momento = momentoNaLoja(agora);
    exigir(combo.valeEm(momento), 'COMBO_INDISPONIVEL', `${combo.nome} não está valendo agora.`);
    for (const e of escolhas) combo.grupo(e.idGrupo);
    const juntar = this.regraMeioAMeio === 'MaiorValor' ? Quantia.maior : Quantia.media;

    let acrescimos = Quantia.ZERO;
    let extras = Quantia.ZERO;
    const opcoesAplicadas: OpcaoAplicada[] = [];
    const componentes: ComponenteDoCombo[] = [];
    for (const grupo of combo.grupos) {
      const doGrupo = escolhas.filter((e) => e.idGrupo === grupo.id);
      exigir(
        doGrupo.length === grupo.quantidade,
        'ESCOLHAS_INCOMPLETAS',
        `Escolha ${grupo.quantidade === 1 ? 'o item' : `${grupo.quantidade} itens`} em ${grupo.nome}.`,
      );
      const permitidos = this.opcoesDoGrupo(grupo, true);
      const permitido = (idItem: string) => {
        const achado = permitidos.find((o) => o.item.id === idItem);
        exigir(achado, 'ITEM_FORA_DO_COMBO', `Este item não faz parte de ${grupo.nome}.`);
        this.exigirNoCardapio(achado.item, achado.categoria);
        exigir(achado.item.disponivel, 'ITEM_INDISPONIVEL', `${achado.item.nome} esgotou.`);
        return achado.item;
      };

      for (const e of doGrupo) {
        const item = permitido(e.idItem);
        let acrescimo = combo.acrescimo(grupo, item.id);
        let nome = item.nome;
        if (e.idSegundoSabor !== undefined) {
          exigir(item.admiteMeioAMeio, 'MEIO_A_MEIO_NAO_ADMITIDO', `${item.nome} não pode ser meio a meio.`);
          exigir(e.idSegundoSabor !== item.id, 'SEGUNDO_SABOR_IGUAL', 'Escolha um 2º sabor diferente.');
          const segundo = permitido(e.idSegundoSabor);
          exigir(segundo.admiteMeioAMeio, 'MEIO_A_MEIO_NAO_ADMITIDO', `${segundo.nome} não pode ser meio a meio.`);
          acrescimo = juntar(acrescimo, combo.acrescimo(grupo, segundo.id));
          nome = `${item.nome} / ${segundo.nome}`;
        }
        const escolhidas = [...new Set(e.idsOpcoes)].map((id) => item.opcaoAdmitida(id));
        exigir(
          escolhidas.every((o) => o.tipo !== 'Tamanho'),
          'TAMANHO_DO_COMBO',
          `O tamanho já vem do ${combo.nome}.`,
        );
        for (const o of escolhidas) {
          extras = extras.somar(o.precoAdicional);
          opcoesAplicadas.push({ idOpcao: o.id, nome: o.nome, precoCobradoCentavos: o.precoAdicional.centavos });
        }
        acrescimos = acrescimos.somar(acrescimo);
        componentes.push({
          nome: grupo.tamanho ? `${nome} (${grupo.tamanho})` : nome,
          detalhes: escolhidas.map((o) => o.nome),
        });
      }
    }

    const { preco, semPromocao, aplicadas } = this.precoDoCombo(combo, this.vigentes(momento));
    const base = preco.somar(acrescimos);
    const cotado: ItemCotado = {
      idItem: combo.id,
      nome: combo.nome,
      precoUnitarioCentavos: base.somar(extras).centavos,
      precoBaseCentavos: base.centavos,
      opcoesAplicadas,
      componentes,
    };
    if (preco.menorQue(semPromocao)) {
      cotado.precoSemPromocaoCentavos = semPromocao.somar(acrescimos).somar(extras).centavos;
      cotado.promocoes = aplicadas.map((p) => ({ id: p.id, nome: p.nome, acumula: p.acumula }));
    }
    return cotado;
  }

  /** DC-07: localiza o item em qualquer categoria. */
  item(idItem: string): ItemDeCardapio {
    return this.localizar(idItem).item;
  }

  /**
   * DC-08: preço de uma unidade com as escolhas do cliente.
   * 1. Tamanho: o preço do tamanho substitui o preço base.
   * 2. Meio a meio: o 2º sabor entra com o preço dele no mesmo tamanho, pela regra da loja.
   * 3. Borda e extras: somam.
   */
  cotar(idItem: string, idsOpcoes: string[], idSegundoSabor?: string, agora: Date = new Date()): ItemCotado {
    const { item, categoria } = this.localizar(idItem);
    this.exigirNoCardapio(item, categoria);
    exigir(item.disponivel, 'ITEM_INDISPONIVEL', `${item.nome} esgotou.`);
    const vigentes = this.vigentes(momentoNaLoja(agora));

    const escolhidas = [...new Set(idsOpcoes)].map((id) => item.opcaoAdmitida(id));
    const tamanhos = escolhidas.filter((o) => o.tipo === 'Tamanho');
    exigir(tamanhos.length <= 1, 'MAIS_DE_UM_TAMANHO', 'Escolha um tamanho só.');
    const tamanho = tamanhos[0];
    if (item.tamanhos().length > 0) {
      exigir(tamanho, 'TAMANHO_OBRIGATORIO', `Escolha o tamanho de ${item.nome}.`);
    }

    // Promoções de preço valem por sabor, antes do meio a meio, da borda e dos extras.
    const primeiro = this.precoDoSabor(item, categoria.id, tamanho?.nome, vigentes);
    let { preco, semPromocao } = primeiro;
    let aplicadas = primeiro.aplicadas;

    let segundoSabor: ItemDeCardapio | undefined;
    if (idSegundoSabor !== undefined) {
      exigir(item.admiteMeioAMeio, 'MEIO_A_MEIO_NAO_ADMITIDO', `${item.nome} não pode ser meio a meio.`);
      exigir(idSegundoSabor !== idItem, 'SEGUNDO_SABOR_IGUAL', 'Escolha um 2º sabor diferente.');
      const outro = this.localizar(idSegundoSabor);
      segundoSabor = outro.item;
      this.exigirNoCardapio(segundoSabor, outro.categoria);
      exigir(segundoSabor.disponivel, 'ITEM_INDISPONIVEL', `${segundoSabor.nome} esgotou.`);
      exigir(
        segundoSabor.admiteMeioAMeio,
        'MEIO_A_MEIO_NAO_ADMITIDO',
        `${segundoSabor.nome} não pode ser meio a meio.`,
      );
      const segundo = this.precoDoSabor(segundoSabor, outro.categoria.id, tamanho?.nome, vigentes);
      const juntar = this.regraMeioAMeio === 'MaiorValor' ? Quantia.maior : Quantia.media;
      preco = juntar(preco, segundo.preco);
      semPromocao = juntar(semPromocao, segundo.semPromocao);
      aplicadas = [...aplicadas, ...segundo.aplicadas.filter((p) => !aplicadas.includes(p))];
    }

    const base = preco;
    for (const opcao of escolhidas) {
      if (opcao.tipo !== 'Tamanho') {
        preco = opcao.aplicar(preco);
        semPromocao = opcao.aplicar(semPromocao);
      }
    }

    const cotado: ItemCotado = {
      idItem: item.id,
      nome: item.nome,
      precoUnitarioCentavos: preco.centavos,
      precoBaseCentavos: base.centavos,
      opcoesAplicadas: escolhidas.map((o) => ({
        idOpcao: o.id,
        nome: o.nome,
        precoCobradoCentavos: o.precoAdicional.centavos,
      })),
    };
    if (preco.menorQue(semPromocao)) {
      cotado.precoSemPromocaoCentavos = semPromocao.centavos;
      cotado.promocoes = aplicadas.map((p) => ({ id: p.id, nome: p.nome, acumula: p.acumula }));
    }
    if (segundoSabor) {
      cotado.idSegundoSabor = segundoSabor.id;
      cotado.nomeSegundoSabor = segundoSabor.nome;
    }
    return cotado;
  }

  private vigentes(momento: MomentoNaLoja): Promocao[] {
    return this.promocoes.filter((p) => p.valeEm(momento));
  }

  /**
   * Preço de um sabor num tamanho com as promoções de preço que valem (SRS §3.2.1.5, regra 3):
   * das que não acumulam, vale a de menor preço; as marcadas "acumula" se aplicam por cima,
   * primeiro as de preço fixo, depois as percentuais.
   */
  private precoDoSabor(
    item: ItemDeCardapio,
    idCategoria: string,
    nomeDoTamanho: string | undefined,
    vigentes: readonly Promocao[],
  ): PrecoDoSabor {
    const semPromocao = item.precoNoTamanho(nomeDoTamanho);
    const candidatas = vigentes.filter((p) => p.tipo === 'Preco' && p.alcanca(item.id, idCategoria));
    return { semPromocao, ...this.aplicarPromocoes(semPromocao, candidatas, nomeDoTamanho) };
  }

  /** De/por num combo (RF-82), com a mesma regra de acúmulo. */
  private precoDoCombo(combo: Combo, vigentes: readonly Promocao[]): PrecoDoSabor {
    const semPromocao = combo.preco;
    const candidatas = vigentes.filter((p) => p.alcancaCombo(combo.id));
    return { semPromocao, ...this.aplicarPromocoes(semPromocao, candidatas, undefined) };
  }

  private aplicarPromocoes(
    semPromocao: Quantia,
    candidatas: readonly Promocao[],
    nomeDoTamanho: string | undefined,
  ): { preco: Quantia; aplicadas: Promocao[] } {
    let preco = semPromocao;
    let aplicadas: Promocao[] = [];
    for (const p of candidatas.filter((c) => !c.acumula)) {
      const novo = p.precoCom(semPromocao, nomeDoTamanho);
      if (novo && novo.menorQue(preco)) {
        preco = novo;
        aplicadas = [p];
      }
    }
    const acumulaveis = candidatas
      .filter((c) => c.acumula)
      .sort((a, b) => (a.forma === b.forma ? 0 : a.forma === 'PrecoFixo' ? -1 : 1));
    for (const p of acumulaveis) {
      const novo = p.precoCom(preco, nomeDoTamanho);
      if (novo) {
        preco = novo;
        aplicadas.push(p);
      }
    }
    return { preco, aplicadas };
  }

  /** O combo como a loja mostra; indefinido quando algum grupo ficou sem item disponível (regra 4). */
  private comboNaLoja(combo: Combo, vigentes: readonly Promocao[]): VisaoDoComboNaLoja | undefined {
    const grupos = combo.grupos.map((g) => ({
      id: g.id,
      nome: g.nome,
      quantidade: g.quantidade,
      ...(g.tamanho ? { tamanho: g.tamanho } : {}),
      opcoes: this.opcoesDoGrupo(g)
        .filter((o) => o.item.disponivel)
        .map(({ item }) => ({
          idItem: item.id,
          nome: item.nome,
          acrescimoCentavos: combo.acrescimo(g, item.id).centavos,
          admiteMeioAMeio: item.admiteMeioAMeio,
          opcoes: item.opcoesAdmitidas
            .filter((o) => o.tipo !== 'Tamanho')
            .map((o) => ({ id: o.id, nome: o.nome, tipo: o.tipo, precoCentavos: o.precoAdicional.centavos })),
        })),
    }));
    if (grupos.some((g) => g.opcoes.length === 0)) return undefined;
    const estado = combo.copiaDoEstado();
    const visao: VisaoDoComboNaLoja = { id: combo.id, nome: combo.nome, precoCentavos: combo.preco.centavos, grupos };
    if (estado.descricao) visao.descricao = estado.descricao;
    if (estado.foto) visao.foto = estado.foto;
    const { preco, aplicadas } = this.precoDoCombo(combo, vigentes);
    if (preco.menorQue(combo.preco)) {
      visao.precoPromocionalCentavos = preco.centavos;
      visao.promocoes = aplicadas.map((p) => p.nome);
    }
    return visao;
  }

  /**
   * Itens que o cliente pode escolher no grupo: das categorias e da lista, no tamanho do grupo.
   * `comOsDeFora`: também os que saíram do cardápio (para conferir o combo salvo e dizer que saiu).
   */
  private opcoesDoGrupo(grupo: GrupoDoCombo, comOsDeFora = false): { item: ItemDeCardapio; categoria: CategoriaDeCardapio }[] {
    const tamanho = grupo.tamanho;
    return this.categorias.flatMap((categoria) =>
      categoria.todosOsItens
        .filter((item) => comOsDeFora || this.noCardapio(item, categoria))
        .filter((item) => grupo.idsCategorias.includes(categoria.id) || grupo.idsItens.includes(item.id))
        .filter((item) => !tamanho || item.tamanhos().some((t) => mesmoTexto(t.nome, tamanho)))
        .map((item) => ({ item, categoria })),
    );
  }

  /** Categorias e itens existem; grupo com pizza tem tamanho; acréscimo só em item do grupo. */
  private conferirCombo(combo: Combo): void {
    for (const grupo of combo.grupos) {
      for (const id of grupo.idsCategorias) this.categoria(id);
      for (const id of grupo.idsItens) this.item(id);
      // O que saiu do cardápio continua no combo guardado: salvar de novo não é recusado (02/12/2026).
      const opcoes = this.opcoesDoGrupo(grupo, true);
      if (grupo.tamanho) {
        exigir(opcoes.length > 0, 'TAMANHO_INEXISTENTE', `Nenhum item de ${grupo.nome} tem o tamanho ${grupo.tamanho}.`);
      } else {
        exigir(
          opcoes.every((o) => o.item.tamanhos().length === 0),
          'TAMANHO_OBRIGATORIO',
          `${grupo.nome} tem pizzas com tamanhos: escolha o tamanho do grupo.`,
        );
      }
      for (const a of grupo.acrescimos) {
        exigir(
          opcoes.some((o) => o.item.id === a.idItem),
          'ACRESCIMO_FORA_DO_GRUPO',
          `O acréscimo vale só para itens de ${grupo.nome}.`,
        );
      }
    }
  }

  private combo(idCombo: string): Combo {
    const combo = this.combos.find((c) => c.id === idCombo);
    exigir(combo, 'COMBO_INEXISTENTE', 'Combo não encontrado.');
    return combo;
  }

  /** O item como a loja mostra, com o preço das promoções que valem agora. */
  private resumoComPromocao(item: ItemDeCardapio, idCategoria: string, vigentes: readonly Promocao[]): ResumoDoItem {
    const resumo = item.resumo();
    const nomes = new Set<string>();
    const selos = new Set<string>();

    const tamanhos = item.tamanhos();
    const precos = (tamanhos.length > 0 ? tamanhos.map((t) => t.nome) : [undefined]).map((nome) => {
      const doSabor = this.precoDoSabor(item, idCategoria, nome, vigentes);
      if (doSabor.preco.menorQue(doSabor.semPromocao)) {
        for (const p of doSabor.aplicadas) nomes.add(p.nome);
        selos.add('Promoção');
      }
      return { nome, ...doSabor };
    });
    for (const opcao of resumo.opcoes) {
      const doTamanho = precos.find((p) => opcao.tipo === 'Tamanho' && p.nome === opcao.nome);
      if (doTamanho && doTamanho.preco.menorQue(doTamanho.semPromocao)) opcao.precoPromocionalCentavos = doTamanho.preco.centavos;
    }
    const menor = Math.min(...precos.map((p) => p.preco.centavos));
    if (menor < resumo.precoCentavos) resumo.precoPromocionalCentavos = menor;

    for (const p of vigentes) {
      if (p.tipo === 'SegundaPizza' && p.alcanca(item.id, idCategoria)) {
        nomes.add(p.nome);
        selos.add(p.rotulo());
      }
    }
    if (selos.size > 0) resumo.selosDePromocao = [...selos];
    if (nomes.size > 0) resumo.promocoes = [...nomes];
    return resumo;
  }

  /** Das entregas grátis valendo, a de menor valor mínimo. */
  private entregaGratis(vigentes: readonly Promocao[]): Promocao | undefined {
    return vigentes
      .filter((p) => p.tipo === 'EntregaGratis')
      .reduce<Promocao | undefined>((menor, p) => (!menor || p.aPartirDe.menorQue(menor.aPartirDe) ? p : menor), undefined);
  }

  /** Itens que a promoção alcança: os da lista e os das categorias escolhidas (`comOsDeFora`: também os que saíram). */
  private itensAlcancados(promocao: Promocao, comOsDeFora = false): ItemDeCardapio[] {
    return this.categorias.flatMap((c) =>
      c.todosOsItens.filter((i) => (comOsDeFora || this.noCardapio(i, c)) && promocao.alcanca(i.id, c.id)),
    );
  }

  private noCardapio(item: ItemDeCardapio, categoria: CategoriaDeCardapio): boolean {
    return !item.foraDoCardapio && !categoria.foraDoCardapio;
  }

  /** O pedido com item que saiu do cardápio (a sacola guardada no celular do cliente) é recusado. */
  private exigirNoCardapio(item: ItemDeCardapio, categoria: CategoriaDeCardapio): void {
    exigir(this.noCardapio(item, categoria), 'ITEM_FORA_DO_CARDAPIO', `${item.nome} saiu do cardápio.`);
  }

  private exigirCategoriaNoCardapio(categoria: CategoriaDeCardapio): void {
    exigir(
      !categoria.foraDoCardapio,
      'CATEGORIA_FORA_DO_CARDAPIO',
      `A categoria ${categoria.nome} está fora do cardápio. Volte com ela antes.`,
    );
  }

  /** Categorias, itens e tamanho da promoção existem no cardápio. */
  private conferirAlvo(promocao: Promocao): void {
    for (const id of promocao.idsCategorias) this.categoria(id);
    for (const id of promocao.idsItens) this.item(id);
    for (const id of promocao.idsCombos) this.combo(id);
    exigir(
      !(promocao.tamanho && promocao.idsCombos.length > 0),
      'TAMANHO_EM_COMBO',
      'Promoção com tamanho não vale para combo: o tamanho já vem do combo.',
    );
    if (promocao.tipo !== 'Preco') return;
    // O que saiu do cardápio continua na promoção guardada: salvar de novo não é recusado (02/12/2026).
    const itens = this.itensAlcancados(promocao, true);
    const tamanho = promocao.tamanho;
    if (tamanho) {
      exigir(
        itens.some((i) => i.tamanhos().some((t) => mesmoTexto(t.nome, tamanho))),
        'TAMANHO_INEXISTENTE',
        `Nenhum item da promoção tem o tamanho ${tamanho}.`,
      );
    } else if (promocao.forma === 'PrecoFixo') {
      exigir(
        itens.every((i) => i.tamanhos().length === 0),
        'TAMANHO_OBRIGATORIO',
        'Com preço fixo, escolha o tamanho: as pizzas têm um preço para cada tamanho.',
      );
    }
  }

  private localizar(idItem: string): { item: ItemDeCardapio; categoria: CategoriaDeCardapio } {
    for (const categoria of this.categorias) {
      const item = categoria.buscar(idItem);
      if (item) return { item, categoria };
    }
    throw new ErroDeDominio('ITEM_INEXISTENTE', 'Item não encontrado no cardápio.');
  }

  private promocao(idPromocao: string): Promocao {
    const promocao = this.promocoes.find((p) => p.id === idPromocao);
    exigir(promocao, 'PROMOCAO_INEXISTENTE', 'Promoção não encontrada.');
    return promocao;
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
