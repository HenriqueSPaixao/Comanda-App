import type { Acao, PapelDeAcesso } from './permissoes';

/** RF-74: quem fez, como a sessão dizia naquele momento (o nome e o papel ficam como eram). */
export interface QuemFez {
  tipo: 'Pessoa' | 'Tablet';
  id: string;
  nome: string;
  papel: PapelDeAcesso;
}

/** Sobre o que foi a ação, quando é um pedido (para achar o histórico dele). */
export interface AlvoDaAcao {
  tipo: 'Pedido';
  id: string;
}

export interface EntradaDoRegistro {
  quem: QuemFez;
  acao: Acao;
  /** A frase sem o nome, no passado: "cancelou o pedido nº 12: Cliente desistiu". */
  texto: string;
  alvo?: AlvoDaAcao;
}
