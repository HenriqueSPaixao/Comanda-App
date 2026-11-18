import type * as React from 'react';

export interface BotaoProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** primario = marca-acao (o que leva ao pedido); secundario = contorno; fantasma = só texto em marca-texto. */
  variante?: 'primario' | 'secundario' | 'fantasma';
  /** Ocupa a largura toda (rodapé de folha inferior, checkout). */
  bloco?: boolean;
  /** Ícone antes do rótulo: 'mais' | 'menos' | 'sacola' | 'relogio' | 'moto' | 'recibo'. */
  icone?: string;
}
export declare function Botao(props: BotaoProps): React.ReactElement;

export interface SeloProps {
  tom?: 'neutro' | 'marca' | 'destaque' | 'sucesso' | 'forte';
  /** Bolinha antes do texto (status: aberto/fechado). */
  ponto?: boolean;
  children?: React.ReactNode;
}
export declare function Selo(props: SeloProps): React.ReactElement;

export interface AbasCategoriaProps {
  categorias: string[];
  ativa?: string;
  onSelecionar?: (categoria: string) => void;
  /** Gruda no topo ao rolar o cardápio. */
  fixas?: boolean;
  rotulo?: string;
}
export declare function AbasCategoria(props: AbasCategoriaProps): React.ReactElement;

export interface PrecoPorTamanho { tamanho: string; preco: number }
export interface TituloSecaoProps {
  titulo: string;
  /** Faixa de preço da seção inteira (Pequena/Média/Grande). Omita se a seção tem mais de uma faixa. */
  precos?: PrecoPorTamanho[];
  /** Base comum dos sabores ("Todas com mussarela, molho e orégano, salvo indicação."). */
  nota?: string;
  /** Âncora usada pela AbasCategoria. */
  id?: string;
}
export declare function TituloSecao(props: TituloSecaoProps): React.ReactElement;

export interface SeloDoProduto { tom: SeloProps['tom']; texto: string }
export interface CardProdutoProps {
  nome: string;
  descricao?: string;
  /** Em reais (number). Formatado como R$ 0,00. */
  preco: number;
  /** Preço cheio quando há promoção; aparece riscado. */
  precoAntigo?: number;
  /** Mostra "a partir de" (pizza com vários tamanhos). */
  aPartirDe?: boolean;
  /** Sem imagem, o espaço da foto fica reservado com um marcador até a foto chegar. */
  imagem?: string;
  selos?: SeloDoProduto[];
  esgotado?: boolean;
  onAdicionar?: () => void;
  onAbrir?: () => void;
}
export declare function CardProduto(props: CardProdutoProps): React.ReactElement;

export interface SeletorQuantidadeProps {
  valor?: number;
  min?: number;
  max?: number;
  onAlterar?: (valor: number) => void;
  /** Nome do item, para leitores de tela ("Quantidade de Calabresa"). */
  rotulo?: string;
}
export declare function SeletorQuantidade(props: SeletorQuantidadeProps): React.ReactElement;

export interface Opcao {
  id: string;
  nome: string;
  detalhe?: string;
  /** Preço final da opção (ex.: tamanhos). */
  preco?: number;
  /** Valor somado ao item (ex.: borda recheada). */
  acrescimo?: number;
}
export interface GrupoOpcoesProps {
  titulo: string;
  descricao?: string;
  obrigatorio?: boolean;
  opcoes: Opcao[];
  selecionada?: string | null;
  onSelecionar?: (id: string) => void;
}
export declare function GrupoOpcoes(props: GrupoOpcoesProps): React.ReactElement;

export interface BarraCarrinhoProps {
  quantidade: number;
  total: number;
  rotulo?: string;
  onAbrir?: () => void;
}
export declare function BarraCarrinho(props: BarraCarrinhoProps): React.ReactElement | null;

export interface CabecalhoLojaProps {
  nome: string;
  /** Foto de capa (forno, brasa). Recebe degradê até sobreposicao. */
  capa?: string;
  /** Logo branco (logo-branco.png). */
  logo?: string;
  aberto?: boolean;
  horario?: string;
  tempoEntrega?: string;
  /** Menor taxa entre os bairros atendidos; 0 = grátis. */
  taxaEntrega?: number;
  pedidoMinimo?: number;
}
export declare function CabecalhoLoja(props: CabecalhoLojaProps): React.ReactElement;

export interface IconeProps { nome: 'mais' | 'menos' | 'sacola' | 'relogio' | 'moto' | 'recibo' | 'imagem'; espessura?: number; className?: string }
export declare function Icone(props: IconeProps): React.ReactElement;
export declare function formatarPreco(valor: number): string;

declare global {
  interface Window {
    Comanda: {
      Botao: typeof Botao; Selo: typeof Selo; AbasCategoria: typeof AbasCategoria; TituloSecao: typeof TituloSecao; CardProduto: typeof CardProduto;
      SeletorQuantidade: typeof SeletorQuantidade; GrupoOpcoes: typeof GrupoOpcoes; BarraCarrinho: typeof BarraCarrinho;
      CabecalhoLoja: typeof CabecalhoLoja; Icone: typeof Icone; formatarPreco: typeof formatarPreco;
    };
  }
}
