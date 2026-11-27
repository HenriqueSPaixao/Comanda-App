import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { Telefone } from '../../../comum/dominio/telefone';

interface EstadoDoEntregador {
  id: string;
  nome: string;
  telefone: Telefone;
  /** Fora da lista: some dos botões do envio, mas o histórico das entregas continua. */
  ativo: boolean;
}

/**
 * Entregador guardado pela loja (decisão de 25/11/2026): nome e WhatsApp que recebe as
 * entregas. Sem login no Ciclo 1; o cadastro completo (UC11) é do Ciclo 3.
 */
export class Entregador {
  private constructor(private readonly estado: EstadoDoEntregador) {}

  static criar(nome: string, telefone: string): Entregador {
    return new Entregador({ id: novoId(), nome: Entregador.nomeValido(nome), telefone: Telefone.de(telefone), ativo: true });
  }

  static reconstituir(dados: { id: string; nome: string; telefone: string; ativo?: boolean }): Entregador {
    return new Entregador({ id: dados.id, nome: dados.nome, telefone: Telefone.de(dados.telefone), ativo: dados.ativo ?? true });
  }

  private static nomeValido(nome: string): string {
    const limpo = nome.trim();
    exigir(limpo.length > 0, 'NOME_OBRIGATORIO', 'Informe o nome do entregador.');
    exigir(limpo.length <= 120, 'NOME_LONGO', 'O nome tem no máximo 120 caracteres.');
    return limpo;
  }

  get id(): string {
    return this.estado.id;
  }
  get nome(): string {
    return this.estado.nome;
  }
  get telefone(): Telefone {
    return this.estado.telefone;
  }
  get ativo(): boolean {
    return this.estado.ativo;
  }

  /** Confere os dois antes de trocar: nada muda se um deles for inválido. */
  atualizar(nome: string, telefone: string): void {
    const novoNome = Entregador.nomeValido(nome);
    const novoTelefone = Telefone.de(telefone);
    this.estado.nome = novoNome;
    this.estado.telefone = novoTelefone;
  }

  tirarDaLista(): void {
    this.estado.ativo = false;
  }

  /** Recebeu uma entrega de novo pelo mesmo WhatsApp: volta aos botões, com o nome digitado agora. */
  voltarParaALista(nome: string): void {
    this.estado.nome = Entregador.nomeValido(nome);
    this.estado.ativo = true;
  }
}
