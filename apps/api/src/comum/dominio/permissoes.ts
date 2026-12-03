/**
 * Papéis e o que cada um pode fazer (rodada 6, decisão de 25/11/2026). Gestor e Balcão são
 * pessoas; Cozinha é o tablet conectado por código. As permissões ação por ação, que o
 * gestor liga e desliga para cada pessoa, esperam a Forneria pedir (CO-D101); o registro de
 * quem fez o quê (a outra metade do RF-74) foi feito em 01/12/2026 (registro-de-acoes.ts).
 */
export type PapelDeAcesso = 'Gestor' | 'Balcao' | 'Cozinha';

export const ACOES = [
  'cardapio', // cardápio, etiquetas, promoções, combos e esgotados
  'cozinha.configurar', // fases da cozinha
  'testes', // aba Testes (só no ambiente local)
  'equipe', // pessoas e tablets
  'fila', // fila do balcão (PN-03)
  'lancamento', // novo pedido pelo balcão (UC06)
  'retirada', // retirada no balcão
  'entregas', // enviar ao entregador e a lista de entregadores
  'cozinha.operar', // fila da cozinha e os toques de cada fase
  'loja', // configurações da loja: horário, mínimo, preparo e bairros (UC10)
  'loja.pausar', // pausar e reabrir os pedidos na correria (UC10)
  'pagamento.liberar', // liberar o Pix pago com valor diferente, depois de conferir no gateway (26/11/2026)
  'pedido.cancelar', // cancelar o pedido, com o motivo (UC08, 27/11/2026)
  'fechamento', // fechamento do dia: vendas, cancelados e o acerto dos entregadores (27/11/2026)
] as const;
export type Acao = (typeof ACOES)[number];

const DO_PAPEL: Record<PapelDeAcesso, readonly Acao[]> = {
  Gestor: ACOES,
  Balcao: ['fila', 'lancamento', 'retirada', 'entregas', 'cozinha.operar', 'loja.pausar', 'pedido.cancelar'],
  Cozinha: ['cozinha.operar', 'entregas'],
};

export function pode(papel: PapelDeAcesso, acao: Acao): boolean {
  return DO_PAPEL[papel].includes(acao);
}
