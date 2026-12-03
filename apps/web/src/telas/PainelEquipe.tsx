import { useCallback, useEffect, useState } from 'react';
import { ErroDaApi, type PessoaDaEquipe, type TabletConectado, api } from '../api';
import { BarraDoPainel } from './BarraDoPainel';

const PAPEIS = { Gestor: 'Gestor', Balcao: 'Balcão' } as const;

/**
 * PN-08 · Equipe (rodada 6, só o gestor): as pessoas que entram no painel e os tablets da
 * cozinha. A senha temporária e o código do tablet aparecem uma única vez, para passar à pessoa.
 */
export function PainelEquipe() {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [pessoas, setPessoas] = useState<PessoaDaEquipe[]>();
  const [tablets, setTablets] = useState<TabletConectado[]>([]);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [papel, setPapel] = useState<'Gestor' | 'Balcao'>('Balcao');
  const [senhaNova, setSenhaNova] = useState<{ nome: string; senha: string }>();
  const [codigo, setCodigo] = useState<{ codigo: string; expiraEm: string }>();
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>();

  const carregar = useCallback(async () => {
    try {
      const [lista, conectados] = await Promise.all([api.equipe(), api.tablets()]);
      setPessoas(lista);
      setTablets(conectados.filter((t) => t.conectado));
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível carregar a equipe.', erro: true });
    }
  }, []);

  useEffect(() => {
    void api.loja().then((l) => {
      setNomeDaLoja(l.nome);
      document.title = `Equipe · ${l.nome} · Comanda`;
    });
    void carregar();
  }, [carregar]);

  const falhou = (e: unknown, padrao: string) => setMensagem({ texto: e instanceof ErroDaApi ? e.message : padrao, erro: true });

  async function adicionar(e: React.FormEvent) {
    e.preventDefault();
    try {
      const { pessoa, senhaTemporaria } = await api.adicionarPessoa(nome, email, papel);
      setSenhaNova({ nome: pessoa.nome, senha: senhaTemporaria });
      setNome('');
      setEmail('');
      setMensagem(undefined);
      await carregar();
    } catch (err) {
      falhou(err, 'Não foi possível cadastrar.');
    }
  }

  async function gerarSenha(p: PessoaDaEquipe) {
    if (!window.confirm(`Gerar uma senha nova para ${p.nome}? A senha atual deixa de valer e ${p.nome} sai do painel.`)) return;
    try {
      const { senhaTemporaria } = await api.gerarSenha(p.id);
      setSenhaNova({ nome: p.nome, senha: senhaTemporaria });
      await carregar();
    } catch (err) {
      falhou(err, 'Não foi possível gerar a senha.');
    }
  }

  async function desativar(p: PessoaDaEquipe) {
    if (!window.confirm(`Tirar ${p.nome} da equipe? O acesso deixa de valer na hora; o histórico fica.`)) return;
    try {
      await api.desativarPessoa(p.id);
      setMensagem({ texto: `${p.nome} saiu da equipe.`, erro: false });
      await carregar();
    } catch (err) {
      falhou(err, 'Não foi possível tirar da equipe.');
    }
  }

  async function conectarTablet() {
    try {
      setCodigo(await api.gerarCodigoDeTablet());
    } catch (err) {
      falhou(err, 'Não foi possível gerar o código.');
    }
  }

  async function desconectar(t: TabletConectado) {
    if (!window.confirm(`Desconectar o tablet "${t.nome}"? Ele volta para a tela do código.`)) return;
    try {
      await api.desconectarTablet(t.id);
      await carregar();
    } catch (err) {
      falhou(err, 'Não foi possível desconectar.');
    }
  }

  const ate = codigo ? new Date(codigo.expiraEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';

  return (
    <div className="painel">
      <BarraDoPainel ativa="equipe" nomeDaLoja={nomeDaLoja} />
      <main className="painel__conteudo">
        <div className="painel__titulo">
          <h1 className="titulo-tela">Equipe</h1>
          <a className="painel__link corpo" href="/painel/registro">
            Registro do dia: o que cada um fez
          </a>
        </div>
        <p className="painel__mensagem corpo" role="status" aria-live="polite" data-erro={mensagem?.erro || undefined}>
          {mensagem?.texto ?? ' '}
        </p>

        {senhaNova ? (
          <section className="promo-form equipe__senha" aria-label="Senha temporária">
            <h2 className="titulo-3">Senha temporária de {senhaNova.nome}</h2>
            <code className="equipe__codigo">{senhaNova.senha}</code>
            <p className="corpo">
              Passe esta senha a {senhaNova.nome}. Ela só aparece agora; no primeiro acesso, {senhaNova.nome} troca por uma senha própria.
            </p>
            <div className="promo-form__acoes">
              <P.Botao type="button" variante="secundario" onClick={() => void navigator.clipboard?.writeText(senhaNova.senha)}>
                Copiar
              </P.Botao>
              <P.Botao type="button" variante="fantasma" onClick={() => setSenhaNova(undefined)}>
                Pronto, já passei
              </P.Botao>
            </div>
          </section>
        ) : null}

        <section className="equipe__bloco" aria-labelledby="equipe-pessoas">
          <h2 id="equipe-pessoas" className="titulo-3">
            Pessoas
          </h2>
          <ul className="equipe__lista">
            {pessoas?.map((p) => (
              <li key={p.id} className="equipe__pessoa" data-inativa={!p.ativa || undefined}>
                <span className="equipe__quem">
                  <span className="corpo">{p.nome}</span>
                  <span className="legenda texto-suave">{p.email}</span>
                </span>
                <span className="legenda equipe__papel">{PAPEIS[p.papel]}</span>
                <span className="legenda texto-suave">{!p.ativa ? 'Fora da equipe' : p.trocarSenha ? 'Ainda não trocou a senha' : 'Ativa'}</span>
                {p.ativa ? (
                  <span className="equipe__acoes">
                    <button type="button" className="painel__link legenda" onClick={() => void gerarSenha(p)}>
                      Gerar senha nova
                    </button>
                    <button type="button" className="painel__link legenda" onClick={() => void desativar(p)}>
                      Tirar da equipe
                    </button>
                  </span>
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ul>

          <form className="promo-form equipe__nova" onSubmit={(e) => void adicionar(e)}>
            <h3 className="rotulo">Adicionar pessoa</h3>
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
            <div className="promo-form__marcas" role="group" aria-label="Papel">
              {(['Balcao', 'Gestor'] as const).map((p) => (
                <button key={p} type="button" className="painel__marca-etiqueta legenda" aria-pressed={papel === p} onClick={() => setPapel(p)}>
                  {PAPEIS[p]}
                </button>
              ))}
            </div>
            <p className="legenda texto-suave">
              Balcão: fila, novo pedido, retirada e envio ao entregador. Gestor: tudo, inclusive cardápio, promoções e esta tela.
            </p>
            <div className="promo-form__acoes">
              <P.Botao type="submit">Adicionar e gerar senha</P.Botao>
            </div>
          </form>
        </section>

        <section className="equipe__bloco" aria-labelledby="equipe-tablets">
          <h2 id="equipe-tablets" className="titulo-3">
            Tablets da cozinha
          </h2>
          {codigo ? (
            <div className="promo-form equipe__senha" aria-label="Código do tablet">
              <span className="legenda">Código para conectar (vale até {ate})</span>
              <code className="equipe__codigo equipe__codigo--grande">
                {codigo.codigo.slice(0, 3)} {codigo.codigo.slice(3)}
              </code>
              <p className="corpo">
                No tablet, abra {window.location.origin}/cozinha e digite o código. Ele fica conectado só à cozinha até você desconectar aqui.
              </p>
              <div className="promo-form__acoes">
                <P.Botao type="button" variante="fantasma" onClick={() => { setCodigo(undefined); void carregar(); }}>
                  Fechar
                </P.Botao>
              </div>
            </div>
          ) : (
            <P.Botao type="button" variante="secundario" onClick={() => void conectarTablet()}>
              Conectar tablet
            </P.Botao>
          )}
          <ul className="equipe__lista">
            {tablets.length === 0 ? <li className="corpo texto-suave">Nenhum tablet conectado.</li> : null}
            {tablets.map((t) => (
              <li key={t.id} className="equipe__pessoa">
                <span className="corpo">{t.nome}</span>
                <span className="legenda texto-suave">Conectado</span>
                <span />
                <span className="equipe__acoes">
                  <button type="button" className="painel__link legenda" onClick={() => void desconectar(t)}>
                    Desconectar
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
