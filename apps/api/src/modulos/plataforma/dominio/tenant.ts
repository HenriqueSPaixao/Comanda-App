import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { ContaDeAcesso } from './conta-de-acesso';
import { Documento } from './documento';

export type StatusDoTenant = 'Ativo' | 'Suspenso';

export interface DadosDoContratante {
  nome: string;
  documento: string;
}

/** Nome de host: letras minúsculas, números e hífens, com pelo menos um ponto. */
const DOMINIO = /^(?=.{4,120}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

/** Contratante white-label: um restaurante com os seus dados isolados (RF-36, RF-38). */
export class Tenant {
  private constructor(
    readonly id: string,
    readonly nome: string,
    readonly documento: Documento,
    readonly dominio: string,
    private _status: StatusDoTenant,
    readonly dataCadastro: Date,
    private readonly contas: ContaDeAcesso[],
  ) {}

  /** CO-07 / DC-01, 2. Documento inválido rejeita a criação. */
  static criar(dados: DadosDoContratante, dominio: string, agora: Date): Tenant {
    const nome = dados.nome.trim();
    exigir(nome.length > 0, 'NOME_OBRIGATORIO', 'Informe o nome do contratante.');
    exigir(nome.length <= 120, 'NOME_LONGO', 'O nome tem no máximo 120 caracteres.');
    const host = dominio.trim().toLowerCase();
    exigir(DOMINIO.test(host), 'DOMINIO_INVALIDO', 'Endereço de acesso inválido.');
    return new Tenant(novoId(), nome, Documento.de(dados.documento), host, 'Ativo', agora, []);
  }

  static reconstituir(dados: {
    id: string;
    nome: string;
    documento: string;
    dominio: string;
    status: StatusDoTenant;
    dataCadastro: Date;
    contas: ContaDeAcesso[];
  }): Tenant {
    return new Tenant(
      dados.id,
      dados.nome,
      Documento.de(dados.documento),
      dados.dominio,
      dados.status,
      dados.dataCadastro,
      [...dados.contas],
    );
  }

  get status(): StatusDoTenant {
    return this._status;
  }
  get contasDeAcesso(): readonly ContaDeAcesso[] {
    return this.contas;
  }

  /** DC-02, 2: cria o acesso do gestor e devolve a senha temporária. */
  criarAcessoDoGestor(email: string): string {
    exigir(
      !this.contas.some((c) => c.email === email.trim().toLowerCase()),
      'EMAIL_EM_USO',
      'Este e-mail já tem acesso a este tenant.',
    );
    const { conta, senhaTemporaria } = ContaDeAcesso.criar(email, 'Gestor');
    this.contas.push(conta);
    return senhaTemporaria;
  }
}
