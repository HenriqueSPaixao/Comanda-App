// Contratos compartilhados entre módulos (regra R2 do artefato 18).
// Só dados serializáveis: o que atravessa uma Fachada ou viaja num evento.
// Dinheiro sempre em centavos (inteiro), para não perder precisão.

export type TipoDePedido = 'Entrega' | 'Retirada';
/**
 * Glossário (artefato 02): Pix pelo gateway; PixManual = já pago na chave da loja e
 * conferido pelo balcão (RF-42); CartaoNaEntrega = crédito ou débito na maquininha (RF-84).
 */
export type FormaDePagamento = 'Pix' | 'Dinheiro' | 'PixManual' | 'CartaoNaEntrega';
export type StatusDoPagamento =
  | 'Pendente'
  | 'Aprovado'
  | 'PendenteRecebimento'
  | 'Recebido'
  | 'Expirado'
  /** Pix pago com valor diferente do pedido: espera o gestor conferir e liberar (26/11/2026). */
  | 'Divergente'
  // Pedido cancelado pela loja (UC08, 27/11/2026):
  /** Nenhum dinheiro tinha entrado: o pagamento só deixou de valer. */
  | 'Cancelado'
  /** O estorno foi pedido ao gateway e espera a resposta. */
  | 'EstornoPedido'
  | 'Estornado'
  /** A loja precisa devolver à mão (Pix na chave da loja, ou o gateway recusou o estorno). */
  | 'ADevolver'
  /** O dinheiro ficou com a loja, e o cliente foi compensado do jeito combinado. */
  | 'Compensado';

/** O que a loja faz com o dinheiro que já entrou, ao cancelar o pedido (decisão de 27/11/2026). */
export type DevolucaoDoPagamento = 'Estornar' | 'DevolverAMao' | 'Compensar';
export type TipoDeBaixa = 'JaPagoOnline' | 'RecebidoDinheiro' | 'RecebidoCartao';

// ---- Cardápio → Pedidos (cotar, DC-08) -------------------------------------

export interface OpcaoAplicada {
  idOpcao: string;
  nome: string;
  precoCobradoCentavos: number;
}

/** Promoção da loja que baixou o preço de um item (RF-82). */
export interface PromocaoAplicada {
  id: string;
  nome: string;
  /** Marcada pela loja para somar com as outras (opções avançadas). */
  acumula: boolean;
}

export interface ItemCotado {
  idItem: string;
  nome: string;
  /** Meio a meio: o 2º sabor é outro item do cardápio. */
  idSegundoSabor?: string;
  nomeSegundoSabor?: string;
  /** Preço de uma unidade, já com tamanho, meio a meio, promoções e acréscimos. */
  precoUnitarioCentavos: number;
  /** Preço da unidade antes da borda e dos extras: é sobre ele que vale a 2ª pizza. */
  precoBaseCentavos: number;
  /** Só quando uma promoção baixou o preço: o preço da unidade sem a promoção. */
  precoSemPromocaoCentavos?: number;
  /** Só quando uma promoção baixou o preço. */
  promocoes?: PromocaoAplicada[];
  opcoesAplicadas: OpcaoAplicada[];
  /** Só no combo (RF-81): o que o cliente escolheu em cada grupo. `idItem` é o id do combo. */
  componentes?: ComponenteDoCombo[];
}

/** Item escolhido dentro do combo, como a sacola e a cozinha mostram. */
export interface ComponenteDoCombo {
  /** "Calabresa / Guadalupe (Grande)". */
  nome: string;
  /** Borda e extras: "Catupiry". */
  detalhes: string[];
}

/** Uma escolha do cliente num grupo do combo (LJ-02). */
export interface EscolhaNoCombo {
  idGrupo: string;
  idItem: string;
  idSegundoSabor?: string;
  /** Borda e extras do item; o tamanho vem do grupo. */
  idsOpcoes: string[];
}

/** 2ª pizza com desconto valendo agora: o desconto vai na mais barata de cada par. */
export interface SegundaPizzaDoPedido extends PromocaoAplicada {
  /** Itens que contam como pizza para formar os pares. */
  idsItens: string[];
  forma: 'Percentual' | 'ValorFixo';
  /** Percentual inteiro (50 = 50%) ou centavos. */
  valor: number;
}

/** Promoções que valem sobre o pedido inteiro, e não sobre um item (RF-82). */
export interface PromocoesDoPedido {
  segundaPizza: SegundaPizzaDoPedido[];
  /** A de menor valor mínimo, quando há mais de uma valendo. */
  entregaGratis?: { id: string; nome: string; aPartirDeCentavos: number };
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

/** Ponto de entrega (RF-78): coordenadas do lugar e a precisão do aparelho, em metros. */
export interface PontoNoMapa {
  latitude: number;
  longitude: number;
  precisaoM?: number;
}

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
  /** Cartão na entrega: o entregador leva a maquininha nesta modalidade. */
  cartao?: 'Credito' | 'Debito';
  /** Onde entregar, quando o cliente marcou (RF-80): a rota vai até o ponto. */
  ponto?: PontoNoMapa;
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
/** O Pix venceu sem pagamento, segundo o gateway: o pedido é cancelado (decisão de 26/11/2026). */
export type PagamentoExpirado = Evento<'PagamentoExpirado', { idPedido: string }>;
/**
 * A loja cancelou o pedido (UC08, 27/11/2026): a cozinha tira a comanda, a entrega aberta fecha
 * e o Pagamentos cuida do dinheiro conforme a escolha da loja.
 */
export type PedidoCancelado = Evento<'PedidoCancelado', { idPedido: string; idPagamento?: string; devolucao?: DevolucaoDoPagamento }>;
/** O Pix entrou com valor diferente do pedido: o painel avisa e o gestor confere (decisão de 26/11/2026). */
export type PagamentoDivergente = Evento<'PagamentoDivergente', { idPedido: string; valorPagoCentavos: number }>;
export type PedidoPronto = Evento<'PedidoPronto', { idPedido: string }>;
/** O entregador tocou em "Saí para entrega" (UC17). O id da entrega separa um reenvio do anterior. */
export type EntregaIniciada = Evento<'EntregaIniciada', { idPedido: string; idEntrega: string }>;
export type EntregaConcluida = Evento<
  'EntregaConcluida',
  {
    idPedido: string;
    idEntrega: string;
    idPagamento: string;
    tipoBaixa: TipoDeBaixa;
    valorRecebidoCentavos: number;
    trocoCentavos: number;
  }
>;
/** "Não consegui entregar": o pedido volta à fila com o motivo (decisão de 25/11/2026). */
export type EntregaMalSucedida = Evento<'EntregaMalSucedida', { idPedido: string; idEntrega: string; motivo: string }>;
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
  | PagamentoExpirado
  | PagamentoDivergente
  | PedidoCancelado
  | PedidoPronto
  | EntregaIniciada
  | EntregaConcluida
  | EntregaMalSucedida
  | PedidoRetirado;
