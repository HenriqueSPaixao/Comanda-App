import type { Cobranca } from '@comanda/contratos';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { Quantia } from '../../../comum/dominio/quantia';
import type { FachadaDePagamentos, PedidoDeCobranca } from '../../../comum/fachadas';
import { Pagamento } from '../dominio/pagamento';
import type { AdaptadorDoGateway } from '../infra/gateway-pix';
import type { RepositorioDePagamentos } from '../infra/repositorio-de-pagamentos';

/** ControladorDePagamentos: a Fachada do módulo Pagamentos (artefato 18 §3.1). */
export class ControladorDePagamentos implements FachadaDePagamentos {
  constructor(
    private readonly repositorio: RepositorioDePagamentos,
    private readonly gateway: AdaptadorDoGateway,
  ) {}

  /**
   * DC-16: cria o pagamento do pedido e, no Pix, a cobrança no gateway.
   * Pedir de novo para o mesmo pedido devolve o mesmo pagamento (o Pedidos pode
   * repetir a confirmação se a gravação dele falhar).
   */
  solicitarCobranca(pedido: PedidoDeCobranca): Promise<Cobranca> {
    return this.repositorio.emTransacao(async (s) => {
      const valor = Quantia.deCentavos(pedido.valorCentavos);
      let pagamento = await s.porPedido(pedido.idPedido);
      if (pagamento) {
        exigir(
          pagamento.forma === pedido.forma && pagamento.valor.igual(valor),
          'COBRANCA_DIVERGENTE',
          'Este pedido já tem um pagamento com outra forma ou outro valor.',
        );
      } else {
        const troco = pedido.trocoParaCentavos !== undefined ? Quantia.deCentavos(pedido.trocoParaCentavos) : undefined;
        pagamento = Pagamento.criar(pedido.idPedido, valor, pedido.forma, troco);
      }

      let qr: { qrCode: string; copiaECola: string } | undefined;
      if (pagamento.forma === 'Pix') {
        const existente = pagamento.idTransacaoExterna;
        const pix = existente
          ? await this.gateway.consultarCobrancaPix(existente)
          : await this.gateway.criarCobrancaPix(pagamento.id, pedido.valorCentavos);
        if (!existente) pagamento.associarTransacao(this.gateway.nome, pix.idTransacao);
        qr = { qrCode: pix.qrCode ?? '', copiaECola: pix.copiaECola };
      }
      await s.salvar(pagamento);
      return pagamento.comoCobranca(qr);
    });
  }

  /** LJ-04 ao recarregar: situação do pagamento e, no Pix, o código para pagar. */
  consultarCobranca(idPagamento: string): Promise<Cobranca> {
    return this.repositorio.emTransacao(async (s) => {
      const pagamento = await s.porId(idPagamento);
      const idTransacao = pagamento.idTransacaoExterna;
      if (pagamento.forma !== 'Pix' || !idTransacao) return pagamento.comoCobranca();
      const pix = await this.gateway.consultarCobrancaPix(idTransacao);
      return pagamento.comoCobranca({ qrCode: pix.qrCode ?? '', copiaECola: pix.copiaECola });
    });
  }
}
