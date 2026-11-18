import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { Telefone } from '../../../comum/dominio/telefone';

/** Registro mínimo do Ciclo 1: nome e WhatsApp que recebe a entrega (UC11 é do Ciclo 3). */
export class Entregador {
  private constructor(
    readonly id: string,
    readonly nome: string,
    readonly telefone: Telefone,
  ) {}

  static criar(nome: string, telefone: string): Entregador {
    exigir(nome.trim().length > 0, 'NOME_OBRIGATORIO', 'Informe o nome do entregador.');
    return new Entregador(novoId(), nome.trim(), Telefone.de(telefone));
  }

  static reconstituir(dados: { id: string; nome: string; telefone: string }): Entregador {
    return new Entregador(dados.id, dados.nome, Telefone.de(dados.telefone));
  }
}
