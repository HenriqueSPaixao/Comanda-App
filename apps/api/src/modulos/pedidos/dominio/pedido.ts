import type {
  Cobranca,
  DadosDaComanda,
  FormaDePagamento,
  ItemCotado,
  ResumoParaEntrega,
  TipoDePedido,
} from '@comanda/contratos';
import { ErroDeDominio, exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import { Cliente, type DadosDoContato } from './cliente';
import { EnderecoDeEntrega, type DadosDoEndereco } from './endereco-de-entrega';
import { LinhaDeItem } from './linha-de-item';
import type { ZonaDeEntrega } from './zona-de-entrega';

export type StatusDoPedido =
  | 'EmMontagem'
  | 'AguardandoPagamento'
  | 'EmProducao'
  | 'Pronto'
  | 'SaiuParaEntrega'
  | 'Entregue'
  | 'Cancelado';

/** Ordem do ciclo de vida (glossário, Status do Pedido). */
const ORDEM: StatusDoPedido[] = [
  'EmMontagem',
  'AguardandoPagamento',
  'EmProducao',
  'Pronto',
  'SaiuParaEntrega',
  'Entregue',
];

export interface EstadoDoPedido {
  id: string;
  status: StatusDoPedido;
  criadoEm: Date;
  tipo?: TipoDePedido;
  numero?: number;
  dataNumero?: string;
  confirmadoEm?: Date;
  tempoEstimadoMin?: number;
  taxaEntrega?: Quantia;
  observacao?: string;
  forma?: FormaDePagamento;
  trocoPara?: Quantia;
  idPagamento?: string;
  linhas: LinhaDeItem[];
  cliente?: Cliente;
  endereco?: EnderecoDeEntrega;
}

/** Pedido: do carrinho (EmMontagem) à entrega. Única fonte do status do pedido. */
export class Pedido {
  private constructor(private readonly estado: EstadoDoPedido) {}

  /** DC-10: nasce em montagem; é o "carrinho" (modelo conceitual §1.2). */
  static criar(agora: Date): Pedido {
    return new Pedido({ id: novoId(), status: 'EmMontagem', criadoEm: agora, linhas: [] });
  }

  static reconstituir(estado: EstadoDoPedido): Pedido {
    return new Pedido({ ...estado, linhas: [...estado.linhas] });
  }

  get id(): string {
    return this.estado.id;
  }
  get status(): StatusDoPedido {
    return this.estado.status;
  }
  get tipo(): TipoDePedido | undefined {
    return this.estado.tipo;
  }
  get numero(): number | undefined {
    return this.estado.numero;
  }
  get forma(): FormaDePagamento | undefined {
    return this.estado.forma;
  }
  get trocoPara(): Quantia | undefined {
    return this.estado.trocoPara;
  }
  get tempoEstimadoMin(): number | undefined {
    return this.estado.tempoEstimadoMin;
  }
  get idPagamento(): string | undefined {
    return this.estado.idPagamento;
  }
  get linhas(): readonly LinhaDeItem[] {
    return this.estado.linhas;
  }
  get cliente(): Cliente | undefined {
    return this.estado.cliente;
  }
  get endereco(): EnderecoDeEntrega | undefined {
    return this.estado.endereco;
  }

  /** CO-01 / DC-11: acrescenta a linha com preço congelado. */
  adicionarLinha(cotado: ItemCotado, quantidade: number, observacao?: string): void {
    this.exigirEmMontagem();
    this.estado.linhas.push(LinhaDeItem.criar(cotado, quantidade, observacao));
  }

  /** RF-06: tira uma linha do carrinho (decisão de 16/11/2026). */
  removerLinha(idLinha: string): void {
    this.exigirEmMontagem();
    const indice = this.estado.linhas.findIndex((l) => l.id === idLinha);
    exigir(indice >= 0, 'LINHA_INEXISTENTE', 'Este item não está no carrinho.');
    this.estado.linhas.splice(indice, 1);
  }

  subtotal(): Quantia {
    return this.estado.linhas.reduce((soma, l) => soma.somar(l.subtotalLinha()), Quantia.ZERO);
  }

  /** Taxa congelada depois da confirmação; antes, a da zona do endereço. */
  taxaDeEntrega(): Quantia {
    if (this.estado.taxaEntrega) return this.estado.taxaEntrega;
    if (this.estado.tipo === 'Entrega' && this.estado.endereco) return this.estado.endereco.taxaDaZona();
    return Quantia.ZERO;
  }

  total(): Quantia {
    return this.subtotal().somar(this.taxaDeEntrega());
  }

  /**
   * DC-12: tipo, contato e endereço. Na entrega, `zona` é a zona que atende o
   * bairro; ausente quer dizer fora da área de cobertura (UC01 linha 6).
   */
  definirEntrega(
    tipo: TipoDePedido,
    contato: DadosDoContato,
    endereco?: DadosDoEndereco,
    zona?: ZonaDeEntrega,
  ): void {
    this.exigirEmMontagem();
    const cliente = Cliente.criar(contato);
    if (tipo === 'Entrega') {
      exigir(endereco, 'ENDERECO_OBRIGATORIO', 'Informe o endereço de entrega.');
      exigir(zona, 'FORA_DA_COBERTURA', 'A loja não entrega neste bairro. Que tal retirar no balcão?');
      this.estado.endereco = EnderecoDeEntrega.criar(endereco, zona);
    } else {
      delete this.estado.endereco;
    }
    this.estado.tipo = tipo;
    this.estado.cliente = cliente;
  }

  /** DC-13: a escolha fica no pedido até o Pagamento nascer na confirmação. */
  definirPagamento(forma: FormaDePagamento, trocoPara?: Quantia): void {
    this.exigirEmMontagem();
    if (forma === 'Pix') {
      exigir(!trocoPara, 'TROCO_SO_NO_DINHEIRO', 'Troco só vale para pagamento em dinheiro.');
      delete this.estado.trocoPara;
    } else if (trocoPara) {
      this.exigirTrocoSuficiente(trocoPara);
      this.estado.trocoPara = trocoPara;
    } else {
      delete this.estado.trocoPara;
    }
    this.estado.forma = forma;
  }

  /** CO-02, parte do pedido: número, tempo e taxa congelada. Chamado pela Loja. */
  confirmar(numero: number, dataNumero: string, tempoEstimadoMin: number, agora: Date): void {
    this.exigirEmMontagem();
    exigir(this.estado.numero === undefined, 'PEDIDO_JA_CONFIRMADO', 'Este pedido já foi confirmado.');
    exigir(this.estado.linhas.length > 0, 'PEDIDO_VAZIO', 'O carrinho está vazio.');
    exigir(this.estado.tipo, 'ENTREGA_NAO_DEFINIDA', 'Escolha entrega ou retirada.');
    exigir(this.estado.cliente, 'CONTATO_OBRIGATORIO', 'Informe nome e telefone.');
    exigir(this.estado.forma, 'PAGAMENTO_NAO_DEFINIDO', 'Escolha a forma de pagamento.');
    if (this.estado.tipo === 'Entrega') {
      exigir(this.estado.endereco, 'ENDERECO_OBRIGATORIO', 'Informe o endereço de entrega.');
    }
    if (this.estado.trocoPara) this.exigirTrocoSuficiente(this.estado.trocoPara);

    this.estado.taxaEntrega = this.taxaDeEntrega();
    this.estado.numero = numero;
    this.estado.dataNumero = dataNumero;
    this.estado.tempoEstimadoMin = tempoEstimadoMin;
    this.estado.confirmadoEm = agora;
  }

  /** CO-02: Pix aguarda o webhook; dinheiro vai direto à produção (sem aceite manual no Ciclo 1). */
  registrarCobranca(cobranca: Cobranca): void {
    this.exigirEmMontagem();
    exigir(this.estado.numero !== undefined, 'PEDIDO_NAO_CONFIRMADO', 'Confirme o pedido antes da cobrança.');
    this.estado.idPagamento = cobranca.idPagamento;
    this.estado.status = this.estado.forma === 'Pix' ? 'AguardandoPagamento' : 'EmProducao';
  }

  // ---- Eventos de outros módulos (DC-15). Devolvem falso se nada mudou. ----

  /** CO-03 (caminho 2a). */
  registrarPagamentoAprovado(): boolean {
    return this.transitar('AguardandoPagamento', 'EmProducao');
  }

  /** CO-05 (caminho 2b). */
  registrarPronto(): boolean {
    return this.transitar('EmProducao', 'Pronto');
  }

  /** Caminho 2c. */
  registrarSaida(): boolean {
    exigir(this.estado.tipo === 'Entrega', 'PEDIDO_DE_RETIRADA', 'Pedido de retirada não sai para entrega.');
    return this.transitar('Pronto', 'SaiuParaEntrega');
  }

  /**
   * Balcão marca que o cliente retirou o pedido (PN-03, decisões de 16 e 17/11/2026).
   * No dinheiro, o balcão informa o valor recebido e o troco, e o troco tem de fechar
   * a conta (CO-D10); a conferência é feita aqui para o evento não chegar inválido a
   * Pagamentos. Toque repetido devolve falso.
   */
  registrarRetirada(recebimento?: { valorRecebido: Quantia; troco: Quantia }): boolean {
    exigir(this.estado.tipo === 'Retirada', 'PEDIDO_DE_ENTREGA', 'Pedido de entrega fecha pela baixa do entregador.');
    if (this.estado.status === 'Entregue') return false;
    if (this.estado.forma === 'Dinheiro') {
      exigir(recebimento, 'RECEBIMENTO_OBRIGATORIO', 'Informe o valor recebido no balcão.');
      const total = this.total();
      exigir(!recebimento.valorRecebido.menorQue(total), 'VALOR_INSUFICIENTE', `Valor recebido menor que ${total.formatar()}.`);
      exigir(
        recebimento.valorRecebido.subtrair(total).igual(recebimento.troco),
        'TROCO_NAO_CONFERE',
        'O troco não confere com o valor recebido.',
      );
    } else {
      exigir(
        !recebimento || (recebimento.valorRecebido.ehZero() && recebimento.troco.ehZero()),
        'JA_PAGO_ONLINE',
        'Pedido já pago pelo app: não há valor a receber.',
      );
    }
    return this.transitar('Pronto', 'Entregue');
  }

  /** CO-06 (caminho 2d). */
  registrarEntrega(): boolean {
    return this.transitar('SaiuParaEntrega', 'Entregue');
  }

  /** Conteúdo do evento PedidoAptoParaProducao (DC-14, mensagem 7). */
  dadosDaComanda(canal = 'Site'): DadosDaComanda {
    exigir(this.estado.status === 'EmProducao', 'PEDIDO_NAO_APTO', 'O pedido ainda não está apto para produção.');
    const { numero, tipo, tempoEstimadoMin } = this.estado;
    exigir(numero !== undefined && tipo && tempoEstimadoMin, 'PEDIDO_NAO_CONFIRMADO', 'Pedido sem confirmação.');
    const dados: DadosDaComanda = {
      idPedido: this.id,
      numero,
      tipo,
      canal,
      tempoEstimadoMin,
      itens: this.estado.linhas.map((l) => ({
        qtd: l.quantidade,
        nome: l.nomeExibido,
        detalhes: [...l.opcoes.map((o) => o.nome), ...(l.observacao ? [`obs.: ${l.observacao}`] : [])],
      })),
    };
    if (this.estado.observacao) dados.observacao = this.estado.observacao;
    return dados;
  }

  /** DC-22, mensagem 1: só para pedido de entrega já pronto. */
  resumoParaEntrega(): ResumoParaEntrega {
    exigir(this.estado.status === 'Pronto', 'PEDIDO_NAO_PRONTO', 'O pedido ainda não está pronto.');
    const { tipo, numero, idPagamento, cliente, endereco, forma } = this.estado;
    exigir(tipo === 'Entrega' && endereco, 'PEDIDO_DE_RETIRADA', 'Pedido de retirada não vai para entregador.');
    exigir(numero !== undefined && idPagamento && cliente && forma, 'PEDIDO_NAO_CONFIRMADO', 'Pedido sem confirmação.');
    const resumo: ResumoParaEntrega = {
      idPedido: this.id,
      idPagamento,
      numero,
      clienteNome: cliente.nome,
      clienteTelefone: cliente.telefone.digitos,
      endereco: endereco.emTexto(),
      itens: this.estado.linhas.map((l) => `${l.quantidade}x ${l.nomeExibido}`).join(' · '),
      forma,
      valorACobrarCentavos: forma === 'Dinheiro' ? this.total().centavos : 0,
    };
    if (forma === 'Dinheiro' && this.estado.trocoPara) {
      resumo.trocoParaCentavos = this.estado.trocoPara.centavos;
    }
    return resumo;
  }

  /** Para o repositório gravar (desmaterialização, cap. 38). */
  copiaDoEstado(): EstadoDoPedido {
    return { ...this.estado, linhas: [...this.estado.linhas] };
  }

  private transitar(de: StatusDoPedido, para: StatusDoPedido): boolean {
    if (this.estado.status === de) {
      this.estado.status = para;
      return true;
    }
    if (this.estado.status === 'Cancelado') return false;
    if (this.estado.status === para) return false; // evento ou toque repetido
    if (ORDEM.indexOf(this.estado.status) > ORDEM.indexOf(para)) return false; // já passou daí
    throw new ErroDeDominio(
      'TRANSICAO_INVALIDA',
      `O pedido está ${this.estado.status} e não pode passar a ${para}.`,
    );
  }

  private exigirEmMontagem(): void {
    exigir(this.estado.status === 'EmMontagem', 'PEDIDO_FECHADO', 'Este pedido não pode mais ser alterado.');
  }

  private exigirTrocoSuficiente(trocoPara: Quantia): void {
    exigir(
      !trocoPara.menorQue(this.total()),
      'TROCO_INSUFICIENTE',
      `O troco deve ser para pelo menos ${this.total().formatar()}.`,
    );
  }
}
