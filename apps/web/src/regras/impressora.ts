// Impressão automática da comanda (RF-46, 01/12/2026). Funções puras, com teste (impressora.test.ts).
import type { VisaoDoPedido } from '../api';

export type Largura = 58 | 80;
export type FormatoDaComanda = 'completa' | 'reduzida';

/** A impressora térmica ligada a ESTE computador: cada balcão configura a sua. */
export interface Impressora {
  /** Imprime sozinho cada pedido que entra na cozinha. */
  ligada: boolean;
  largura: Largura;
  /** Completa: cliente, endereço, valores e pagamento. Reduzida: só o que a produção precisa. */
  formato: FormatoDaComanda;
}

export const IMPRESSORA_PADRAO: Impressora = { ligada: false, largura: 80, formato: 'completa' };

/** Onde fica no navegador (só deste computador). */
export const CHAVE_DA_IMPRESSORA = 'comanda:impressora';
export const CHAVE_DOS_IMPRESSOS = 'comanda:impressos';

const DOIS_DIAS_MS = 2 * 24 * 60 * 60 * 1000;
/** Pedido confirmado há mais tempo que isto não sai sozinho (só à mão): o Pix vence em 30 min. */
const JANELA_DA_IMPRESSAO_MS = 2 * 60 * 60 * 1000;

function json(texto: string | null): unknown {
  if (!texto) return undefined;
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    return undefined;
  }
}

/** A configuração gravada; o que estiver estranho volta ao padrão. */
export function lerImpressora(texto: string | null): Impressora {
  const v = json(texto);
  if (!v || typeof v !== 'object') return { ...IMPRESSORA_PADRAO };
  const { ligada, largura, formato } = v as Record<string, unknown>;
  if (typeof ligada !== 'boolean' || (largura !== 58 && largura !== 80) || (formato !== 'completa' && formato !== 'reduzida')) {
    return { ...IMPRESSORA_PADRAO };
  }
  return { ligada, largura, formato };
}

/** Os pedidos que já saíram nesta impressora (id → quando), só os dos últimos dois dias. */
export function lerImpressos(texto: string | null, agora: Date): Map<string, string> {
  const v = json(texto);
  const mapa = new Map<string, string>();
  if (!v || typeof v !== 'object') return mapa;
  for (const [id, quando] of Object.entries(v as Record<string, unknown>)) {
    if (typeof quando !== 'string') continue;
    const instante = Date.parse(quando);
    if (Number.isFinite(instante) && agora.getTime() - instante <= DOIS_DIAS_MS) mapa.set(id, quando);
  }
  return mapa;
}

export function gravarImpressos(impressos: ReadonlyMap<string, string>): string {
  return JSON.stringify(Object.fromEntries(impressos));
}

/**
 * Os pedidos que entraram na cozinha e ainda não saíram na impressora, do mais antigo para o
 * mais novo. Só os confirmados nas últimas 2 horas: pedido de outro dia parado na cozinha não
 * sai sozinho (erro de 01/12/2026, quando saíram todos de uma vez).
 */
export function pedidosParaImprimir(pedidos: readonly VisaoDoPedido[], impressos: ReadonlyMap<string, string>, agora: Date): VisaoDoPedido[] {
  const desde = agora.getTime() - JANELA_DA_IMPRESSAO_MS;
  return pedidos
    .filter((p) => p.status === 'EmProducao' && !impressos.has(p.id) && Date.parse(p.confirmadoEm ?? '') >= desde)
    .sort((a, b) => (a.confirmadoEm ?? '').localeCompare(b.confirmadoEm ?? '') || (a.numero ?? 0) - (b.numero ?? 0));
}

/** Ao ligar a impressão: os que já estão na cozinha contam como impressos (a fila inteira não sai de uma vez). */
export function jaNaCozinha(pedidos: readonly VisaoDoPedido[]): string[] {
  return pedidos.filter((p) => p.status === 'EmProducao').map((p) => p.id);
}
