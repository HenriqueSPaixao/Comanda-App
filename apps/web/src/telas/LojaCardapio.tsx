import { useCallback, useEffect, useState } from 'react';
import { type CategoriaDoCardapio, ErroDaApi, type VisaoDoCardapio, api, tamanhosDe } from '../api';

/** Âncora de cada seção, para as abas rolarem até ela. */
const ancora = (nome: string) => `secao-${nome.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}`;

/** Faixa de preço da seção, quando todos os itens têm os mesmos tamanhos e preços. */
function faixaDaSecao(categoria: CategoriaDoCardapio): { tamanho: string; preco: number }[] | undefined {
  const assinaturas = categoria.itens.map((i) =>
    tamanhosDe(i)
      .map((t) => `${t.nome}:${t.precoCentavos}`)
      .join('|'),
  );
  const primeira = categoria.itens[0];
  if (!primeira || !assinaturas[0] || assinaturas.some((a) => a !== assinaturas[0])) return undefined;
  return tamanhosDe(primeira).map((t) => ({ tamanho: t.nome, preco: t.precoCentavos / 100 }));
}

/** LJ-01 · Cardápio da loja do cliente (UC01, linhas 1–2). Tema da Forneria. */
export function LojaCardapio() {
  const C = window.Comanda;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [cardapio, setCardapio] = useState<VisaoDoCardapio>();
  const [erro, setErro] = useState<string>();
  const [abaAtiva, setAbaAtiva] = useState<string>();
  const [aviso, setAviso] = useState<string>();

  const carregar = useCallback(async () => {
    try {
      const [loja, visao] = await Promise.all([api.loja(), api.cardapio()]);
      setNomeDaLoja(loja.nome);
      setCardapio(visao);
      setErro(undefined);
      document.title = `${loja.nome} · Cardápio`;
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar o cardápio.');
    }
  }, []);

  useEffect(() => {
    void carregar();
    // Sem tempo real nesta rodada: o "esgotado hoje" do painel aparece em até 15 s
    // ou na hora em que o cliente volta para a aba.
    const intervalo = window.setInterval(() => void carregar(), 15_000);
    const aoVoltar = () => void carregar();
    window.addEventListener('focus', aoVoltar);
    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener('focus', aoVoltar);
    };
  }, [carregar]);

  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso(undefined), 3500);
    return () => window.clearTimeout(t);
  }, [aviso]);

  if (erro && !cardapio) {
    return (
      <main className="loja loja--estado">
        <p role="alert">{erro}</p>
        <C.Botao onClick={() => void carregar()}>Tentar de novo</C.Botao>
      </main>
    );
  }
  if (!cardapio || !nomeDaLoja) {
    return (
      <main className="loja loja--estado" aria-busy="true">
        <p>Carregando o cardápio…</p>
      </main>
    );
  }

  const categorias = cardapio.categorias.filter((c) => c.itens.length > 0);

  return (
    <div className="loja">
      <C.CabecalhoLoja nome={nomeDaLoja} />
      <C.AbasCategoria
        fixas
        rotulo="Categorias do cardápio"
        categorias={categorias.map((c) => c.nome)}
        ativa={abaAtiva ?? categorias[0]?.nome}
        onSelecionar={(nome) => {
          setAbaAtiva(nome);
          document.getElementById(ancora(nome))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      />
      <main className="loja__conteudo">
        {categorias.map((categoria) => {
          const precos = faixaDaSecao(categoria);
          return (
            <section key={categoria.id} className="loja__secao" aria-labelledby={ancora(categoria.nome)}>
              <C.TituloSecao
                id={ancora(categoria.nome)}
                titulo={categoria.nome.toUpperCase()}
                {...(precos ? { precos } : {})}
              />
              {categoria.itens.map((item) => (
                <C.CardProduto
                  key={item.id}
                  nome={item.nome}
                  preco={item.precoCentavos / 100}
                  aPartirDe={tamanhosDe(item).length > 0}
                  esgotado={!item.disponivel}
                  {...(item.descricao ? { descricao: item.descricao } : {})}
                  {...(item.foto ? { imagem: item.foto } : {})}
                  onAdicionar={() => setAviso('Montar o pedido entra na próxima rodada do sistema.')}
                />
              ))}
            </section>
          );
        })}
      </main>
      {erro ? (
        <p className="loja__aviso" role="alert">
          {erro}
        </p>
      ) : null}
      {aviso ? (
        <p className="loja__aviso" role="status">
          {aviso}
        </p>
      ) : null}
    </div>
  );
}
