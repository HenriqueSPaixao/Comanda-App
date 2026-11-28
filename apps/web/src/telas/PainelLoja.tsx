import { useEffect, useState } from 'react';
import { type BairroDaLoja, type ConfiguracoesDaLoja, type DadosDoBairro, ErroDaApi, api, reais } from '../api';
import { centavosDe, horaComData, telefone } from '../regras/formatos';
import {
  type DiaComTurnos,
  type DiaDaSemana,
  OPCOES_DE_PAUSA,
  type PedidoDePausa,
  horarioParaATela,
  horarioParaOServidor,
  reaisNoCampo,
  repetirEmTodos,
  semanaDaTela,
  tomDaSituacao,
} from '../regras/loja';
import { BarraDoPainel } from './BarraDoPainel';

type Aviso = { texto: string; erro: boolean };

/**
 * PN-09 · Loja (UC10, decisões de 26/11/2026). O gestor configura horário, pedido mínimo,
 * preparo e bairros (taxa e tempo até lá); o gestor e o balcão pausam os pedidos do site, e a
 * loja reabre sozinha no fim da pausa.
 */
export function PainelLoja() {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [gestor, setGestor] = useState(false);
  const [config, setConfig] = useState<ConfiguracoesDaLoja>();
  const [horario, setHorario] = useState<DiaComTurnos[]>([]);
  const [minimo, setMinimo] = useState('');
  /** UC08 (27/11/2026): o telefone que o cliente vê no pedido para mudar ou desistir. */
  const [telefoneDaLoja, setTelefoneDaLoja] = useState('');
  const [preparo, setPreparo] = useState('');
  const [editando, setEditando] = useState<string>();
  const [mensagem, setMensagem] = useState<Aviso>();

  useEffect(() => {
    void api.loja().then((l) => {
      setNomeDaLoja(l.nome);
      document.title = `Loja · ${l.nome} · Comanda`;
    });
    void api.sessao().then((s) => setGestor(s.quem.papel === 'Gestor')).catch(() => undefined);
    api
      .configuracoesDaLoja()
      .then((c) => {
        setConfig(c);
        setHorario(horarioParaATela(c.horario));
        setMinimo(reaisNoCampo(c.pedidoMinimoCentavos));
        setPreparo(String(c.tempoPreparoMin));
        setTelefoneDaLoja(c.telefone ? telefone(c.telefone) : '');
      })
      .catch((e: unknown) => setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível carregar a loja.', erro: true }));
  }, []);

  /** Cada mudança devolve as configurações inteiras; os campos que a pessoa ainda edita ficam como estão. */
  async function mudar(acao: () => Promise<ConfiguracoesDaLoja>, sucesso: string, depois?: (c: ConfiguracoesDaLoja) => void): Promise<boolean> {
    try {
      const c = await acao();
      setConfig(c);
      depois?.(c);
      setMensagem({ texto: sucesso, erro: false });
      return true;
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível salvar. Tente de novo.', erro: true });
      return false;
    }
  }

  const pausar = (pausa: PedidoDePausa) => void mudar(() => api.pausarPedidos(pausa), 'Pedidos do site pausados.');
  const retomar = () => void mudar(() => api.retomarPedidos(), 'Loja recebendo pedidos de novo.');

  function salvarHorario(e: React.FormEvent) {
    e.preventDefault();
    void mudar(() => api.definirHorario(horarioParaOServidor(horario)), 'Horário salvo.', (c) => setHorario(horarioParaATela(c.horario)));
  }

  function salvarTelefone(e: React.FormEvent) {
    e.preventDefault();
    void mudar(() => api.definirTelefoneDaLoja(telefoneDaLoja), telefoneDaLoja.trim() ? 'Telefone da loja salvo.' : 'Telefone da loja retirado.', (c) =>
      setTelefoneDaLoja(c.telefone ? telefone(c.telefone) : ''),
    );
  }

  function salvarRegras(e: React.FormEvent) {
    e.preventDefault();
    const centavos = centavosDe(minimo.trim() || '0');
    if (centavos === undefined) {
      setMensagem({ texto: 'Pedido mínimo inválido. Use, por exemplo, 30,00.', erro: true });
      return;
    }
    void mudar(() => api.definirRegrasDaLoja(centavos, Number(preparo)), 'Pedido mínimo e preparo salvos.', (c) => {
      setMinimo(reaisNoCampo(c.pedidoMinimoCentavos));
      setPreparo(String(c.tempoPreparoMin));
    });
  }

  function mudarTurno(dia: DiaDaSemana, i: number, campo: 'abre' | 'fecha', valor: string) {
    setHorario((h) => h.map((d) => (d.dia !== dia ? d : { dia, turnos: d.turnos.map((t, j) => (j === i ? { ...t, [campo]: valor } : t)) })));
  }
  function adicionarTurno(dia: DiaDaSemana) {
    setHorario((h) =>
      h.map((d) => (d.dia !== dia ? d : { dia, turnos: [...d.turnos, d.turnos.length ? { abre: '11:00', fecha: '14:00' } : { abre: '18:00', fecha: '23:00' }] })),
    );
  }
  function tirarTurno(dia: DiaDaSemana, i: number) {
    setHorario((h) => h.map((d) => (d.dia !== dia ? d : { dia, turnos: d.turnos.filter((_, j) => j !== i) })));
  }

  const preparoNum = Number(preparo) || config?.tempoPreparoMin || 0;

  return (
    <div className="painel">
      <BarraDoPainel ativa="loja" nomeDaLoja={nomeDaLoja} />
      <main className="painel__conteudo">
        <div className="painel__titulo">
          <h1 className="titulo-tela">Loja</h1>
        </div>
        <p className="painel__mensagem corpo" role="status" aria-live="polite" data-erro={mensagem?.erro || undefined}>
          {mensagem?.texto ?? ' '}
        </p>

        {config ? (
          <>
            <section className="equipe__bloco" aria-labelledby="loja-agora">
              <h2 id="loja-agora" className="titulo-3">
                Pedidos agora
              </h2>
              <div className="promo-form ajustes__agora">
                <span className="ajustes__situacao">
                  <P.SeloStatus status={tomDaSituacao(config.situacao)}>{config.situacao.texto || 'Aberta'}</P.SeloStatus>
                </span>
                {config.pausadaAte ? (
                  <>
                    <p className="corpo">
                      Pedidos do site pausados até {horaComData(config.pausadaAte)}. A loja reabre sozinha; o balcão continua lançando, com aviso.
                    </p>
                    <div className="promo-form__acoes">
                      <P.Botao type="button" onClick={retomar}>
                        Reabrir agora
                      </P.Botao>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="corpo">Cozinha cheia? Pause os pedidos do site. A loja reabre sozinha no fim da pausa.</p>
                    <div className="promo-form__marcas" role="group" aria-label="Pausar pedidos">
                      {OPCOES_DE_PAUSA.map((o) => (
                        <P.Botao key={o.rotulo} type="button" variante="secundario" onClick={() => pausar(o.pedido)}>
                          Pausar {o.rotulo.toLowerCase()}
                        </P.Botao>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </section>

            {gestor ? (
              <>
                <section className="equipe__bloco" aria-labelledby="loja-horario">
                  <h2 id="loja-horario" className="titulo-3">
                    Horário
                  </h2>
                  <form className="promo-form" aria-label="Horário" onSubmit={salvarHorario}>
                    {!config.temHorario ? (
                      <p className="legenda texto-suave">Sem horário cadastrado, a loja recebe pedidos a qualquer hora.</p>
                    ) : null}
                    <ul className="ajustes__semana">
                      {semanaDaTela(horario).map((d) => (
                        <li key={d.dia} className="ajustes__dia">
                          <span className="corpo ajustes__nome-dia">{d.nome}</span>
                          <span className="ajustes__turnos">
                            {d.turnos.length === 0 ? <span className="legenda texto-suave">Fechado</span> : null}
                            {d.turnos.map((t, i) => (
                              <span key={i} className="ajustes__turno">
                                <input
                                  className="painel__campo corpo"
                                  type="time"
                                  required
                                  aria-label={`${d.nome}, turno ${i + 1}: abre`}
                                  value={t.abre}
                                  onChange={(e) => mudarTurno(d.dia, i, 'abre', e.target.value)}
                                />
                                <span className="legenda">às</span>
                                <input
                                  className="painel__campo corpo"
                                  type="time"
                                  required
                                  aria-label={`${d.nome}, turno ${i + 1}: fecha`}
                                  value={t.fecha}
                                  onChange={(e) => mudarTurno(d.dia, i, 'fecha', e.target.value)}
                                />
                                <button
                                  type="button"
                                  className="painel__link legenda"
                                  aria-label={`Tirar o turno ${i + 1} de ${d.nome}`}
                                  onClick={() => tirarTurno(d.dia, i)}
                                >
                                  Tirar
                                </button>
                              </span>
                            ))}
                          </span>
                          <span className="ajustes__acoes-dia">
                            <button type="button" className="painel__link legenda" aria-label={`Adicionar turno em ${d.nome}`} onClick={() => adicionarTurno(d.dia)}>
                              + Turno
                            </button>
                            {d.turnos.length > 0 ? (
                              <button
                                type="button"
                                className="painel__link legenda"
                                aria-label={`Repetir ${d.nome} em todos os dias`}
                                onClick={() => setHorario((h) => repetirEmTodos(h, d.dia))}
                              >
                                Repetir em todos
                              </button>
                            ) : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="legenda texto-suave">
                      Turno que passa da meia-noite (18:00 às 00:30) conta no dia em que abre. 00:00 no fim é meia-noite.
                    </p>
                    <div className="promo-form__acoes">
                      <P.Botao type="submit">Salvar horário</P.Botao>
                    </div>
                  </form>
                </section>

                <section className="equipe__bloco" aria-labelledby="loja-regras">
                  <h2 id="loja-regras" className="titulo-3">
                    Pedido mínimo e preparo
                  </h2>
                  <form className="promo-form" aria-label="Pedido mínimo e preparo" onSubmit={salvarRegras}>
                    <div className="promo-form__linha">
                      <label className="promo-form__campo promo-form__campo--curto">
                        <span className="legenda">Pedido mínimo (R$)</span>
                        <input className="painel__campo corpo" inputMode="decimal" value={minimo} onChange={(e) => setMinimo(e.target.value)} />
                      </label>
                      <label className="promo-form__campo promo-form__campo--curto">
                        <span className="legenda">Tempo de preparo (min)</span>
                        <input
                          className="painel__campo corpo"
                          type="number"
                          min={5}
                          max={180}
                          required
                          value={preparo}
                          onChange={(e) => setPreparo(e.target.value)}
                        />
                      </label>
                    </div>
                    <p className="legenda texto-suave">
                      O mínimo vale para entrega; 0 é sem mínimo. O cliente vê o preparo mais o tempo do bairro (ex.: {preparoNum} + 15 = {preparoNum + 15} min).
                    </p>
                    <div className="promo-form__acoes">
                      <P.Botao type="submit">Salvar</P.Botao>
                    </div>
                  </form>
                </section>

                <section className="equipe__bloco" aria-labelledby="loja-telefone">
                  <h2 id="loja-telefone" className="titulo-3">
                    Telefone para o cliente
                  </h2>
                  <form className="promo-form" aria-label="Telefone para o cliente" onSubmit={salvarTelefone}>
                    <label className="promo-form__campo">
                      <span className="legenda">Telefone ou WhatsApp da loja</span>
                      <input
                        className="painel__campo corpo"
                        inputMode="tel"
                        placeholder="(31) 3333-4444"
                        value={telefoneDaLoja}
                        onChange={(e) => setTelefoneDaLoja(e.target.value)}
                      />
                    </label>
                    <p className="legenda texto-suave">O cliente vê no pedido, para mudar ou desistir: o site não cancela sozinho.</p>
                    <div className="promo-form__acoes">
                      <P.Botao type="submit">Salvar</P.Botao>
                    </div>
                  </form>
                </section>

                <section className="equipe__bloco" aria-labelledby="loja-bairros">
                  <h2 id="loja-bairros" className="titulo-3">
                    Bairros atendidos
                  </h2>
                  <ul className="equipe__lista" aria-label="Bairros">
                    {config.bairros.length === 0 ? <li className="corpo texto-suave">Nenhum bairro: a loja ainda não entrega.</li> : null}
                    {config.bairros.map((b) =>
                      editando === b.id ? (
                        <li key={b.id}>
                          <FormDoBairro
                            rotulo={`Editar ${b.nome}`}
                            inicial={b}
                            botao="Salvar bairro"
                            aoSalvar={(dados) => mudar(() => api.alterarBairro(b.id, dados), `${dados.nome.trim()} salvo.`, () => setEditando(undefined))}
                            aoCancelar={() => setEditando(undefined)}
                            aoErrar={setMensagem}
                          />
                        </li>
                      ) : (
                        <LinhaDoBairro
                          key={b.id}
                          bairro={b}
                          aoEditar={() => setEditando(b.id)}
                          aoMudarAtendimento={() =>
                            void mudar(
                              () => api.definirAtendimento(b.id, !b.ativo),
                              b.ativo ? `${b.nome} saiu da sacola. Os pedidos antigos continuam com ele.` : `${b.nome} voltou para a sacola.`,
                            )
                          }
                        />
                      ),
                    )}
                  </ul>
                  <FormDoBairro
                    rotulo="Adicionar bairro"
                    botao="Adicionar bairro"
                    aoSalvar={(dados) => mudar(() => api.cadastrarBairro(dados), `${dados.nome.trim()} adicionado.`)}
                    aoErrar={setMensagem}
                  />
                </section>
              </>
            ) : null}
          </>
        ) : null}
      </main>
    </div>
  );
}

function LinhaDoBairro({ bairro, aoEditar, aoMudarAtendimento }: { bairro: BairroDaLoja; aoEditar: () => void; aoMudarAtendimento: () => void }) {
  return (
    <li className="ajustes__bairro" data-inativa={!bairro.ativo || undefined}>
      <span className="corpo ajustes__nome-bairro">{bairro.nome}</span>
      <span className="legenda numero">{reais(bairro.taxaCentavos)}</span>
      <span className="legenda">{bairro.tempoMin} min</span>
      <span className="legenda texto-suave">{bairro.ativo ? 'Atende' : 'Parado'}</span>
      <span className="equipe__acoes">
        <button type="button" className="painel__link legenda" aria-label={`Editar ${bairro.nome}`} onClick={aoEditar}>
          Editar
        </button>
        <button type="button" className="painel__link legenda" onClick={aoMudarAtendimento}>
          {bairro.ativo ? 'Parar de atender' : 'Voltar a atender'}
        </button>
      </span>
    </li>
  );
}

/** Nome, taxa e tempo até o bairro: para adicionar e para editar. */
function FormDoBairro({
  rotulo,
  botao,
  inicial,
  aoSalvar,
  aoCancelar,
  aoErrar,
}: {
  rotulo: string;
  botao: string;
  inicial?: DadosDoBairro;
  aoSalvar: (dados: DadosDoBairro) => Promise<boolean>;
  aoCancelar?: () => void;
  aoErrar: (aviso: Aviso) => void;
}) {
  const P = window.ComandaPainel;
  const [nome, setNome] = useState(inicial?.nome ?? '');
  const [taxa, setTaxa] = useState(inicial ? reaisNoCampo(inicial.taxaCentavos) : '');
  const [tempo, setTempo] = useState(inicial ? String(inicial.tempoMin) : '');

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const taxaCentavos = centavosDe(taxa.trim() || '0');
    if (taxaCentavos === undefined) {
      aoErrar({ texto: 'Taxa inválida. Use, por exemplo, 5,00.', erro: true });
      return;
    }
    const salvou = await aoSalvar({ nome, taxaCentavos, tempoMin: Number(tempo || '0') });
    if (salvou && !inicial) {
      setNome('');
      setTaxa('');
      setTempo('');
    }
  }

  return (
    <form className="promo-form ajustes__form-bairro" aria-label={rotulo} onSubmit={(e) => void enviar(e)}>
      {!inicial ? <h3 className="rotulo">{rotulo}</h3> : null}
      <div className="promo-form__linha">
        <label className="promo-form__campo combo-form__nome">
          <span className="legenda">Bairro</span>
          <input className="painel__campo corpo" required maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label className="promo-form__campo promo-form__campo--curto">
          <span className="legenda">Taxa (R$)</span>
          <input className="painel__campo corpo" inputMode="decimal" value={taxa} onChange={(e) => setTaxa(e.target.value)} />
        </label>
        <label className="promo-form__campo promo-form__campo--curto">
          <span className="legenda">Tempo até lá (min)</span>
          <input className="painel__campo corpo" type="number" min={0} max={180} value={tempo} onChange={(e) => setTempo(e.target.value)} />
        </label>
      </div>
      <div className="promo-form__acoes">
        <P.Botao type="submit">{botao}</P.Botao>
        {aoCancelar ? (
          <P.Botao type="button" variante="fantasma" onClick={aoCancelar}>
            Cancelar
          </P.Botao>
        ) : null}
      </div>
    </form>
  );
}
