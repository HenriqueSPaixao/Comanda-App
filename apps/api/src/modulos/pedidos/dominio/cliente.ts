import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { Telefone } from '../../../comum/dominio/telefone';

export interface DadosDoContato {
  nome: string;
  telefone: string;
}

/** Captura mínima de cliente do Ciclo 1: nome e telefone, sem conta. */
export class Cliente {
  private constructor(
    readonly id: string,
    readonly nome: string,
    readonly telefone: Telefone,
  ) {}

  static criar(contato: DadosDoContato): Cliente {
    const nome = contato.nome.trim();
    exigir(nome.length > 0, 'NOME_OBRIGATORIO', 'Informe o seu nome.');
    exigir(nome.length <= 120, 'NOME_LONGO', 'O nome tem no máximo 120 caracteres.');
    return new Cliente(novoId(), nome, Telefone.de(contato.telefone));
  }

  static reconstituir(dados: { id: string; nome: string; telefone: string }): Cliente {
    return new Cliente(dados.id, dados.nome, Telefone.de(dados.telefone));
  }
}
