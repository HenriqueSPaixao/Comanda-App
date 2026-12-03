import { ErroDeDominio, exigir } from '../../../comum/dominio/erro-de-dominio';
import { mesmoTexto } from '../../../comum/dominio/data';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import type { OpcaoDeCustomizacao, TipoDeOpcao } from './opcao-de-customizacao';

/** O que o operador preenche na tela PN-02. */
export interface DadosDoItem {
  nome: string;
  descricao?: string;
  /** Preço do item. Ignorado quando o item admite tamanhos: aí vale o menor tamanho. */
  preco?: Quantia;
  foto?: string;
  admiteMeioAMeio: boolean;
  idsOpcoes: string[];
}

export interface ResumoDoItem {
  id: string;
  nome: string;
  descricao?: string;
  precoCentavos: number;
  foto?: string;
  disponivel: boolean;
  admiteMeioAMeio: boolean;
  opcoes: {
    id: string;
    nome: string;
    tipo: TipoDeOpcao;
    precoCentavos: number;
    /** Só no tamanho que uma promoção valendo agora baixou (RF-82). */
    precoPromocionalCentavos?: number;
  }[];
  /** Ids das etiquetas da loja marcadas no item (RF-83). */
  etiquetas: string[];
  /** Preço "a partir de" com promoção, quando uma promoção valendo agora o baixa (RF-82). */
  precoPromocionalCentavos?: number;
  /** Selos das promoções valendo agora: "Promoção", "2ª pizza −50%". */
  selosDePromocao?: string[];
  /** Nomes das promoções valendo agora para o item ("Terça da pizza"). */
  promocoes?: string[];
}

export interface EstadoDoItem {
  id: string;
  nome: string;
  descricao?: string;
  preco: Quantia;
  foto?: string;
  disponivel: boolean;
  admiteMeioAMeio: boolean;
  opcoesAdmitidas: OpcaoDeCustomizacao[];
  /** Ids das etiquetas do Cardápio marcadas no item. Quem confere que existem é o Cardápio. */
  etiquetas: string[];
  /** Quando saiu do cardápio (02/12/2026): fica guardado, fora da loja, e pode voltar. */
  tiradoEm?: Date;
}

/** Especificação de produto do cardápio (Larman §9.9). */
export class ItemDeCardapio {
  private constructor(private estado: EstadoDoItem) {}

  static criar(dados: DadosDoItem, admitidas: OpcaoDeCustomizacao[]): ItemDeCardapio {
    const item = new ItemDeCardapio({
      id: novoId(),
      nome: '',
      preco: Quantia.ZERO,
      disponivel: true,
      admiteMeioAMeio: false,
      opcoesAdmitidas: [],
      etiquetas: [],
    });
    item.alterar(dados, admitidas);
    return item;
  }

  static reconstituir(estado: EstadoDoItem): ItemDeCardapio {
    return new ItemDeCardapio({ ...estado, opcoesAdmitidas: [...estado.opcoesAdmitidas], etiquetas: [...estado.etiquetas] });
  }

  get id(): string {
    return this.estado.id;
  }
  get nome(): string {
    return this.estado.nome;
  }
  get preco(): Quantia {
    return this.estado.preco;
  }
  get disponivel(): boolean {
    return this.estado.disponivel;
  }
  get admiteMeioAMeio(): boolean {
    return this.estado.admiteMeioAMeio;
  }
  get opcoesAdmitidas(): readonly OpcaoDeCustomizacao[] {
    return this.estado.opcoesAdmitidas;
  }
  get etiquetas(): readonly string[] {
    return this.estado.etiquetas;
  }
  get tiradoEm(): Date | undefined {
    return this.estado.tiradoEm;
  }
  get foraDoCardapio(): boolean {
    return this.estado.tiradoEm !== undefined;
  }

  /** Sai do cardápio sem ser apagado: os pedidos guardam a cópia, e ele pode voltar. Tirar de novo guarda a primeira data. */
  tirar(agora: Date): void {
    this.estado.tiradoEm ??= agora;
  }

  /** Volta como estava: com o preço, as opções, as etiquetas e o esgotado. */
  voltar(): void {
    delete this.estado.tiradoEm;
  }

  /** Chamado pelo Cardápio, que já conferiu as etiquetas. */
  definirEtiquetas(idsEtiquetas: string[]): void {
    this.estado.etiquetas = [...new Set(idsEtiquetas)];
  }

  tirarEtiqueta(idEtiqueta: string): void {
    this.estado.etiquetas = this.estado.etiquetas.filter((id) => id !== idEtiqueta);
  }

  /** Cria ou edita o item (UC09 linhas 3–4). Dados inválidos não alteram nada. */
  alterar(dados: DadosDoItem, admitidas: OpcaoDeCustomizacao[]): void {
    const nome = dados.nome.trim();
    exigir(nome.length > 0, 'NOME_OBRIGATORIO', 'Informe o nome do item.');
    exigir(nome.length <= 80, 'NOME_LONGO', 'O nome do item tem no máximo 80 caracteres.');
    exigir(
      (dados.descricao ?? '').length <= 400,
      'DESCRICAO_LONGA',
      'A descrição tem no máximo 400 caracteres.',
    );

    const tamanhos = admitidas.filter((o) => o.tipo === 'Tamanho');
    const nomesDosTamanhos = tamanhos.map((t) => t.nome.toLowerCase());
    exigir(
      new Set(nomesDosTamanhos).size === nomesDosTamanhos.length,
      'TAMANHO_REPETIDO',
      'O item só pode ter um preço por tamanho: escolha tamanhos de uma faixa só.',
    );
    let preco: Quantia;
    if (tamanhos.length > 0) {
      preco = tamanhos.map((t) => t.precoAdicional).reduce((a, b) => (b.menorQue(a) ? b : a));
    } else {
      exigir(dados.preco && !dados.preco.ehZero(), 'PRECO_OBRIGATORIO', 'Informe o preço do item.');
      preco = dados.preco;
    }

    this.estado = {
      ...this.estado,
      nome,
      preco,
      admiteMeioAMeio: dados.admiteMeioAMeio,
      opcoesAdmitidas: [...admitidas],
    };
    if (dados.descricao?.trim()) this.estado.descricao = dados.descricao.trim();
    else delete this.estado.descricao;
    if (dados.foto?.trim()) this.estado.foto = dados.foto.trim();
    else delete this.estado.foto;
  }

  get foto(): string | undefined {
    return this.estado.foto;
  }

  /**
   * Foto do item: endereço https ou caminho do próprio site. O envio de fotos pelo
   * painel (PN-02) ainda não existe; por enquanto a carga inicial usa as fotos do
   * Instagram da loja guardadas no design system.
   */
  definirFoto(foto: string | undefined): void {
    const limpa = foto?.trim();
    if (!limpa) {
      delete this.estado.foto;
      return;
    }
    exigir(limpa.length <= 300, 'FOTO_LONGA', 'O endereço da foto tem no máximo 300 caracteres.');
    exigir(/^(\/|https:\/\/)/.test(limpa), 'FOTO_INVALIDA', 'A foto deve ser um endereço https ou um caminho do próprio site.');
    this.estado.foto = limpa;
  }

  /** CO-04: o item sai da vitrine sem sair do cardápio. */
  marcarEsgotado(): void {
    this.estado.disponivel = false;
  }

  marcarDisponivel(): void {
    this.estado.disponivel = true;
  }

  opcaoAdmitida(idOpcao: string): OpcaoDeCustomizacao {
    const opcao = this.estado.opcoesAdmitidas.find((o) => o.id === idOpcao);
    exigir(opcao, 'OPCAO_NAO_ADMITIDA', `A opção escolhida não vale para ${this.nome}.`);
    return opcao;
  }

  tamanhos(): OpcaoDeCustomizacao[] {
    return this.estado.opcoesAdmitidas.filter((o) => o.tipo === 'Tamanho');
  }

  /**
   * Preço do item num tamanho, procurado pelo nome ("Média"). É assim que o 2º sabor
   * do meio a meio entra com o preço da sua própria faixa.
   */
  precoNoTamanho(nomeDoTamanho: string | undefined): Quantia {
    const tamanhos = this.tamanhos();
    if (tamanhos.length === 0) return this.preco;
    if (nomeDoTamanho === undefined) {
      throw new ErroDeDominio('TAMANHO_OBRIGATORIO', `Escolha o tamanho de ${this.nome}.`);
    }
    const tamanho = tamanhos.find((t) => mesmoTexto(t.nome, nomeDoTamanho));
    exigir(tamanho, 'TAMANHO_INDISPONIVEL', `${this.nome} não tem o tamanho ${nomeDoTamanho}.`);
    return tamanho.precoAdicional;
  }

  resumo(): ResumoDoItem {
    const r: ResumoDoItem = {
      id: this.id,
      nome: this.nome,
      precoCentavos: this.preco.centavos,
      disponivel: this.disponivel,
      admiteMeioAMeio: this.admiteMeioAMeio,
      opcoes: this.estado.opcoesAdmitidas.map((o) => ({
        id: o.id,
        nome: o.nome,
        tipo: o.tipo,
        precoCentavos: o.precoAdicional.centavos,
      })),
      etiquetas: [...this.estado.etiquetas],
    };
    if (this.estado.descricao) r.descricao = this.estado.descricao;
    if (this.estado.foto) r.foto = this.estado.foto;
    return r;
  }
}
