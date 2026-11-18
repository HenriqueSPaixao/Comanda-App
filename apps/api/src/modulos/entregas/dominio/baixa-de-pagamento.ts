import type { TipoDeBaixa } from '@comanda/contratos';
import type { Quantia } from '../../../comum/dominio/quantia';

/** Registro, na entrega, de que o pedido foi pago ou recebido (reconciliação, CO-06). */
export class BaixaDePagamento {
  private constructor(
    readonly tipoBaixa: TipoDeBaixa,
    readonly valorRecebido: Quantia,
    readonly troco: Quantia,
    readonly dataHora: Date,
  ) {}

  static criar(tipoBaixa: TipoDeBaixa, valorRecebido: Quantia, troco: Quantia, agora: Date): BaixaDePagamento {
    return new BaixaDePagamento(tipoBaixa, valorRecebido, troco, agora);
  }

  static reconstituir(dados: {
    tipoBaixa: TipoDeBaixa;
    valorRecebido: Quantia;
    troco: Quantia;
    dataHora: Date;
  }): BaixaDePagamento {
    return new BaixaDePagamento(dados.tipoBaixa, dados.valorRecebido, dados.troco, dados.dataHora);
  }
}
