import { exigir } from '../../../comum/dominio/erro-de-dominio';
import type { FaseDeProducao } from './fase-de-producao';

export interface EstadoDaEtapa {
  idFase: string;
  /** Cópia do nome da fase: renomear a fase depois não muda o histórico. */
  nomeFase: string;
  iniciadaEm: Date;
  concluidaEm?: Date;
  tempoPrevistoMin: number;
}

/** O trabalho de uma fase num pedido, com o tempo real (RF-21, RF-23). */
export class EtapaDeProducao {
  private constructor(private readonly estado: EstadoDaEtapa) {}

  static criar(fase: FaseDeProducao, agora: Date): EtapaDeProducao {
    return new EtapaDeProducao({
      idFase: fase.id,
      nomeFase: fase.nome,
      iniciadaEm: agora,
      tempoPrevistoMin: fase.tempoPrevistoMin,
    });
  }

  static reconstituir(estado: EstadoDaEtapa): EtapaDeProducao {
    return new EtapaDeProducao({ ...estado });
  }

  get idFase(): string {
    return this.estado.idFase;
  }
  get nomeFase(): string {
    return this.estado.nomeFase;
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
    exigir(this.aberta(), 'ETAPA_CONCLUIDA', 'Esta fase já foi concluída.');
    this.estado.concluidaEm = agora;
  }

  /** Alerta de SLA: agora − início > tempo previsto (atributo derivado /estourouSLA). */
  estourouSLA(agora: Date): boolean {
    const fim = this.estado.concluidaEm ?? agora;
    return fim.getTime() - this.estado.iniciadaEm.getTime() > this.estado.tempoPrevistoMin * 60_000;
  }
}
