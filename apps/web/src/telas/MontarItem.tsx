import { useEffect, useRef, useState } from 'react';
import { ErroDaApi, type ItemDoCardapio, type ItemParaAdicionar, type VisaoDoCardapio, precoAtual, reais, tamanhosDe } from '../api';

const SEM_BORDA = '';
const SO_UM_SABOR = '';

/**
 * Prévia do preço de uma unidade, com a mesma regra do Cardápio (DC-08): o tamanho
 * dá o preço (o promocional, se houver); o 2º sabor entra pelo preço dele no mesmo
 * tamanho (maior valor ou média); a borda soma. O valor que vale é o que o servidor
 * devolve ao adicionar; a 2ª pizza com desconto aparece na sacola.
 */
function precoDaUnidade(
  item: ItemDoCardapio,
  idTamanho: string | undefined,
  segundo: ItemDoCardapio | undefined,
  idBorda: string,
  regra: VisaoDoCardapio['regraMeioAMeio'],
): number {
  const tamanho = item.opcoes.find((o) => o.id === idTamanho);
  let preco = tamanho ? precoAtual(tamanho) : precoAtual(item);
  if (segundo) {
    const tamanhoDoSegundo = tamanhosDe(segundo).find((t) => t.nome === tamanho?.nome);
    const doSegundo = tamanhoDoSegundo ? precoAtual(tamanhoDoSegundo) : precoAtual(segundo);
    preco = regra === 'MaiorValor' ? Math.max(preco, doSegundo) : Math.round((preco + doSegundo) / 2);
  }
  const borda = item.opcoes.find((o) => o.id === idBorda);
  return preco + (borda?.precoCentavos ?? 0);
}

interface Props {
  item: ItemDoCardapio;
  cardapio: VisaoDoCardapio;
  onFechar: () => void;
  onAdicionar: (entrada: ItemParaAdicionar) => Promise<void>;
}

/** LJ-02 · Montar o item (UC01, linhas 3–6), numa folha sobre o cardápio. */
export function MontarItem({ item, cardapio, onFechar, onAdicionar }: Props) {
  const C = window.Comanda;
  const tamanhos = tamanhosDe(item);
  const bordas = item.opcoes.filter((o) => o.tipo === 'Borda');
  const sabores = item.admiteMeioAMeio
    ? cardapio.categorias.flatMap((c) => c.itens).filter((i) => i.id !== item.id && i.admiteMeioAMeio && i.disponivel)
    : [];

  const [idTamanho, setIdTamanho] = useState<string | undefined>(tamanhos.length === 1 ? tamanhos[0]?.id : undefined);
  const [idSegundo, setIdSegundo] = useState<string>(SO_UM_SABOR);
  const [idBorda, setIdBorda] = useState<string>(SEM_BORDA);
  const [observacao, setObservacao] = useState('');
  const [quantidade, setQuantidade] = useState(1);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();
  const folha = useRef<HTMLDivElement>(null);

  useEffect(() => {
    folha.current?.focus();
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [onFechar]);

  const segundo = sabores.find((s) => s.id === idSegundo);
  const faltaTamanho = tamanhos.length > 0 && !idTamanho;
  const unidade = precoDaUnidade(item, idTamanho, segundo, idBorda, cardapio.regraMeioAMeio);
  const nomeDoTamanho = tamanhos.find((t) => t.id === idTamanho)?.nome;

  async function adicionar() {
    if (faltaTamanho) {
      setErro('Escolha o tamanho.');
      return;
    }
    setEnviando(true);
    setErro(undefined);
    try {
      await onAdicionar({
        idItem: item.id,
        idsOpcoes: [idTamanho, idBorda].filter((id): id is string => Boolean(id)),
        quantidade,
        ...(segundo ? { idSegundoSabor: segundo.id } : {}),
        ...(observacao.trim() ? { observacao: observacao.trim() } : {}),
      });
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível adicionar. Tente de novo.');
      setEnviando(false);
    }
  }

  return (
    <div className="folha" role="presentation" onClick={onFechar}>
      <div
        ref={folha}
        className="folha__painel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="folha-titulo"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="folha__cab">
          <div>
            <h2 id="folha-titulo" className="titulo-3 folha__titulo">
              {item.nome}
            </h2>
            {item.descricao ? <p className="corpo folha__descricao">{item.descricao}</p> : null}
            {item.promocoes?.length ? (
              <p className="legenda folha__promocoes">Promoção: {item.promocoes.join(' · ')}</p>
            ) : null}
          </div>
          <button type="button" className="folha__fechar" aria-label="Fechar" onClick={onFechar}>
            ×
          </button>
        </header>

        <div className="folha__corpo">
          {tamanhos.length > 0 ? (
            <C.GrupoOpcoes
              titulo="Tamanho"
              obrigatorio
              opcoes={tamanhos.map((t) => ({
                id: t.id,
                nome: t.nome,
                preco: precoAtual(t) / 100,
                ...(t.precoPromocionalCentavos !== undefined ? { detalhe: `De ${reais(t.precoCentavos)}` } : {}),
              }))}
              selecionada={idTamanho ?? null}
              onSelecionar={(id) => {
                setIdTamanho(id);
                setErro(undefined);
              }}
            />
          ) : null}

          {sabores.length > 0 ? (
            <C.GrupoOpcoes
              titulo="Meio a meio"
              descricao={
                cardapio.regraMeioAMeio === 'MaiorValor'
                  ? 'Escolha o 2º sabor, se quiser. Vale o preço do sabor mais caro.'
                  : 'Escolha o 2º sabor, se quiser. Vale a média dos dois preços.'
              }
              opcoes={[
                { id: SO_UM_SABOR, nome: `Só ${item.nome}` },
                ...sabores.map((s) => ({ id: s.id, nome: `½ ${item.nome} · ½ ${s.nome}` })),
              ]}
              selecionada={idSegundo}
              onSelecionar={setIdSegundo}
            />
          ) : null}

          {bordas.length > 0 ? (
            <C.GrupoOpcoes
              titulo="Borda"
              opcoes={[
                { id: SEM_BORDA, nome: 'Sem borda recheada' },
                ...bordas.map((b) => ({ id: b.id, nome: b.nome, acrescimo: b.precoCentavos / 100 })),
              ]}
              selecionada={idBorda}
              onSelecionar={setIdBorda}
            />
          ) : null}

          <label className="campo">
            <span className="rotulo">Alguma observação?</span>
            <textarea
              className="campo__entrada corpo"
              rows={2}
              maxLength={200}
              placeholder="Ex.: sem cebola"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
            />
          </label>
        </div>

        <footer className="folha__rodape">
          <C.SeletorQuantidade valor={quantidade} min={1} max={20} rotulo={item.nome} onAlterar={setQuantidade} />
          <C.Botao bloco icone="sacola" disabled={enviando} onClick={() => void adicionar()}>
            {enviando ? 'Adicionando…' : `Adicionar · ${reais(unidade * quantidade)}`}
          </C.Botao>
        </footer>
        {erro ? (
          <p className="folha__erro" role="alert">
            {erro}
          </p>
        ) : faltaTamanho ? null : (
          <p className="legenda folha__resumo">
            {quantidade}× {segundo ? `½ ${item.nome} · ½ ${segundo.nome}` : item.nome}
            {nomeDoTamanho ? ` (${nomeDoTamanho})` : ''}
          </p>
        )}
      </div>
    </div>
  );
}
