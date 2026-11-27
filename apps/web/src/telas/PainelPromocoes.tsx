import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  type ComboNoPainel,
  type DadosDaPromocao,
  ErroDaApi,
  type FormaDoDesconto,
  type Promocao,
  type TipoDePromocao,
  type VisaoDoCardapio,
  api,
  tamanhosDe,
} from '../api';
import { BarraDoPainel } from './BarraDoPainel';
import {
  CamposDaVigencia,
  VIGENCIA_VAZIA,
  alternar,
  centavosDe,
  emReais,
  paraVigencia,
  quando,
  reaisNoCampo,
  vigenciaNoFormulario,
} from './PainelComum';

const TIPOS: { id: TipoDePromocao; nome: string; detalhe: string }[] = [
  { id: 'Preco', nome: 'Preço promocional', detalhe: 'De/por num item, numa categoria ou num tamanho. Serve também para o dia da semana.' },
  { id: 'SegundaPizza', nome: '2ª pizza com desconto', detalhe: 'O desconto vai na mais barata de cada par. Meio a meio conta como uma pizza.' },
  { id: 'EntregaGratis', nome: 'Entrega grátis', detalhe: 'Zera a taxa quando o pedido chega a um valor.' },
];

const FORMAS: Record<'Preco' | 'SegundaPizza', { id: FormaDoDesconto; nome: string; rotulo: string }[]> = {
  Preco: [
    { id: 'PrecoFixo', nome: 'Preço fixo', rotulo: 'Por quanto (R$)' },
    { id: 'Percentual', nome: 'Percentual', rotulo: 'Desconto (%)' },
  ],
  SegundaPizza: [
    { id: 'Percentual', nome: 'Percentual', rotulo: 'Desconto na mais barata (%)' },
    { id: 'ValorFixo', nome: 'Valor fixo', rotulo: 'Desconto na mais barata (R$)' },
  ],
};

/** O formulário guarda o que o operador digita; vira DadosDaPromocao ao salvar. */
interface Formulario {
  id?: string;
  nome: string;
  tipo: TipoDePromocao;
  forma: FormaDoDesconto;
  valor: string;
  aPartirDe: string;
  idsCategorias: string[];
  idsItens: string[];
  idsCombos: string[];
  tamanho: string;
  dias: number[];
  das: string;
  ate: string;
  inicio: string;
  fim: string;
  acumula: boolean;
  ativa: boolean;
}

const VAZIO: Formulario = {
  nome: '',
  tipo: 'Preco',
  forma: 'PrecoFixo',
  valor: '',
  aPartirDe: '',
  idsCategorias: [],
  idsItens: [],
  idsCombos: [],
  tamanho: '',
  ...VIGENCIA_VAZIA,
  acumula: false,
  ativa: true,
};

function paraDados(f: Formulario): DadosDaPromocao {
  const dados: DadosDaPromocao = {
    nome: f.nome,
    tipo: f.tipo,
    idsCategorias: f.tipo === 'EntregaGratis' ? [] : f.idsCategorias,
    idsItens: f.tipo === 'EntregaGratis' ? [] : f.idsItens,
    // De/por num combo: só no preço promocional sem tamanho (o tamanho vem do combo).
    idsCombos: f.tipo === 'Preco' && !f.tamanho ? f.idsCombos : [],
    vigencia: paraVigencia(f),
    acumula: f.acumula,
    ativa: f.ativa,
  };
  if (f.tipo === 'EntregaGratis') {
    dados.aPartirDeCentavos = centavosDe(f.aPartirDe) ?? 0;
    return dados;
  }
  dados.forma = f.forma;
  const valor = f.forma === 'Percentual' ? Number.parseInt(f.valor, 10) : centavosDe(f.valor);
  if (valor !== undefined && Number.isFinite(valor)) dados.valor = valor;
  if (f.tipo === 'Preco' && f.tamanho) dados.tamanho = f.tamanho;
  return dados;
}

function paraFormulario(p: Promocao): Formulario {
  return {
    id: p.id,
    nome: p.nome,
    tipo: p.tipo,
    forma: p.forma ?? (p.tipo === 'SegundaPizza' ? 'Percentual' : 'PrecoFixo'),
    valor: p.forma === 'Percentual' ? String(p.valor ?? '') : reaisNoCampo(p.valor),
    aPartirDe: reaisNoCampo(p.aPartirDeCentavos),
    idsCategorias: p.idsCategorias,
    idsItens: p.idsItens,
    idsCombos: p.idsCombos ?? [],
    tamanho: p.tamanho ?? '',
    ...vigenciaNoFormulario(p.vigencia),
    acumula: p.acumula,
    ativa: p.ativa,
  };
}

type Situacao = 'valendo' | 'fora' | 'pausada';
const situacaoDe = (p: Promocao): Situacao => (!p.ativa ? 'pausada' : p.valendoAgora ? 'valendo' : 'fora');
const TEXTO_DA_SITUACAO: Record<Situacao, string> = { valendo: 'Valendo agora', fora: 'Fora do horário', pausada: 'Pausada' };

/** PN-02 · Promoções da loja (RF-82, UC09). Tema Comanda (papel). */
export function PainelPromocoes() {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [cardapio, setCardapio] = useState<VisaoDoCardapio>();
  const [promocoes, setPromocoes] = useState<Promocao[]>();
  const [combos, setCombos] = useState<ComboNoPainel[]>([]);
  const [formulario, setFormulario] = useState<Formulario>();
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>();
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const [loja, visao, lista, doPainel] = await Promise.all([api.loja(), api.cardapio(), api.promocoes(), api.combos()]);
      setNomeDaLoja(loja.nome);
      setCardapio(visao);
      setPromocoes(lista);
      setCombos(doPainel);
      document.title = `Promoções · ${loja.nome} · Comanda`;
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível carregar as promoções.', erro: true });
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const categorias = cardapio?.categorias ?? [];
  const nomeDe = useMemo(() => {
    const nomes = new Map<string, string>();
    for (const c of categorias) {
      nomes.set(c.id, c.nome);
      for (const i of c.itens) nomes.set(i.id, i.nome);
    }
    for (const k of combos) nomes.set(k.id, k.nome);
    return nomes;
  }, [categorias, combos]);
  const tamanhos = useMemo(
    () => [...new Set(categorias.flatMap((c) => c.itens.flatMap((i) => tamanhosDe(i).map((t) => t.nome))))],
    [categorias],
  );

  /** "Por R$ 39,00 · Grande · Pizzas tradicionais". */
  function oQue(p: Promocao): string {
    if (p.tipo === 'EntregaGratis') {
      return p.aPartirDeCentavos ? `Pedidos a partir de ${emReais(p.aPartirDeCentavos)}` : 'Todos os pedidos de entrega';
    }
    const desconto =
      p.tipo === 'SegundaPizza'
        ? p.rotulo
        : p.forma === 'PrecoFixo'
          ? `Por ${emReais(p.valor ?? 0)}`
          : `${p.valor ?? 0}% de desconto`;
    const alcance = [...p.idsCategorias, ...p.idsItens, ...(p.idsCombos ?? [])].map((id) => nomeDe.get(id) ?? '?').join(', ');
    return [desconto, p.tamanho, alcance].filter(Boolean).join(' · ');
  }

  const mudar = <K extends keyof Formulario>(campo: K, valor: Formulario[K]) =>
    setFormulario((f) => f && { ...f, [campo]: valor });
  function escolherTipo(tipo: TipoDePromocao) {
    setFormulario((f) => f && { ...f, tipo, forma: tipo === 'SegundaPizza' ? 'Percentual' : 'PrecoFixo', valor: '' });
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (!formulario) return;
    setSalvando(true);
    try {
      const dados = paraDados(formulario);
      const salva = formulario.id ? await api.alterarPromocao(formulario.id, dados) : await api.criarPromocao(dados);
      setMensagem({
        texto: `Promoção ${salva.nome} salva. ${salva.valendoAgora ? 'Já está valendo na loja.' : 'Entra na loja no dia e no horário marcados.'}`,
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

  async function pausarOuRetomar(p: Promocao) {
    try {
      await api.alterarPromocao(p.id, { ...paraDados(paraFormulario(p)), ativa: !p.ativa });
      setMensagem({ texto: p.ativa ? `${p.nome} pausada: saiu da loja.` : `${p.nome} retomada.`, erro: false });
      await carregar();
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível salvar.', erro: true });
    }
  }

  async function apagar(p: Promocao) {
    if (!window.confirm(`Apagar a promoção "${p.nome}"? Os pedidos já feitos continuam com o preço que tiveram.`)) return;
    try {
      await api.removerPromocao(p.id);
      setMensagem({ texto: `Promoção ${p.nome} apagada.`, erro: false });
      await carregar();
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível apagar.', erro: true });
    }
  }

  const f = formulario;
  const formas = f && f.tipo !== 'EntregaGratis' ? FORMAS[f.tipo] : [];
  const rotuloDoValor = formas.find((x) => x.id === f?.forma)?.rotulo ?? 'Valor';

  return (
    <div className="painel">
      <BarraDoPainel ativa="promocoes" nomeDaLoja={nomeDaLoja} />

      <main className="painel__conteudo">
        <div className="painel__titulo">
          <h1 className="titulo-tela">Promoções</h1>
          {!f ? (
            <P.Botao onClick={() => setFormulario({ ...VAZIO })} disabled={!cardapio}>
              Nova promoção
            </P.Botao>
          ) : null}
        </div>

        <p className="painel__mensagem corpo" role="status" aria-live="polite" data-erro={mensagem?.erro || undefined}>
          {mensagem?.texto ?? ' '}
        </p>

        {f ? (
          <form className="promo-form" onSubmit={(e) => void salvar(e)} aria-labelledby="promo-form-titulo">
            <h2 id="promo-form-titulo" className="titulo-3">
              {f.id ? `Editar ${f.nome}` : 'Nova promoção'}
            </h2>

            <label className="promo-form__campo">
              <span className="rotulo">Nome</span>
              <input
                className="painel__campo corpo"
                maxLength={40}
                placeholder="Ex.: Terça da pizza"
                value={f.nome}
                onChange={(e) => mudar('nome', e.target.value)}
                required
              />
            </label>

            <fieldset className="promo-form__grupo">
              <legend className="rotulo">Tipo</legend>
              <div className="promo-form__tipos">
                {TIPOS.map((t) => (
                  <label key={t.id} className="promo-form__tipo" data-escolhido={f.tipo === t.id || undefined}>
                    <input type="radio" name="tipo" checked={f.tipo === t.id} onChange={() => escolherTipo(t.id)} />
                    <span className="corpo promo-form__tipo-nome">{t.nome}</span>
                    <span className="legenda texto-suave">{t.detalhe}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {f.tipo === 'EntregaGratis' ? (
              <label className="promo-form__campo promo-form__campo--curto">
                <span className="rotulo">Pedidos a partir de (R$)</span>
                <input
                  className="painel__campo corpo"
                  inputMode="decimal"
                  placeholder="Ex.: 80,00 · deixe 0 para todos"
                  value={f.aPartirDe}
                  onChange={(e) => mudar('aPartirDe', e.target.value)}
                />
              </label>
            ) : (
              <>
                <fieldset className="promo-form__grupo">
                  <legend className="rotulo">Desconto</legend>
                  <div className="promo-form__linha">
                    {formas.map((x) => (
                      <label key={x.id} className="promo-form__opcao corpo">
                        <input type="radio" name="forma" checked={f.forma === x.id} onChange={() => mudar('forma', x.id)} />
                        {x.nome}
                      </label>
                    ))}
                  </div>
                  <div className="promo-form__linha">
                    <label className="promo-form__campo promo-form__campo--curto">
                      <span className="legenda">{rotuloDoValor}</span>
                      <input
                        className="painel__campo corpo"
                        inputMode={f.forma === 'Percentual' ? 'numeric' : 'decimal'}
                        placeholder={f.forma === 'Percentual' ? 'Ex.: 50' : 'Ex.: 39,90'}
                        value={f.valor}
                        onChange={(e) => mudar('valor', e.target.value)}
                        required
                      />
                    </label>
                    {f.tipo === 'Preco' && tamanhos.length > 0 ? (
                      <label className="promo-form__campo promo-form__campo--curto">
                        <span className="legenda">Tamanho</span>
                        <select className="painel__campo corpo" value={f.tamanho} onChange={(e) => mudar('tamanho', e.target.value)}>
                          <option value="">Todos os tamanhos</option>
                          {tamanhos.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                  </div>
                </fieldset>

                <fieldset className="promo-form__grupo">
                  <legend className="rotulo">{f.tipo === 'SegundaPizza' ? 'Pizzas que entram nos pares' : 'Vale para'}</legend>
                  <div className="promo-form__marcas">
                    {categorias.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className="painel__marca-etiqueta legenda"
                        aria-pressed={f.idsCategorias.includes(c.id)}
                        onClick={() => mudar('idsCategorias', alternar(f.idsCategorias, c.id))}
                      >
                        {c.nome}
                      </button>
                    ))}
                  </div>
                  <details className="promo-form__itens" open={f.idsItens.length > 0}>
                    <summary className="legenda">Ou escolha itens específicos{f.idsItens.length ? ` (${f.idsItens.length})` : ''}</summary>
                    {categorias.map((c) => (
                      <div key={c.id} className="promo-form__categoria">
                        <span className="legenda texto-suave">{c.nome}</span>
                        <div className="promo-form__marcas">
                          {c.itens.map((i) => (
                            <button
                              key={i.id}
                              type="button"
                              className="painel__marca-etiqueta legenda"
                              aria-pressed={f.idsItens.includes(i.id)}
                              onClick={() => mudar('idsItens', alternar(f.idsItens, i.id))}
                            >
                              {i.nome}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </details>
                  {f.tipo === 'Preco' && combos.length > 0 ? (
                    <div className="promo-form__categoria">
                      <span className="legenda texto-suave">
                        Combos{f.tamanho ? ' (só em promoção sem tamanho: o tamanho já vem do combo)' : ''}
                      </span>
                      <div className="promo-form__marcas">
                        {combos.map((k) => (
                          <button
                            key={k.id}
                            type="button"
                            className="painel__marca-etiqueta legenda"
                            aria-pressed={f.idsCombos.includes(k.id)}
                            disabled={Boolean(f.tamanho)}
                            onClick={() => mudar('idsCombos', alternar(f.idsCombos, k.id))}
                          >
                            {k.nome}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </fieldset>
              </>
            )}

            <CamposDaVigencia valor={f} onMudar={(campo, valor) => setFormulario((atual) => atual && { ...atual, [campo]: valor })} />

            <details className="promo-form__avancadas" open={f.acumula || undefined}>
              <summary className="rotulo">Opções avançadas</summary>
              <label className="promo-form__opcao corpo">
                <input type="checkbox" checked={f.acumula} onChange={(e) => mudar('acumula', e.target.checked)} />
                Acumula com outras promoções
              </label>
              <p className="legenda texto-suave">
                Por padrão, quando duas promoções valem para o mesmo item, o cliente fica com a de menor preço. Marcada, esta promoção soma com as outras. A entrega grátis sempre soma.
              </p>
            </details>

            <div className="promo-form__acoes">
              <P.Botao type="submit" disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar promoção'}
              </P.Botao>
              <P.Botao type="button" variante="fantasma" onClick={() => setFormulario(undefined)}>
                Cancelar
              </P.Botao>
            </div>
          </form>
        ) : null}

        {!promocoes ? (
          <p className="corpo">Carregando…</p>
        ) : promocoes.length === 0 && !f ? (
          <p className="corpo texto-suave">
            Nenhuma promoção ainda. Crie a primeira: ela entra e sai da loja sozinha, no dia e no horário que você marcar.
          </p>
        ) : (
          <ul className="promos" aria-label="Promoções da loja">
            {promocoes.map((p) => {
              const situacao = situacaoDe(p);
              return (
                <li key={p.id} className="promo" data-situacao={situacao}>
                  <div className="promo__cabeca">
                    <span className="nome-item">{p.nome}</span>
                    <span className="promo__situacao legenda" data-situacao={situacao}>
                      {TEXTO_DA_SITUACAO[situacao]}
                    </span>
                  </div>
                  <p className="corpo promo__oque">{oQue(p)}</p>
                  <p className="legenda texto-suave promo__quando">
                    {quando(p.vigencia)}
                    {p.acumula ? ' · Acumula com outras' : ''}
                  </p>
                  <div className="promo__acoes">
                    <button type="button" className="painel__link legenda" onClick={() => setFormulario(paraFormulario(p))}>
                      Editar
                    </button>
                    <button type="button" className="painel__link legenda" onClick={() => void pausarOuRetomar(p)}>
                      {p.ativa ? 'Pausar' : 'Retomar'}
                    </button>
                    <button type="button" className="painel__link legenda" onClick={() => void apagar(p)}>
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
