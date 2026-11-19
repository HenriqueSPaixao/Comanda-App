import { useState } from 'react';
import { type CategoriaDoCardapio, type ItemDoCardapio, type VisaoDaLoja, type VisaoDoCardapio, tamanhosDe } from '../api';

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

/** "Aberta até 23:30" → "até 23:30"; "Fechada · abre amanhã às 18:00" → "abre amanhã às 18:00". */
function horarioDoCabecalho(funcionamento: VisaoDaLoja): string {
  return funcionamento.situacao.replace(/^Aberta /, '').replace(/^Fechada( · )?/, '');
}

interface Props {
  nomeDaLoja: string;
  cardapio: VisaoDoCardapio;
  funcionamento?: VisaoDaLoja;
  quantidadeNoCarrinho: number;
  totalDoCarrinhoCentavos: number;
  onAbrirItem: (item: ItemDoCardapio) => void;
  onAdicionarDireto: (item: ItemDoCardapio) => void;
  onAbrirSacola: () => void;
}

/** LJ-01 · Cardápio da loja do cliente (UC01, linhas 1–4). Tema da Forneria. */
export function LojaCardapio(props: Props) {
  const C = window.Comanda;
  const { cardapio, funcionamento } = props;
  const [abaAtiva, setAbaAtiva] = useState<string>();
  const categorias = cardapio.categorias.filter((c) => c.itens.length > 0);
  const menorTaxa = funcionamento?.zonas.length ? Math.min(...funcionamento.zonas.map((z) => z.taxaCentavos)) : undefined;
  const horario = funcionamento ? horarioDoCabecalho(funcionamento) : '';

  return (
    <div className={`loja${funcionamento ? '' : ' loja--sem-horario'}`}>
      <C.CabecalhoLoja
        nome={props.nomeDaLoja}
        {...(funcionamento ? { aberto: funcionamento.aberta, tempoEntrega: `${funcionamento.tempoEstimadoMin} min` } : {})}
        {...(horario ? { horario } : {})}
        {...(menorTaxa !== undefined ? { taxaEntrega: menorTaxa / 100 } : {})}
        {...(funcionamento?.pedidoMinimoCentavos ? { pedidoMinimo: funcionamento.pedidoMinimoCentavos / 100 } : {})}
      />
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
              {categoria.itens.map((item) => {
                const simples = item.opcoes.length === 0 && !item.admiteMeioAMeio;
                return (
                  <C.CardProduto
                    key={item.id}
                    nome={item.nome}
                    preco={item.precoCentavos / 100}
                    aPartirDe={tamanhosDe(item).length > 0}
                    esgotado={!item.disponivel}
                    {...(item.descricao ? { descricao: item.descricao } : {})}
                    {...(item.foto ? { imagem: item.foto } : {})}
                    onAbrir={() => props.onAbrirItem(item)}
                    onAdicionar={() => (simples ? props.onAdicionarDireto(item) : props.onAbrirItem(item))}
                  />
                );
              })}
            </section>
          );
        })}
      </main>
      <C.BarraCarrinho
        quantidade={props.quantidadeNoCarrinho}
        total={props.totalDoCarrinhoCentavos / 100}
        onAbrir={props.onAbrirSacola}
      />
    </div>
  );
}
