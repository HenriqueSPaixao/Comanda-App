import { useEffect, useState } from 'react';
import logoComanda from '../../../../design-system/comanda/logo-final/svg/logo-horizontal.svg';
import { ErroDaApi, api } from '../api';
import { voltaSegura } from '../regras/acesso';

/**
 * PN-00 · Entrar (rodada 6): e-mail e senha da equipe. No primeiro acesso, a senha temporária
 * é trocada na hora, antes de qualquer outra tela. Depois, volta para onde a pessoa estava.
 */
export function Entrar() {
  const P = window.ComandaPainel;
  const volta = voltaSegura(new URLSearchParams(window.location.search).get('volta'));
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [etapa, setEtapa] = useState<'entrar' | 'trocar'>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [nova, setNova] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();

  useEffect(() => {
    void api.loja().then((l) => {
      setNomeDaLoja(l.nome);
      document.title = `Entrar · ${l.nome} · Comanda`;
    });
    // Já entrou: segue (ou troca a senha temporária, se faltar).
    void api
      .sessao()
      .then((s) => (s.trocarSenha ? setEtapa('trocar') : window.location.replace(volta)))
      .catch(() => undefined);
  }, [volta]);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(undefined);
    try {
      const s = await api.entrar(email, senha);
      if (s.trocarSenha) setEtapa('trocar');
      else window.location.assign(volta);
    } catch (err) {
      setErro(err instanceof ErroDaApi ? err.message : 'Sem conexão. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  async function trocar(e: React.FormEvent) {
    e.preventDefault();
    if (nova !== confirmacao) {
      setErro('As duas senhas não são iguais.');
      return;
    }
    setEnviando(true);
    setErro(undefined);
    try {
      await api.trocarSenha(nova);
      window.location.assign(volta);
    } catch (err) {
      setErro(err instanceof ErroDaApi ? err.message : 'Sem conexão. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="entrar">
      <div className="entrar__caixa">
        <img className="entrar__logo" src={logoComanda} alt="Comanda" width={180} height={42} />
        <p className="legenda texto-suave">{nomeDaLoja ?? ' '}</p>
        {etapa === 'entrar' ? (
          <form className="entrar__form" onSubmit={(e) => void entrar(e)}>
            <h1 className="titulo-tela">Entrar no painel</h1>
            <label className="promo-form__campo">
              <span className="legenda">E-mail</span>
              <input className="painel__campo corpo" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="promo-form__campo">
              <span className="legenda">Senha</span>
              <input
                className="painel__campo corpo"
                type="password"
                autoComplete="current-password"
                required
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
              />
            </label>
            {erro ? (
              <p className="corpo entrar__erro" role="alert">
                {erro}
              </p>
            ) : null}
            <P.Botao type="submit" bloco disabled={enviando}>
              {enviando ? 'Entrando…' : 'Entrar'}
            </P.Botao>
            <p className="legenda texto-suave">Esqueceu a senha? Peça ao gestor da loja uma senha nova.</p>
          </form>
        ) : (
          <form className="entrar__form" onSubmit={(e) => void trocar(e)}>
            <h1 className="titulo-tela">Crie a sua senha</h1>
            <p className="corpo">A senha que você recebeu era temporária. Escolha uma só sua, com pelo menos 8 caracteres. Uma frase curta é fácil de lembrar.</p>
            <label className="promo-form__campo">
              <span className="legenda">Nova senha</span>
              <input
                className="painel__campo corpo"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={nova}
                onChange={(e) => setNova(e.target.value)}
              />
            </label>
            <label className="promo-form__campo">
              <span className="legenda">Repita a nova senha</span>
              <input
                className="painel__campo corpo"
                type="password"
                autoComplete="new-password"
                required
                value={confirmacao}
                onChange={(e) => setConfirmacao(e.target.value)}
              />
            </label>
            {erro ? (
              <p className="corpo entrar__erro" role="alert">
                {erro}
              </p>
            ) : null}
            <P.Botao type="submit" bloco disabled={enviando}>
              {enviando ? 'Salvando…' : 'Salvar e continuar'}
            </P.Botao>
          </form>
        )}
      </div>
    </main>
  );
}
