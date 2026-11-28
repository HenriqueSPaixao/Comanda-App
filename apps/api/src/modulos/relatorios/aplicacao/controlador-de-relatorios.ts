import { diaNaLoja } from '../../../comum/dominio/data';
import type { FachadaDeEntregas, FachadaDePagamentos, FachadaDePedidos } from '../../../comum/fachadas';
import { type VisaoDoFechamento, montarFechamento } from './fechamento';

/**
 * Relatórios (27/11/2026): leem os outros módulos só pelas Fachadas (R1) e não têm tabela própria.
 * Por ora, o fechamento do dia (RF-52); o dashboard (UC14) vem depois.
 */
export class ControladorDeRelatorios {
  constructor(
    private readonly pedidos: FachadaDePedidos,
    private readonly entregas: FachadaDeEntregas,
    private readonly pagamentos: FachadaDePagamentos,
    private readonly relogio: () => Date = () => new Date(),
  ) {}

  /** O fechamento do dia da loja (padrão: hoje). */
  async fechamentoDoDia(dia: string = diaNaLoja(this.relogio())): Promise<VisaoDoFechamento> {
    const entregas = await this.entregas.entregasConcluidasNoDia(dia);
    const pedidos = await this.pedidos.pedidosParaOFechamento(dia, entregas.map((e) => e.idPedido));
    const idsDosCancelados = pedidos.flatMap((p) => (p.cancelamento?.motivo === 'PelaLoja' && p.idPagamento ? [p.idPagamento] : []));
    const pagamentos = idsDosCancelados.length > 0 ? await this.pagamentos.situacoesDosPagamentos(idsDosCancelados) : [];
    return montarFechamento(dia, pedidos, entregas, pagamentos);
  }
}
