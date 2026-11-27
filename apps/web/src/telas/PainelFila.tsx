import { useCallback, useEffect, useMemo, useState } from 'react';
import { type ComandaNaFila, type EntregaNoPainel, ErroDaApi, type FilaDaCozinha, type VisaoDoPedido, api } from '../api';
import { entregaNaFila, podeEnviar } from '../regras/entrega';
import { horaComData as hora, telefone, tempoDesde } from '../regras/formatos';
import { descreverPonto, linkParaVer } from '../regras/ponto';
import { pagamentoNaFila, retiradaNoBalcao } from '../regras/situacao-do-pedido';
import { acompanhar } from '../tempo-real';
import { BarraDoPainel } from './BarraDoPainel';
import { type CandidatoAoEnvio, EnviarAoEntregador } from './EnviarAoEntregador';
import { centavosDe, emReais, reaisNoCampo } from './PainelComum';

type Filtro = 'ativos' | 'pagamento' | 'cozinha' | 'prontos' | 'rua' | 'concluidos';
const FILTROS: { id: Filtro; nome: string; vale: (p: VisaoDoPedido) => boolean }[] = [
  { id: 'ativos', nome: 'Em andamento', vale: (p) => p.status !== 'Entregue' && p.status !== 'Cancelado' },
  { id: 'pagamento', nome: 'Esperando Pix', vale: (p) => p.status === 'AguardandoPagamento' },
  { id: 'cozinha', nome: 'Na cozinha', vale: (p) => p.status === 'EmProducao' },
  { id: 'prontos', nome: 'Prontos', vale: (p) => p.status === 'Pronto' },
  { id: 'rua', nome: 'Na rua', vale: (p) => p.status === 'SaiuParaEntrega' },
  { id: 'concluidos', nome: 'Concluídos hoje', vale: (p) => p.status === 'Entregue' || p.status === 'Cancelado' },
];

type Situacao = { texto: string; status?: 'novo' | 'preparo' | 'forno' | 'pronto' | 'atrasado' };

/**
 * O que mostrar da situação: na cozinha, a fase e se alguém já começou; na entrega, com quem
 * está o pedido, e o "não entregue" em destaque (UC17, decisão de 25/11/2026).
 */
function situacao(p: VisaoDoPedido, c: ComandaNaFila | undefined, entregas: EntregaNoPainel[], agora: number): Situacao {
  const naEntrega = p.tipo === 'Entrega' ? entregaNaFila(p, entregas, agora) : undefined;
  if (naEntrega?.alerta) return { texto: naEntrega.texto, status: 'atrasado' };
  if (naEntrega && (p.status === 'Pronto' || p.status === 'SaiuParaEntrega' || p.status === 'Entregue')) {
    return { texto: naEntrega.texto, ...(p.status === 'Pronto' ? { status: 'pronto' as const } : {}) };
  }
  switch (p.status) {
    case 'AguardandoPagamento':
      return { texto: 'Esperando o Pix' };
    case 'EmProducao':
      if (!c?.fase) return { texto: 'Indo para a cozinha', status: 'novo' };
      return c.situacao === 'Aguardando'
        ? { texto: `${c.fase.nome} · na fila`, status: 'novo' }
        : { texto: `${c.fase.nome} · em andamento`, status: /forno/i.test(c.fase.nome) ? 'forno' : 'preparo' };
    case 'Pronto':
      return { texto: p.tipo === 'Retirada' ? 'Pronto para retirar' : 'Pronto para entregar', status: 'pronto' };
    case 'SaiuParaEntrega':
      return { texto: 'Saiu para entrega' };
    case 'Entregue':
      return { texto: p.tipo === 'Retirada' ? 'Retirado' : 'Entregue' };
    default:
      return { texto: p.status };
  }
}

/**
 * PN-03 · Fila do balcão (UC16 consulta e retirada, UC17 linha 1). Lista com detalhe
 * (opção C da fila): os pedidos do dia com cliente, valor e situação na cozinha; o
 * detalhe concentra as ações. Atualiza sozinha pelo tempo real (RF-73).
 */
export function PainelFila() {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [pedidos, setPedidos] = useState<VisaoDoPedido[]>();
  const [fila, setFila] = useState<FilaDaCozinha>();
  const [entregas, setEntregas] = useState<EntregaNoPainel[]>([]);
  /** Folha "Enviar ao entregador" aberta, com os pedidos já marcados. */
  const [enviarPara, setEnviarPara] = useState<string[]>();
  const [filtro, setFiltro] = useState<Filtro>('ativos');
  const [idEscolhido, setIdEscolhido] = useState<string>();
  const [recebido, setRecebido] = useState('');
  const [agora, setAgora] = useState(Date.now());
  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>();

  const carregar = useCallback(async () => {
    try {
      const [lista, cozinha, saidas] = await Promise.all([api.pedidosDoPainel(), api.filaDaCozinha(), api.entregasDoPainel()]);
      setPedidos(lista);
      setFila(cozinha);
      setEntregas(saidas);
      setAgora(Date.now());
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível carregar a fila.', erro: true });
    }
  }, []);

  useEffect(() => {
    void api.loja().then((l) => {
      setNomeDaLoja(l.nome);
      document.title = `Fila · ${l.nome} · Comanda`;
    });
    void carregar();
    const parar = acompanhar({ fila: true }, () => void carregar());
    const reserva = window.setInterval(() => void carregar(), 30_000);
    const relogio = window.setInterval(() => setAgora(Date.now()), 15_000);
    return () => {
      parar();
      window.clearInterval(reserva);
      window.clearInterval(relogio);
    };
  }, [carregar]);

  const comandaDe = useMemo(() => {
    const mapa = new Map<string, ComandaNaFila>();
    for (const c of [...(fila?.naFila ?? []), ...(fila?.prontos ?? [])]) mapa.set(c.idPedido, c);
    return mapa;
  }, [fila]);

  const todos = pedidos ?? [];
  const filtroAtual = FILTROS.find((f) => f.id === filtro) ?? FILTROS[0];
  const visiveis = todos
    .filter((p) => filtroAtual?.vale(p))
    .sort((a, b) => {
      const ordem = (a.confirmadoEm ?? '').localeCompare(b.confirmadoEm ?? '');
      return filtro === 'concluidos' ? -ordem : ordem;
    });
  const escolhido = todos.find((p) => p.id === idEscolhido) ?? visiveis[0];
  const comanda = escolhido ? comandaDe.get(escolhido.id) : undefined;
  // PN-04: os prontos de entrega que ainda não saíram com ninguém.
  const candidatos: CandidatoAoEnvio[] = todos
    .filter((p) => podeEnviar(p, entregas))
    .map((p) => ({ idPedido: p.id, numero: p.numero ?? 0, detalhe: [p.cliente?.nome ?? 'Cliente', p.endereco?.bairro].filter(Boolean).join(' · ') }));
  const entregaDoEscolhido = escolhido ? entregaNaFila(escolhido, entregas, agora) : undefined;

  // Valor recebido sugerido: o troco que o cliente pediu ou o total.
  useEffect(() => {
    if (!escolhido) return;
    setRecebido(reaisNoCampo(escolhido.trocoParaCentavos ?? escolhido.totalCentavos));
  }, [escolhido?.id]);

  async function avancarNaCozinha() {
    if (!comanda?.fase || !comanda.acao) return;
    setEnviando(true);
    try {
      setFila(await api.avancarComanda(comanda.idPedido, { idFase: comanda.fase.id, acao: comanda.acao.tipo }));
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível avançar.', erro: true });
      await carregar();
    } finally {
      setEnviando(false);
    }
  }

  const recebidoCentavos = centavosDe(recebido);
  const troco = escolhido && recebidoCentavos !== undefined ? recebidoCentavos - escolhido.totalCentavos : undefined;

  async function marcarRetirado() {
    if (!escolhido) return;
    const dinheiro = escolhido.forma === 'Dinheiro';
    if (dinheiro && (recebidoCentavos === undefined || troco === undefined || troco < 0)) {
      setMensagem({ texto: `Informe o valor recebido: pelo menos ${emReais(escolhido.totalCentavos)}.`, erro: true });
      return;
    }
    setEnviando(true);
    try {
      const v = await api.registrarRetirada(
        escolhido.id,
        dinheiro ? { valorRecebidoCentavos: recebidoCentavos ?? 0, trocoCentavos: troco ?? 0 } : undefined,
      );
      setMensagem({
        texto: `Pedido nº ${v.numero} retirado${dinheiro && troco ? `. Troco: ${emReais(troco)}` : ''}.`,
        erro: false,
      });
      await carregar();
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível marcar a retirada.', erro: true });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="painel">
      <BarraDoPainel ativa="fila" nomeDaLoja={nomeDaLoja} />
      <main className="painel__conteudo painel__conteudo--largo">
        <div className="painel__titulo">
          <h1 className="titulo-tela">Fila</h1>
          <div className="promo-form__marcas" role="group" aria-label="Filtrar a fila">
            {FILTROS.map((f) => (
              <button
                key={f.id}
                type="button"
                className="painel__marca-etiqueta legenda"
                aria-pressed={f.id === filtro}
                onClick={() => {
                  setFiltro(f.id);
                  setIdEscolhido(undefined);
                }}
              >
                {f.nome} <span className="numero">{todos.filter(f.vale).length}</span>
              </button>
            ))}
          </div>
          {/* UC06: o pedido do telefone ou do WhatsApp entra por aqui. */}
          <a className="cozinha-telas__link corpo" href="/painel/novo">
            + Novo pedido
          </a>
          {candidatos.length > 0 ? (
            <P.Botao type="button" variante="secundario" icone="moto" onClick={() => setEnviarPara([])}>
              Enviar ao entregador · {candidatos.length}
            </P.Botao>
          ) : null}
        </div>
        <p className="painel__mensagem corpo" role="status" aria-live="polite" data-erro={mensagem?.erro || undefined}>
          {mensagem?.texto ?? ' '}
        </p>

        {!pedidos ? (
          <p className="corpo">Carregando…</p>
        ) : (
          <div className="fila">
            <ul className="fila__lista" aria-label="Pedidos">
              {visiveis.length === 0 ? <li className="corpo texto-suave fila__vazia">Nenhum pedido aqui.</li> : null}
              {visiveis.map((p) => {
                const s = situacao(p, comandaDe.get(p.id), entregas, agora);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="fila__linha"
                      data-pedido={p.id}
                      aria-current={p.id === escolhido?.id || undefined}
                      onClick={() => setIdEscolhido(p.id)}
                    >
                      <span className="numero-pedido">#{p.numero}</span>
                      <span className="fila__quem">
                        <span className="corpo">{p.cliente?.nome ?? 'Cliente'}</span>
                        <span className="legenda texto-suave">
                          {p.tipo}
                          {p.canal !== 'Site' ? ` · ${p.canal}` : ''} · {hora(p.confirmadoEm)}
                        </span>
                      </span>
                      <span className="fila__situacao">
                        {s.status ? <P.SeloStatus status={s.status}>{s.texto}</P.SeloStatus> : <span className="fila__selo legenda">{s.texto}</span>}
                        <span className="legenda texto-suave">{tempoDesde(p.confirmadoEm, agora)}</span>
                      </span>
                      <span className="fila__valor numero">{emReais(p.totalCentavos)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {escolhido ? (
              <section className="fila__detalhe" aria-labelledby="detalhe-titulo">
                <header className="fila__detalhe-cab">
                  <h2 id="detalhe-titulo" className="titulo-3">
                    Pedido nº {escolhido.numero}
                  </h2>
                  <span className="legenda texto-suave">
                    {escolhido.tipo} · {escolhido.canal} · confirmado às {hora(escolhido.confirmadoEm)}
                  </span>
                </header>

                <dl className="fila__dados">
                  <div>
                    <dt className="legenda texto-suave">Cliente</dt>
                    <dd className="corpo">
                      {escolhido.cliente?.nome}
                      {escolhido.cliente ? (
                        <>
                          {' · '}
                          <a href={`tel:+${escolhido.cliente.telefone}`}>{telefone(escolhido.cliente.telefone)}</a>
                        </>
                      ) : null}
                    </dd>
                  </div>
                  {escolhido.endereco ? (
                    <div>
                      <dt className="legenda texto-suave">Entrega</dt>
                      <dd className="corpo">
                        {escolhido.endereco.logradouro}, {escolhido.endereco.numero}
                        {escolhido.endereco.complemento ? `, ${escolhido.endereco.complemento}` : ''} · {escolhido.endereco.bairro}
                        {escolhido.ponto ? (
                          <>
                            <br />
                            <a className="legenda" href={linkParaVer(escolhido.ponto)} target="_blank" rel="noreferrer" data-alerta={escolhido.ponto.aproximado || undefined}>
                              Ver no mapa · {descreverPonto(escolhido.ponto)}
                            </a>
                          </>
                        ) : null}
                      </dd>
                    </div>
                  ) : null}
                  <div>
                    <dt className="legenda texto-suave">Pagamento</dt>
                    <dd className="corpo">{pagamentoNaFila(escolhido)}</dd>
                  </div>
                  <div>
                    <dt className="legenda texto-suave">Situação</dt>
                    <dd className="corpo" data-alerta={entregaDoEscolhido?.alerta || undefined}>
                      {situacao(escolhido, comanda, entregas, agora).texto}
                    </dd>
                  </div>
                </dl>

                <ul className="fila__itens">
                  {escolhido.linhas.map((l) => (
                    <li key={l.id}>
                      <span className="corpo">
                        <strong>{l.quantidade}×</strong> {l.nome}
                      </span>
                      {[...l.opcoes, ...(l.componentes ?? [])].map((o, i) => (
                        <span key={i} className="legenda texto-suave">
                          {o}
                        </span>
                      ))}
                      {l.observacao ? <span className="legenda">Obs.: {l.observacao}</span> : null}
                    </li>
                  ))}
                </ul>
                <dl className="fila__totais">
                  {escolhido.descontos.map((d) => (
                    <div key={d.nome}>
                      <dt className="corpo">{d.nome}</dt>
                      <dd className="corpo">−{emReais(d.valorCentavos)}</dd>
                    </div>
                  ))}
                  {escolhido.taxaEntregaCentavos > 0 ? (
                    <div>
                      <dt className="corpo">Entrega</dt>
                      <dd className="corpo">{emReais(escolhido.taxaEntregaCentavos)}</dd>
                    </div>
                  ) : null}
                  <div className="fila__total">
                    <dt className="nome-item">Total</dt>
                    <dd className="nome-item">{emReais(escolhido.totalCentavos)}</dd>
                  </div>
                </dl>

                {comanda?.acao && escolhido.status === 'EmProducao' ? (
                  <div className="fila__acao">
                    <P.Botao type="button" variante="secundario" disabled={enviando} onClick={() => void avancarNaCozinha()}>
                      Cozinha: {comanda.acao.rotulo}
                    </P.Botao>
                    <p className="legenda texto-suave">Para quando a cozinha não tem tablet. O tablet da estação também mostra.</p>
                  </div>
                ) : null}

                {escolhido.status === 'Pronto' && escolhido.tipo === 'Retirada' ? (
                  <div className="fila__acao fila__retirada">
                    <h3 className="rotulo">Retirada no balcão</h3>
                    {escolhido.forma === 'Dinheiro' ? (
                      <div className="promo-form__linha">
                        <label className="promo-form__campo promo-form__campo--curto">
                          <span className="legenda">Valor recebido (R$)</span>
                          <input
                            className="painel__campo corpo"
                            inputMode="decimal"
                            value={recebido}
                            onChange={(e) => setRecebido(e.target.value)}
                          />
                        </label>
                        <p className="corpo fila__troco" aria-live="polite">
                          {troco === undefined ? 'Informe o valor recebido.' : troco < 0 ? `Faltam ${emReais(-troco)}.` : `Troco: ${emReais(troco)}`}
                        </p>
                      </div>
                    ) : (
                      <p className="corpo">{retiradaNoBalcao(escolhido)}</p>
                    )}
                    <P.Botao type="button" disabled={enviando} onClick={() => void marcarRetirado()}>
                      {enviando ? 'Salvando…' : 'Marcar como retirado'}
                    </P.Botao>
                  </div>
                ) : null}

                {escolhido.status === 'Pronto' && escolhido.tipo === 'Entrega' ? (
                  <div className="fila__acao">
                    {escolhido.entregaNaoFeita ? (
                      <p className="corpo fila__nao-entregue" role="alert">
                        Voltou sem entregar: {escolhido.entregaNaoFeita.motivo}. Fale com o cliente antes de reenviar.
                      </p>
                    ) : null}
                    {podeEnviar(escolhido, entregas) ? (
                      <P.Botao type="button" icone="moto" onClick={() => setEnviarPara([escolhido.id])}>
                        {escolhido.entregaNaoFeita ? 'Reenviar ao entregador' : 'Enviar ao entregador'}
                      </P.Botao>
                    ) : (
                      <p className="legenda texto-suave">
                        {entregaDoEscolhido?.texto}. A saída aparece aqui quando o entregador tocar em "Saí para entrega" no link.
                      </p>
                    )}
                  </div>
                ) : null}

                {escolhido.status === 'SaiuParaEntrega' ? (
                  <p className="legenda texto-suave fila__acao">A baixa (valor recebido e troco) vem pelo link do entregador.</p>
                ) : null}
              </section>
            ) : null}
          </div>
        )}
      </main>

      {enviarPara ? (
        <EnviarAoEntregador
          candidatos={candidatos}
          marcados={enviarPara}
          aoFechar={() => setEnviarPara(undefined)}
          aoEnviar={(envio) => {
            const numeros = envio.entregas.map((e) => `nº ${e.numero}`);
            const lista = numeros.length > 1 ? `${numeros.slice(0, -1).join(', ')} e ${numeros.at(-1)}` : numeros[0];
            setMensagem({ texto: `Enviado a ${envio.entregador.nome}: pedido${numeros.length > 1 ? 's' : ''} ${lista}.`, erro: false });
            void carregar();
          }}
        />
      ) : null}
    </div>
  );
}
