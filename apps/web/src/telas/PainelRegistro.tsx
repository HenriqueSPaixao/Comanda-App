import { useCallback, useEffect, useState } from 'react';
import { ErroDaApi, type RegistroDoDia, api } from '../api';
import { diaDeHoje } from '../regras/fechamento';
import { doQuem, horaDoRegistro, pessoasDoDia, quemFez } from '../regras/registro';
import { BarraDoPainel } from './BarraDoPainel';

/**
 * PN-11 · Registro do dia (RF-74, 01/12/2026). Só o gestor, a partir da tela Equipe: o que cada
 * pessoa fez no painel (cancelar, mudar a ordem e o tempo, pausar, liberar Pix, cardápio, loja e
 * equipe), da ação mais nova para a mais antiga. Ninguém muda nem apaga o registro.
 */
export function PainelRegistro() {
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [dia, setDia] = useState(diaDeHoje());
  const [quem, setQuem] = useState('');
  const [registro, setRegistro] = useState<RegistroDoDia>();
  const [erro, setErro] = useState<string>();

  const carregar = useCallback(async (qual: string) => {
    try {
      setRegistro(await api.registro(qual));
      setErro(undefined);
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar o registro.');
    }
  }, []);

  useEffect(() => {
    void api.loja().then((l) => {
      setNomeDaLoja(l.nome);
      document.title = `Registro do dia · ${l.nome} · Comanda`;
    });
  }, []);

  useEffect(() => {
    void carregar(dia);
  }, [carregar, dia]);

  const pessoas = registro ? pessoasDoDia(registro.linhas) : [];
  const linhas = registro ? doQuem(registro.linhas, quem) : [];

  return (
    <div className="painel">
      <BarraDoPainel ativa="equipe" nomeDaLoja={nomeDaLoja} />
      <main className="painel__conteudo registro">
        <a className="painel__link legenda" href="/painel/equipe">
          ← Equipe
        </a>
        <div className="painel__titulo">
          <h1 className="titulo-tela">Registro do dia</h1>
          <div className="fechamento__acoes">
            <label className="promo-form__campo promo-form__campo--curto">
              <span className="legenda">Dia</span>
              <input
                className="painel__campo corpo"
                type="date"
                value={dia}
                max={diaDeHoje()}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setDia(e.target.value);
                  setQuem('');
                }}
              />
            </label>
            <label className="promo-form__campo">
              <span className="legenda">Quem</span>
              <select className="painel__campo corpo" value={quem} onChange={(e) => setQuem(e.target.value)}>
                <option value="">Toda a equipe</option>
                {pessoas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <p className="painel__mensagem corpo" role="status" data-erro={erro ? true : undefined}>
          {erro ?? ' '}
        </p>
        <p className="legenda texto-suave">
          O que cada pessoa da equipe fez no painel, com a hora. O registro só cresce: ninguém muda nem apaga uma linha.
        </p>

        {!registro ? (
          <p className="corpo">Carregando…</p>
        ) : linhas.length === 0 ? (
          <p className="corpo">Nada registrado neste dia.</p>
        ) : (
          <ol className="registro__lista" aria-label="Ações do dia">
            {linhas.map((l, i) => (
              <li key={`${l.em}-${i}`} className="registro__linha">
                <time className="legenda registro__hora" dateTime={l.em}>
                  {horaDoRegistro(l.em)}
                </time>
                <span className="corpo">
                  <strong>{quemFez(l)}</strong> {l.texto}
                </span>
              </li>
            ))}
          </ol>
        )}
        {registro?.cortado ? <p className="legenda texto-suave">Mostrando as 2.000 ações mais novas do dia.</p> : null}
      </main>
    </div>
  );
}
