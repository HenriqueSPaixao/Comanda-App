import type { Cobranca, FormaDePagamento, StatusDoPagamento } from '@comanda/contratos';
import { ErroDeDominio, exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import type { Quantia } from '../../../comum/dominio/quantia';

export interface EstadoDoPagamento {
  id: string;
  idPedido: string;
  forma: FormaDePagamento;
  valor: Quantia;
  status: StatusDoPagamento;
  trocoPara?: Quantia;
  gateway?: string;
  idTransacaoExterna?: string;
  aprovadoEm?: Date;
  /** Dinheiro e cartão: o que o cliente entregou. Pix divergente: o que entrou no gateway. */
  valorRecebido?: Quantia;
  troco?: Quantia;
  recebidoEm?: Date;
  /** Pix divergente liberado à mão: quem conferiu no gateway e liberou (26/11/2026). */
  liberadoPor?: QuemLiberou;
  /** Pedido cancelado (UC08, 27/11/2026): quando o estorno saiu e, à mão, o que a loja precisa fazer. */
  estornadoEm?: Date;
  motivoDevolucao?: string;
}

/** A pessoa do painel que liberou o Pix divergente. */
export interface QuemLiberou {
  id: string;
  nome: string;
}

/**
 * Pagamento do pedido. Pix só é aprovado pelo webhook do gateway (RF-15);
 * dinheiro é recebido na baixa da entrega (RF-16).
 */
export class Pagamento {
  private constructor(private readonly estado: EstadoDoPagamento) {}

  /**
   * CO-02 / DC-16, 2. Pix pelo gateway nasce pendente; Pix já pago na chave da loja nasce
   * aprovado, porque o balcão conferiu o comprovante (RF-42); dinheiro e cartão na entrega
   * esperam o recebimento.
   */
  static criar(idPedido: string, valor: Quantia, forma: FormaDePagamento, trocoPara?: Quantia, agora: Date = new Date()): Pagamento {
    exigir(!valor.ehZero(), 'VALOR_INVALIDO', 'O valor do pagamento deve ser maior que zero.');
    const estado: EstadoDoPagamento = {
      id: novoId(),
      idPedido,
      forma,
      valor,
      status: forma === 'Pix' ? 'Pendente' : forma === 'PixManual' ? 'Aprovado' : 'PendenteRecebimento',
    };
    if (forma === 'PixManual') estado.aprovadoEm = agora;
    if (forma === 'Dinheiro' && trocoPara) {
      exigir(!trocoPara.menorQue(valor), 'TROCO_INSUFICIENTE', 'O troco deve ser para pelo menos o valor do pedido.');
      estado.trocoPara = trocoPara;
    }
    return new Pagamento(estado);
  }

  static reconstituir(estado: EstadoDoPagamento): Pagamento {
    return new Pagamento({ ...estado });
  }

  get id(): string {
    return this.estado.id;
  }
  get idPedido(): string {
    return this.estado.idPedido;
  }
  get forma(): FormaDePagamento {
    return this.estado.forma;
  }
  get valor(): Quantia {
    return this.estado.valor;
  }
  get status(): StatusDoPagamento {
    return this.estado.status;
  }
  get idTransacaoExterna(): string | undefined {
    return this.estado.idTransacaoExterna;
  }
  get valorRecebido(): Quantia | undefined {
    return this.estado.valorRecebido;
  }

  /** DC-16, 4: liga o pagamento à transação Pix criada no gateway (Processado-por). */
  associarTransacao(gateway: string, idTransacao: string): void {
    exigir(this.estado.forma === 'Pix', 'NAO_E_PIX', 'Só pagamento Pix passa pelo gateway.');
    exigir(this.estado.status === 'Pendente', 'PAGAMENTO_FECHADO', 'O pagamento não está pendente.');
    exigir(
      !this.estado.idTransacaoExterna || this.estado.idTransacaoExterna === idTransacao,
      'TRANSACAO_JA_ASSOCIADA',
      'Este pagamento já tem outra transação.',
    );
    this.estado.gateway = gateway;
    this.estado.idTransacaoExterna = idTransacao;
  }

  /** CO-03 / DC-17, 3. Webhook repetido devolve falso e não muda nada. */
  aprovar(agora: Date): boolean {
    exigir(this.estado.forma === 'Pix', 'NAO_E_PIX', 'Só pagamento Pix é aprovado pelo gateway.');
    if (this.estado.status === 'Aprovado') return false;
    exigir(this.estado.status === 'Pendente', 'PAGAMENTO_FECHADO', `Pagamento ${this.estado.status} não pode ser aprovado.`);
    this.estado.status = 'Aprovado';
    this.estado.aprovadoEm = agora;
    return true;
  }

  /**
   * O gateway disse que o Pix venceu sem pagamento (decisão de 26/11/2026). Só o pendente
   * expira; aprovado, divergente ou já expirado devolve falso e não muda nada.
   */
  expirar(): boolean {
    this.exigirPix();
    if (this.estado.status !== 'Pendente') return false;
    this.estado.status = 'Expirado';
    return true;
  }

  /**
   * O Pix entrou com valor diferente do pedido: não vai à cozinha sozinho. Guarda o valor
   * que entrou, para o painel mostrar, e espera o gestor conferir (decisão de 26/11/2026).
   */
  marcarDivergente(valorPago: Quantia, agora: Date): boolean {
    this.exigirPix();
    if (this.estado.status !== 'Pendente') return false;
    this.estado.status = 'Divergente';
    this.estado.valorRecebido = valorPago;
    this.estado.recebidoEm = agora;
    return true;
  }

  /** O gestor conferiu no gateway e liberou o Pix divergente; fica registrado quem foi. */
  liberar(quem: QuemLiberou, agora: Date): boolean {
    this.exigirPix();
    if (this.estado.status === 'Aprovado' && this.estado.liberadoPor) return false;
    exigir(this.estado.status === 'Divergente', 'PIX_NAO_DIVERGENTE', 'Só o Pix pago com valor diferente é liberado à mão.');
    this.estado.status = 'Aprovado';
    this.estado.aprovadoEm = agora;
    this.estado.liberadoPor = { ...quem };
    return true;
  }

  // ---- Pedido cancelado pela loja (UC08, decisões de 27/11/2026). ----

  /** Nenhum dinheiro tinha entrado: o pagamento só deixa de valer. Repetir devolve falso. */
  cancelar(): boolean {
    if (this.estado.status === 'Cancelado') return false;
    exigir(
      this.estado.status === 'Pendente' || this.estado.status === 'PendenteRecebimento',
      'PAGAMENTO_COM_DINHEIRO',
      'O dinheiro já entrou: devolva ou compense o cliente.',
    );
    this.estado.status = 'Cancelado';
    return true;
  }

  /** O primeiro passo do estorno: fica pedido até o gateway responder (a conferência refaz se cair no meio). */
  pedirEstorno(): boolean {
    exigir(this.estado.forma === 'Pix', 'SEM_ESTORNO', 'Só o Pix pelo gateway tem estorno; o Pix na chave da loja volta à mão.');
    if (this.estado.status === 'EstornoPedido') return false;
    exigir(this.dinheiroDentro(), 'PAGAMENTO_SEM_DINHEIRO', 'Este pagamento não tem dinheiro para devolver.');
    this.estado.status = 'EstornoPedido';
    return true;
  }

  /** O gateway devolveu o dinheiro (ou alguém estornou por fora, pelo painel dele). */
  confirmarEstorno(agora: Date): boolean {
    if (this.estado.status === 'Estornado') return false;
    exigir(this.estado.status === 'EstornoPedido' || this.dinheiroDentro(), 'PAGAMENTO_SEM_DINHEIRO', 'Não há estorno pedido.');
    this.estado.status = 'Estornado';
    this.estado.estornadoEm = agora;
    return true;
  }

  /** A loja devolve à mão: Pix na chave da loja, ou o gateway recusou o estorno. */
  devolverAMao(motivo: string): boolean {
    if (this.estado.status === 'ADevolver') return false;
    exigir(this.estado.status === 'EstornoPedido' || this.dinheiroDentro(), 'PAGAMENTO_SEM_DINHEIRO', 'Este pagamento não tem dinheiro para devolver.');
    this.estado.status = 'ADevolver';
    this.estado.motivoDevolucao = motivo.slice(0, 300);
    return true;
  }

  /** O dinheiro fica com a loja; o cliente foi compensado do jeito combinado (o texto fica no pedido). */
  compensar(): boolean {
    if (this.estado.status === 'Compensado') return false;
    exigir(this.dinheiroDentro(), 'PAGAMENTO_SEM_DINHEIRO', 'Este pagamento não tem dinheiro para compensar.');
    this.estado.status = 'Compensado';
    return true;
  }

  /** O cliente pagou o Pix de um pedido já cancelado: o dinheiro volta pelo estorno. */
  pagoDepoisDeCancelado(): boolean {
    exigir(this.estado.forma === 'Pix', 'NAO_E_PIX', 'Só o Pix pelo gateway chega depois.');
    if (this.estado.status !== 'Cancelado') return false;
    this.estado.status = 'EstornoPedido';
    return true;
  }

  /** O dinheiro está com a loja: Pix aprovado (pelo gateway ou na chave) ou pago com outro valor. */
  private dinheiroDentro(): boolean {
    return this.estado.status === 'Aprovado' || this.estado.status === 'Divergente';
  }

  private exigirPix(): void {
    exigir(this.estado.forma === 'Pix', 'NAO_E_PIX', 'Só o Pix pelo gateway expira ou chega com outro valor.');
  }

  /**
   * CO-06 / DC-18, 2: dinheiro recebido na entrega. O troco tem de fechar a conta:
   * troco = valor recebido − valor do pedido. Evento repetido devolve falso.
   */
  registrarRecebimento(valorRecebido: Quantia, troco: Quantia, agora: Date): boolean {
    const cartao = this.estado.forma === 'CartaoNaEntrega';
    exigir(this.estado.forma === 'Dinheiro' || cartao, 'NAO_E_DINHEIRO', 'Só dinheiro e cartão na entrega são recebidos na hora.');
    if (cartao) {
      exigir(
        valorRecebido.igual(this.estado.valor) && troco.ehZero(),
        'CARTAO_SEM_TROCO',
        'No cartão, o valor recebido é o do pedido, sem troco.',
      );
    }
    if (this.estado.status === 'Recebido') return false;
    exigir(
      this.estado.status === 'PendenteRecebimento',
      'PAGAMENTO_FECHADO',
      `Pagamento ${this.estado.status} não pode ser recebido.`,
    );
    if (valorRecebido.menorQue(this.estado.valor)) {
      throw new ErroDeDominio('VALOR_INSUFICIENTE', `Valor recebido menor que ${this.estado.valor.formatar()}.`);
    }
    exigir(
      valorRecebido.subtrair(this.estado.valor).igual(troco),
      'TROCO_NAO_CONFERE',
      'O troco não confere com o valor recebido.',
    );
    this.estado.status = 'Recebido';
    this.estado.valorRecebido = valorRecebido;
    this.estado.troco = troco;
    this.estado.recebidoEm = agora;
    return true;
  }

  /** Para o repositório gravar (desmaterialização, cap. 38). */
  copiaDoEstado(): EstadoDoPagamento {
    return { ...this.estado };
  }

  /** O que volta ao serviço Pedidos (DC-16). O QR vem do gateway, não do domínio. */
  comoCobranca(qr?: { qrCode: string; copiaECola: string }): Cobranca {
    const cobranca: Cobranca = { idPagamento: this.id, status: this.status };
    if (qr) {
      cobranca.qrCode = qr.qrCode;
      cobranca.copiaECola = qr.copiaECola;
    }
    return cobranca;
  }
}
