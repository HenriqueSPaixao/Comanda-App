import type * as React from 'react';

export type NomeIcone = 'check' | 'x' | 'alerta' | 'relogio' | 'chama' | 'sino' | 'moto' | 'sacola' | 'recibo';

export interface BotaoProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** primario = marca-acao; secundario = contorno; perigo = recusar/cancelar; fantasma = só texto. */
  variante?: 'primario' | 'secundario' | 'perigo' | 'fantasma';
  /** 'cozinha' = 56px de altura e texto kds-acao, para o KDS. */
  tamanho?: 'padrao' | 'cozinha';
  bloco?: boolean;
  icone?: NomeIcone;
}
export declare function Botao(props: BotaoProps): React.ReactElement;

export type Status = 'novo' | 'preparo' | 'forno' | 'pronto' | 'atrasado' | 'conferir';
export interface SeloStatusProps {
  status: Status;
  /** Troca o texto padrão do status. */
  children?: React.ReactNode;
}
export declare function SeloStatus(props: SeloStatusProps): React.ReactElement;

export interface CronometroProps {
  /** Segundos desde o pedido (estático). */
  segundos?: number;
  /** Timestamp (ms) do pedido: o cronômetro passa a contar sozinho. */
  inicio?: number;
  /** Tempo de preparo previsto: a partir de 80% fica em atenção, a partir de 100% fica atrasado. */
  slaMinutos?: number;
}
export declare function Cronometro(props: CronometroProps): React.ReactElement;

export interface ItemTicket { qtd: number; nome: string; detalhes?: string[] }
export interface TicketPedidoProps {
  numero: number | string;
  tipo?: 'Entrega' | 'Retirada';
  /** Hora do pedido, 24h ("19:42"). */
  hora?: string;
  status?: 'novo' | 'preparo' | 'forno' | 'pronto';
  segundos?: number;
  slaMinutos?: number;
  itens: ItemTicket[];
  observacao?: string;
  acao?: { rotulo: string; variante?: BotaoProps['variante']; onClick?: () => void };
}
export declare function TicketPedido(props: TicketPedidoProps): React.ReactElement;

export interface ConferenciaPixProps {
  numero: number | string;
  cliente?: string;
  /** Valor esperado do pedido, em reais. */
  valor: number;
  /** "Hoje, 19:47". */
  enviadoEm?: string;
  /** URL da imagem do comprovante. */
  comprovante?: string;
  onVerComprovante?: () => void;
  onConfirmar?: () => void;
  onRecusar?: () => void;
}
export declare function ConferenciaPix(props: ConferenciaPixProps): React.ReactElement;

export interface IconeProps { nome: NomeIcone; espessura?: number; className?: string }
export declare function Icone(props: IconeProps): React.ReactElement;
export declare function formatarPreco(valor: number): string;
export declare function formatarTempo(segundos: number): string;

declare global {
  interface Window {
    ComandaPainel: {
      Botao: typeof Botao; SeloStatus: typeof SeloStatus; Cronometro: typeof Cronometro;
      TicketPedido: typeof TicketPedido; ConferenciaPix: typeof ConferenciaPix;
      Icone: typeof Icone; formatarPreco: typeof formatarPreco; formatarTempo: typeof formatarTempo;
    };
  }
}
