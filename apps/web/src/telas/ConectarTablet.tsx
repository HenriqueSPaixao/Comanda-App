import { useState } from 'react';
import logoComanda from '../../../../design-system/comanda/logo-final/svg/logo-horizontal.svg';
import { ErroDaApi, api } from '../api';

/**
 * KD-01, primeiro uso (rodada 6): o tablet sem conexão pede o código de 6 dígitos que o gestor
 * gera no painel (Equipe › Conectar tablet). Depois disso, fica conectado só à cozinha.
 */
export function ConectarTablet({ aoConectar }: { aoConectar: () => void }) {
  const P = window.ComandaPainel;
  const [codigo, setCodigo] = useState('');
  const [nome, setNome] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();
  const digitos = codigo.replace(/\D/g, '').slice(0, 6);

  async function conectar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(undefined);
    try {
      await api.conectarTablet(digitos, nome.trim() || undefined);
      aoConectar();
    } catch (err) {
      setErro(err instanceof ErroDaApi ? err.message : 'Sem conexão. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="kds kds--escolha">
      <img className="kds__logo" src={logoComanda} alt="Comanda" width={186} height={44} />
      <h1 className="titulo-tela">Conectar este tablet</h1>
      <p className="corpo kds__suave">No painel, o gestor toca em Equipe › Conectar tablet. Digite aqui o código que aparecer.</p>
      <form className="kds__conectar" onSubmit={(e) => void conectar(e)}>
        <label className="kds__conectar-campo">
          <span className="legenda">Código de 6 dígitos</span>
          <input
            className="kds__codigo numero"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            aria-describedby={erro ? 'conectar-erro' : undefined}
          />
        </label>
        <label className="kds__conectar-campo">
          <span className="legenda">Nome do tablet (opcional)</span>
          <input className="painel__campo corpo" placeholder="Ex.: Forno" maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        {erro ? (
          <p id="conectar-erro" className="corpo kds__erro" role="alert">
            {erro}
          </p>
        ) : null}
        <P.Botao type="submit" tamanho="cozinha" bloco disabled={enviando || digitos.length !== 6}>
          {enviando ? 'Conectando…' : 'Conectar'}
        </P.Botao>
      </form>
    </main>
  );
}
