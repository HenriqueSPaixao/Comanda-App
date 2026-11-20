// Contratos compartilhados entre módulos (regra R2 do artefato 18).
// Só dados serializáveis: o que atravessa uma Fachada ou viaja num evento.
// Dinheiro sempre em centavos (inteiro), para não perder precisão.

export type TipoDePedido = 'Entrega' | 'Retirada';
export type FormaDePagamento = 'Pix' | 'Dinheiro';
export type StatusDoPagamento =
  | 'Pendente'
  | 'Aprovado'
  | 'PendenteRecebimento'
  | 'Recebido'
  | 'Expirado';
export type TipoDeBaixa = 'JaPagoOnline' | 'RecebidoDinheiro';

// ---- Cardápio → Pedidos (cotar, DC-08) -------------------------------------

export interface OpcaoAplicada {
  idOpcao: string;
  nome: string;
  precoCobradoCentavos: number;
}

export interface ItemCotado {
  idItem: string;
  nome: string;
  /** Meio a meio: o 2º sabor é outro item do cardápio. */
  idSegundoSabor?: string;
  nomeSegundoSabor?: string;
  /** Preço de uma unidade, já com tamanho, meio a meio e acréscimos. */
  precoUnitarioCentavos: number;
  opcoesAplicadas: OpcaoAplicada[];
}

// ---- Pagamentos → Pedidos (solicitarCobranca, DC-16) ------------------------

export interface Cobranca {
  idPagamento: string;
  status: StatusDoPagamento;
  qrCode?: string;
  copiaECola?: string;
  /** Pix do gateway simulado (ambiente local): a tela oferece "Simular pagamento". */
  simulada?: boolean;
}

// ---- Pedidos → Cozinha (evento PedidoAptoParaProducao, DC-19) ---------------

export interface ItemDaComanda {
  qtd: number;
  nome: string;
  detalhes: string[];
}

export interface DadosDaComanda {
  idPedido: string;
  numero: number;
  tipo: TipoDePedido;
  canal: string;
  itens: ItemDaComanda[];
  observacao?: string;
  tempoEstimadoMin: number;
}

// ---- Pedidos → Entregas (obterResumoParaEntrega, DC-22) ---------------------

export interface ResumoParaEntrega {
  idPedido: string;
  idPagamento: string;
  numero: number;
  clienteNome: string;
  clienteTelefone: string;
  endereco: string;
  itens: string;
  forma: FormaDePagamento;
  valorACobrarCentavos: number;
  trocoParaCentavos?: number;
}

// ---- Eventos (artefato 16 §3.4) ---------------------------------------------

export interface Evento<Tipo extends string, Dados> {
  id: string;
  tipo: Tipo;
  idTenant: string;
  ocorridoEm: string;
  dados: Dados;
}

export type TenantProvisionado = Evento<
  'TenantProvisionado',
  { idTenant: string; nomeDaLoja: string; dominio: string }
>;
export type PedidoAptoParaProducao = Evento<'PedidoAptoParaProducao', DadosDaComanda>;
export type PagamentoAprovado = Evento<'PagamentoAprovado', { idPedido: string }>;
export type PedidoPronto = Evento<'PedidoPronto', { idPedido: string }>;
export type EntregaIniciada = Evento<'EntregaIniciada', { idPedido: string }>;
export type EntregaConcluida = Evento<
  'EntregaConcluida',
  {
    idPedido: string;
    idPagamento: string;
    tipoBaixa: TipoDeBaixa;
    valorRecebidoCentavos: number;
    trocoCentavos: number;
  }
>;
export type EntregaMalSucedida = Evento<'EntregaMalSucedida', { idPedido: string; motivo: string }>;
/**
 * Cliente retirou no balcão o pedido de retirada (decisões de 16 e 17/11/2026).
 * No dinheiro, leva o valor recebido e o troco, que Pagamentos registra.
 */
export type PedidoRetirado = Evento<
  'PedidoRetirado',
  {
    idPedido: string;
    idPagamento: string;
    forma: FormaDePagamento;
    valorRecebidoCentavos: number;
    trocoCentavos: number;
  }
>;

export type EventoDoComanda =
  | TenantProvisionado
  | PedidoAptoParaProducao
  | PagamentoAprovado
  | PedidoPronto
  | EntregaIniciada
  | EntregaConcluida
  | EntregaMalSucedida
  | PedidoRetirado;
