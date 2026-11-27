import type { TenantProvisionado } from '@comanda/contratos';
import { ErroDeDominio, exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { executarNoTenant } from '../../../comum/infra/contexto-do-tenant';
import { paraBase32, uriDoAutenticador } from '../dominio/autenticador';
import type { Papel } from '../dominio/conta-de-acesso';
import { ContaDoProvedor } from '../dominio/conta-do-provedor';
import { Documento } from '../dominio/documento';
import { enderecoDaLoja } from '../dominio/endereco-da-loja';
import { hashDaSenha, senhaConfere } from '../dominio/senha';
import { SessaoDoConsole } from '../dominio/sessao-do-console';
import { type StatusDoTenant, Tenant } from '../dominio/tenant';
import type { RepositorioDeAcesso } from '../infra/repositorio-de-acesso';
import type { RepositorioDoConsole, ResumoDaLoja } from '../infra/repositorio-do-console';

/** Uma loja na lista do console. */
export interface LojaNoConsole {
  id: string;
  nome: string;
  contratante: string;
  documento: string;
  dominio: string;
  status: StatusDoTenant;
  cadastradaEm: string;
  pessoas: number;
  gestoresAtivos: number;
}

export interface PessoaNoConsole {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  ativa: boolean;
  trocarSenha: boolean;
}

export interface SessaoNoConsole {
  conta: { id: string; nome: string; email: string };
  completa: boolean;
}

export interface CadastroDeLoja {
  contratante: string;
  documento: string;
  nomeDaLoja: string;
  subdominio: string;
}

const INCORRETOS = 'E-mail, senha ou código incorretos.';
/** E-mail desconhecido também calcula um scrypt: a resposta leva o mesmo tempo. */
const HASH_DE_FACHADA = hashDaSenha('fachada-para-igualar-o-tempo');

const resumo = ({ tenant, pessoas, gestoresAtivos }: ResumoDaLoja): LojaNoConsole => ({
  id: tenant.id,
  nome: tenant.nome,
  contratante: tenant.contratante,
  documento: tenant.documento.valor,
  dominio: tenant.dominio,
  status: tenant.status,
  cadastradaEm: tenant.dataCadastro.toISOString(),
  pessoas,
  gestoresAtivos,
});

function resumoDe(tenant: Tenant): LojaNoConsole {
  const ativas = tenant.contasDeAcesso.filter((c) => c.ativa);
  return resumo({ tenant, pessoas: ativas.length, gestoresAtivos: ativas.filter((c) => c.papel === 'Gestor').length });
}

/**
 * ControladorDoConsole (rodada 6, parte 2): o console do provedor. Entrar com senha e app
 * autenticador; cadastrar loja e gestor (UC20); lista; senha nova do gestor; suspender e
 * reativar (UC22). As contas do provedor nascem e são redefinidas pelo terminal do servidor.
 */
export class ControladorDoConsole {
  constructor(
    private readonly repositorio: RepositorioDoConsole,
    private readonly acesso: RepositorioDeAcesso,
    private readonly config: { dominioDaPlataforma: string },
    private readonly relogio: () => Date = () => new Date(),
  ) {}

  // ---- Conta do provedor (terminal do servidor) -----------------------------------

  async criarProvedor(nome: string, email: string): Promise<{ senhaTemporaria: string }> {
    exigir(!(await this.repositorio.provedorPorEmail(email)), 'EMAIL_EM_USO', 'Já existe uma conta do console com este e-mail.');
    const { conta, senhaTemporaria } = ContaDoProvedor.criar(nome, email);
    await this.repositorio.salvarProvedor(conta);
    return { senhaTemporaria };
  }

  /** Perdeu o celular ou a senha: senha temporária nova, app desligado, sessões encerradas. */
  async redefinirProvedor(email: string): Promise<{ senhaTemporaria: string }> {
    const conta = await this.repositorio.provedorPorEmail(email);
    exigir(conta, 'PROVEDOR_NAO_ENCONTRADO', 'Não há conta do console com este e-mail.');
    const senhaTemporaria = conta.redefinir();
    await this.repositorio.salvarProvedor(conta);
    await this.repositorio.encerrarSessoesDoProvedor(conta.id, this.relogio());
    return { senhaTemporaria };
  }

  // ---- Entrar -------------------------------------------------------------------------

  async entrar(email: string, senha: string, codigo?: string): Promise<{ token: string; etapa: 'Pronto' | 'Configurar' }> {
    const agora = this.relogio();
    const conta = await this.repositorio.provedorPorEmail(email);
    if (!conta) {
      senhaConfere(senha, HASH_DE_FACHADA);
      throw new ErroDeDominio('ACESSO_NEGADO', INCORRETOS);
    }
    const resultado = conta.entrar(senha, codigo, agora);
    await this.repositorio.salvarProvedor(conta);
    if (resultado === 'Bloqueada') throw new ErroDeDominio('ACESSO_NEGADO', 'Muitas tentativas erradas. Tente de novo em 15 minutos.');
    if (resultado === 'Incorretos') throw new ErroDeDominio('ACESSO_NEGADO', INCORRETOS);
    const { sessao, token } = SessaoDoConsole.abrir(conta.id, resultado === 'Ok', agora);
    await this.repositorio.salvarSessao(sessao);
    return { token, etapa: resultado === 'Ok' ? 'Pronto' : 'Configurar' };
  }

  /** A sessão vale (completa ou em configuração)? Renova a janela de uso. */
  async verificar(token: string): Promise<SessaoNoConsole | undefined> {
    const agora = this.relogio();
    const sessao = await this.repositorio.sessaoPorToken(token);
    if (!sessao?.valida(agora)) return undefined;
    const conta = await this.repositorio.provedor(sessao.idConta);
    if (sessao.usar(agora)) await this.repositorio.salvarSessao(sessao);
    return { conta: { id: conta.id, nome: conta.nome, email: conta.email }, completa: sessao.completa };
  }

  /** Só a sessão completa (senha e app) abre o console. */
  async verificarCompleta(token: string): Promise<SessaoNoConsole | undefined> {
    const sessao = await this.verificar(token);
    return sessao?.completa ? sessao : undefined;
  }

  async sair(token: string): Promise<void> {
    const sessao = await this.repositorio.sessaoPorToken(token);
    if (!sessao) return;
    sessao.encerrar(this.relogio());
    await this.repositorio.salvarSessao(sessao);
  }

  /** Primeiro acesso: a senha própria e o segredo do app (o QR). */
  async configurar(token: string, novaSenha: string): Promise<{ segredo: string; uri: string }> {
    const { sessao, conta } = await this.daConfiguracao(token);
    const segredo = paraBase32(conta.iniciarConfiguracao(novaSenha));
    await this.repositorio.salvarProvedor(conta);
    await this.repositorio.salvarSessao(sessao);
    return { segredo, uri: uriDoAutenticador(segredo, conta.email) };
  }

  /** O primeiro código do app confere: a sessão passa a abrir o console. */
  async confirmar(token: string, codigo: string): Promise<void> {
    const agora = this.relogio();
    const { sessao, conta } = await this.daConfiguracao(token);
    conta.confirmarAutenticador(codigo, agora);
    await this.repositorio.salvarProvedor(conta);
    sessao.completar(agora);
    await this.repositorio.salvarSessao(sessao);
  }

  private async daConfiguracao(token: string) {
    const sessao = await this.repositorio.sessaoPorToken(token);
    if (!sessao?.valida(this.relogio()) || sessao.completa) {
      throw new ErroDeDominio('CONFIGURACAO_EXPIRADA', 'Entre de novo com a senha temporária para configurar.');
    }
    return { sessao, conta: await this.repositorio.provedor(sessao.idConta) };
  }

  // ---- Lojas ----------------------------------------------------------------------------

  async lojas(): Promise<LojaNoConsole[]> {
    return (await this.repositorio.lojas()).map(resumo);
  }

  async loja(id: string): Promise<LojaNoConsole & { equipe: PessoaNoConsole[] }> {
    const tenant = await this.repositorio.tenant(id);
    return {
      ...resumoDe(tenant),
      equipe: tenant.contasDeAcesso.map((c) => ({ id: c.id, nome: c.nome, email: c.email, papel: c.papel, ativa: c.ativa, trocarSenha: c.trocarNoProximoAcesso })),
    };
  }

  /** UC20 (CP-01): cria a loja; Pedidos e Cardápio montam a parte deles pelo TenantProvisionado. */
  async cadastrarLoja(dados: CadastroDeLoja): Promise<LojaNoConsole> {
    const agora = this.relogio();
    const dominio = enderecoDaLoja(dados.subdominio, this.config.dominioDaPlataforma);
    exigir(!(await this.repositorio.dominioEmUso(dominio)), 'ENDERECO_EM_USO', `O endereço ${dominio} já está em uso. Escolha outro.`);
    exigir(!(await this.repositorio.documentoEmUso(Documento.de(dados.documento).valor)), 'DOCUMENTO_EM_USO', 'Este CPF/CNPJ já tem uma loja na plataforma.');
    const tenant = Tenant.criar({ nome: dados.nomeDaLoja, contratante: dados.contratante, documento: dados.documento }, dominio, agora);
    const evento: TenantProvisionado = {
      id: novoId(),
      tipo: 'TenantProvisionado',
      idTenant: tenant.id,
      ocorridoEm: agora.toISOString(),
      dados: { idTenant: tenant.id, nomeDaLoja: tenant.nome, dominio: tenant.dominio },
    };
    await this.repositorio.salvarTenant(tenant, evento);
    return resumoDe(tenant);
  }

  /** UC20 (CP-02): o gestor da loja; a senha temporária sai uma única vez. */
  async criarGestor(idLoja: string, nome: string, email: string): Promise<{ senhaTemporaria: string }> {
    const tenant = await this.repositorio.tenant(idLoja);
    const senhaTemporaria = tenant.criarAcessoDoGestor(email, nome);
    await this.repositorio.salvarTenant(tenant);
    return { senhaTemporaria };
  }

  /** O único gestor esqueceu a senha: só o provedor gera outra. As sessões dele caem. */
  async senhaNovaParaGestor(idLoja: string, idConta: string): Promise<{ senhaTemporaria: string }> {
    const tenant = await this.repositorio.tenant(idLoja);
    const senhaTemporaria = tenant.gerarSenhaPara(idConta);
    await this.repositorio.salvarTenant(tenant);
    await executarNoTenant({ idTenant: tenant.id, nome: tenant.nome, dominio: tenant.dominio }, () =>
      this.acesso.emTransacao((s) => s.encerrarSessoesDaConta(idConta, this.relogio())),
    );
    return { senhaTemporaria };
  }

  /** UC22: o site e o painel da loja mostram "fora do ar" (em até 1 minuto, o tempo da memória do endereço). */
  async suspender(idLoja: string): Promise<LojaNoConsole> {
    const tenant = await this.repositorio.tenant(idLoja);
    if (tenant.suspender()) await this.repositorio.salvarTenant(tenant);
    return resumoDe(tenant);
  }

  async reativar(idLoja: string): Promise<LojaNoConsole> {
    const tenant = await this.repositorio.tenant(idLoja);
    if (tenant.reativar()) await this.repositorio.salvarTenant(tenant);
    return resumoDe(tenant);
  }
}
