import logoComanda from '../../../../design-system/comanda/logo-final/svg/logo-horizontal.svg';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type ComandaNaFila, type EntregaNoPainel, ErroDaApi, type FaseDaCozinha, type FilaDaCozinha, api } from '../api';
import { acompanhar, useConectado } from '../tempo-real';
import { ConectarTablet } from './ConectarTablet';
import { type CandidatoAoEnvio, EnviarAoEntregador } from './EnviarAoEntregador';

/** O tablet lembra a estação escolhida (fica só neste aparelho). */
const CHAVE_DA_ESTACAO = 'comanda:estacao';
const VISAO_GERAL = 'geral';
/** Ticket novo fica destacado por este tempo. */
const DESTAQUE_MS = 15_000;

function estacaoGuardada(): string | undefined {
  const daUrl = new URLSearchParams(window.location.search).get('estacao');
  if (daUrl) return daUrl;
  try {
    return localStorage.getItem(CHAVE_DA_ESTACAO) ?? undefined;
  } catch {
    return undefined;
  }
}

function guardarEstacao(estacao: string | undefined): void {
  try {
    if (estacao) localStorage.setItem(CHAVE_DA_ESTACAO, estacao);
    else localStorage.removeItem(CHAVE_DA_ESTACAO);
  } catch {
    // sem armazenamento: o tablet pergunta a estação de novo na próxima vez
  }
  const url = new URL(window.location.href);
  url.searchParams.delete('estacao');
  window.history.replaceState(null, '', url);
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const segundosDesde = (iso: string, agora: number) => Math.max(0, Math.floor((agora - Date.parse(iso)) / 1000));

/** Os rótulos do ticket são fixos no design system: "No forno" quando a fase é o forno. */
function statusDoTicket(c: ComandaNaFila): 'novo' | 'preparo' | 'forno' | 'pronto' {
  if (c.situacao === 'Pronta') return 'pronto';
  if (c.situacao === 'Aguardando') return 'novo';
  return /forno/i.test(c.fase?.nome ?? '') ? 'forno' : 'preparo';
}

/** Bipe curto para pedido novo, só depois que alguém liga o som (o navegador exige um toque). */
function useBipe(): (ligado: boolean) => void {
  const contexto = useRef<AudioContext>(undefined);
  return useCallback((ligado: boolean) => {
    if (!ligado) return;
    try {
      contexto.current ??= new AudioContext();
      const ctx = contexto.current;
      for (const [inicio, freq] of [
        [0, 880],
        [0.18, 1175],
      ] as const) {
        const osc = ctx.createOscillator();
        const volume = ctx.createGain();
        osc.frequency.value = freq;
        volume.gain.setValueAtTime(0.25, ctx.currentTime + inicio);
        volume.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + inicio + 0.16);
        osc.connect(volume).connect(ctx.destination);
        osc.start(ctx.currentTime + inicio);
        osc.stop(ctx.currentTime + inicio + 0.17);
      }
    } catch {
      // sem áudio no aparelho: fica só o destaque na tela
    }
  }, []);
}

/**
 * KD-01 · Cozinha (UC16), tema Comanda grafite, no tablet. Cada fase da loja tem a sua
 * tela de estação ("Preparo", "Forno"), com uma ação grande por pedido; a visão geral
 * mostra todas as fases. Atualiza sozinha pelo tempo real (RF-73).
 */
export function Cozinha() {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [fila, setFila] = useState<FilaDaCozinha>();
  /** Quem levou cada pedido: o pronto que já saiu com alguém não mostra o botão de enviar. */
  const [entregas, setEntregas] = useState<EntregaNoPainel[]>([]);
  const [enviarPara, setEnviarPara] = useState<string[]>();
  /** Sem sessão (rodada 6): o tablet pede o código do gestor. */
  const [semConexao, setSemConexao] = useState(false);
  const [estacao, setEstacao] = useState<string | undefined>(estacaoGuardada);
  const [agora, setAgora] = useState(Date.now());
  const [mensagem, setMensagem] = useState<string>();
  const [tocando, setTocando] = useState<string>();
  const [som, setSom] = useState(false);
  const [novos, setNovos] = useState<Record<string, number>>({});
  const vistos = useRef<Set<string> | undefined>(undefined);
  const conectado = useConectado();
  const bipe = useBipe();

  const carregar = useCallback(async () => {
    try {
      const [f, e] = await Promise.all([api.filaDaCozinha(), api.entregasDoPainel().catch(() => [] as EntregaNoPainel[])]);
      setFila(f);
      setEntregas(e);
    } catch (e) {
      if (e instanceof ErroDaApi && (e.codigo === 'LOGIN_NECESSARIO' || e.codigo === 'TROCAR_SENHA')) setSemConexao(true);
      else setMensagem(e instanceof ErroDaApi ? e.message : 'Sem conexão com o servidor.');
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.tema = 'grafite';
    void api.loja().then((l) => {
      setNomeDaLoja(l.nome);
      document.title = `Cozinha · ${l.nome}`;
    });
    void carregar();
    const parar = acompanhar({ fila: true }, () => void carregar());
    // Reserva: se o tempo real cair sem avisar, relê a cada 30 s.
    const reserva = window.setInterval(() => void carregar(), 30_000);
    const relogio = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => {
      parar();
      window.clearInterval(reserva);
      window.clearInterval(relogio);
    };
  }, [carregar]);

  useEffect(() => {
    if (!mensagem) return;
    const t = window.setTimeout(() => setMensagem(undefined), 4000);
    return () => window.clearTimeout(t);
  }, [mensagem]);

  const fase: FaseDaCozinha | undefined = fila?.fases.find((f) => f.id === estacao);
  const daEstacao = !fila ? [] : fase ? fila.naFila.filter((c) => c.fase?.id === fase.id) : fila.naFila;

  // Pedido que chega a esta estação fica destacado e, com o som ligado, toca um bipe.
  useEffect(() => {
    if (!fila) return;
    const aguardando = fila.naFila
      .filter((c) => c.situacao === 'Aguardando' && (estacao === VISAO_GERAL || c.fase?.id === estacao))
      .map((c) => `${c.idPedido}:${c.fase?.id}`);
    if (!vistos.current) {
      vistos.current = new Set(aguardando);
      return;
    }
    const chegaram = aguardando.filter((chave) => !vistos.current?.has(chave));
    for (const chave of aguardando) vistos.current.add(chave);
    if (chegaram.length === 0) return;
    bipe(som);
    setNovos((atual) => ({ ...atual, ...Object.fromEntries(chegaram.map((chave) => [chave.split(':')[0] ?? '', Date.now()])) }));
  }, [fila, estacao, som, bipe]);

  function escolher(id: string | undefined) {
    guardarEstacao(id);
    setEstacao(id);
    vistos.current = undefined;
  }

  async function avancar(c: ComandaNaFila) {
    if (!c.acao || !c.fase || tocando) return;
    setTocando(c.idPedido);
    try {
      setFila(await api.avancarComanda(c.idPedido, { idFase: c.fase.id, acao: c.acao.tipo }));
    } catch (e) {
      setMensagem(e instanceof ErroDaApi ? e.message : 'Não foi possível atualizar o pedido.');
      await carregar();
    } finally {
      setTocando(undefined);
    }
  }

  // Recarrega a página depois de conectar: o tempo real abre de novo, já com o cookie.
  if (semConexao) return <ConectarTablet aoConectar={() => window.location.reload()} />;

  if (!fila) {
    return (
      <main className="kds kds--estado" aria-busy="true">
        <p className="corpo">{mensagem ?? 'Carregando a cozinha…'}</p>
      </main>
    );
  }

  // Estação ainda não escolhida (ou a fase foi apagada no painel): o tablet pergunta.
  if (!estacao || (estacao !== VISAO_GERAL && !fase)) {
    return (
      <main className="kds kds--escolha">
        <img className="kds__logo" src={logoComanda} alt="Comanda" width={186} height={44} />
        <h1 className="titulo-tela">O que este tablet mostra?</h1>
        <p className="corpo kds__suave">Escolha a estação. Dá para trocar depois, no canto da tela.</p>
        <div className="kds__estacoes">
          {fila.fases.map((f, i) => (
            <button key={f.id} type="button" className="kds__estacao-opcao" onClick={() => escolher(f.id)}>
              <span className="kds__estacao-ordem numero">{i + 1}</span>
              <span className="kds__estacao-nome">{f.nome}</span>
              <span className="legenda kds__suave">
                {f.tempoPrevistoMin} min previstos{f.enviaAoEntregador ? ' · envia ao entregador' : ''}
              </span>
            </button>
          ))}
          <button type="button" className="kds__estacao-opcao kds__estacao-opcao--geral" onClick={() => escolher(VISAO_GERAL)}>
            <span className="kds__estacao-nome">Visão geral</span>
            <span className="legenda kds__suave">Todas as fases numa tela só: para cozinha com uma pessoa</span>
          </button>
        </div>
      </main>
    );
  }

  const mostraProntos = !fase || fase.enviaAoEntregador;
  const ordemDaFase = fase ? fila.fases.findIndex((f) => f.id === fase.id) + 1 : 0;
  const aCaminho = fase ? fila.naFila.filter((c) => c.fase && c.fase.id !== fase.id && c.fase.ordem < ordemDaFase) : [];
  const emAndamento = daEstacao.filter((c) => c.situacao === 'EmAndamento').length;

  return (
    <div className="kds">
      <header className="kds__barra">
        <img className="kds__logo" src={logoComanda} alt="Comanda" width={152} height={36} />
        <div className="kds__titulo">
          <h1 className="kds__estacao">{fase?.nome ?? 'Visão geral'}</h1>
          <span className="rotulo kds__suave">{nomeDaLoja}</span>
        </div>
        <div className="kds__contadores rotulo" aria-live="polite">
          <span>
            <strong className="numero">{daEstacao.length - emAndamento}</strong> esperando
          </span>
          <span>
            <strong className="numero">{emAndamento}</strong> em andamento
          </span>
        </div>
        <span className="kds__relogio numero" aria-label="Hora">
          {new Date(agora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </span>
        {!conectado ? (
          <span className="kds__offline rotulo" role="status">
            Reconectando…
          </span>
        ) : null}
        <button type="button" className="kds__botao-barra rotulo" aria-pressed={som} onClick={() => {
          setSom(!som);
          bipe(!som);
        }}>
          {som ? 'Som ligado' : 'Ligar som'}
        </button>
        <button type="button" className="kds__botao-barra rotulo" onClick={() => escolher(undefined)}>
          Trocar estação
        </button>
      </header>

      <main className="kds__fila" aria-label={`Pedidos em ${fase?.nome ?? 'todas as fases'}`}>
        {daEstacao.length === 0 ? (
          <div className="kds__vazio">
            <p className="titulo-tela">{fase ? `Nenhum pedido na estação ${fase.nome}.` : 'Nenhum pedido na cozinha.'}</p>
            <p className="corpo kds__suave">Os pedidos novos aparecem aqui sozinhos{som ? ', com aviso sonoro' : ''}.</p>
          </div>
        ) : (
          <div className="kds__trilho">
            {daEstacao.map((c) => {
              const destaque = (novos[c.idPedido] ?? 0) > agora - DESTAQUE_MS;
              return (
                <div key={c.idPedido} className="kds__gancho" data-novo={destaque || undefined} data-tocando={tocando === c.idPedido || undefined}>
                  {!fase && c.fase ? (
                    <span className="kds__fase-do-ticket rotulo">
                      {c.fase.ordem}. {c.fase.nome}
                    </span>
                  ) : null}
                  <P.TicketPedido
                    numero={c.numero}
                    tipo={c.tipo}
                    hora={hora(c.entrouEm)}
                    status={statusDoTicket(c)}
                    segundos={segundosDesde(c.desde, agora)}
                    {...(c.slaMinutos ? { slaMinutos: c.slaMinutos } : {})}
                    itens={c.itens}
                    {...(c.observacao ? { observacao: c.observacao } : {})}
                    {...(c.acao
                      ? {
                          acao: {
                            rotulo: tocando === c.idPedido ? '…' : c.acao.rotulo,
                            variante: c.acao.tipo === 'comecar' ? 'secundario' : 'primario',
                            onClick: () => void avancar(c),
                          },
                        }
                      : {})}
                  />
                  {c.canal !== 'Site' ? <span className="legenda kds__canal">Pedido do {c.canal}</span> : null}
                </div>
              );
            })}
          </div>
        )}
        {aCaminho.length > 0 ? (
          <p className="rotulo kds__a-caminho">
            A caminho: {aCaminho.map((c) => `#${c.numero} (${c.fase?.nome}${c.situacao === 'EmAndamento' ? ', em andamento' : ''})`).join(' · ')}
          </p>
        ) : null}
      </main>

      {mostraProntos ? (
        <section className="kds__prontos" aria-labelledby="kds-prontos">
          <h2 id="kds-prontos" className="rotulo">
            Prontos <span className="numero">{fila.prontos.length}</span>
          </h2>
          {fila.prontos.length === 0 ? (
            <p className="corpo kds__suave">Nada pronto agora.</p>
          ) : (
            <ul className="kds__prontos-lista">
              {fila.prontos.map((c) => {
                const comQuem = entregas.find((e) => e.idPedido === c.idPedido && !e.resultado);
                return (
                  <li key={c.idPedido} className="kds__pronto" data-pedido={c.idPedido}>
                    <span className="numero-pedido">#{c.numero}</span>
                    <P.SeloStatus status="pronto">Pronto há {window.ComandaPainel.formatarTempo(segundosDesde(c.desde, agora))}</P.SeloStatus>
                    {c.tipo === 'Retirada' ? (
                      <span className="legenda kds__suave">Cliente retira no balcão</span>
                    ) : comQuem ? (
                      <span className="legenda kds__suave">Com {comQuem.entregador}</span>
                    ) : (
                      // Estação que envia (UC17, decisão de 20/11/2026): o forneleiro manda daqui.
                      <P.Botao type="button" tamanho="cozinha" icone="moto" onClick={() => setEnviarPara([c.idPedido])}>
                        Enviar ao entregador
                      </P.Botao>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {mensagem ? (
        <p className="kds__aviso corpo" role="alert">
          {mensagem}
        </p>
      ) : null}

      {enviarPara && fila ? (
        <EnviarAoEntregador
          naCozinha
          candidatos={paraEnviar(fila.prontos, entregas)}
          marcados={enviarPara}
          aoFechar={() => setEnviarPara(undefined)}
          aoEnviar={(envio) => {
            setMensagem(`Enviado a ${envio.entregador.nome}: ${envio.entregas.map((e) => `#${e.numero}`).join(', ')}.`);
            void carregar();
          }}
        />
      ) : null}
    </div>
  );
}

/** Os prontos de entrega que ainda não saíram com ninguém, para marcar na folha de envio. */
function paraEnviar(prontos: ComandaNaFila[], entregas: EntregaNoPainel[]): CandidatoAoEnvio[] {
  return prontos
    .filter((c) => c.tipo === 'Entrega' && !entregas.some((e) => e.idPedido === c.idPedido && !e.resultado))
    .map((c) => ({ idPedido: c.idPedido, numero: c.numero, detalhe: c.itens.map((i) => `${i.qtd}× ${i.nome}`).join(', ') }));
}
