import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { ContaDeAcesso, type Papel } from './conta-de-acesso';
import { Documento } from './documento';

export type StatusDoTenant = 'Ativo' | 'Suspenso';

export interface DadosDoContratante {
  /** Nome da loja, o que aparece para o cliente e no painel. */
  nome: string;
  /** Razão social de quem contrata (CP-01 · A); sem ela, vale o nome da loja. */
  contratante?: string;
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
    readonly contratante: string,
  ) {}

  /** CO-07 / DC-01, 2. Documento inválido rejeita a criação. */
  static criar(dados: DadosDoContratante, dominio: string, agora: Date): Tenant {
    const nome = dados.nome.trim();
    exigir(nome.length > 0, 'NOME_OBRIGATORIO', 'Informe o nome do contratante.');
    exigir(nome.length <= 120, 'NOME_LONGO', 'O nome tem no máximo 120 caracteres.');
    const host = dominio.trim().toLowerCase();
    exigir(DOMINIO.test(host), 'DOMINIO_INVALIDO', 'Endereço de acesso inválido.');
    const contratante = dados.contratante?.trim() || nome;
    exigir(contratante.length <= 120, 'NOME_LONGO', 'O nome do contratante tem no máximo 120 caracteres.');
    return new Tenant(novoId(), nome, Documento.de(dados.documento), host, 'Ativo', agora, [], contratante);
  }

  static reconstituir(dados: {
    id: string;
    nome: string;
    documento: string;
    dominio: string;
    status: StatusDoTenant;
    dataCadastro: Date;
    contas: ContaDeAcesso[];
    contratante?: string;
  }): Tenant {
    return new Tenant(
      dados.id,
      dados.nome,
      Documento.de(dados.documento),
      dados.dominio,
      dados.status,
      dados.dataCadastro,
      [...dados.contas],
      dados.contratante ?? dados.nome,
    );
  }

  get status(): StatusDoTenant {
    return this._status;
  }

  /** UC22: tira a loja do ar (o site e o painel mostram "fora do ar"). Repetir não muda nada. */
  suspender(): boolean {
    if (this._status === 'Suspenso') return false;
    this._status = 'Suspenso';
    return true;
  }

  reativar(): boolean {
    if (this._status === 'Ativo') return false;
    this._status = 'Ativo';
    return true;
  }
  get contasDeAcesso(): readonly ContaDeAcesso[] {
    return this.contas;
  }

  /** DC-02, 2: cria o acesso do gestor e devolve a senha temporária (UC20). */
  criarAcessoDoGestor(email: string, nome = 'Gestor'): string {
    return this.criarAcesso(nome, email, 'Gestor');
  }

  /** Rodada 6: o gestor cadastra uma pessoa da equipe; a senha temporária sai uma única vez. */
  criarAcesso(nome: string, email: string, papel: Papel): string {
    exigir(
      !this.contas.some((c) => c.email === email.trim().toLowerCase()),
      'EMAIL_EM_USO',
      'Este e-mail já tem acesso a esta loja.',
    );
    const { conta, senhaTemporaria } = ContaDeAcesso.criar(nome, email, papel);
    this.contas.push(conta);
    return senhaTemporaria;
  }

  conta(idConta: string): ContaDeAcesso {
    const conta = this.contas.find((c) => c.id === idConta);
    exigir(conta, 'CONTA_NAO_ENCONTRADA', 'Pessoa não encontrada na equipe desta loja.');
    return conta;
  }

  /** Esqueceu a senha: o gestor gera uma temporária nova para a pessoa. */
  gerarSenhaPara(idConta: string): string {
    return this.conta(idConta).gerarSenhaTemporaria();
  }

  /** Tira a pessoa da equipe (o histórico fica). A loja nunca fica sem gestor ativo. */
  desativarAcesso(idConta: string): void {
    const conta = this.conta(idConta);
    if (conta.papel === 'Gestor' && conta.ativa) {
      const outros = this.contas.filter((c) => c.papel === 'Gestor' && c.ativa && c.id !== idConta);
      exigir(outros.length > 0, 'ULTIMO_GESTOR', 'Esta é a única pessoa gestora da loja. Cadastre outra antes de desativar.');
    }
    conta.desativar();
  }
}
