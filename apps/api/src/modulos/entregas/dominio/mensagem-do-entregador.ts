import { exigir } from '../../../comum/dominio/erro-de-dominio';
import type { Telefone } from '../../../comum/dominio/telefone';

/** Um pedido dentro da mensagem: o que a Entrega mostra mais o link único dela. */
export interface ParadaDaMensagem {
  numero: number;
  clienteNome: string;
  endereco: string;
  itens: string;
  cobrar: string;
  linkRota: string;
  /** Só quando o cliente marcou o ponto (RF-80). */
  linkWaze?: string;
  /** Ponto com precisão pior que 100 m. */
  pontoAproximadoM?: number;
  linkDaEntrega: string;
}

/**
 * Texto que vai ao WhatsApp do entregador (RF-75). Vários pedidos da mesma saída vão numa
 * mensagem só, cada um com o seu link (decisão de 25/11/2026). A saudação não usa "da" ou
 * "do" antes do nome da loja, que é de cada contratante.
 */
export function mensagemDoEntregador(nomeDaLoja: string, nomeDoEntregador: string, paradas: ParadaDaMensagem[]): string {
  exigir(paradas.length > 0, 'SEM_PEDIDOS', 'Escolha pelo menos um pedido para enviar.');
  const primeiroNome = nomeDoEntregador.trim().split(/\s+/)[0];
  const quantas = paradas.length === 1 ? '1 entrega' : `${paradas.length} entregas`;
  const blocos = paradas.map((p) =>
    [
      `*Pedido nº ${p.numero}* · ${p.clienteNome}`,
      p.endereco,
      p.itens,
      p.cobrar,
      ...(p.pontoAproximadoM ? [`Localização aproximada (± ${p.pontoAproximadoM} m): confirme com o cliente`] : []),
      `Rota: ${p.linkRota}`,
      ...(p.linkWaze ? [`Waze: ${p.linkWaze}`] : []),
      `Saída e entrega: ${p.linkDaEntrega}`,
    ].join('\n'),
  );
  return [`Olá, ${primeiroNome}! ${quantas} · ${nomeDaLoja}`, ...blocos].join('\n\n');
}

/**
 * Modo link (RF-77, regra 1): abre o WhatsApp do aparelho, conectado ao número da loja,
 * com o número do entregador e o texto prontos. Custo zero; o operador toca em enviar.
 */
export function linkDoWhatsApp(telefone: Telefone, texto: string): string {
  return `https://wa.me/${telefone.digitos}?text=${encodeURIComponent(texto)}`;
}
