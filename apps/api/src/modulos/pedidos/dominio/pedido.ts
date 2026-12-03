import type { Cobranca, DadosDaComanda, DevolucaoDoPagamento, FormaDePagamento, ItemCotado, PromocoesDoPedido, ResumoParaEntrega, TipoDePedido } from '@comanda/contratos';
import { ErroDeDominio, exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import type { PontoDeEntrega } from '../../../comum/dominio/ponto-de-entrega';
import { Quantia } from '../../../comum/dominio/quantia';
import { Cliente, type DadosDoContato } from './cliente';
import { EnderecoDeEntrega, type DadosDoEndereco } from './endereco-de-entrega';
import { LinhaDeItem } from './linha-de-item';
import { type DescontoDoPedido, type ResultadoDasPromocoes, calcularPromocoes } from './promocoes-do-pedido';
import type { ZonaDeEntrega } from './zona-de-entrega';

export type StatusDoPedido =
  | 'EmMontagem'
  | 'AguardandoPagamento'
  | 'EmProducao'
  | 'Pronto'
  | 'SaiuParaEntrega'
  | 'Entregue'
  | 'Cancelado';

/** Cartão na entrega (RF-84): o entregador ou o balcão passa na maquininha. */
export type ModalidadeDoCartao = 'Credito' | 'Debito';

/** Por onde o pedido chegou (RF-69). A loja online é 'Site'; os outros o painel marca. */
export type CanalDoPedido = 'Site' | 'Balcão' | 'Telefone' | 'WhatsApp';
export const CANAIS_DO_PEDIDO: readonly CanalDoPedido[] = ['Site', 'Balcão', 'Telefone', 'WhatsApp'];

const PIX_MANUAL_SO_NO_BALCAO = 'O Pix já pago na chave da loja vale só no lançamento pelo balcão.';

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
  /** Promoções do pedido inteiro, renovadas a cada mudança na montagem e congeladas na confirmação. */
  promocoes?: PromocoesDoPedido;
  /** Ausente = 'Site'. */
  canal?: CanalDoPedido;
  modalidadeDoCartao?: ModalidadeDoCartao;
  /** O balcão lançou com a loja fechada, depois de confirmar o aviso (UC06, 25/11/2026). */
  foraDoHorario?: boolean;
  /** A última entrega voltou sem sucesso: o pedido está de novo na fila, com o motivo. */
  entregaNaoFeita?: EntregaNaoFeita;
  /** Por que e quando o pedido foi cancelado sozinho (o UC08, com o cancelamento à mão, é do Ciclo 2). */
  cancelamento?: Cancelamento;
  /** O Pix entrou com outro valor: o pedido espera o gestor conferir (decisão de 26/11/2026). */
  pixDivergente?: PixDivergente;
  /** RF-72: quando a loja mudou o tempo prometido ao cliente. */
  tempoAlteradoEm?: Date;
}

export type MotivoDoCancelamento = 'PixExpirado' | 'PelaLoja';

/** A pessoa do painel que cancelou (UC08). */
export interface QuemCancelou {
  id: string;
  nome: string;
}

export interface Cancelamento {
  motivo: MotivoDoCancelamento;
  em: Date;
  /** Cancelado pela loja: o motivo que a pessoa escreveu, quem foi e o que fazer com o dinheiro. */
  texto?: string;
  quem?: QuemCancelou;
  devolucao?: DevolucaoDoPagamento;
  /** O que foi combinado com o cliente, quando a loja compensa em vez de devolver. */
  compensacao?: string;
}

export interface PedidoDeCancelamento {
  motivo: string;
  quem: QuemCancelou;
  devolucao?: DevolucaoDoPagamento;
  compensacao?: string;
}

export interface PixDivergente {
  valorPago: Quantia;
  em: Date;
}

/** "Não consegui entregar" (UC17, decisão de 25/11/2026). */
export interface EntregaNaoFeita {
  idEntrega: string;
  motivo: string;
  em: Date;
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
  /** O dia da numeração (AAAA-MM-DD): o dia da venda, no fechamento. */
  get dataNumero(): string | undefined {
    return this.estado.dataNumero;
  }
  get canal(): CanalDoPedido {
    return this.estado.canal ?? 'Site';
  }
  get confirmadoEm(): Date | undefined {
    return this.estado.confirmadoEm;
  }
  get modalidadeDoCartao(): ModalidadeDoCartao | undefined {
    return this.estado.modalidadeDoCartao;
  }
  get lancadoForaDoHorario(): boolean {
    return this.estado.foraDoHorario ?? false;
  }
  get tempoAlteradoEm(): Date | undefined {
    return this.estado.tempoAlteradoEm;
  }
  get cancelamento(): Cancelamento | undefined {
    return this.estado.cancelamento;
  }
  /** UC08: a loja cancela até o pedido sair para entrega (ou o cliente retirar). */
  get cancelavel(): boolean {
    const { status } = this.estado;
    return status === 'AguardandoPagamento' || status === 'EmProducao' || status === 'Pronto';
  }
  get pixDivergente(): PixDivergente | undefined {
    return this.estado.pixDivergente;
  }
  get entregaNaoFeita(): EntregaNaoFeita | undefined {
    return this.estado.entregaNaoFeita;
  }

  /** O painel marca o pedido que veio do balcão, do telefone ou da conversa no WhatsApp. */
  definirCanal(canal: CanalDoPedido): void {
    this.exigirEmMontagem();
    exigir(CANAIS_DO_PEDIDO.includes(canal), 'CANAL_INVALIDO', 'Canal de origem inválido.');
    exigir(!(canal === 'Site' && this.estado.forma === 'PixManual'), 'PIX_MANUAL_SO_NO_BALCAO', PIX_MANUAL_SO_NO_BALCAO);
    this.estado.canal = canal;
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

  /**
   * RF-82: o Cardápio diz quais promoções do pedido inteiro valem agora (2ª pizza e
   * entrega grátis). O pedido guarda a cópia; depois da confirmação ela não muda mais.
   */
  atualizarPromocoes(promocoes: PromocoesDoPedido): void {
    this.exigirEmMontagem();
    exigir(this.estado.numero === undefined, 'PEDIDO_JA_CONFIRMADO', 'Este pedido já foi confirmado.');
    this.estado.promocoes = structuredClone(promocoes);
  }

  /** Soma das linhas, antes dos descontos do pedido inteiro. */
  subtotal(): Quantia {
    const { semPromocao } = this.promocoes();
    return this.estado.linhas.reduce((soma, l) => soma.somar(l.subtotalLinha(!semPromocao.has(l.id))), Quantia.ZERO);
  }

  /** Descontos sobre o pedido inteiro (2ª pizza). */
  descontos(): DescontoDoPedido[] {
    return this.promocoes().descontos;
  }

  /** O que o cliente paga pelos itens: subtotal menos os descontos. Base do pedido mínimo. */
  valorDosItens(): Quantia {
    return this.descontos().reduce((valor, d) => valor.subtrair(d.valor), this.subtotal());
  }

  /** A linha ficou com o preço promocional do item (falso quando a 2ª pizza valeu mais). */
  usaPromocaoNaLinha(idLinha: string): boolean {
    const linha = this.estado.linhas.find((l) => l.id === idLinha);
    return Boolean(linha?.temPromocao) && !this.promocoes().semPromocao.has(idLinha);
  }

  /** Entrega grátis valendo para este pedido, alcançada ou não. */
  get entregaGratis(): PromocoesDoPedido['entregaGratis'] {
    return this.estado.promocoes?.entregaGratis;
  }

  /** Taxa da zona do endereço, sem a entrega grátis. */
  taxaDaZona(): Quantia {
    if (this.estado.tipo === 'Entrega' && this.estado.endereco) return this.estado.endereco.taxaDaZona();
    return Quantia.ZERO;
  }

  /** A entrega grátis zerou a taxa deste pedido. */
  ganhouEntregaGratis(): boolean {
    const regra = this.estado.promocoes?.entregaGratis;
    return (
      regra !== undefined &&
      !this.taxaDaZona().ehZero() &&
      !this.valorDosItens().menorQue(Quantia.deCentavos(regra.aPartirDeCentavos))
    );
  }

  /** Taxa congelada depois da confirmação; antes, a da zona do endereço, ou zero com a entrega grátis. */
  taxaDeEntrega(): Quantia {
    if (this.estado.taxaEntrega) return this.estado.taxaEntrega;
    return this.ganhouEntregaGratis() ? Quantia.ZERO : this.taxaDaZona();
  }

  total(): Quantia {
    return this.valorDosItens().somar(this.taxaDeEntrega());
  }

  /** Quanto o cliente economizou com as promoções (a sacola mostra). */
  economia(): Quantia {
    let economia = this.descontos().reduce((soma, d) => soma.somar(d.valor), Quantia.ZERO);
    for (const l of this.estado.linhas) {
      if (this.usaPromocaoNaLinha(l.id)) economia = economia.somar(l.subtotalLinha(false).subtrair(l.subtotalLinha()));
    }
    if (this.taxaDeEntrega().ehZero() && this.ganhouEntregaGratis()) economia = economia.somar(this.taxaDaZona());
    return economia;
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
    ponto?: PontoDeEntrega,
  ): void {
    this.exigirEmMontagem();
    const cliente = Cliente.criar(contato);
    if (tipo === 'Entrega') {
      exigir(endereco, 'ENDERECO_OBRIGATORIO', 'Informe o endereço de entrega.');
      exigir(zona, 'FORA_DA_COBERTURA', 'A loja não entrega neste bairro. Que tal retirar no balcão?');
      this.estado.endereco = EnderecoDeEntrega.criar(endereco, zona, ponto);
    } else {
      delete this.estado.endereco;
    }
    this.estado.tipo = tipo;
    this.estado.cliente = cliente;
  }

  /**
   * DC-13: a escolha fica no pedido até o Pagamento nascer na confirmação. Troco só no
   * dinheiro; o cartão na entrega pede crédito ou débito; o Pix já pago na chave da loja
   * só vale no lançamento pelo balcão (UC06), porque é o balcão que confere o comprovante.
   */
  definirPagamento(forma: FormaDePagamento, trocoPara?: Quantia, modalidade?: ModalidadeDoCartao): void {
    this.exigirEmMontagem();
    exigir(forma !== 'PixManual' || this.canal !== 'Site', 'PIX_MANUAL_SO_NO_BALCAO', PIX_MANUAL_SO_NO_BALCAO);
    if (forma === 'Dinheiro') {
      if (trocoPara) this.exigirTrocoSuficiente(trocoPara);
    } else {
      exigir(!trocoPara, 'TROCO_SO_NO_DINHEIRO', 'Troco só vale para pagamento em dinheiro.');
    }
    if (forma === 'CartaoNaEntrega') {
      exigir(modalidade === 'Credito' || modalidade === 'Debito', 'MODALIDADE_OBRIGATORIA', 'No cartão, escolha crédito ou débito.');
      this.estado.modalidadeDoCartao = modalidade;
    } else {
      delete this.estado.modalidadeDoCartao;
    }
    if (trocoPara && forma === 'Dinheiro') this.estado.trocoPara = trocoPara;
    else delete this.estado.trocoPara;
    this.estado.forma = forma;
  }

  /** CO-02, parte do pedido: número, tempo e taxa congelada. Chamado pela Loja. */
  confirmar(numero: number, dataNumero: string, tempoEstimadoMin: number, agora: Date, foraDoHorario = false): void {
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
    if (foraDoHorario) this.estado.foraDoHorario = true;
  }

  /**
   * CO-02: o pedido espera só enquanto o pagamento está pendente (Pix pelo gateway). Pix já
   * conferido pelo balcão, dinheiro e cartão na entrega vão direto à produção (sem aceite
   * manual no Ciclo 1).
   */
  registrarCobranca(cobranca: Cobranca): void {
    this.exigirEmMontagem();
    exigir(this.estado.numero !== undefined, 'PEDIDO_NAO_CONFIRMADO', 'Confirme o pedido antes da cobrança.');
    this.estado.idPagamento = cobranca.idPagamento;
    this.estado.status = cobranca.status === 'Pendente' ? 'AguardandoPagamento' : 'EmProducao';
  }

  // ---- Eventos de outros módulos (DC-15). Devolvem falso se nada mudou. ----

  /** CO-03 (caminho 2a). O Pix divergente liberado pelo gestor também chega por aqui. */
  registrarPagamentoAprovado(): boolean {
    const aprovado = this.transitar('AguardandoPagamento', 'EmProducao');
    if (aprovado) delete this.estado.pixDivergente;
    return aprovado;
  }

  /**
   * O Pix venceu sem pagamento (decisão de 26/11/2026): o pedido, que a cozinha nunca viu,
   * é cancelado sozinho. Só o que espera o Pix; o aviso repetido não muda nada.
   */
  cancelarPorPixExpirado(agora: Date): boolean {
    if (this.estado.status !== 'AguardandoPagamento') return false;
    this.estado.status = 'Cancelado';
    this.estado.cancelamento = { motivo: 'PixExpirado', em: agora };
    return true;
  }

  /** O Pix entrou com outro valor: o pedido continua esperando, com o aviso para o painel. */
  registrarPixDivergente(valorPago: Quantia, agora: Date): boolean {
    if (this.estado.status !== 'AguardandoPagamento' || this.estado.pixDivergente) return false;
    this.estado.pixDivergente = { valorPago, em: agora };
    return true;
  }

  /**
   * RF-72 (01/12/2026): o balcão muda o tempo prometido ("vai atrasar 15 min") até o pedido sair
   * para entrega; o cliente vê na hora. Conta a partir da confirmação, como o tempo original.
   */
  alterarTempoEstimado(minutos: number, agora: Date): void {
    exigir(this.cancelavel, 'TEMPO_FECHADO', 'O pedido que já saiu para entrega, foi entregue ou cancelado não muda de tempo.');
    exigir(Number.isInteger(minutos) && minutos >= 5 && minutos <= 240, 'TEMPO_INVALIDO', 'O tempo vai de 5 a 240 minutos.');
    this.estado.tempoEstimadoMin = minutos;
    this.estado.tempoAlteradoEm = agora;
  }

  /**
   * O que a loja pode fazer com o dinheiro ao cancelar (decisão de 27/11/2026). Só há escolha
   * quando o dinheiro já entrou: o Pix pelo app volta pelo estorno do gateway; o Pix na chave
   * da loja, à mão. Nos dois, a loja pode compensar o cliente em vez de devolver.
   */
  devolucoesPossiveis(): DevolucaoDoPagamento[] {
    if (!this.cancelavel) return [];
    const { forma, status, pixDivergente } = this.estado;
    if (forma === 'PixManual') return ['DevolverAMao', 'Compensar'];
    if (forma === 'Pix' && (status !== 'AguardandoPagamento' || pixDivergente)) return ['Estornar', 'Compensar'];
    return [];
  }

  /**
   * UC08 (decisões de 27/11/2026): gestor ou balcão cancela, com o motivo, e fica registrado
   * quem. Com o dinheiro dentro, a escolha da devolução é obrigatória; na compensação, o que foi
   * combinado com o cliente também.
   */
  cancelar(dados: PedidoDeCancelamento, agora: Date): void {
    exigir(this.estado.status !== 'Cancelado', 'PEDIDO_JA_CANCELADO', 'Este pedido já foi cancelado.');
    exigir(this.estado.status !== 'EmMontagem', 'PEDIDO_NAO_CONFIRMADO', 'O pedido ainda não foi confirmado.');
    exigir(this.cancelavel, 'NAO_DA_PARA_CANCELAR', 'O pedido que já saiu para entrega ou foi entregue não pode ser cancelado.');
    const texto = dados.motivo.trim();
    exigir(texto.length > 0, 'MOTIVO_OBRIGATORIO', 'Informe o motivo do cancelamento.');
    exigir(texto.length <= 200, 'MOTIVO_LONGO', 'O motivo tem no máximo 200 caracteres.');
    const cancelamento: Cancelamento = { motivo: 'PelaLoja', em: agora, texto, quem: { id: dados.quem.id, nome: dados.quem.nome } };

    const possiveis = this.devolucoesPossiveis();
    if (possiveis.length > 0) {
      const { devolucao } = dados;
      exigir(devolucao, 'DEVOLUCAO_OBRIGATORIA', 'O dinheiro já entrou: escolha devolver ou compensar o cliente.');
      exigir(
        possiveis.includes(devolucao),
        'DEVOLUCAO_INVALIDA',
        this.estado.forma === 'PixManual'
          ? 'O Pix na chave da loja não tem estorno pelo gateway: devolva à mão ou compense.'
          : 'O Pix pelo app volta pelo estorno do Mercado Pago, ou a loja compensa o cliente.',
      );
      cancelamento.devolucao = devolucao;
      if (devolucao === 'Compensar') {
        const compensacao = dados.compensacao?.trim() ?? '';
        exigir(compensacao.length > 0, 'COMPENSACAO_OBRIGATORIA', 'Diga o que foi combinado com o cliente.');
        exigir(compensacao.length <= 200, 'COMPENSACAO_LONGA', 'O combinado tem no máximo 200 caracteres.');
        cancelamento.compensacao = compensacao;
      }
    }
    this.estado.status = 'Cancelado';
    this.estado.cancelamento = cancelamento;
  }

  /** "Fazer o pedido de novo": as linhas do pedido cancelado entram neste carrinho. Chamado pela Loja. */
  copiarLinhasDe(origem: Pedido): void {
    this.exigirEmMontagem();
    this.estado.linhas.push(...origem.estado.linhas.map((l) => l.copiaParaOutroPedido()));
  }

  /** CO-05 (caminho 2b). */
  registrarPronto(): boolean {
    return this.transitar('EmProducao', 'Pronto');
  }

  /**
   * Caminho 2c (EntregaIniciada). A saída de uma entrega que já voltou sem sucesso, se
   * chegar de novo ou atrasada, não tira o pedido da fila. A nova saída apaga o aviso.
   */
  registrarSaida(idEntrega?: string): boolean {
    exigir(this.estado.tipo === 'Entrega', 'PEDIDO_DE_RETIRADA', 'Pedido de retirada não sai para entrega.');
    if (idEntrega !== undefined && this.estado.entregaNaoFeita?.idEntrega === idEntrega) return false;
    const saiu = this.transitar('Pronto', 'SaiuParaEntrega');
    if (saiu) delete this.estado.entregaNaoFeita;
    return saiu;
  }

  /**
   * "Não consegui entregar" (EntregaMalSucedida, decisão de 25/11/2026): o pedido volta a
   * Pronto, com o motivo em destaque no painel, para a loja falar com o cliente e reenviar.
   * Entregue ou cancelado não volta; o mesmo aviso repetido não muda nada.
   */
  registrarEntregaNaoFeita(idEntrega: string, motivo: string, agora: Date): boolean {
    const { status } = this.estado;
    if (status !== 'SaiuParaEntrega' && status !== 'Pronto') return false;
    if (this.estado.entregaNaoFeita?.idEntrega === idEntrega) return false;
    this.estado.status = 'Pronto';
    this.estado.entregaNaoFeita = { idEntrega, motivo, em: agora };
    return true;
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
      // Pix já pago ou cartão passado na hora: não há valor a informar.
      exigir(
        !recebimento || (recebimento.valorRecebido.ehZero() && recebimento.troco.ehZero()),
        'JA_PAGO_ONLINE',
        this.estado.forma === 'CartaoNaEntrega'
          ? 'No cartão, não há valor recebido nem troco a informar.'
          : 'Pedido já pago: não há valor a receber.',
      );
    }
    return this.transitar('Pronto', 'Entregue');
  }

  /**
   * Ambiente local (aba Testes): encerra o pedido de teste que ficou no meio do caminho,
   * como Cancelado, sem eventos. Em produção, quem cancela é o UC08, com as regras dele.
   */
  encerrarParaTeste(): boolean {
    if (this.estado.status === 'Entregue' || this.estado.status === 'Cancelado' || this.estado.status === 'EmMontagem') return false;
    this.estado.status = 'Cancelado';
    return true;
  }

  /** CO-06 (caminho 2d). */
  registrarEntrega(): boolean {
    return this.transitar('SaiuParaEntrega', 'Entregue');
  }

  /** Conteúdo do evento PedidoAptoParaProducao (DC-14, mensagem 7), com o canal de origem. */
  dadosDaComanda(canal: string = this.canal): DadosDaComanda {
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
        // Combo desmembrado nos itens, com o nome do combo no título (RF-81, regra 6).
        detalhes: [...l.detalhes(), ...(l.observacao ? [`obs.: ${l.observacao}`] : [])],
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
      valorACobrarCentavos: forma === 'Dinheiro' || forma === 'CartaoNaEntrega' ? this.total().centavos : 0,
    };
    if (forma === 'CartaoNaEntrega' && this.estado.modalidadeDoCartao) resumo.cartao = this.estado.modalidadeDoCartao;
    if (endereco.ponto) resumo.ponto = endereco.ponto.dados();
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

  private promocoes(): ResultadoDasPromocoes {
    return calcularPromocoes(this.estado.linhas, this.estado.promocoes);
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
