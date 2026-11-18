import type { DadosDaComanda } from '@comanda/contratos';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { EtapaDeProducao, type Etapa } from './etapa-de-producao';

export type TemposPrevistos = Record<Etapa, number>;

export interface ResumoDaComanda {
  idPedido: string;
  numero: number;
  tipo: DadosDaComanda['tipo'];
  canal: string;
  posicao: number;
  itens: DadosDaComanda['itens'];
  observacao?: string;
  /** Etapa corrente; ausente = novo, ainda não começou. */
  etapaAtual?: Etapa;
  pronta: boolean;
  segundosNaFila: number;
  atrasada: boolean;
  /** Texto do botão D da KD-01. */
  proximaAcao?: 'Iniciar preparo' | 'Levar ao forno' | 'Marcar como pronto';
}

export interface EstadoDaComanda {
  dados: DadosDaComanda;
  posicao: number;
  entrouEm: Date;
  etapas: EtapaDeProducao[];
  prontaEm?: Date;
  /** Saiu da faixa de prontos: entregador saiu ou cliente retirou (decisão de 16/11/2026). */
  despachadaEm?: Date;
}

/** O pedido do ponto de vista da cozinha: cópia dos dados e linha do tempo das etapas. */
export class ComandaDeProducao {
  private constructor(private readonly estado: EstadoDaComanda) {}

  static criar(dados: DadosDaComanda, posicao: number, agora: Date): ComandaDeProducao {
    return new ComandaDeProducao({ dados: structuredClone(dados), posicao, entrouEm: agora, etapas: [] });
  }

  static reconstituir(estado: EstadoDaComanda): ComandaDeProducao {
    return new ComandaDeProducao({ ...estado, etapas: [...estado.etapas] });
  }

  get idPedido(): string {
    return this.estado.dados.idPedido;
  }
  get posicao(): number {
    return this.estado.posicao;
  }
  get pronta(): boolean {
    return this.estado.prontaEm !== undefined;
  }
  get prontaEm(): Date | undefined {
    return this.estado.prontaEm;
  }
  get etapas(): readonly EtapaDeProducao[] {
    return this.estado.etapas;
  }
  get despachada(): boolean {
    return this.estado.despachadaEm !== undefined;
  }

  /** Tira a comanda pronta da faixa de prontos. Evento repetido devolve falso. */
  despachar(agora: Date): boolean {
    exigir(this.pronta, 'COMANDA_NAO_PRONTA', 'A comanda ainda não está pronta.');
    if (this.despachada) return false;
    this.estado.despachadaEm = agora;
    return true;
  }

  /**
   * CO-05 / DC-21, 2.2. Novo → Preparando → NoForno → pronta.
   * Devolve verdadeiro quando a comanda fica pronta.
   */
  avancar(agora: Date, temposPrevistos: TemposPrevistos): boolean {
    exigir(!this.pronta, 'COMANDA_PRONTA', 'Esta comanda já está pronta.');
    const atual = this.etapaAberta();
    if (!atual) {
      this.estado.etapas.push(EtapaDeProducao.criar('Preparando', agora, temposPrevistos.Preparando));
      return false;
    }
    atual.concluir(agora);
    if (atual.etapa === 'Preparando') {
      this.estado.etapas.push(EtapaDeProducao.criar('NoForno', agora, temposPrevistos.NoForno));
      return false;
    }
    this.estado.prontaEm = agora;
    return true;
  }

  resumo(agora: Date): ResumoDaComanda {
    const atual = this.etapaAberta();
    const { dados } = this.estado;
    const resumo: ResumoDaComanda = {
      idPedido: dados.idPedido,
      numero: dados.numero,
      tipo: dados.tipo,
      canal: dados.canal,
      posicao: this.estado.posicao,
      itens: dados.itens,
      pronta: this.pronta,
      segundosNaFila: Math.floor(((this.estado.prontaEm ?? agora).getTime() - this.estado.entrouEm.getTime()) / 1000),
      atrasada: atual ? atual.estourouSLA(agora) : false,
    };
    if (dados.observacao) resumo.observacao = dados.observacao;
    if (atual) resumo.etapaAtual = atual.etapa;
    if (!this.pronta) {
      resumo.proximaAcao = !atual ? 'Iniciar preparo' : atual.etapa === 'Preparando' ? 'Levar ao forno' : 'Marcar como pronto';
    }
    return resumo;
  }

  private etapaAberta(): EtapaDeProducao | undefined {
    return this.estado.etapas.find((e) => e.aberta());
  }
}
