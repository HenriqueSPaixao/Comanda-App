import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ErroDaApi, type Etiqueta, type ForaDoCardapio, type ItemDoCardapio, type VisaoDoCardapio, api, tamanhosDe } from '../api';
import type { OpcaoDoCatalogo } from '../regras/item-do-cardapio';
import { BarraDoPainel } from './BarraDoPainel';
import { EditarItem } from './EditarItem';

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function precoExibido(item: ItemDoCardapio): string {
  const preco = moeda.format(item.precoCentavos / 100);
  return tamanhosDe(item).length > 0 ? `a partir de ${preco}` : preco;
}

/**
 * PN-01 · Cardápio do painel da loja (UC09, linhas 1–2 e 5–6) e etiquetas (RF-83). Tema Comanda
 * (papel). Desde 27/11/2026, cria e edita categorias e itens (PN-02, com foto).
 */
export function PainelCardapio() {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [cardapio, setCardapio] = useState<VisaoDoCardapio>();
  const [idCategoria, setIdCategoria] = useState<string>();
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>();
  const [salvando, setSalvando] = useState<string>();
  const [novaEtiqueta, setNovaEtiqueta] = useState('');
  const [editando, setEditando] = useState<Etiqueta>();
  const [catalogo, setCatalogo] = useState<OpcaoDoCatalogo[]>([]);
  /** PN-02 aberta: o item (ausente = novo) e a categoria em que ele está. */
  const [editandoItem, setEditandoItem] = useState<{ item?: ItemDoCardapio; idCategoria: string }>();
  const [novaCategoria, setNovaCategoria] = useState('');
  const [editandoCategoria, setEditandoCategoria] = useState<{ id: string; nome: string; posicao: string }>();
  /** 02/12/2026: o que saiu do cardápio, para pôr de volta. */
  const [fora, setFora] = useState<ForaDoCardapio>();

  const carregar = useCallback(async () => {
    try {
      const [loja, visao, opcoes, saiu] = await Promise.all([api.loja(), api.cardapio(), api.opcoesDoCatalogo(), api.foraDoCardapio()]);
      setNomeDaLoja(loja.nome);
      setCardapio(visao);
      setCatalogo(opcoes);
      setFora(saiu);
      document.title = `Cardápio · ${loja.nome} · Comanda`;
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível carregar o cardápio.', erro: true });
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  /** CO-04: chave C. Muda na tela na hora e desfaz se a API recusar. */
  async function alternarEsgotado(item: ItemDoCardapio) {
    const esgotar = item.disponivel;
    setSalvando(item.id);
    setCardapio((atual) =>
      atual && {
        ...atual,
        categorias: atual.categorias.map((c) => ({
          ...c,
          itens: c.itens.map((i) => (i.id === item.id ? { ...i, disponivel: !esgotar } : i)),
        })),
      },
    );
    try {
      await (esgotar ? api.marcarEsgotado(item.id) : api.marcarDisponivel(item.id));
      setMensagem({
        texto: esgotar ? `${item.nome} saiu da vitrine por hoje.` : `${item.nome} voltou para a vitrine.`,
        erro: false,
      });
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível salvar.', erro: true });
      await carregar();
    } finally {
      setSalvando(undefined);
    }
  }

  const erroDe = (e: unknown) => (e instanceof ErroDaApi ? e.message : 'Não foi possível salvar.');

  /** Cadastro de etiquetas: grava, recarrega e conta na mensagem. Devolve se deu certo. */
  async function salvarEtiqueta(acao: () => Promise<unknown>, sucesso: string): Promise<boolean> {
    try {
      await acao();
      setMensagem({ texto: sucesso, erro: false });
      await carregar();
      return true;
    } catch (e) {
      setMensagem({ texto: erroDe(e), erro: true });
      return false;
    }
  }

  async function criarEtiqueta(evento: FormEvent) {
    evento.preventDefault();
    const nome = novaEtiqueta.trim();
    if (!nome) return;
    if (await salvarEtiqueta(() => api.criarEtiqueta(nome), `Etiqueta ${nome} criada. Marque nos itens da tabela.`)) {
      setNovaEtiqueta('');
    }
  }

  async function renomearEtiqueta(evento: FormEvent) {
    evento.preventDefault();
    if (!editando) return;
    const nome = editando.nome.trim();
    if (await salvarEtiqueta(() => api.renomearEtiqueta(editando.id, nome), `Etiqueta renomeada para ${nome}.`)) {
      setEditando(undefined);
    }
  }

  async function removerEtiqueta(etiqueta: Etiqueta) {
    const usos = itensCom(etiqueta.id);
    const aviso = usos > 0 ? ` Ela sai de ${usos} ${usos === 1 ? 'item' : 'itens'}.` : '';
    if (!window.confirm(`Remover a etiqueta "${etiqueta.nome}"?${aviso}`)) return;
    await salvarEtiqueta(() => api.removerEtiqueta(etiqueta.id), `Etiqueta ${etiqueta.nome} removida.`);
  }

  /** Liga ou desliga a etiqueta no item. Muda na tela na hora e desfaz se a API recusar. */
  async function alternarEtiqueta(item: ItemDoCardapio, idEtiqueta: string) {
    const ids = item.etiquetas.includes(idEtiqueta)
      ? item.etiquetas.filter((id) => id !== idEtiqueta)
      : [...item.etiquetas, idEtiqueta];
    setSalvando(item.id);
    setCardapio(
      (atual) =>
        atual && {
          ...atual,
          categorias: atual.categorias.map((c) => ({
            ...c,
            itens: c.itens.map((i) => (i.id === item.id ? { ...i, etiquetas: ids } : i)),
          })),
        },
    );
    try {
      await api.marcarEtiquetas(item.id, ids);
    } catch (e) {
      setMensagem({ texto: erroDe(e), erro: true });
      await carregar();
    } finally {
      setSalvando(undefined);
    }
  }

  async function criarCategoria(evento: FormEvent) {
    evento.preventDefault();
    const nome = novaCategoria.trim();
    if (!nome) return;
    const ultima = Math.max(0, ...(cardapio?.categorias ?? []).map((c) => c.ordemExibicao));
    try {
      const { id } = await api.criarCategoria(nome, ultima + 1);
      setNovaCategoria('');
      setMensagem({ texto: `Categoria ${nome} criada. Agora é só pôr os itens.`, erro: false });
      await carregar();
      setIdCategoria(id);
    } catch (e) {
      setMensagem({ texto: erroDe(e), erro: true });
    }
  }

  async function salvarCategoria(evento: FormEvent) {
    evento.preventDefault();
    if (!editandoCategoria) return;
    const posicao = Number.parseInt(editandoCategoria.posicao, 10);
    try {
      await api.editarCategoria(editandoCategoria.id, editandoCategoria.nome.trim(), Number.isNaN(posicao) ? 0 : posicao);
      setMensagem({ texto: `Categoria ${editandoCategoria.nome.trim()} salva.`, erro: false });
      setEditandoCategoria(undefined);
      await carregar();
    } catch (e) {
      setMensagem({ texto: erroDe(e), erro: true });
    }
  }

  /** A categoria sai com os itens dela; os pedidos feitos não mudam (02/12/2026). */
  async function tirarCategoria(categoria: { id: string; nome: string; itens: unknown[] }) {
    const n = categoria.itens.length;
    const comOsItens = n === 0 ? '' : n === 1 ? ', com o item dela' : `, com os ${n} itens dela`;
    const aviso = `Tirar a categoria ${categoria.nome} do cardápio${comOsItens}? Ela some da loja; os pedidos feitos não mudam, e dá para pôr de volta em "Fora do cardápio".`;
    if (!window.confirm(aviso)) return;
    try {
      await api.tirarCategoria(categoria.id);
      const contados = n === 0 ? '' : n === 1 ? ', com 1 item' : `, com ${n} itens`;
      setMensagem({ texto: `A categoria ${categoria.nome} saiu do cardápio${contados}.`, erro: false });
      setIdCategoria(undefined);
      await carregar();
    } catch (e) {
      setMensagem({ texto: erroDe(e), erro: true });
    }
  }

  async function porDeVolta(acao: () => Promise<unknown>, texto: string) {
    try {
      await acao();
      setMensagem({ texto, erro: false });
      await carregar();
    } catch (e) {
      setMensagem({ texto: erroDe(e), erro: true });
    }
  }

  const etiquetas = cardapio?.etiquetas ?? [];
  const itensCom = (idEtiqueta: string) =>
    (cardapio?.categorias ?? []).reduce((total, c) => total + c.itens.filter((i) => i.etiquetas.includes(idEtiqueta)).length, 0);
  const categorias = cardapio?.categorias ?? [];
  const selecionada = categorias.find((c) => c.id === idCategoria) ?? categorias[0];

  return (
    <div className="painel">
      <BarraDoPainel ativa="cardapio" nomeDaLoja={nomeDaLoja} />

      <main className="painel__conteudo">
        <div className="painel__titulo">
          <h1 className="titulo-tela">Cardápio</h1>
          <P.Botao variante="secundario" onClick={() => void carregar()}>
            Atualizar
          </P.Botao>
        </div>

        <p className="painel__mensagem corpo" role="status" aria-live="polite" data-erro={mensagem?.erro || undefined}>
          {mensagem?.texto ?? ' '}
        </p>

        {!cardapio ? (
          <p className="corpo">Carregando…</p>
        ) : (
          <div className="painel__colunas">
            <div className="painel__lateral">
            <nav className="painel__categorias" aria-label="Categorias">
              <h2 className="rotulo">Categorias</h2>
              <ul>
                {categorias.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="painel__categoria corpo"
                      aria-current={c.id === selecionada?.id ? 'true' : undefined}
                      onClick={() => setIdCategoria(c.id)}
                    >
                      {c.nome}
                      <span className="legenda"> · {c.itens.length}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <form className="painel__nova-etiqueta" onSubmit={(ev) => void criarCategoria(ev)}>
                <label htmlFor="nova-categoria" className="legenda">
                  Nova categoria
                </label>
                <input
                  id="nova-categoria"
                  className="painel__campo corpo"
                  placeholder="Ex.: Pizzas doces"
                  maxLength={60}
                  value={novaCategoria}
                  onChange={(ev) => setNovaCategoria(ev.target.value)}
                />
                <P.Botao type="submit" variante="secundario" disabled={!novaCategoria.trim()}>
                  Criar categoria
                </P.Botao>
              </form>
            </nav>

            <section className="painel__etiquetas" aria-labelledby="titulo-etiquetas">
              <h2 id="titulo-etiquetas" className="rotulo">
                Etiquetas
              </h2>
              <p className="legenda texto-suave">Cada etiqueta marcada em algum item vira um filtro na loja.</p>
              {etiquetas.length > 0 ? (
                <ul>
                  {etiquetas.map((e) =>
                    editando?.id === e.id ? (
                      <li key={e.id}>
                        <form className="painel__etiqueta" onSubmit={(ev) => void renomearEtiqueta(ev)}>
                          <input
                            className="painel__campo corpo"
                            aria-label={`Novo nome da etiqueta ${e.nome}`}
                            maxLength={24}
                            value={editando.nome}
                            onChange={(ev) => setEditando({ ...editando, nome: ev.target.value })}
                          />
                          <button type="submit" className="painel__link legenda">
                            Salvar
                          </button>
                          <button type="button" className="painel__link legenda" onClick={() => setEditando(undefined)}>
                            Cancelar
                          </button>
                        </form>
                      </li>
                    ) : (
                      <li key={e.id} className="painel__etiqueta">
                        <span className="corpo">
                          {e.nome}
                          <span className="legenda texto-suave"> · {itensCom(e.id)}</span>
                        </span>
                        <button type="button" className="painel__link legenda" onClick={() => setEditando(e)}>
                          Renomear
                        </button>
                        <button type="button" className="painel__link legenda" onClick={() => void removerEtiqueta(e)}>
                          Remover
                        </button>
                      </li>
                    ),
                  )}
                </ul>
              ) : null}
              <form className="painel__nova-etiqueta" onSubmit={(ev) => void criarEtiqueta(ev)}>
                <label htmlFor="nova-etiqueta" className="legenda">
                  Nova etiqueta
                </label>
                <input
                  id="nova-etiqueta"
                  className="painel__campo corpo"
                  placeholder="Ex.: Vegetariana"
                  maxLength={24}
                  value={novaEtiqueta}
                  onChange={(ev) => setNovaEtiqueta(ev.target.value)}
                />
                <P.Botao type="submit" variante="secundario" disabled={!novaEtiqueta.trim()}>
                  Criar etiqueta
                </P.Botao>
              </form>
            </section>

            {fora && (fora.categorias.length > 0 || fora.itens.length > 0) ? (
              <section className="painel__etiquetas" aria-labelledby="titulo-fora">
                <h2 id="titulo-fora" className="rotulo">
                  Fora do cardápio
                </h2>
                <p className="legenda texto-suave">Guardados, sem aparecer na loja. Os pedidos feitos com eles não mudam.</p>
                <ul>
                  {fora.categorias.map((c) => (
                    <li key={c.id} className="painel__etiqueta">
                      <span className="corpo">
                        {c.nome}
                        <span className="legenda texto-suave"> · categoria{c.itens > 0 ? `, ${c.itens} ${c.itens === 1 ? 'item' : 'itens'}` : ''}</span>
                      </span>
                      <button
                        type="button"
                        className="painel__link legenda"
                        aria-label={`Pôr de volta a categoria ${c.nome}`}
                        onClick={() => void porDeVolta(() => api.voltarComCategoria(c.id), `A categoria ${c.nome} voltou ao cardápio.`)}
                      >
                        Pôr de volta
                      </button>
                    </li>
                  ))}
                  {fora.itens.map((i) => (
                    <li key={i.id} className="painel__etiqueta">
                      <span className="corpo">
                        {i.nome}
                        <span className="legenda texto-suave"> · {i.categoria}</span>
                      </span>
                      <button
                        type="button"
                        className="painel__link legenda"
                        aria-label={`Pôr de volta ${i.nome}`}
                        onClick={() => void porDeVolta(() => api.voltarComItem(i.id), `${i.nome} voltou ao cardápio.`)}
                      >
                        Pôr de volta
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            </div>

            {editandoItem ? (
              <section className="painel__itens">
                <EditarItem
                  {...(editandoItem.item ? { item: editandoItem.item } : {})}
                  idCategoria={editandoItem.idCategoria}
                  categorias={categorias}
                  catalogo={catalogo}
                  aoSalvar={(texto) => {
                    setEditandoItem(undefined);
                    setMensagem({ texto, erro: false });
                    void carregar();
                  }}
                  aoCancelar={() => setEditandoItem(undefined)}
                />
              </section>
            ) : (
            <section className="painel__itens" aria-labelledby="titulo-itens">
              {editandoCategoria ? (
                <form className="item-form__categoria" onSubmit={(ev) => void salvarCategoria(ev)} aria-label="Editar categoria">
                  <label className="promo-form__campo">
                    <span className="legenda">Nome da categoria</span>
                    <input
                      className="painel__campo corpo"
                      maxLength={60}
                      value={editandoCategoria.nome}
                      onChange={(ev) => setEditandoCategoria({ ...editandoCategoria, nome: ev.target.value })}
                    />
                  </label>
                  <label className="promo-form__campo promo-form__campo--curto">
                    <span className="legenda">Posição</span>
                    <input
                      className="painel__campo corpo"
                      inputMode="numeric"
                      value={editandoCategoria.posicao}
                      onChange={(ev) => setEditandoCategoria({ ...editandoCategoria, posicao: ev.target.value })}
                    />
                  </label>
                  <P.Botao type="submit" variante="secundario">
                    Salvar categoria
                  </P.Botao>
                  <P.Botao type="button" variante="fantasma" onClick={() => setEditandoCategoria(undefined)}>
                    Cancelar
                  </P.Botao>
                </form>
              ) : (
                <div className="item-form__titulo">
                  <h2 id="titulo-itens" className="titulo-secao">
                    {selecionada?.nome}
                  </h2>
                  {selecionada ? (
                    <>
                      <button
                        type="button"
                        className="painel__link legenda"
                        onClick={() => setEditandoCategoria({ id: selecionada.id, nome: selecionada.nome, posicao: String(selecionada.ordemExibicao) })}
                      >
                        Renomear categoria
                      </button>
                      <button type="button" className="painel__link legenda" onClick={() => void tirarCategoria(selecionada)}>
                        Tirar a categoria do cardápio
                      </button>
                      <P.Botao type="button" onClick={() => setEditandoItem({ idCategoria: selecionada.id })}>
                        + Novo item
                      </P.Botao>
                    </>
                  ) : null}
                </div>
              )}
              <table className="painel__tabela">
                <thead>
                  <tr className="rotulo">
                    <th scope="col">Item</th>
                    <th scope="col">Preço</th>
                    <th scope="col">Etiquetas</th>
                    <th scope="col">Esgotado hoje</th>
                  </tr>
                </thead>
                <tbody>
                  {selecionada?.itens.map((item) => (
                    <tr key={item.id} className="corpo" data-esgotado={!item.disponivel || undefined}>
                      <th scope="row" className="corpo-forte">
                        <span className="item-form__nome">
                          {item.nome}
                          <button
                            type="button"
                            className="painel__link legenda"
                            aria-label={`Editar ${item.nome}`}
                            onClick={() => selecionada && setEditandoItem({ item, idCategoria: selecionada.id })}
                          >
                            Editar
                          </button>
                        </span>
                      </th>
                      <td className="painel__preco">{precoExibido(item)}</td>
                      <td>
                        {etiquetas.length > 0 ? (
                          <div className="painel__marcas" role="group" aria-label={`Etiquetas de ${item.nome}`}>
                            {etiquetas.map((e) => (
                              <button
                                key={e.id}
                                type="button"
                                className="painel__marca-etiqueta legenda"
                                aria-pressed={item.etiquetas.includes(e.id)}
                                disabled={salvando === item.id}
                                onClick={() => void alternarEtiqueta(item, e.id)}
                              >
                                {e.nome}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="legenda texto-suave">Crie ao lado</span>
                        )}
                      </td>
                      <td>
                        <label className="painel__chave">
                          <input
                            type="checkbox"
                            role="switch"
                            checked={!item.disponivel}
                            disabled={salvando === item.id}
                            onChange={() => void alternarEsgotado(item)}
                          />
                          <span className="legenda">{item.disponivel ? 'Na vitrine' : 'Esgotado'}</span>
                        </label>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
