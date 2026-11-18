import { exigir } from '../../../comum/dominio/erro-de-dominio';

/** Etapas com tempo medido. "Pronto" não é etapa: é o estado final da comanda (CO-05). */
export type Etapa = 'Preparando' | 'NoForno';

export interface EstadoDaEtapa {
  etapa: Etapa;
  iniciadaEm: Date;
  concluidaEm?: Date;
  tempoPrevistoMin: number;
}

/** Um trecho da produção, com o tempo real (RF-21, RF-23). */
export class EtapaDeProducao {
  private constructor(private readonly estado: EstadoDaEtapa) {}

  static criar(etapa: Etapa, agora: Date, tempoPrevistoMin: number): EtapaDeProducao {
    exigir(
      Number.isInteger(tempoPrevistoMin) && tempoPrevistoMin > 0,
      'TEMPO_INVALIDO',
      'O tempo previsto deve ser um número inteiro de minutos.',
    );
    return new EtapaDeProducao({ etapa, iniciadaEm: agora, tempoPrevistoMin });
  }

  static reconstituir(estado: EstadoDaEtapa): EtapaDeProducao {
    return new EtapaDeProducao({ ...estado });
  }

  get etapa(): Etapa {
    return this.estado.etapa;
  }
  get iniciadaEm(): Date {
    return this.estado.iniciadaEm;
  }
  get concluidaEm(): Date | undefined {
    return this.estado.concluidaEm;
  }
  get tempoPrevistoMin(): number {
    return this.estado.tempoPrevistoMin;
  }

  aberta(): boolean {
    return this.estado.concluidaEm === undefined;
  }

  concluir(agora: Date): void {
    exigir(this.aberta(), 'ETAPA_CONCLUIDA', 'Esta etapa já foi concluída.');
    this.estado.concluidaEm = agora;
  }

  /** Alerta de SLA: agora − início > tempo previsto (atributo derivado /estourouSLA). */
  estourouSLA(agora: Date): boolean {
    const fim = this.estado.concluidaEm ?? agora;
    return fim.getTime() - this.estado.iniciadaEm.getTime() > this.estado.tempoPrevistoMin * 60_000;
  }
}
