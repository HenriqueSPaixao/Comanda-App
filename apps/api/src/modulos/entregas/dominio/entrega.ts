import { createHash, randomBytes } from 'node:crypto';
import type { FormaDePagamento, ResumoParaEntrega } from '@comanda/contratos';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { PontoDeEntrega } from '../../../comum/dominio/ponto-de-entrega';
import { Quantia } from '../../../comum/dominio/quantia';
import { BaixaDePagamento } from './baixa-de-pagamento';
import type { Entregador } from './entregador';

/** Cancelada: a loja cancelou o pedido com a entrega aberta (UC08, 27/11/2026). */
export type ResultadoDaEntrega = 'Sucesso' | 'Insucesso' | 'Cancelada';

export interface EstadoDaEntrega {
  id: string;
  resumo: ResumoParaEntrega;
  entregador: Entregador;
  tokenHash: string;
  linkRota: string;
  enviadaEm: Date;
  saiuEm?: Date;
  entregueEm?: Date;
  resultado?: ResultadoDaEntrega;
  motivoInsucesso?: string;
  baixa?: BaixaDePagamento;
}

/** O que a página do entregador (EN-01) mostra. */
export interface VisaoDaEntrega {
  numero: number;
  clienteNome: string;
  clienteTelefone: string;
  endereco: string;
  itens: string;
  /** Rota no Maps: até o ponto, se o cliente marcou; senão, busca do endereço. Some quando fecha. */
  linkRota?: string;
  /** Rota no Waze, só com o ponto (precisa das coordenadas). Some quando fecha. */
  linkWaze?: string;
  /** Precisão do ponto, quando pior que 100 m: o entregador confirma com o cliente. */
  pontoAproximadoM?: number;
  forma: FormaDePagamento;
  valorACobrarCentavos: number;
  trocoParaCentavos?: number;
  /** Cartão na entrega: a maquininha vai nesta modalidade. */
  cartao?: 'Credito' | 'Debito';
  /** O que cobrar, em uma linha: o mesmo texto na mensagem e na página (EN-01 · E). */
  cobrar: string;
  saiu: boolean;
  /** Fechada: só leitura, sem botões (UC17 linha 2 alternativa). */
  fechada: boolean;
  resultado?: ResultadoDaEntrega;
}

const jaPago = (forma: FormaDePagamento) => forma === 'Pix' || forma === 'PixManual';

/** O que o entregador cobra, numa linha (RF-75 e EN-01 · E). */
export function oQueCobrar(resumo: ResumoParaEntrega): string {
  if (jaPago(resumo.forma)) return 'Já pago · não cobrar nada';
  const total = Quantia.deCentavos(resumo.valorACobrarCentavos);
  if (resumo.forma === 'CartaoNaEntrega') {
    const modalidade = resumo.cartao === 'Debito' ? 'débito' : resumo.cartao === 'Credito' ? 'crédito' : 'cartão';
    return `Levar a maquininha · cobrar ${total.formatar()} no ${modalidade}`;
  }
  const trocoPara = resumo.trocoParaCentavos !== undefined ? Quantia.deCentavos(resumo.trocoParaCentavos) : undefined;
  if (!trocoPara || !total.menorQue(trocoPara)) return `Receber ${total.formatar()} em dinheiro · sem troco`;
  return `Receber ${total.formatar()} em dinheiro · troco para ${trocoPara.formatar()} (levar ${trocoPara.subtrair(total).formatar()})`;
}

/** Entrega pelo link do WhatsApp (UC17 versão 1). O link único é a credencial. */
export class Entrega {
  private constructor(private readonly estado: EstadoDaEntrega) {}

  /**
   * DC-22, 3. Devolve o token uma única vez, para montar o link; só o hash fica
   * guardado, para que um vazamento do banco não abra entregas.
   */
  static criar(
    resumo: ResumoParaEntrega,
    entregador: Entregador,
    agora: Date,
  ): { entrega: Entrega; token: string } {
    const token = randomBytes(32).toString('base64url');
    const entrega = new Entrega({
      id: novoId(),
      resumo: structuredClone(resumo),
      entregador,
      tokenHash: Entrega.hashDoToken(token),
      linkRota: resumo.ponto ? PontoDeEntrega.de(resumo.ponto).linkDoMaps : Entrega.montarLinkDeRota(resumo.endereco),
      enviadaEm: agora,
    });
    return { entrega, token };
  }

  static reconstituir(estado: EstadoDaEntrega): Entrega {
    return new Entrega({ ...estado });
  }

  /** SHA-256 do token; é por ele que o repositório acha a entrega. */
  static hashDoToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  /** Busca no Maps pelo endereço em texto, sem geocodificação (14 §5.1). */
  static montarLinkDeRota(endereco: string): string {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}`;
  }

  get id(): string {
    return this.estado.id;
  }
  get idPedido(): string {
    return this.estado.resumo.idPedido;
  }
  get idPagamento(): string {
    return this.estado.resumo.idPagamento;
  }
  get tokenHash(): string {
    return this.estado.tokenHash;
  }
  get resultado(): ResultadoDaEntrega | undefined {
    return this.estado.resultado;
  }
  get baixa(): BaixaDePagamento | undefined {
    return this.estado.baixa;
  }
  get entregador(): Entregador {
    return this.estado.entregador;
  }
  get idEntregador(): string {
    return this.estado.entregador.id;
  }
  get aberta(): boolean {
    return !this.fechada();
  }
  get motivoDoInsucesso(): string | undefined {
    return this.estado.motivoInsucesso;
  }
  get saiuEm(): Date | undefined {
    return this.estado.saiuEm;
  }
  get enviadaEm(): Date {
    return this.estado.enviadaEm;
  }
  get numeroDoPedido(): number {
    return this.estado.resumo.numero;
  }
  /** Para o repositório gravar (desmaterialização, cap. 38). */
  copiaDoEstado(): EstadoDaEntrega {
    return { ...this.estado };
  }

  /** O token deixa de valer quando a entrega fecha (RF-76). */
  fechada(): boolean {
    return this.estado.resultado !== undefined;
  }

  /**
   * DC-23, 2. Fechada, a página fica só com o resumo: o ponto e a rota somem, porque o
   * entregador só vê a localização do cliente até a entrega fechar (RF-78, regra 7).
   */
  visao(): VisaoDaEntrega {
    const { resumo } = this.estado;
    const aberta = !this.fechada();
    const ponto = resumo.ponto ? PontoDeEntrega.de(resumo.ponto) : undefined;
    const visao: VisaoDaEntrega = {
      numero: resumo.numero,
      clienteNome: resumo.clienteNome,
      clienteTelefone: resumo.clienteTelefone,
      endereco: resumo.endereco,
      itens: resumo.itens,
      ...(aberta ? { linkRota: this.estado.linkRota } : {}),
      ...(aberta && ponto ? { linkWaze: ponto.linkDoWaze } : {}),
      ...(aberta && ponto?.aproximado ? { pontoAproximadoM: resumo.ponto?.precisaoM } : {}),
      forma: resumo.forma,
      valorACobrarCentavos: resumo.valorACobrarCentavos,
      cobrar: oQueCobrar(resumo),
      saiu: this.estado.saiuEm !== undefined,
      fechada: this.fechada(),
    };
    if (resumo.trocoParaCentavos !== undefined) visao.trocoParaCentavos = resumo.trocoParaCentavos;
    if (resumo.cartao) visao.cartao = resumo.cartao;
    if (this.estado.resultado) visao.resultado = this.estado.resultado;
    return visao;
  }

  /** DC-24, 2. Toque repetido devolve falso. */
  iniciar(agora: Date): boolean {
    this.exigirAberta();
    if (this.estado.saiuEm) return false;
    this.estado.saiuEm = agora;
    return true;
  }

  /** CO-06 / DC-25, 2: cria a baixa e fecha a entrega com sucesso. */
  concluir(valorRecebido: Quantia, troco: Quantia, agora: Date): BaixaDePagamento {
    this.exigirAberta();
    exigir(this.estado.saiuEm, 'ENTREGA_NAO_INICIADA', 'Toque em "Saí para entrega" antes de concluir.');
    const { forma, valorACobrarCentavos } = this.estado.resumo;
    const aCobrar = Quantia.deCentavos(valorACobrarCentavos);
    let baixa: BaixaDePagamento;
    if (jaPago(forma)) {
      // Pix pelo app ou Pix já pago na chave da loja (regressão de 25/11/2026: o Pix na
      // chave caía no ramo do dinheiro e virava "RecebidoDinheiro" de R$ 0,00).
      exigir(valorRecebido.ehZero() && troco.ehZero(), 'JA_PAGO_ONLINE', 'Pedido já pago: não há valor a receber.');
      baixa = BaixaDePagamento.criar('JaPagoOnline', Quantia.ZERO, Quantia.ZERO, agora);
    } else if (forma === 'CartaoNaEntrega') {
      exigir(valorRecebido.igual(aCobrar) && troco.ehZero(), 'CARTAO_SEM_TROCO', 'No cartão, o valor recebido é o do pedido, sem troco.');
      baixa = BaixaDePagamento.criar('RecebidoCartao', valorRecebido, Quantia.ZERO, agora);
    } else {
      exigir(!valorRecebido.menorQue(aCobrar), 'VALOR_INSUFICIENTE', `Valor recebido menor que ${aCobrar.formatar()}.`);
      exigir(valorRecebido.subtrair(aCobrar).igual(troco), 'TROCO_NAO_CONFERE', 'O troco não confere com o valor recebido.');
      baixa = BaixaDePagamento.criar('RecebidoDinheiro', valorRecebido, troco, agora);
    }
    this.estado.baixa = baixa;
    this.estado.entregueEm = agora;
    this.estado.resultado = 'Sucesso';
    return baixa;
  }

  /** DC-26, 2: sem baixa; o pagamento não muda. */
  registrarInsucesso(motivo: string, agora: Date): void {
    this.exigirAberta();
    const limpo = motivo.trim();
    exigir(limpo.length > 0, 'MOTIVO_OBRIGATORIO', 'Informe o motivo.');
    exigir(limpo.length <= 200, 'MOTIVO_LONGO', 'O motivo tem no máximo 200 caracteres.');
    this.estado.resultado = 'Insucesso';
    this.estado.motivoInsucesso = limpo;
    this.estado.entregueEm = agora;
  }

  /**
   * UC08 (27/11/2026): a loja cancelou o pedido. A entrega aberta fecha; o link fica só de
   * leitura, avisando o entregador. Fechada antes, não muda: devolve falso.
   */
  cancelar(agora: Date): boolean {
    if (this.fechada()) return false;
    this.estado.resultado = 'Cancelada';
    this.estado.entregueEm = agora;
    return true;
  }

  private exigirAberta(): void {
    exigir(!this.fechada(), 'ENTREGA_FECHADA', 'Esta entrega já foi fechada.');
  }
}
