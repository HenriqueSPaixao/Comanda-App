import { useCallback, useEffect, useState } from 'react';
import { ErroDaApi, type FaseDaCozinha, api } from '../api';
import { BarraDoPainel } from './BarraDoPainel';

interface FaseNoFormulario {
  chave: string;
  id?: string;
  nome: string;
  tempo: string;
  enviaAoEntregador: boolean;
}

let proximaChave = 0;
const daFase = (f: FaseDaCozinha): FaseNoFormulario => ({
  chave: `f${++proximaChave}`,
  id: f.id,
  nome: f.nome,
  tempo: String(f.tempoPrevistoMin),
  enviaAoEntregador: f.enviaAoEntregador,
});

/**
 * Painel › Cozinha: as fases da produção, na ordem (decisão de 20/11/2026). Cada fase
 * vira uma tela de estação no tablet; a loja escolhe qual fase envia ao entregador.
 */
export function PainelCozinha() {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [fases, setFases] = useState<FaseNoFormulario[]>();
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>();
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const [loja, fila] = await Promise.all([api.loja(), api.filaDaCozinha()]);
      setNomeDaLoja(loja.nome);
      setFases(fila.fases.map(daFase));
      document.title = `Cozinha · ${loja.nome} · Comanda`;
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível carregar a cozinha.', erro: true });
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const mudar = (chave: string, mudanca: Partial<FaseNoFormulario>) =>
    setFases((atual) => atual?.map((f) => (f.chave === chave ? { ...f, ...mudanca } : f)));

  function mover(indice: number, passo: -1 | 1) {
    setFases((atual) => {
      if (!atual) return atual;
      const lista = [...atual];
      const [fase] = lista.splice(indice, 1);
      if (fase) lista.splice(indice + passo, 0, fase);
      return lista;
    });
  }

  async function salvar() {
    if (!fases) return;
    setSalvando(true);
    try {
      const fila = await api.configurarFases(
        fases.map((f) => ({
          ...(f.id ? { id: f.id } : {}),
          nome: f.nome,
          tempoPrevistoMin: Number.parseInt(f.tempo, 10) || 0,
          enviaAoEntregador: f.enviaAoEntregador,
        })),
      );
      setFases(fila.fases.map(daFase));
      setMensagem({ texto: 'Fases salvas. Os pedidos que já estavam na cozinha seguem as fases antigas.', erro: false });
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível salvar.', erro: true });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="painel">
      <BarraDoPainel ativa="cozinha" nomeDaLoja={nomeDaLoja} />
      <main className="painel__conteudo">
        <div className="painel__titulo">
          <h1 className="titulo-tela">Cozinha</h1>
        </div>
        <p className="painel__mensagem corpo" role="status" aria-live="polite" data-erro={mensagem?.erro || undefined}>
          {mensagem?.texto ?? ' '}
        </p>

        {!fases ? (
          <p className="corpo">Carregando…</p>
        ) : (
          <div className="cozinha-config">
            <section className="promo-form" aria-labelledby="fases-titulo">
              <h2 id="fases-titulo" className="titulo-3">
                Fases da produção
              </h2>
              <p className="corpo texto-suave">
                O pedido passa pelas fases nesta ordem. Cada fase tem a sua tela no tablet. Mais de uma pessoa na mesma fase usa a mesma fila: quem toca
                "Começar" pega o pedido.
              </p>
              <ol className="cozinha-fases">
                {fases.map((f, i) => (
                  <li key={f.chave} className="cozinha-fase">
                    <span className="cozinha-fase__ordem numero">{i + 1}</span>
                    <label className="promo-form__campo cozinha-fase__nome">
                      <span className="legenda">Nome</span>
                      <input
                        className="painel__campo corpo"
                        maxLength={30}
                        placeholder="Ex.: Forno"
                        value={f.nome}
                        onChange={(e) => mudar(f.chave, { nome: e.target.value })}
                      />
                    </label>
                    <label className="promo-form__campo cozinha-fase__tempo">
                      <span className="legenda">Tempo previsto (min)</span>
                      <input
                        className="painel__campo corpo"
                        type="number"
                        min={1}
                        max={180}
                        value={f.tempo}
                        onChange={(e) => mudar(f.chave, { tempo: e.target.value })}
                      />
                    </label>
                    <label className="promo-form__opcao corpo">
                      <input
                        type="checkbox"
                        checked={f.enviaAoEntregador}
                        onChange={(e) => mudar(f.chave, { enviaAoEntregador: e.target.checked })}
                      />
                      Envia ao entregador
                    </label>
                    <div className="cozinha-fase__acoes">
                      <button type="button" className="painel__link legenda" disabled={i === 0} onClick={() => mover(i, -1)} aria-label={`Subir ${f.nome}`}>
                        Subir
                      </button>
                      <button
                        type="button"
                        className="painel__link legenda"
                        disabled={i === fases.length - 1}
                        onClick={() => mover(i, 1)}
                        aria-label={`Descer ${f.nome}`}
                      >
                        Descer
                      </button>
                      <button
                        type="button"
                        className="painel__link legenda"
                        disabled={fases.length === 1}
                        onClick={() => setFases(fases.filter((x) => x.chave !== f.chave))}
                      >
                        Remover
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="promo-form__acoes">
                {fases.length < 6 ? (
                  <P.Botao
                    type="button"
                    variante="secundario"
                    onClick={() => setFases([...fases, { chave: `f${++proximaChave}`, nome: '', tempo: '10', enviaAoEntregador: false }])}
                  >
                    Adicionar fase
                  </P.Botao>
                ) : null}
                <P.Botao type="button" disabled={salvando} onClick={() => void salvar()}>
                  {salvando ? 'Salvando…' : 'Salvar fases'}
                </P.Botao>
              </div>
              <p className="legenda texto-suave">
                "Envia ao entregador": a tela dessa fase mostra os pedidos prontos e, quando a entrega chegar ao sistema, o botão de enviar. O balcão
                também pode enviar.
              </p>
            </section>

            <section className="promo-form" aria-labelledby="telas-titulo">
              <h2 id="telas-titulo" className="titulo-3">
                Telas da cozinha
              </h2>
              <p className="corpo texto-suave">Abra no tablet de cada estação. O tablet guarda a escolha.</p>
              <ul className="cozinha-telas">
                {fases
                  .filter((f) => f.id)
                  .map((f) => (
                    <li key={f.chave}>
                      <a className="cozinha-telas__link corpo" href={`/cozinha?estacao=${f.id}`} target="_blank" rel="noreferrer">
                        Tela de {f.nome}
                      </a>
                    </li>
                  ))}
                <li>
                  <a className="cozinha-telas__link corpo" href="/cozinha?estacao=geral" target="_blank" rel="noreferrer">
                    Visão geral (todas as fases)
                  </a>
                </li>
              </ul>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
