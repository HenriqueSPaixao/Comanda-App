/** Sala da fila da loja: KDS das estações e fila do painel. */
export const salaDaFila = (idTenant: string) => `fila:${idTenant}`;
/** Sala de um pedido: o acompanhamento do cliente (LJ-04). */
export const salaDoPedido = (idPedido: string) => `pedido:${idPedido}`;

/**
 * Aviso para as telas. Leva só o que mudou ("a fila mudou", "o pedido está Pronto");
 * a tela busca os dados pela API, que confere o restaurante e o acesso.
 */
export interface AvisoDeTempoReal {
  sala: string;
  evento: 'fila' | 'pedido';
  dados: Record<string, unknown>;
}

type Ouvinte = (aviso: AvisoDeTempoReal) => void;

/**
 * CanalTempoReal (artefato 18 §5): o "GerenciadorDeEventos" entre os controladores e
 * as telas. O controlador avisa depois de gravar; o gateway WebSocket assina e entrega
 * às salas. No monólito é um assinante na memória; com mais de uma cópia da API, o
 * gateway passa a usar o adaptador do Redis (regra R7) e este canal não muda.
 */
export class CanalTempoReal {
  private readonly ouvintes = new Set<Ouvinte>();

  avisar(aviso: AvisoDeTempoReal): void {
    for (const ouvinte of this.ouvintes) {
      try {
        ouvinte(aviso);
      } catch {
        // tela fora do ar não pode derrubar a operação que já foi gravada
      }
    }
  }

  /** Devolve a função que cancela a assinatura. */
  assinar(ouvinte: Ouvinte): () => void {
    this.ouvintes.add(ouvinte);
    return () => this.ouvintes.delete(ouvinte);
  }
}
