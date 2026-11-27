import { useEffect, useMemo, useRef, useState } from 'react';
import { type ComboNaLoja, ErroDaApi, type EscolhaNoCombo, type GrupoNaLoja, type VisaoDoCardapio, reais } from '../api';

const SEM = '';

interface Escolha {
  idItem?: string;
  idSegundo: string;
  idBorda: string;
}

/** Uma vaga por item a escolher: "Pizza grande", ou "Pizza grande 1" e "Pizza grande 2". */
interface Vaga {
  chave: string;
  grupo: GrupoNaLoja;
  titulo: string;
}

function vagasDe(combo: ComboNaLoja): Vaga[] {
  return combo.grupos.flatMap((grupo) =>
    Array.from({ length: grupo.quantidade }, (_, i) => ({
      chave: `${grupo.id}:${i}`,
      grupo,
      titulo: grupo.quantidade > 1 ? `${grupo.nome} ${i + 1}` : grupo.nome,
    })),
  );
}

interface Props {
  combo: ComboNaLoja;
  regraMeioAMeio: VisaoDoCardapio['regraMeioAMeio'];
  onFechar: () => void;
  onAdicionar: (entrada: { idCombo: string; escolhas: EscolhaNoCombo[]; quantidade: number; observacao?: string }) => Promise<void>;
}

/**
 * LJ-02 do combo (RF-81): uma escolha por vaga de cada grupo, com meio a meio dentro
 * do grupo e borda. A prévia segue a regra do Cardápio (preço fechado + acréscimos +
 * borda); o valor que vale é o que o servidor devolve ao adicionar.
 */
export function MontarCombo({ combo, regraMeioAMeio, onFechar, onAdicionar }: Props) {
  const C = window.Comanda;
  const vagas = useMemo(() => vagasDe(combo), [combo]);
  const [escolhas, setEscolhas] = useState<Record<string, Escolha>>(() =>
    Object.fromEntries(
      vagas.map((v) => [
        v.chave,
        { ...(v.grupo.opcoes.length === 1 ? { idItem: v.grupo.opcoes[0]?.idItem } : {}), idSegundo: SEM, idBorda: SEM },
      ]),
    ),
  );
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

  const escolhaDe = (chave: string): Escolha => escolhas[chave] ?? { idSegundo: SEM, idBorda: SEM };
  const mudar = (chave: string, mudanca: Partial<Escolha>) => {
    setEscolhas((atual) => ({ ...atual, [chave]: { ...escolhaDe(chave), ...mudanca } }));
    setErro(undefined);
  };

  let unidade = combo.precoPromocionalCentavos ?? combo.precoCentavos;
  for (const v of vagas) {
    const e = escolhaDe(v.chave);
    const item = v.grupo.opcoes.find((o) => o.idItem === e.idItem);
    if (!item) continue;
    const segundo = v.grupo.opcoes.find((o) => o.idItem === e.idSegundo);
    const acrescimo = !segundo
      ? item.acrescimoCentavos
      : regraMeioAMeio === 'MaiorValor'
        ? Math.max(item.acrescimoCentavos, segundo.acrescimoCentavos)
        : Math.round((item.acrescimoCentavos + segundo.acrescimoCentavos) / 2);
    unidade += acrescimo + (item.opcoes.find((o) => o.id === e.idBorda)?.precoCentavos ?? 0);
  }
  const faltando = vagas.filter((v) => !escolhaDe(v.chave).idItem);

  async function adicionar() {
    const primeira = faltando[0];
    if (primeira) {
      setErro(`Escolha: ${primeira.titulo}.`);
      return;
    }
    setEnviando(true);
    setErro(undefined);
    try {
      await onAdicionar({
        idCombo: combo.id,
        quantidade,
        ...(observacao.trim() ? { observacao: observacao.trim() } : {}),
        escolhas: vagas.map((v) => {
          const e = escolhaDe(v.chave);
          return {
            idGrupo: v.grupo.id,
            idItem: e.idItem ?? '',
            idsOpcoes: e.idBorda ? [e.idBorda] : [],
            ...(e.idSegundo ? { idSegundoSabor: e.idSegundo } : {}),
          };
        }),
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
              {combo.nome}
            </h2>
            {combo.descricao ? <p className="corpo folha__descricao">{combo.descricao}</p> : null}
            {combo.promocoes?.length ? <p className="legenda folha__promocoes">Promoção: {combo.promocoes.join(' · ')}</p> : null}
          </div>
          <button type="button" className="folha__fechar" aria-label="Fechar" onClick={onFechar}>
            ×
          </button>
        </header>

        <div className="folha__corpo">
          {vagas.map((v) => {
            const e = escolhaDe(v.chave);
            const item = v.grupo.opcoes.find((o) => o.idItem === e.idItem);
            const sabores = item?.admiteMeioAMeio
              ? v.grupo.opcoes.filter((o) => o.idItem !== item.idItem && o.admiteMeioAMeio)
              : [];
            const bordas = item?.opcoes.filter((o) => o.tipo === 'Borda') ?? [];
            return (
              <div key={v.chave} className="combo-vaga">
                <C.GrupoOpcoes
                  titulo={v.titulo}
                  {...(v.grupo.tamanho ? { descricao: `Tamanho ${v.grupo.tamanho}` } : {})}
                  obrigatorio
                  opcoes={v.grupo.opcoes.map((o) => ({
                    id: o.idItem,
                    nome: o.nome,
                    ...(o.acrescimoCentavos > 0 ? { acrescimo: o.acrescimoCentavos / 100 } : {}),
                  }))}
                  selecionada={e.idItem ?? null}
                  onSelecionar={(id) => mudar(v.chave, { idItem: id, idSegundo: SEM, idBorda: SEM })}
                />
                {item && sabores.length > 0 ? (
                  <C.GrupoOpcoes
                    titulo={`Meio a meio · ${v.titulo}`}
                    descricao="Escolha o 2º sabor, se quiser."
                    opcoes={[
                      { id: SEM, nome: `Só ${item.nome}` },
                      ...sabores.map((s) => ({ id: s.idItem, nome: `½ ${item.nome} · ½ ${s.nome}` })),
                    ]}
                    selecionada={e.idSegundo}
                    onSelecionar={(id) => mudar(v.chave, { idSegundo: id })}
                  />
                ) : null}
                {item && bordas.length > 0 ? (
                  <C.GrupoOpcoes
                    titulo={`Borda · ${v.titulo}`}
                    opcoes={[
                      { id: SEM, nome: 'Sem borda recheada' },
                      ...bordas.map((b) => ({ id: b.id, nome: b.nome, acrescimo: b.precoCentavos / 100 })),
                    ]}
                    selecionada={e.idBorda}
                    onSelecionar={(id) => mudar(v.chave, { idBorda: id })}
                  />
                ) : null}
              </div>
            );
          })}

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
          <C.SeletorQuantidade valor={quantidade} min={1} max={20} rotulo={combo.nome} onAlterar={setQuantidade} />
          <C.Botao bloco icone="sacola" disabled={enviando} onClick={() => void adicionar()}>
            {enviando ? 'Adicionando…' : `Adicionar · ${reais(unidade * quantidade)}`}
          </C.Botao>
        </footer>
        {erro ? (
          <p className="folha__erro" role="alert">
            {erro}
          </p>
        ) : faltando.length > 0 ? (
          <p className="legenda folha__resumo">
            Falta escolher: {faltando.map((v) => v.titulo).join(', ')}.
          </p>
        ) : null}
      </div>
    </div>
  );
}
