import type { SessaoVerificada, VerificadorDeSessao } from '../../../comum/api/acesso';
import { ErroDeDominio } from '../../../comum/dominio/erro-de-dominio';
import { ConflitoDeVersao } from '../../../comum/infra/erros';
import { tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { CodigoDeConexao } from '../dominio/codigo-de-conexao';
import { ContaDeAcesso, type Papel } from '../dominio/conta-de-acesso';
import { type QuemEntrou, Sessao } from '../dominio/sessao';
import { TabletDaCozinha } from '../dominio/tablet-da-cozinha';
import type { RepositorioDeAcesso } from '../infra/repositorio-de-acesso';

/** Uma pessoa na tela Equipe (PN-08). Nunca leva a senha nem o hash. */
export interface PessoaDaEquipe {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  ativa: boolean;
  trocarSenha: boolean;
}

export interface TabletNaLista {
  id: string;
  nome: string;
  conectado: boolean;
}

/** O que a rota precisa para pôr o cookie: o token só sai aqui, uma vez. */
export interface Entrada {
  token: string;
  sessao: SessaoVerificada;
  expiraEm: Date;
}

const INCORRETOS = 'E-mail ou senha incorretos.';
/** E-mail desconhecido também calcula um scrypt: a resposta leva o mesmo tempo (ninguém descobre quem tem conta). */
const HASH_DE_FACHADA = ContaDeAcesso.hash('fachada-para-igualar-o-tempo');

const pessoa = (c: ContaDeAcesso): PessoaDaEquipe => ({
  id: c.id,
  nome: c.nome,
  email: c.email,
  papel: c.papel,
  ativa: c.ativa,
  trocarSenha: c.trocarNoProximoAcesso,
});

function verificada(quem: QuemEntrou, trocarSenha: boolean): SessaoVerificada {
  return {
    quem: { tipo: quem.tipo, id: quem.tipo === 'Pessoa' ? quem.idConta : quem.idTablet, nome: quem.nome, papel: quem.papel },
    trocarSenha,
  };
}

/**
 * ControladorDeAcesso (rodada 6): login da equipe, sessões, a tela Equipe e os tablets da
 * cozinha. Também é o VerificadorDeSessao que as rotas de todos os módulos usam (R1).
 */
export class ControladorDeAcesso implements VerificadorDeSessao {
  constructor(
    private readonly repositorio: RepositorioDeAcesso,
    private readonly relogio: () => Date = () => new Date(),
  ) {}

  async entrar(email: string, senha: string): Promise<Entrada> {
    const agora = this.relogio();
    const limpo = email.trim().toLowerCase();
    const resultado = await this.repositorio.emTransacao<{ erro: string } | { entrada: Entrada }>(async (s) => {
      const tenant = await s.tenant();
      const conta = tenant.contasDeAcesso.find((c) => c.email === limpo);
      if (!conta) {
        ContaDeAcesso.reconstituir({
          id: '',
          nome: '-',
          email: '',
          papel: 'Balcao',
          hashDaSenha: HASH_DE_FACHADA,
          trocarNoProximoAcesso: false,
          ativa: true,
          tentativasErradas: 0,
        }).verificarSenha(senha);
        return { erro: INCORRETOS };
      }
      const r = conta.entrar(senha, agora);
      await s.salvarEquipe(tenant); // grava as tentativas e o bloqueio
      if (r === 'Bloqueada') return { erro: 'Muitas tentativas com a senha errada. Tente de novo em 15 minutos ou peça ao gestor uma senha nova.' };
      // Só diz "desativado" a quem sabe a senha: senão, o e-mail ficaria exposto.
      if (r === 'Desativada') return { erro: conta.verificarSenha(senha) ? 'Este acesso foi desativado. Fale com o gestor da loja.' : INCORRETOS };
      if (r === 'SenhaErrada') return { erro: INCORRETOS };
      const quem: QuemEntrou = { tipo: 'Pessoa', idConta: conta.id, nome: conta.nome, papel: conta.papel };
      const { sessao, token } = Sessao.abrir(tenantAtual().idTenant, quem, agora);
      await s.salvarSessao(sessao);
      return { entrada: { token, sessao: verificada(quem, conta.trocarNoProximoAcesso), expiraEm: sessao.expiraEm } };
    });
    if ('erro' in resultado) throw new ErroDeDominio('ACESSO_NEGADO', resultado.erro);
    return resultado.entrada;
  }

  /** VerificadorDeSessao: o cookie vale? Renova a janela de uso (no máximo a cada 5 min). */
  verificar(token: string): Promise<SessaoVerificada | undefined> {
    const agora = this.relogio();
    return this.repositorio.emTransacao(async (s) => {
      const sessao = await s.sessaoPorToken(token);
      if (!sessao?.valida(agora)) return undefined;
      let trocarSenha = false;
      if (sessao.quem.tipo === 'Pessoa') {
        const idConta = sessao.quem.idConta;
        const conta = (await s.tenant()).contasDeAcesso.find((c) => c.id === idConta);
        if (!conta?.ativa) return undefined;
        trocarSenha = conta.trocarNoProximoAcesso;
      }
      if (sessao.usar(agora)) await s.salvarSessao(sessao);
      return verificada(sessao.quem, trocarSenha);
    });
  }

  async sair(token: string): Promise<void> {
    const agora = this.relogio();
    await this.repositorio.emTransacao(async (s) => {
      const sessao = await s.sessaoPorToken(token);
      if (!sessao) return;
      sessao.encerrar(agora);
      await s.salvarSessao(sessao);
    });
  }

  /** Troca a senha da própria pessoa. As outras sessões dela caem; esta continua. */
  async trocarSenha(token: string, nova: string, atual?: string): Promise<SessaoVerificada> {
    const agora = this.relogio();
    return this.repositorio.emTransacao(async (s) => {
      const sessao = await s.sessaoPorToken(token);
      const quem = sessao?.valida(agora) ? sessao.quem : undefined;
      if (!sessao || quem?.tipo !== 'Pessoa') throw new ErroDeDominio('LOGIN_NECESSARIO', 'Entre de novo para trocar a senha.');
      const tenant = await s.tenant();
      const conta = tenant.conta(quem.idConta);
      conta.trocarSenha(nova, atual);
      await s.salvarEquipe(tenant);
      await s.encerrarSessoesDaConta(conta.id, agora, sessao.id);
      return verificada(quem, false);
    });
  }

  equipe(): Promise<PessoaDaEquipe[]> {
    return this.repositorio.emTransacao(async (s) => (await s.tenant()).contasDeAcesso.map(pessoa));
  }

  async adicionarPessoa(nome: string, email: string, papel: Papel): Promise<{ pessoa: PessoaDaEquipe; senhaTemporaria: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const tenant = await s.tenant();
      const senhaTemporaria = tenant.criarAcesso(nome, email, papel);
      await s.salvarEquipe(tenant);
      const nova = tenant.contasDeAcesso.find((c) => c.email === email.trim().toLowerCase());
      if (!nova) throw new ConflitoDeVersao();
      return { pessoa: pessoa(nova), senhaTemporaria };
    });
  }

  /** Esqueceu a senha: o gestor gera outra temporária. As sessões abertas da pessoa caem. */
  async gerarSenha(idConta: string): Promise<{ senhaTemporaria: string; nome: string }> {
    const agora = this.relogio();
    return this.repositorio.emTransacao(async (s) => {
      const tenant = await s.tenant();
      const senhaTemporaria = tenant.gerarSenhaPara(idConta);
      await s.salvarEquipe(tenant);
      await s.encerrarSessoesDaConta(idConta, agora);
      return { senhaTemporaria, nome: nomeDaConta(tenant, idConta) };
    });
  }

  /** Devolve o nome, para o registro de quem fez o quê (RF-74). */
  async desativarPessoa(idConta: string): Promise<{ nome: string }> {
    const agora = this.relogio();
    return this.repositorio.emTransacao(async (s) => {
      const tenant = await s.tenant();
      tenant.desativarAcesso(idConta);
      await s.salvarEquipe(tenant);
      await s.encerrarSessoesDaConta(idConta, agora);
      return { nome: nomeDaConta(tenant, idConta) };
    });
  }

  /** "Conectar tablet": o código vale 10 minutos. */
  async gerarCodigoDeTablet(): Promise<{ codigo: string; expiraEm: string }> {
    const codigo = CodigoDeConexao.gerar(this.relogio());
    await this.repositorio.emTransacao((s) => s.salvarCodigo(codigo));
    return { codigo: codigo.codigo, expiraEm: codigo.expiraEm.toISOString() };
  }

  /**
   * O tablet digita o código. Um erro conta contra todos os códigos valendo da loja: quem
   * tenta adivinhar não sabe qual código existe, e 5 erros derrubam todos.
   */
  async conectarTablet(digitado: string, nome?: string): Promise<Entrada> {
    const agora = this.relogio();
    const resultado = await this.repositorio.emTransacao(async (s) => {
      const codigos = await s.codigosValendo(agora);
      const certo = codigos.find((c) => c.codigo === digitado.trim());
      if (!certo?.tentar(digitado, agora)) {
        for (const c of codigos) {
          c.tentar(digitado, agora);
          await s.salvarCodigo(c);
        }
        return undefined;
      }
      await s.salvarCodigo(certo);
      const tablet = TabletDaCozinha.conectar(nome, agora);
      await s.salvarTablet(tablet);
      const quem: QuemEntrou = { tipo: 'Tablet', idTablet: tablet.id, nome: tablet.nome, papel: 'Cozinha' };
      const { sessao, token } = Sessao.abrir(tenantAtual().idTenant, quem, agora);
      await s.salvarSessao(sessao);
      return { token, sessao: verificada(quem, false), expiraEm: sessao.expiraEm };
    });
    if (!resultado) throw new ErroDeDominio('CODIGO_INVALIDO', 'Esse código não vale. Peça ao gestor um código novo no painel (Equipe › Conectar tablet).');
    return resultado;
  }

  tablets(): Promise<TabletNaLista[]> {
    return this.repositorio.emTransacao(async (s) => (await s.tablets()).map((t) => ({ id: t.id, nome: t.nome, conectado: t.conectado })));
  }

  async desconectarTablet(id: string): Promise<{ nome: string }> {
    const agora = this.relogio();
    return this.repositorio.emTransacao(async (s) => {
      const tablet = await s.tablet(id);
      tablet.desconectar(agora);
      await s.salvarTablet(tablet);
      await s.encerrarSessoesDoTablet(id, agora);
      return { nome: tablet.nome };
    });
  }
}

function nomeDaConta(tenant: { contasDeAcesso: readonly { id: string; nome: string }[] }, idConta: string): string {
  return tenant.contasDeAcesso.find((c) => c.id === idConta)?.nome ?? '';
}
