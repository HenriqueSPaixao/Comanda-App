import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import type { Quantia } from '../../../comum/dominio/quantia';

/** Bairro ou zona atendida, com a taxa de entrega (RF-11). */
export class ZonaDeEntrega {
  private constructor(
    readonly id: string,
    readonly nome: string,
    readonly taxa: Quantia,
  ) {}

  static criar(nome: string, taxa: Quantia): ZonaDeEntrega {
    exigir(nome.trim().length > 0, 'NOME_OBRIGATORIO', 'Informe o nome do bairro ou zona.');
    return new ZonaDeEntrega(novoId(), nome.trim(), taxa);
  }

  static reconstituir(dados: { id: string; nome: string; taxa: Quantia }): ZonaDeEntrega {
    return new ZonaDeEntrega(dados.id, dados.nome, dados.taxa);
  }
}
