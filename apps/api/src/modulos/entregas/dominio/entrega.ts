import { createHash, randomBytes } from 'node:crypto';
import type { FormaDePagamento, ResumoParaEntrega } from '@comanda/contratos';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import { BaixaDePagamento } from './baixa-de-pagamento';
import type { Entregador } from './entregador';

export type ResultadoDaEntrega = 'Sucesso' | 'Insucesso';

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
  linkRota: string;
  forma: FormaDePagamento;
  valorACobrarCentavos: number;
  trocoParaCentavos?: number;
  saiu: boolean;
  /** Fechada: só leitura, sem botões (UC17 linha 2 alternativa). */
  fechada: boolean;
  resultado?: ResultadoDaEntrega;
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
      linkRota: Entrega.montarLinkDeRota(resumo.endereco),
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

  /** O token deixa de valer quando a entrega fecha (RF-76). */
  fechada(): boolean {
    return this.estado.resultado !== undefined;
  }

  /** DC-23, 2. */
  visao(): VisaoDaEntrega {
    const { resumo } = this.estado;
    const visao: VisaoDaEntrega = {
      numero: resumo.numero,
      clienteNome: resumo.clienteNome,
      clienteTelefone: resumo.clienteTelefone,
      endereco: resumo.endereco,
      itens: resumo.itens,
      linkRota: this.estado.linkRota,
      forma: resumo.forma,
      valorACobrarCentavos: resumo.valorACobrarCentavos,
      saiu: this.estado.saiuEm !== undefined,
      fechada: this.fechada(),
    };
    if (resumo.trocoParaCentavos !== undefined) visao.trocoParaCentavos = resumo.trocoParaCentavos;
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
    let baixa: BaixaDePagamento;
    if (forma === 'Pix') {
      exigir(valorRecebido.ehZero() && troco.ehZero(), 'JA_PAGO_ONLINE', 'Pedido já pago pelo app: não há valor a receber.');
      baixa = BaixaDePagamento.criar('JaPagoOnline', Quantia.ZERO, Quantia.ZERO, agora);
    } else {
      const aCobrar = Quantia.deCentavos(valorACobrarCentavos);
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

  private exigirAberta(): void {
    exigir(!this.fechada(), 'ENTREGA_FECHADA', 'Esta entrega já foi fechada.');
  }
}
