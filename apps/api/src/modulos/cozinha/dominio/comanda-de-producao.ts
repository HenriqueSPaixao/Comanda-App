import type { DadosDaComanda } from '@comanda/contratos';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { EtapaDeProducao } from './etapa-de-producao';
import type { FaseDeProducao } from './fase-de-producao';

/** Aguardando: chegou à fase e ninguém começou. EmAndamento: alguém tocou "Começar". */
export type SituacaoDaComanda = 'Aguardando' | 'EmAndamento' | 'Pronta';
export type AcaoNaComanda = 'comecar' | 'concluir';

/** O que o tablet viu ao tocar: protege a fila única quando dois preparadores tocam juntos. */
export interface AcaoEsperada {
  idFase: string;
  acao: AcaoNaComanda;
}

export interface ResumoDaComanda {
  idPedido: string;
  numero: number;
  tipo: DadosDaComanda['tipo'];
  canal: string;
  posicao: number;
  itens: DadosDaComanda['itens'];
  observacao?: string;
  entrouEm: string;
  situacao: SituacaoDaComanda;
  /** Fase em que o pedido está; ausente quando pronto. `ordem` começa em 1. */
  fase?: { id: string; nome: string; ordem: number; total: number };
  /** Desde quando está na situação atual: chegou à fase, começou ou ficou pronto. */
  desde: string;
  /** Tempo previsto da fase em andamento: o cronômetro fica âmbar e depois vermelho. */
  slaMinutos?: number;
  atrasada: boolean;
  /** O botão grande do ticket: "Começar", "Enviar para Forno" ou "Pronto". */
  acao?: { tipo: AcaoNaComanda; rotulo: string };
  prontaEm?: string;
}

export interface EstadoDaComanda {
  dados: DadosDaComanda;
  posicao: number;
  entrouEm: Date;
  /** Cópia das fases da loja na entrada: mudar a configuração não mexe nos pedidos em andamento. */
  roteiro: FaseDeProducao[];
  etapas: EtapaDeProducao[];
  prontaEm?: Date;
  /** Saiu da faixa de prontos: entregador saiu ou cliente retirou (decisão de 16/11/2026). */
  despachadaEm?: Date;
  /** A loja cancelou o pedido (UC08, 27/11/2026): sai das telas, pronto ou não. */
  canceladaEm?: Date;
}

/** O pedido do ponto de vista da cozinha: cópia dos dados, roteiro de fases e o tempo de cada uma. */
export class ComandaDeProducao {
  private constructor(private readonly estado: EstadoDaComanda) {}

  static criar(dados: DadosDaComanda, posicao: number, agora: Date, roteiro: readonly FaseDeProducao[]): ComandaDeProducao {
    exigir(roteiro.length > 0, 'FASES_OBRIGATORIAS', 'A cozinha precisa de pelo menos uma fase.');
    return new ComandaDeProducao({
      dados: structuredClone(dados),
      posicao,
      entrouEm: agora,
      roteiro: roteiro.map((f) => ({ ...f })),
      etapas: [],
    });
  }

  static reconstituir(estado: EstadoDaComanda): ComandaDeProducao {
    return new ComandaDeProducao({ ...estado, roteiro: estado.roteiro.map((f) => ({ ...f })), etapas: [...estado.etapas] });
  }

  get idPedido(): string {
    return this.estado.dados.idPedido;
  }
  get dados(): DadosDaComanda {
    return this.estado.dados;
  }
  get posicao(): number {
    return this.estado.posicao;
  }

  /** RF-71: a fila troca as posições quando alguém muda a ordem (a Fila confere quem pode mudar). */
  trocarPosicao(posicao: number): void {
    this.estado.posicao = posicao;
  }
  get entrouEm(): Date {
    return this.estado.entrouEm;
  }
  get roteiro(): readonly FaseDeProducao[] {
    return this.estado.roteiro;
  }
  get pronta(): boolean {
    return this.estado.prontaEm !== undefined;
  }
  get prontaEm(): Date | undefined {
    return this.estado.prontaEm;
  }
  get despachadaEm(): Date | undefined {
    return this.estado.despachadaEm;
  }
  get etapas(): readonly EtapaDeProducao[] {
    return this.estado.etapas;
  }
  get despachada(): boolean {
    return this.estado.despachadaEm !== undefined;
  }
  get cancelada(): boolean {
    return this.estado.canceladaEm !== undefined;
  }
  get canceladaEm(): Date | undefined {
    return this.estado.canceladaEm;
  }

  /** UC08: a loja cancelou. As fases abertas fecham, e a comanda sai das telas. Repetido devolve falso. */
  cancelar(agora: Date): boolean {
    if (this.cancelada) return false;
    for (const etapa of this.estado.etapas) if (etapa.aberta()) etapa.concluir(agora);
    this.estado.canceladaEm = agora;
    return true;
  }

  /**
   * Ambiente local (gerador de testes): tira o pedido das telas da cozinha, pronto ou não.
   * O pedido não muda de status; em produção, quem tira pedido da fila é o cancelamento (UC08).
   */
  descartarParaTeste(agora: Date): void {
    for (const etapa of this.estado.etapas) if (etapa.aberta()) etapa.concluir(agora);
    this.estado.prontaEm ??= agora;
    this.estado.despachadaEm ??= agora;
  }

  /** Tira a comanda pronta da faixa de prontos. Evento repetido devolve falso. */
  despachar(agora: Date): boolean {
    exigir(this.pronta, 'COMANDA_NAO_PRONTA', 'O pedido ainda não está pronto.');
    if (this.despachada) return false;
    this.estado.despachadaEm = agora;
    return true;
  }

  /**
   * CO-05 / DC-21: o toque no botão do ticket. Na fase atual, o primeiro toque começa
   * ("Começar") e o segundo conclui; concluir a última fase deixa o pedido pronto.
   * Devolve verdadeiro quando o pedido fica pronto.
   */
  avancar(agora: Date, esperada?: AcaoEsperada): boolean {
    exigir(!this.pronta, 'COMANDA_PRONTA', 'Este pedido já está pronto.');
    const { indice, fase, etapa } = this.faseAtual();
    if (esperada) {
      exigir(
        esperada.idFase === fase.id && esperada.acao === (etapa ? 'concluir' : 'comecar'),
        'COMANDA_MUDOU',
        `O pedido ${this.estado.dados.numero} já foi atualizado em outro tablet.`,
      );
    }
    if (!etapa) {
      this.estado.etapas.push(EtapaDeProducao.criar(fase, agora));
      return false;
    }
    etapa.concluir(agora);
    if (indice < this.estado.roteiro.length - 1) return false;
    this.estado.prontaEm = agora;
    return true;
  }

  resumo(agora: Date): ResumoDaComanda {
    const { dados } = this.estado;
    const base = {
      idPedido: dados.idPedido,
      numero: dados.numero,
      tipo: dados.tipo,
      canal: dados.canal,
      posicao: this.estado.posicao,
      itens: dados.itens,
      entrouEm: this.estado.entrouEm.toISOString(),
      ...(dados.observacao ? { observacao: dados.observacao } : {}),
    };
    if (this.estado.prontaEm) {
      const prontaEm = this.estado.prontaEm.toISOString();
      return { ...base, situacao: 'Pronta', desde: prontaEm, prontaEm, atrasada: false };
    }
    const { indice, fase, etapa } = this.faseAtual();
    const ultima = indice === this.estado.roteiro.length - 1;
    const anterior = this.estado.etapas[indice - 1];
    const resumo: ResumoDaComanda = {
      ...base,
      situacao: etapa ? 'EmAndamento' : 'Aguardando',
      fase: { id: fase.id, nome: fase.nome, ordem: indice + 1, total: this.estado.roteiro.length },
      desde: (etapa?.iniciadaEm ?? anterior?.concluidaEm ?? this.estado.entrouEm).toISOString(),
      atrasada: etapa ? etapa.estourouSLA(agora) : false,
      acao: etapa
        ? { tipo: 'concluir', rotulo: ultima ? 'Pronto' : `Enviar para ${this.estado.roteiro[indice + 1]?.nome ?? ''}` }
        : { tipo: 'comecar', rotulo: 'Começar' },
    };
    if (etapa) resumo.slaMinutos = etapa.tempoPrevistoMin;
    return resumo;
  }

  /** A fase em que o pedido está: a primeira sem etapa concluída. Só chamar antes de pronta. */
  private faseAtual(): { indice: number; fase: FaseDeProducao; etapa?: EtapaDeProducao } {
    const indice = this.estado.etapas.filter((e) => !e.aberta()).length;
    const fase = this.estado.roteiro[indice];
    exigir(fase, 'COMANDA_PRONTA', 'Este pedido já passou por todas as fases.');
    const etapa = this.estado.etapas[indice];
    return etapa ? { indice, fase, etapa } : { indice, fase };
  }
}
