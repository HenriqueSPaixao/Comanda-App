import { useMemo, useState } from 'react';
import {
  type CategoriaDoCardapio,
  type ComboNaLoja,
  type ItemDoCardapio,
  type VisaoDaLoja,
  type VisaoDoCardapio,
  emPromocao,
  precoAtual,
  reais,
  tamanhosDe,
} from '../api';
import { faixaDoTempo } from '../regras/loja';

/** Âncora de cada seção, para as abas rolarem até ela. */
const ancora = (nome: string) => `secao-${nome.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}`;

/** Seção dos combos, sempre no topo do cardápio (RF-81). */
const SECAO_COMBOS = 'Combos';

/** Sem acento e sem maiúscula: "catupiry" acha "Catupiry" e "agua" acha "Água". */
const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

/**
 * Faixa de preço da seção, quando todos os itens têm os mesmos tamanhos e preços.
 * Com uma promoção valendo em toda a categoria, a faixa já mostra o preço promocional.
 */
function faixaDaSecao(categoria: CategoriaDoCardapio): { tamanho: string; preco: number }[] | undefined {
  const assinaturas = categoria.itens.map((i) =>
    tamanhosDe(i)
      .map((t) => `${t.nome}:${precoAtual(t)}`)
      .join('|'),
  );
  const primeira = categoria.itens[0];
  if (!primeira || !assinaturas[0] || assinaturas.some((a) => a !== assinaturas[0])) return undefined;
  return tamanhosDe(primeira).map((t) => ({ tamanho: t.nome, preco: precoAtual(t) / 100 }));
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
  onAbrirCombo: (combo: ComboNaLoja) => void;
  onAdicionarDireto: (item: ItemDoCardapio) => void;
  onAbrirSacola: () => void;
}

/** LJ-01 · Cardápio da loja do cliente (UC01, linhas 1–4), com busca, filtros (RF-83), promoções (RF-82) e combos (RF-81). Tema da Forneria. */
export function LojaCardapio(props: Props) {
  const C = window.Comanda;
  const { cardapio, funcionamento } = props;
  const [abaAtiva, setAbaAtiva] = useState<string>();
  const [busca, setBusca] = useState('');
  const [filtros, setFiltros] = useState<string[]>([]);
  const [soPromocoes, setSoPromocoes] = useState(false);
  // Decisão do dono do produto (18/11): o cabeçalho não mostra taxa "a partir de"
  // nem pedido mínimo. A taxa do bairro aparece na sacola, quando o cliente escolhe.
  const horario = funcionamento ? horarioDoCabecalho(funcionamento) : '';

  const nomeDaEtiqueta = useMemo(() => new Map(cardapio.etiquetas.map((e) => [e.id, e.nome])), [cardapio.etiquetas]);
  // Só vira filtro a etiqueta marcada em algum item (SRS §3.2.1.5, regra 3 dos filtros).
  const etiquetasEmUso = useMemo(() => {
    const usadas = new Set(cardapio.categorias.flatMap((c) => c.itens.flatMap((i) => i.etiquetas)));
    return cardapio.etiquetas.filter((e) => usadas.has(e.id));
  }, [cardapio]);
  // "Promoções e combos" só aparece quando há promoção ou combo valendo agora (regra 2 dos filtros).
  const temPromocao = useMemo(
    () => cardapio.combos.length > 0 || cardapio.categorias.some((c) => c.itens.some(emPromocao)),
    [cardapio],
  );
  const promocoesAtivas = soPromocoes && temPromocao;

  // Busca, filtros e abas se combinam (regra 4): a busca olha nome e descrição, onde
  // estão os ingredientes; o item precisa ter todas as etiquetas escolhidas.
  const termo = normalizar(busca);
  const filtrando = termo !== '' || filtros.length > 0 || promocoesAtivas;
  const categorias = cardapio.categorias
    .map((c) => ({
      ...c,
      itens: c.itens.filter(
        (i) =>
          (!termo || normalizar(`${i.nome} ${i.descricao ?? ''}`).includes(termo)) &&
          (!promocoesAtivas || emPromocao(i)) &&
          filtros.every((id) => i.etiquetas.includes(id)),
      ),
    }))
    .filter((c) => c.itens.length > 0);
  // Combos não têm etiqueta: com um filtro de etiqueta ligado, saem da lista.
  const combos = cardapio.combos.filter(
    (k) => filtros.length === 0 && (!termo || normalizar(`${k.nome} ${k.descricao ?? ''}`).includes(termo)),
  );
  const abas = [...(combos.length > 0 ? [SECAO_COMBOS] : []), ...categorias.map((c) => c.nome)];
  const ativa = abaAtiva && abas.includes(abaAtiva) ? abaAtiva : abas[0];

  function alternarFiltro(idEtiqueta: string) {
    setFiltros((atuais) => (atuais.includes(idEtiqueta) ? atuais.filter((id) => id !== idEtiqueta) : [...atuais, idEtiqueta]));
  }

  function limparFiltros() {
    setBusca('');
    setFiltros([]);
    setSoPromocoes(false);
  }

  return (
    <div className={`loja${funcionamento ? '' : ' loja--sem-horario'}`}>
      <C.CabecalhoLoja
        nome={props.nomeDaLoja}
        {...(funcionamento?.capa ? { capa: funcionamento.capa } : {})}
        {...(funcionamento?.logo ? { logo: funcionamento.logo } : {})}
        {...(funcionamento ? { aberto: funcionamento.aberta, tempoEntrega: faixaDoTempo(funcionamento.tempoEstimadoMin, funcionamento.zonas) } : {})}
        {...(horario ? { horario } : {})}
      />
      {cardapio.entregaGratis ? (
        <p className="loja__entrega-gratis legenda">
          {cardapio.entregaGratis.aPartirDeCentavos > 0
            ? `Entrega grátis nos pedidos a partir de ${reais(cardapio.entregaGratis.aPartirDeCentavos)}`
            : 'Entrega grátis em todos os pedidos'}
        </p>
      ) : null}
      <div className="loja__busca" role="search">
        <input
          type="search"
          className="loja__campo-busca corpo"
          placeholder="Buscar pizza ou ingrediente"
          aria-label="Buscar no cardápio"
          enterKeyHint="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        {etiquetasEmUso.length > 0 || temPromocao ? (
          <div className="loja__filtros" role="group" aria-label="Filtrar o cardápio">
            {temPromocao ? (
              <button
                type="button"
                className="loja__filtro loja__filtro--promocao legenda"
                aria-pressed={promocoesAtivas}
                onClick={() => setSoPromocoes((atual) => !atual)}
              >
                Promoções e combos
              </button>
            ) : null}
            {etiquetasEmUso.map((e) => (
              <button
                key={e.id}
                type="button"
                className="loja__filtro legenda"
                aria-pressed={filtros.includes(e.id)}
                onClick={() => alternarFiltro(e.id)}
              >
                {e.nome}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {abas.length > 0 ? (
        <C.AbasCategoria
          fixas
          rotulo="Categorias do cardápio"
          categorias={abas}
          ativa={ativa}
          onSelecionar={(nome) => {
            setAbaAtiva(nome);
            document.getElementById(ancora(nome))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />
      ) : null}
      <main className="loja__conteudo">
        {abas.length === 0 ? (
          <div className="loja__vazio" role="status">
            <p className="corpo">
              {filtrando
                ? `Nenhum item encontrado${termo ? ` para "${busca.trim()}"` : ''}.`
                : 'O cardápio desta loja ainda está vazio.'}
            </p>
            {filtrando ? (
              <C.Botao variante="secundario" onClick={limparFiltros}>
                Limpar filtros
              </C.Botao>
            ) : null}
          </div>
        ) : null}
        {combos.length > 0 ? (
          <section className="loja__secao" aria-labelledby={ancora(SECAO_COMBOS)}>
            <C.TituloSecao id={ancora(SECAO_COMBOS)} titulo={SECAO_COMBOS.toUpperCase()} />
            {combos.map((k) => (
              <C.CardProduto
                key={k.id}
                nome={k.nome}
                preco={(k.precoPromocionalCentavos ?? k.precoCentavos) / 100}
                {...(k.precoPromocionalCentavos !== undefined ? { precoAntigo: k.precoCentavos / 100 } : {})}
                aPartirDe={k.grupos.some((g) => g.opcoes.some((o) => o.acrescimoCentavos > 0))}
                selos={[
                  { tom: 'marca' as const, texto: 'Combo' },
                  ...(k.precoPromocionalCentavos !== undefined ? [{ tom: 'destaque' as const, texto: 'Promoção' }] : []),
                ]}
                {...(k.descricao ? { descricao: k.descricao } : {})}
                {...(k.foto ? { imagem: k.foto } : {})}
                onAbrir={() => props.onAbrirCombo(k)}
                onAdicionar={() => props.onAbrirCombo(k)}
              />
            ))}
          </section>
        ) : null}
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
                const selos = [
                  ...(item.selosDePromocao ?? []).map((texto) => ({ tom: 'destaque' as const, texto })),
                  ...item.etiquetas
                    .map((id) => nomeDaEtiqueta.get(id))
                    .filter((nome): nome is string => nome !== undefined)
                    .map((texto) => ({ tom: 'neutro' as const, texto })),
                ];
                return (
                  <C.CardProduto
                    key={item.id}
                    nome={item.nome}
                    preco={precoAtual(item) / 100}
                    {...(item.precoPromocionalCentavos !== undefined ? { precoAntigo: item.precoCentavos / 100 } : {})}
                    aPartirDe={tamanhosDe(item).length > 0}
                    esgotado={!item.disponivel}
                    {...(selos.length > 0 ? { selos } : {})}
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
