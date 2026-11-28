import qrcode from 'qrcode-generator';
import { useEffect, useState } from 'react';
import logoComanda from '../../../../design-system/comanda/logo-final/svg/logo-horizontal.svg';
import { chaveEmBlocos, enderecoDoPainel, subdominioSugerido } from '../regras/console';
import { ErroDoConsole, type LojaNoConsole, type MensagemComFalha, type PessoaNoConsole, type SessaoNoConsole, consoleApi } from './api-do-console';

/** Domínio da plataforma, tirado do endereço do console (console.comanda.app → comanda.app). */
const DOMINIO = window.location.hostname.replace(/^console\./, '');
const mensagemDe = (e: unknown, padrao: string) => (e instanceof ErroDoConsole ? e.message : padrao);
const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

/**
 * Console do provedor (rodada 6, parte 2; CP-01 e CP-02 do artefato 15): quem opera a
 * plataforma entra com senha e app autenticador, cadastra lojas e gestores, gera senha nova
 * para o gestor e suspende ou reativa lojas. Só em console.<domínio da plataforma>.
 */
export function Console() {
  const caminho = window.location.pathname;
  useEffect(() => {
    document.title = 'Console · Comanda';
  }, []);
  if (caminho === '/entrar') return <Entrada />;
  if (caminho === '/configurar') return <Configuracao />;
  if (caminho === '/lojas/nova') return <NovaLoja />;
  if (caminho === '/mensagens') return <MensagensComFalha />;
  const detalhe = /^\/lojas\/([0-9a-f-]{36})$/i.exec(caminho);
  if (detalhe?.[1]) return <DetalheDaLoja id={detalhe[1]} />;
  return <ListaDeLojas />;
}

function Barra() {
  const [sessao, setSessao] = useState<SessaoNoConsole>();
  useEffect(() => {
    void consoleApi
      .sessao()
      .then((s) => (s.completa ? setSessao(s) : window.location.assign('/configurar')))
      .catch(() => undefined);
  }, []);
  return (
    <header className="painel__barra">
      <img className="painel__logo" src={logoComanda} alt="Comanda" width={152} height={36} />
      <span className="painel__loja">Console da plataforma</span>
      <nav className="painel__nav" aria-label="Seções do console">
        <a className="painel__nav-item" href="/" aria-current={window.location.pathname === '/mensagens' ? undefined : 'page'}>
          Lojas
        </a>
        <a className="painel__nav-item" href="/mensagens" aria-current={window.location.pathname === '/mensagens' ? 'page' : undefined}>
          Mensagens com falha
        </a>
      </nav>
      {sessao ? (
        <span className="painel__quem">
          <span className="legenda">{sessao.conta.nome}</span>
          <button
            type="button"
            className="painel__sair legenda"
            onClick={() => void consoleApi.sair().finally(() => window.location.assign('/entrar'))}
          >
            Sair
          </button>
        </span>
      ) : null}
    </header>
  );
}

function Entrada() {
  const P = window.ComandaPainel;
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(undefined);
    try {
      const { etapa } = await consoleApi.entrar(email, senha, codigo.replace(/\D/g, '') || undefined);
      window.location.assign(etapa === 'Configurar' ? '/configurar' : '/');
    } catch (err) {
      setErro(mensagemDe(err, 'Não foi possível entrar.'));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="entrar">
      <div className="entrar__caixa">
        <img className="entrar__logo" src={logoComanda} alt="Comanda" width={180} height={42} />
        <p className="legenda texto-suave">Console da plataforma</p>
        <form className="entrar__form" onSubmit={(e) => void entrar(e)}>
          <h1 className="titulo-tela">Entrar no console</h1>
          <label className="promo-form__campo">
            <span className="legenda">E-mail</span>
            <input className="painel__campo corpo" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="promo-form__campo">
            <span className="legenda">Senha</span>
            <input className="painel__campo corpo" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
          </label>
          <label className="promo-form__campo">
            <span className="legenda">Código do app autenticador</span>
            <input
              className="painel__campo corpo"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              placeholder="6 dígitos"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
            />
          </label>
          <p className="legenda texto-suave">No primeiro acesso, com a senha temporária, deixe o código em branco.</p>
          {erro ? (
            <p className="corpo entrar__erro" role="alert">
              {erro}
            </p>
          ) : null}
          <P.Botao type="submit" bloco disabled={enviando}>
            {enviando ? 'Entrando…' : 'Entrar'}
          </P.Botao>
        </form>
      </div>
    </main>
  );
}

/** Primeiro acesso: a senha própria e o app autenticador (QR ou a chave digitada). */
function Configuracao() {
  const P = window.ComandaPainel;
  const [nova, setNova] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [app, setApp] = useState<{ segredo: string; qr: string }>();
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  async function definirSenha(e: React.FormEvent) {
    e.preventDefault();
    if (nova !== confirmacao) {
      setErro('As duas senhas não são iguais.');
      return;
    }
    setEnviando(true);
    setErro(undefined);
    try {
      const { segredo, uri } = await consoleApi.configurar(nova);
      const qr = qrcode(0, 'M');
      qr.addData(uri);
      qr.make();
      setApp({ segredo, qr: qr.createDataURL(5, 2) });
    } catch (err) {
      setErro(mensagemDe(err, 'Não foi possível salvar a senha.'));
    } finally {
      setEnviando(false);
    }
  }

  async function confirmar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(undefined);
    try {
      await consoleApi.confirmar(codigo.replace(/\D/g, ''));
      window.location.assign('/');
    } catch (err) {
      setErro(mensagemDe(err, 'Não foi possível confirmar.'));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="entrar">
      <div className="entrar__caixa">
        <img className="entrar__logo" src={logoComanda} alt="Comanda" width={180} height={42} />
        {!app ? (
          <form className="entrar__form" onSubmit={(e) => void definirSenha(e)}>
            <h1 className="titulo-tela">1. Crie a sua senha</h1>
            <p className="corpo">A senha que veio do terminal era temporária. Escolha uma só sua, com pelo menos 8 caracteres.</p>
            <label className="promo-form__campo">
              <span className="legenda">Nova senha</span>
              <input className="painel__campo corpo" type="password" autoComplete="new-password" required minLength={8} value={nova} onChange={(e) => setNova(e.target.value)} />
            </label>
            <label className="promo-form__campo">
              <span className="legenda">Repita a nova senha</span>
              <input className="painel__campo corpo" type="password" autoComplete="new-password" required value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
            </label>
            {erro ? (
              <p className="corpo entrar__erro" role="alert">
                {erro}
              </p>
            ) : null}
            <P.Botao type="submit" bloco disabled={enviando}>
              Continuar
            </P.Botao>
          </form>
        ) : (
          <form className="entrar__form" onSubmit={(e) => void confirmar(e)}>
            <h1 className="titulo-tela">2. Ligue o app autenticador</h1>
            <p className="corpo">No celular, abra o Google Authenticator (ou outro app autenticador), toque em "+" e leia o QR.</p>
            <img className="console__qr" src={app.qr} alt="QR para o app autenticador" />
            <p className="legenda texto-suave">Sem câmera? Digite a chave no app:</p>
            <code className="equipe__codigo console__chave">{chaveEmBlocos(app.segredo)}</code>
            <label className="promo-form__campo">
              <span className="legenda">Código que o app mostra agora</span>
              <input
                className="painel__campo corpo"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={7}
                required
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
              />
            </label>
            {erro ? (
              <p className="corpo entrar__erro" role="alert">
                {erro}
              </p>
            ) : null}
            <P.Botao type="submit" bloco disabled={enviando}>
              Confirmar e entrar
            </P.Botao>
          </form>
        )}
      </div>
    </main>
  );
}

function ListaDeLojas() {
  const P = window.ComandaPainel;
  const [lojas, setLojas] = useState<LojaNoConsole[]>();
  const [erro, setErro] = useState<string>();
  const [comFalha, setComFalha] = useState(0);
  useEffect(() => {
    void consoleApi
      .lojas()
      .then(setLojas)
      .catch((e: unknown) => setErro(mensagemDe(e, 'Não foi possível carregar as lojas.')));
    void consoleApi
      .mensagensComFalha()
      .then((m) => setComFalha(m.length))
      .catch(() => undefined);
  }, []);
  return (
    <div className="painel">
      <Barra />
      <main className="painel__conteudo">
        <div className="painel__titulo">
          <h1 className="titulo-tela">Lojas</h1>
          <P.Botao type="button" onClick={() => window.location.assign('/lojas/nova')}>
            Nova loja
          </P.Botao>
        </div>
        <p className="painel__mensagem corpo" role="status" data-erro={erro ? true : undefined}>
          {erro ?? ' '}
        </p>
        {comFalha > 0 ? (
          <p className="corpo console__alerta" role="alert">
            {comFalha === 1 ? '1 mensagem entre os módulos parou' : `${comFalha} mensagens entre os módulos pararam`} depois de 10 tentativas.{' '}
            <a href="/mensagens">Ver e mandar de novo</a>
          </p>
        ) : null}
        <ul className="equipe__lista" aria-label="Lojas da plataforma">
          {lojas?.length === 0 ? <li className="corpo texto-suave">Nenhuma loja ainda.</li> : null}
          {lojas?.map((l) => (
            <li key={l.id} className="console__loja" data-suspensa={l.status === 'Suspenso' || undefined}>
              <a className="equipe__quem console__nome" href={`/lojas/${l.id}`}>
                <span className="corpo">{l.nome}</span>
                <span className="legenda texto-suave">{l.dominio}</span>
              </a>
              <span className="legenda texto-suave">{l.contratante}</span>
              <span className="legenda">{l.status === 'Ativo' ? 'Ativa' : 'Suspensa'}</span>
              <span className="legenda texto-suave">
                {l.pessoas} {l.pessoas === 1 ? 'pessoa' : 'pessoas'}
                {l.gestoresAtivos === 0 ? ' · sem gestor' : ''}
              </span>
              <span className="legenda texto-suave">desde {data(l.cadastradaEm)}</span>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

const NOME_DO_MODULO: Record<MensagemComFalha['modulo'], string> = {
  plataforma: 'Plataforma',
  pedidos: 'Pedidos',
  pagamentos: 'Pagamentos',
  cozinha: 'Cozinha',
  entregas: 'Entregas',
};

/**
 * Mensagens com falha (antes do piloto, 27/11/2026): o evento entre módulos que esgotou as 10
 * tentativas fica parado. A tela mostra de que loja, de que módulo, o último erro e manda de
 * novo depois de corrigir a causa.
 */
function MensagensComFalha() {
  const P = window.ComandaPainel;
  const [mensagens, setMensagens] = useState<MensagemComFalha[]>();
  const [lojas, setLojas] = useState<Map<string, string>>(new Map());
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean }>();
  const [enviando, setEnviando] = useState<string>();

  async function carregar() {
    try {
      const [lista, todas] = await Promise.all([consoleApi.mensagensComFalha(), consoleApi.lojas()]);
      setMensagens(lista);
      setLojas(new Map(todas.map((l) => [l.id, l.nome])));
    } catch (e) {
      setAviso({ texto: mensagemDe(e, 'Não foi possível carregar as mensagens.'), erro: true });
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  async function tentarDeNovo(m: MensagemComFalha) {
    setEnviando(m.id);
    try {
      await consoleApi.tentarDeNovo(m);
      setAviso({ texto: `${m.tipo} mandada de novo. Se falhar outra vez, volta para cá depois de 10 tentativas.`, erro: false });
      await carregar();
    } catch (e) {
      setAviso({ texto: mensagemDe(e, 'Não foi possível mandar de novo.'), erro: true });
    } finally {
      setEnviando(undefined);
    }
  }

  return (
    <div className="painel">
      <Barra />
      <main className="painel__conteudo">
        <div className="painel__titulo">
          <h1 className="titulo-tela">Mensagens com falha</h1>
        </div>
        <p className="corpo texto-suave">
          Mensagens entre os módulos que falharam 10 vezes seguidas. Corrija a causa (o erro aparece em cada uma) e mande de novo.
        </p>
        <p className="painel__mensagem corpo" role="status" data-erro={aviso?.erro || undefined}>
          {aviso?.texto ?? ' '}
        </p>
        <ul className="equipe__lista" aria-label="Mensagens paradas">
          {mensagens?.length === 0 ? <li className="corpo texto-suave">Nenhuma mensagem parada.</li> : null}
          {mensagens?.map((m) => (
            <li key={`${m.modulo}-${m.id}`} className="console__mensagem">
              <span className="equipe__quem">
                <span className="corpo">{m.tipo}</span>
                <span className="legenda texto-suave">
                  {lojas.get(m.idTenant) ?? 'Loja removida'} · de {NOME_DO_MODULO[m.modulo]} · {new Date(m.criadoEm).toLocaleString('pt-BR')}
                </span>
              </span>
              <span className="legenda console__erro">{m.ultimoErro ?? 'Sem o erro gravado (falhou antes de 27/11/2026).'}</span>
              <P.Botao type="button" variante="secundario" disabled={enviando === m.id} onClick={() => void tentarDeNovo(m)}>
                {enviando === m.id ? 'Mandando…' : 'Tentar de novo'}
              </P.Botao>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

/** CP-01: o contratante e o endereço da loja. */
function NovaLoja() {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState('');
  const [contratante, setContratante] = useState('');
  const [documento, setDocumento] = useState('');
  const [subdominio, setSubdominio] = useState('');
  const [mexeuNoEndereco, setMexeuNoEndereco] = useState(false);
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const endereco = mexeuNoEndereco ? subdominio : subdominioSugerido(nomeDaLoja);

  async function cadastrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(undefined);
    try {
      const loja = await consoleApi.cadastrarLoja({ contratante, documento, nomeDaLoja, subdominio: endereco });
      window.location.assign(`/lojas/${loja.id}?nova=1`);
    } catch (err) {
      setErro(mensagemDe(err, 'Não foi possível cadastrar.'));
      setEnviando(false);
    }
  }

  return (
    <div className="painel">
      <Barra />
      <main className="painel__conteudo">
        <h1 className="titulo-tela">Nova loja</h1>
        <form className="promo-form" onSubmit={(e) => void cadastrar(e)}>
          <label className="promo-form__campo">
            <span className="legenda">Nome da loja (o que o cliente vê)</span>
            <input className="painel__campo corpo" required maxLength={120} value={nomeDaLoja} onChange={(e) => setNomeDaLoja(e.target.value)} />
          </label>
          <label className="promo-form__campo">
            <span className="legenda">Contratante (razão social)</span>
            <input className="painel__campo corpo" required maxLength={120} value={contratante} onChange={(e) => setContratante(e.target.value)} />
          </label>
          <label className="promo-form__campo promo-form__campo--curto">
            <span className="legenda">CPF ou CNPJ</span>
            <input className="painel__campo corpo" required value={documento} onChange={(e) => setDocumento(e.target.value)} />
          </label>
          <label className="promo-form__campo">
            <span className="legenda">Endereço da loja</span>
            <span className="console__endereco">
              <input
                className="painel__campo corpo"
                required
                maxLength={40}
                value={endereco}
                onChange={(e) => {
                  setMexeuNoEndereco(true);
                  setSubdominio(e.target.value);
                }}
              />
              <span className="corpo texto-suave">.{DOMINIO}</span>
            </span>
          </label>
          {erro ? (
            <p className="corpo entrar__erro" role="alert">
              {erro}
            </p>
          ) : null}
          <div className="promo-form__acoes">
            <P.Botao type="submit" disabled={enviando}>
              {enviando ? 'Criando…' : 'Criar loja'}
            </P.Botao>
            <a className="cozinha-telas__link corpo" href="/">
              Cancelar
            </a>
          </div>
        </form>
      </main>
    </div>
  );
}

/** A loja: dados, equipe, CP-02 (acesso do gestor), senha nova do gestor e suspender (UC22). */
function DetalheDaLoja({ id }: { id: string }) {
  const P = window.ComandaPainel;
  const [loja, setLoja] = useState<LojaNoConsole & { equipe: PessoaNoConsole[] }>();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState<{ nome: string; senha: string }>();
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>();
  const nova = new URLSearchParams(window.location.search).has('nova');

  const carregar = () =>
    consoleApi
      .loja(id)
      .then(setLoja)
      .catch((e: unknown) => setMensagem({ texto: mensagemDe(e, 'Não foi possível carregar a loja.'), erro: true }));
  useEffect(() => {
    void carregar();
  }, [id]);

  const falhou = (e: unknown, padrao: string) => setMensagem({ texto: mensagemDe(e, padrao), erro: true });

  async function criarGestor(e: React.FormEvent) {
    e.preventDefault();
    try {
      const { senhaTemporaria } = await consoleApi.criarGestor(id, nome, email);
      setSenha({ nome, senha: senhaTemporaria });
      setNome('');
      setEmail('');
      setMensagem(undefined);
      await carregar();
    } catch (err) {
      falhou(err, 'Não foi possível criar o acesso.');
    }
  }

  async function senhaNova(p: PessoaNoConsole) {
    if (!window.confirm(`Gerar uma senha nova para ${p.nome}? A senha atual deixa de valer e ${p.nome} sai do painel.`)) return;
    try {
      const { senhaTemporaria } = await consoleApi.senhaNova(id, p.id);
      setSenha({ nome: p.nome, senha: senhaTemporaria });
      await carregar();
    } catch (err) {
      falhou(err, 'Não foi possível gerar a senha.');
    }
  }

  async function mudarSituacao() {
    if (!loja) return;
    const suspender = loja.status === 'Ativo';
    if (suspender && !window.confirm(`Suspender ${loja.nome}? O site e o painel saem do ar em até 1 minuto, até você reativar.`)) return;
    try {
      const atual = await consoleApi.situacao(id, suspender ? 'Suspenso' : 'Ativo');
      setMensagem({ texto: suspender ? `${atual.nome} suspensa.` : `${atual.nome} de volta ao ar.`, erro: false });
      await carregar();
    } catch (err) {
      falhou(err, 'Não foi possível mudar a situação.');
    }
  }

  const painel = loja ? enderecoDoPainel(loja.dominio, window.location.origin) : '';
  return (
    <div className="painel">
      <Barra />
      <main className="painel__conteudo">
        <div className="painel__titulo">
          <h1 className="titulo-tela">{loja?.nome ?? 'Loja'}</h1>
          {loja ? <span className="legenda">{loja.status === 'Ativo' ? 'Ativa' : 'Suspensa'}</span> : null}
        </div>
        <p className="painel__mensagem corpo" role="status" data-erro={mensagem?.erro || undefined}>
          {mensagem?.texto ?? ' '}
        </p>
        {loja ? (
          <>
            <dl className="fila__dados console__dados">
              <div>
                <dt className="legenda texto-suave">Contratante</dt>
                <dd className="corpo">
                  {loja.contratante} · {loja.documento}
                </dd>
              </div>
              <div>
                <dt className="legenda texto-suave">Endereços</dt>
                <dd className="corpo">
                  <a href={painel.replace(/\/painel$/, '/')}>{loja.dominio}</a> · <a href={painel}>painel</a>
                </dd>
              </div>
            </dl>

            {senha ? (
              <section className="promo-form equipe__senha" aria-label="Senha temporária">
                <h2 className="titulo-3">Acesso de {senha.nome}</h2>
                <code className="equipe__codigo">{senha.senha}</code>
                <p className="corpo">
                  Passe a {senha.nome} o endereço {painel} e esta senha. Ela só aparece agora; no primeiro acesso, {senha.nome} troca por uma senha própria.
                </p>
                <div className="promo-form__acoes">
                  <P.Botao type="button" variante="secundario" onClick={() => void navigator.clipboard?.writeText(`${painel}\n${senha.senha}`)}>
                    Copiar endereço e senha
                  </P.Botao>
                  <P.Botao type="button" variante="fantasma" onClick={() => setSenha(undefined)}>
                    Pronto, já passei
                  </P.Botao>
                </div>
              </section>
            ) : null}

            <section className="equipe__bloco" aria-labelledby="console-equipe">
              <h2 id="console-equipe" className="titulo-3">
                Equipe
              </h2>
              <ul className="equipe__lista">
                {loja.equipe.length === 0 ? <li className="corpo texto-suave">Ninguém ainda. Crie o acesso do gestor abaixo.</li> : null}
                {loja.equipe.map((p) => (
                  <li key={p.id} className="equipe__pessoa" data-inativa={!p.ativa || undefined}>
                    <span className="equipe__quem">
                      <span className="corpo">{p.nome}</span>
                      <span className="legenda texto-suave">{p.email}</span>
                    </span>
                    <span className="legenda equipe__papel">{p.papel === 'Gestor' ? 'Gestor' : 'Balcão'}</span>
                    <span className="legenda texto-suave">{!p.ativa ? 'Fora da equipe' : p.trocarSenha ? 'Ainda não trocou a senha' : 'Ativa'}</span>
                    <span className="equipe__acoes">
                      {p.ativa && p.papel === 'Gestor' ? (
                        <button type="button" className="painel__link legenda" onClick={() => void senhaNova(p)}>
                          Gerar senha nova
                        </button>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
              <form className="promo-form equipe__nova" data-destaque={(nova && loja.equipe.length === 0) || undefined} onSubmit={(e) => void criarGestor(e)}>
                <h3 className="rotulo">Acesso do gestor (CP-02)</h3>
                <div className="promo-form__linha">
                  <label className="promo-form__campo combo-form__nome">
                    <span className="legenda">Nome</span>
                    <input className="painel__campo corpo" required maxLength={120} value={nome} onChange={(e) => setNome(e.target.value)} />
                  </label>
                  <label className="promo-form__campo combo-form__nome">
                    <span className="legenda">E-mail</span>
                    <input className="painel__campo corpo" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                  </label>
                </div>
                <div className="promo-form__acoes">
                  <P.Botao type="submit">Gerar acesso</P.Botao>
                </div>
              </form>
            </section>

            <section className="equipe__bloco" aria-labelledby="console-situacao">
              <h2 id="console-situacao" className="titulo-3">
                Situação
              </h2>
              <p className="corpo texto-suave">
                {loja.status === 'Ativo'
                  ? 'Suspender tira o site e o painel do ar (por exemplo, por falta de pagamento). Os dados ficam guardados.'
                  : 'A loja está fora do ar. Reativar devolve o site e o painel.'}
              </p>
              <div className="promo-form__acoes">
                <P.Botao type="button" variante={loja.status === 'Ativo' ? 'perigo' : 'primario'} onClick={() => void mudarSituacao()}>
                  {loja.status === 'Ativo' ? 'Suspender loja' : 'Reativar loja'}
                </P.Botao>
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
