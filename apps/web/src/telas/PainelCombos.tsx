import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { type CategoriaDoCardapio, type ComboNoPainel, type DadosDoCombo, ErroDaApi, type VisaoDoCardapio, api, tamanhosDe } from '../api';
import { BarraDoPainel } from './BarraDoPainel';
import {
  CamposDaVigencia,
  VIGENCIA_VAZIA,
  type VigenciaNoFormulario,
  alternar,
  centavosDe,
  emReais,
  paraVigencia,
  quando,
  reaisNoCampo,
  vigenciaNoFormulario,
} from './PainelComum';

/** Grupo de escolha como o operador preenche. Acréscimos em reais, por item. */
interface GrupoNoFormulario {
  chave: string;
  id?: string;
  nome: string;
  quantidade: string;
  tamanho: string;
  idsCategorias: string[];
  idsItens: string[];
  acrescimos: Record<string, string>;
}

interface Formulario {
  id?: string;
  nome: string;
  descricao: string;
  foto: string;
  preco: string;
  grupos: GrupoNoFormulario[];
  vigencia: VigenciaNoFormulario;
  ativo: boolean;
}

let proximaChave = 0;
const novoGrupo = (): GrupoNoFormulario => ({
  chave: `g${++proximaChave}`,
  nome: '',
  quantidade: '1',
  tamanho: '',
  idsCategorias: [],
  idsItens: [],
  acrescimos: {},
});

const VAZIO = (): Formulario => ({
  nome: '',
  descricao: '',
  foto: '',
  preco: '',
  grupos: [novoGrupo()],
  vigencia: VIGENCIA_VAZIA,
  ativo: true,
});

function paraDados(f: Formulario): DadosDoCombo {
  return {
    nome: f.nome,
    precoCentavos: centavosDe(f.preco) ?? 0,
    ...(f.descricao.trim() ? { descricao: f.descricao } : {}),
    ...(f.foto.trim() ? { foto: f.foto } : {}),
    vigencia: paraVigencia(f.vigencia),
    ativo: f.ativo,
    grupos: f.grupos.map((g) => ({
      ...(g.id ? { id: g.id } : {}),
      nome: g.nome,
      quantidade: Number.parseInt(g.quantidade, 10) || 0,
      idsCategorias: g.idsCategorias,
      idsItens: g.idsItens,
      ...(g.tamanho ? { tamanho: g.tamanho } : {}),
      acrescimos: Object.entries(g.acrescimos)
        .map(([idItem, valor]) => ({ idItem, centavos: centavosDe(valor) ?? 0 }))
        .filter((a) => a.centavos > 0),
    })),
  };
}

function paraFormulario(k: ComboNoPainel): Formulario {
  return {
    id: k.id,
    nome: k.nome,
    descricao: k.descricao ?? '',
    foto: k.foto ?? '',
    preco: reaisNoCampo(k.precoCentavos),
    vigencia: vigenciaNoFormulario(k.vigencia),
    ativo: k.ativo,
    grupos: k.grupos.map((g) => ({
      chave: `g${++proximaChave}`,
      ...(g.id ? { id: g.id } : {}),
      nome: g.nome,
      quantidade: String(g.quantidade),
      tamanho: g.tamanho ?? '',
      idsCategorias: g.idsCategorias,
      idsItens: g.idsItens,
      acrescimos: Object.fromEntries(g.acrescimos.map((a) => [a.idItem, reaisNoCampo(a.centavos)])),
    })),
  };
}

/** Itens que o grupo oferece: das categorias e da lista, no tamanho do grupo (mesma regra do servidor). */
function itensDoGrupo(categorias: CategoriaDoCardapio[], g: { idsCategorias: string[]; idsItens: string[]; tamanho?: string }) {
  return categorias.flatMap((c) =>
    c.itens.filter(
      (i) =>
        (g.idsCategorias.includes(c.id) || g.idsItens.includes(i.id)) &&
        (!g.tamanho || tamanhosDe(i).some((t) => t.nome === g.tamanho)),
    ),
  );
}

type Situacao = 'valendo' | 'fora' | 'pausada' | 'sem-escolha';
const situacaoDe = (k: ComboNoPainel): Situacao =>
  !k.ativo ? 'pausada' : k.gruposSemEscolha.length > 0 ? 'sem-escolha' : k.valendoAgora ? 'valendo' : 'fora';
const TEXTO_DA_SITUACAO: Record<Situacao, string> = {
  valendo: 'Valendo agora',
  fora: 'Fora do horário',
  pausada: 'Pausado',
  'sem-escolha': 'Fora da loja',
};

/** PN-02 · Combos da loja (RF-81, UC09). Tema Comanda (papel). */
export function PainelCombos() {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [cardapio, setCardapio] = useState<VisaoDoCardapio>();
  const [combos, setCombos] = useState<ComboNoPainel[]>();
  const [formulario, setFormulario] = useState<Formulario>();
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>();
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const [loja, visao, lista] = await Promise.all([api.loja(), api.cardapio(), api.combos()]);
      setNomeDaLoja(loja.nome);
      setCardapio(visao);
      setCombos(lista);
      document.title = `Combos · ${loja.nome} · Comanda`;
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível carregar os combos.', erro: true });
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const categorias = cardapio?.categorias ?? [];
  const tamanhos = useMemo(
    () => [...new Set(categorias.flatMap((c) => c.itens.flatMap((i) => tamanhosDe(i).map((t) => t.nome))))],
    [categorias],
  );

  const mudar = <K extends keyof Formulario>(campo: K, valor: Formulario[K]) => setFormulario((f) => f && { ...f, [campo]: valor });
  const mudarGrupo = (chave: string, mudanca: Partial<GrupoNoFormulario>) =>
    setFormulario((f) => f && { ...f, grupos: f.grupos.map((g) => (g.chave === chave ? { ...g, ...mudanca } : g)) });

  /** "1 Pizza grande (Grande) + 1 Refrigerante". */
  const resumoDosGrupos = (k: ComboNoPainel) =>
    k.grupos.map((g) => `${g.quantidade} ${g.nome}${g.tamanho ? ` (${g.tamanho})` : ''}`).join(' + ');

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (!formulario) return;
    setSalvando(true);
    try {
      const dados = paraDados(formulario);
      const salvo = formulario.id ? await api.alterarCombo(formulario.id, dados) : await api.criarCombo(dados);
      setMensagem({
        texto: `Combo ${salvo.nome} salvo. ${salvo.valendoAgora ? 'Já aparece na loja.' : 'Entra na loja no dia e no horário marcados.'}`,
        erro: false,
      });
      setFormulario(undefined);
      await carregar();
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível salvar.', erro: true });
    } finally {
      setSalvando(false);
    }
  }

  async function pausarOuRetomar(k: ComboNoPainel) {
    try {
      await api.alterarCombo(k.id, { ...paraDados(paraFormulario(k)), ativo: !k.ativo });
      setMensagem({ texto: k.ativo ? `${k.nome} pausado: saiu da loja.` : `${k.nome} retomado.`, erro: false });
      await carregar();
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível salvar.', erro: true });
    }
  }

  async function apagar(k: ComboNoPainel) {
    if (!window.confirm(`Apagar o combo "${k.nome}"? Os pedidos já feitos continuam como estão.`)) return;
    try {
      await api.removerCombo(k.id);
      setMensagem({ texto: `Combo ${k.nome} apagado.`, erro: false });
      await carregar();
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível apagar.', erro: true });
    }
  }

  const f = formulario;

  return (
    <div className="painel">
      <BarraDoPainel ativa="combos" nomeDaLoja={nomeDaLoja} />

      <main className="painel__conteudo">
        <div className="painel__titulo">
          <h1 className="titulo-tela">Combos</h1>
          {!f ? (
            <P.Botao onClick={() => setFormulario(VAZIO())} disabled={!cardapio}>
              Novo combo
            </P.Botao>
          ) : null}
        </div>

        <p className="painel__mensagem corpo" role="status" aria-live="polite" data-erro={mensagem?.erro || undefined}>
          {mensagem?.texto ?? ' '}
        </p>

        {f ? (
          <form className="promo-form" onSubmit={(e) => void salvar(e)} aria-labelledby="combo-form-titulo">
            <h2 id="combo-form-titulo" className="titulo-3">
              {f.id ? `Editar ${f.nome}` : 'Novo combo'}
            </h2>

            <div className="promo-form__linha">
              <label className="promo-form__campo combo-form__nome">
                <span className="rotulo">Nome</span>
                <input
                  className="painel__campo corpo"
                  maxLength={60}
                  placeholder="Ex.: Combo Família"
                  value={f.nome}
                  onChange={(e) => mudar('nome', e.target.value)}
                  required
                />
              </label>
              <label className="promo-form__campo promo-form__campo--curto">
                <span className="rotulo">Preço (R$)</span>
                <input
                  className="painel__campo corpo"
                  inputMode="decimal"
                  placeholder="Ex.: 55,00"
                  value={f.preco}
                  onChange={(e) => mudar('preco', e.target.value)}
                  required
                />
              </label>
            </div>
            <label className="promo-form__campo">
              <span className="rotulo">Descrição (opcional)</span>
              <textarea
                className="painel__campo corpo combo-form__descricao"
                rows={2}
                maxLength={400}
                placeholder="Ex.: 1 pizza grande + 1 refrigerante 2 L"
                value={f.descricao}
                onChange={(e) => mudar('descricao', e.target.value)}
              />
            </label>
            <label className="promo-form__campo">
              <span className="rotulo">Foto (opcional)</span>
              <input
                className="painel__campo corpo"
                placeholder="Endereço https da foto"
                value={f.foto}
                onChange={(e) => mudar('foto', e.target.value)}
              />
            </label>

            <fieldset className="promo-form__grupo">
              <legend className="rotulo">O que o cliente escolhe</legend>
              {f.grupos.map((g, indice) => {
                const doGrupo = itensDoGrupo(categorias, { ...g, ...(g.tamanho ? { tamanho: g.tamanho } : {}) });
                return (
                  <div key={g.chave} className="combo-grupo">
                    <div className="combo-grupo__cab">
                      <span className="nome-item">Grupo {indice + 1}</span>
                      {f.grupos.length > 1 ? (
                        <button
                          type="button"
                          className="painel__link legenda"
                          onClick={() => mudar('grupos', f.grupos.filter((x) => x.chave !== g.chave))}
                        >
                          Remover grupo
                        </button>
                      ) : null}
                    </div>
                    <div className="promo-form__linha">
                      <label className="promo-form__campo combo-form__nome">
                        <span className="legenda">Nome do grupo</span>
                        <input
                          className="painel__campo corpo"
                          maxLength={40}
                          placeholder="Ex.: Pizza grande"
                          value={g.nome}
                          onChange={(e) => mudarGrupo(g.chave, { nome: e.target.value })}
                          required
                        />
                      </label>
                      <label className="promo-form__campo combo-form__quantidade">
                        <span className="legenda">Quantos escolhe</span>
                        <input
                          className="painel__campo corpo"
                          type="number"
                          min={1}
                          max={10}
                          value={g.quantidade}
                          onChange={(e) => mudarGrupo(g.chave, { quantidade: e.target.value })}
                        />
                      </label>
                      {tamanhos.length > 0 ? (
                        <label className="promo-form__campo promo-form__campo--curto">
                          <span className="legenda">Tamanho da pizza</span>
                          <select className="painel__campo corpo" value={g.tamanho} onChange={(e) => mudarGrupo(g.chave, { tamanho: e.target.value })}>
                            <option value="">Sem tamanho (bebidas e outros)</option>
                            {tamanhos.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                    </div>
                    <span className="legenda texto-suave">Categorias</span>
                    <div className="promo-form__marcas">
                      {categorias.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          className="painel__marca-etiqueta legenda"
                          aria-pressed={g.idsCategorias.includes(c.id)}
                          onClick={() => mudarGrupo(g.chave, { idsCategorias: alternar(g.idsCategorias, c.id) })}
                        >
                          {c.nome}
                        </button>
                      ))}
                    </div>
                    <details className="promo-form__itens" open={g.idsItens.length > 0}>
                      <summary className="legenda">Ou escolha itens específicos{g.idsItens.length ? ` (${g.idsItens.length})` : ''}</summary>
                      {categorias.map((c) => (
                        <div key={c.id} className="promo-form__categoria">
                          <span className="legenda texto-suave">{c.nome}</span>
                          <div className="promo-form__marcas">
                            {c.itens.map((i) => (
                              <button
                                key={i.id}
                                type="button"
                                className="painel__marca-etiqueta legenda"
                                aria-pressed={g.idsItens.includes(i.id)}
                                onClick={() => mudarGrupo(g.chave, { idsItens: alternar(g.idsItens, i.id) })}
                              >
                                {i.nome}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </details>
                    {doGrupo.length > 0 ? (
                      <details className="promo-form__itens" open={Object.values(g.acrescimos).some(Boolean) || undefined}>
                        <summary className="legenda">Acréscimo por item (opcional): {doGrupo.length} itens no grupo</summary>
                        <div className="combo-grupo__acrescimos">
                          {doGrupo.map((i) => (
                            <label key={i.id} className="combo-grupo__acrescimo">
                              <span className="corpo">{i.nome}</span>
                              <input
                                className="painel__campo corpo"
                                inputMode="decimal"
                                placeholder="+ R$ 0,00"
                                aria-label={`Acréscimo de ${i.nome}`}
                                value={g.acrescimos[i.id] ?? ''}
                                onChange={(e) => mudarGrupo(g.chave, { acrescimos: { ...g.acrescimos, [i.id]: e.target.value } })}
                              />
                            </label>
                          ))}
                        </div>
                      </details>
                    ) : (
                      <p className="legenda texto-suave">Escolha as categorias ou os itens do grupo.</p>
                    )}
                  </div>
                );
              })}
              {f.grupos.length < 6 ? (
                <div>
                  <P.Botao type="button" variante="secundario" onClick={() => mudar('grupos', [...f.grupos, novoGrupo()])}>
                    Adicionar grupo
                  </P.Botao>
                </div>
              ) : null}
              <p className="legenda texto-suave">
                Na pizza do combo, o cliente pode pedir meio a meio (o 2º sabor sai do mesmo grupo) e borda, que soma ao preço do combo. Se um grupo
                ficar sem item disponível, o combo sai da loja sozinho até algum voltar.
              </p>
            </fieldset>

            <CamposDaVigencia valor={f.vigencia} onMudar={(campo, valor) => mudar('vigencia', { ...f.vigencia, [campo]: valor })} />

            <div className="promo-form__acoes">
              <P.Botao type="submit" disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar combo'}
              </P.Botao>
              <P.Botao type="button" variante="fantasma" onClick={() => setFormulario(undefined)}>
                Cancelar
              </P.Botao>
            </div>
          </form>
        ) : null}

        {!combos ? (
          <p className="corpo">Carregando…</p>
        ) : combos.length === 0 && !f ? (
          <p className="corpo texto-suave">
            Nenhum combo ainda. Monte o primeiro, como "1 pizza grande + 1 refrigerante 2 L por R$ 55": ele aparece no topo do cardápio da loja.
          </p>
        ) : (
          <ul className="promos" aria-label="Combos da loja">
            {combos.map((k) => {
              const situacao = situacaoDe(k);
              return (
                <li key={k.id} className="promo" data-situacao={situacao === 'valendo' ? 'valendo' : situacao === 'pausada' ? 'pausada' : 'fora'}>
                  <div className="promo__cabeca">
                    <span className="nome-item">{k.nome}</span>
                    <span className="promo__situacao legenda" data-situacao={situacao === 'valendo' ? 'valendo' : 'fora'}>
                      {TEXTO_DA_SITUACAO[situacao]}
                    </span>
                  </div>
                  <p className="corpo promo__oque">
                    {emReais(k.precoCentavos)} · {resumoDosGrupos(k)}
                  </p>
                  <p className="legenda texto-suave promo__quando">{quando(k.vigencia)}</p>
                  {k.gruposSemEscolha.length > 0 ? (
                    <p className="legenda combo__alerta">Sem item disponível em: {k.gruposSemEscolha.join(', ')}.</p>
                  ) : null}
                  <div className="promo__acoes">
                    <button type="button" className="painel__link legenda" onClick={() => setFormulario(paraFormulario(k))}>
                      Editar
                    </button>
                    <button type="button" className="painel__link legenda" onClick={() => void pausarOuRetomar(k)}>
                      {k.ativo ? 'Pausar' : 'Retomar'}
                    </button>
                    <button type="button" className="painel__link legenda" onClick={() => void apagar(k)}>
                      Apagar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
