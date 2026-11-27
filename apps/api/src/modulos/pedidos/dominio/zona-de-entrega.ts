import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import type { Quantia } from '../../../comum/dominio/quantia';

export interface DadosDaZona {
  nome: string;
  taxa: Quantia;
  /** Minutos que a entrega leva até o bairro, somados ao preparo (RF-22, decisão de 26/11/2026). */
  tempoMin: number;
}

function validar(dados: DadosDaZona): DadosDaZona {
  exigir(dados.nome.trim().length > 0, 'NOME_OBRIGATORIO', 'Informe o nome do bairro ou zona.');
  exigir(dados.nome.trim().length <= 80, 'NOME_LONGO', 'O nome do bairro tem no máximo 80 letras.');
  exigir(
    Number.isInteger(dados.tempoMin) && dados.tempoMin >= 0 && dados.tempoMin <= 180,
    'TEMPO_INVALIDO',
    'O tempo até o bairro vai de 0 a 180 minutos.',
  );
  return { ...dados, nome: dados.nome.trim() };
}

/**
 * Bairro ou zona atendida (RF-11): taxa de entrega e tempo até lá. Parar de atender não apaga
 * o bairro (os pedidos antigos apontam para ele); ele só deixa de aparecer na sacola.
 */
export class ZonaDeEntrega {
  private constructor(
    readonly id: string,
    readonly nome: string,
    readonly taxa: Quantia,
    readonly tempoMin: number,
    readonly ativa: boolean,
  ) {}

  static criar(nome: string, taxa: Quantia, tempoMin = 0): ZonaDeEntrega {
    const d = validar({ nome, taxa, tempoMin });
    return new ZonaDeEntrega(novoId(), d.nome, d.taxa, d.tempoMin, true);
  }

  static reconstituir(dados: { id: string; nome: string; taxa: Quantia; tempoMin: number; ativa: boolean }): ZonaDeEntrega {
    return new ZonaDeEntrega(dados.id, dados.nome, dados.taxa, dados.tempoMin, dados.ativa);
  }

  alterada(dados: DadosDaZona): ZonaDeEntrega {
    const d = validar(dados);
    return new ZonaDeEntrega(this.id, d.nome, d.taxa, d.tempoMin, this.ativa);
  }

  comAtendimento(ativa: boolean): ZonaDeEntrega {
    return new ZonaDeEntrega(this.id, this.nome, this.taxa, this.tempoMin, ativa);
  }
}
