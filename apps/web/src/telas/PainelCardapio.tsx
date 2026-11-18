import { useCallback, useEffect, useState } from 'react';
import { ErroDaApi, type ItemDoCardapio, type VisaoDoCardapio, api, tamanhosDe } from '../api';

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function precoExibido(item: ItemDoCardapio): string {
  const preco = moeda.format(item.precoCentavos / 100);
  return tamanhosDe(item).length > 0 ? `a partir de ${preco}` : preco;
}

/** PN-01 · Cardápio do painel da loja (UC09, linhas 1–2 e 5–6). Tema Comanda (papel). */
export function PainelCardapio() {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [cardapio, setCardapio] = useState<VisaoDoCardapio>();
  const [idCategoria, setIdCategoria] = useState<string>();
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>();
  const [salvando, setSalvando] = useState<string>();

  const carregar = useCallback(async () => {
    try {
      const [loja, visao] = await Promise.all([api.loja(), api.cardapio()]);
      setNomeDaLoja(loja.nome);
      setCardapio(visao);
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

  const categorias = cardapio?.categorias ?? [];
  const selecionada = categorias.find((c) => c.id === idCategoria) ?? categorias[0];

  return (
    <div className="painel">
      <header className="painel__barra">
        <span className="painel__marca">Comanda</span>
        <span className="painel__loja">{nomeDaLoja ?? '…'}</span>
        <nav className="painel__nav" aria-label="Seções do painel">
          <span className="painel__nav-item" aria-disabled="true" title="A fila entra numa rodada seguinte">
            Fila
          </span>
          <span className="painel__nav-item painel__nav-item--ativo" aria-current="page">
            Cardápio
          </span>
        </nav>
      </header>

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
            </nav>

            <section className="painel__itens" aria-labelledby="titulo-itens">
              <h2 id="titulo-itens" className="titulo-secao">
                {selecionada?.nome}
              </h2>
              <table className="painel__tabela">
                <thead>
                  <tr className="rotulo">
                    <th scope="col">Item</th>
                    <th scope="col">Preço</th>
                    <th scope="col">Esgotado hoje</th>
                  </tr>
                </thead>
                <tbody>
                  {selecionada?.itens.map((item) => (
                    <tr key={item.id} className="corpo" data-esgotado={!item.disponivel || undefined}>
                      <th scope="row" className="corpo-forte">
                        {item.nome}
                      </th>
                      <td className="painel__preco">{precoExibido(item)}</td>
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
          </div>
        )}
      </main>
    </div>
  );
}
