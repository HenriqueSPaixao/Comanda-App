import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type CanalDoPedido,
  type ComboNaLoja,
  ErroDaApi,
  type FormaDePagamento,
  type ItemDoCardapio,
  type ModalidadeDoCartao,
  type PontoNoMapa,
  type VisaoDaLoja,
  type VisaoDoCardapio,
  type VisaoDoPedido,
  api,
  precoAtual,
  tamanhosDe,
} from '../api';
import { type Rascunho, pendenciasDoLancamento, totaisDaSacola } from '../regras/lancamento';
import { type EnderecoDoPonto, pontoAindaVale } from '../regras/ponto';
import { CampoDoPonto } from './CampoDoPonto';
import { BarraDoPainel } from './BarraDoPainel';
import { centavosDe, emReais } from './PainelComum';

/** O carrinho do lançamento fica no servidor; o painel guarda só o id, para sobreviver a um recarregar. */
const CHAVE_DO_LANCAMENTO = 'comanda:lancamento';
const CANAIS: Exclude<CanalDoPedido, 'Site'>[] = ['Balcão', 'Telefone', 'WhatsApp'];
const FORMAS: { id: FormaDePagamento; nome: string; detalhe: string }[] = [
  { id: 'Dinheiro', nome: 'Dinheiro', detalhe: 'Na entrega ou no balcão, com troco' },
  { id: 'Pix', nome: 'Pix', detalhe: 'Gera o código para mandar ao cliente' },
  { id: 'PixManual', nome: 'Pix já pago', detalhe: 'Na chave da loja, comprovante conferido' },
  { id: 'CartaoNaEntrega', nome: 'Cartão na entrega', detalhe: 'Crédito ou débito na maquininha' },
];

type RascunhoDoBalcao = Rascunho & {
  canal: Exclude<CanalDoPedido, 'Site'>;
  complemento: string;
  referencia: string;
  troco: string;
  /** Ponto de entrega que o cliente mandou pelo WhatsApp (decisão de 25/11/2026) e o endereço dele. */
  ponto?: PontoNoMapa;
  pontoPara?: EnderecoDoPonto;
};

const vazio = (): RascunhoDoBalcao => ({
  canal: 'Telefone',
  telefone: '',
  nome: '',
  tipo: 'Retirada',
  bairro: '',
  logradouro: '',
  numero: '',
  complemento: '',
  referencia: '',
  troco: '',
});

function idGuardado(): string | undefined {
  try {
    return localStorage.getItem(CHAVE_DO_LANCAMENTO) ?? undefined;
  } catch {
    return undefined;
  }
}
function guardarId(id: string | undefined): void {
  try {
    if (id) localStorage.setItem(CHAVE_DO_LANCAMENTO, id);
    else localStorage.removeItem(CHAVE_DO_LANCAMENTO);
  } catch {
    // sem armazenamento: o carrinho vale enquanto a página está aberta
  }
}

/** Montagem do item escolhido: tamanho, meio a meio, borda, quantidade e observação. */
interface MontagemDoItem {
  item: ItemDoCardapio;
  idTamanho?: string;
  idSegundo: string;
  idBorda: string;
  quantidade: number;
  observacao: string;
}
/** Montagem do combo: um item por vaga de cada grupo. */
interface MontagemDoCombo {
  combo: ComboNaLoja;
  escolhas: Record<string, string>;
  quantidade: number;
}

/**
 * PN-07 · Lançamento manual (UC06): o balcão registra o pedido do telefone, do balcão ou da
 * conversa no WhatsApp. Mesmo caminho da loja (cotação, promoções, confirmação), com o canal
 * de origem; o cliente é achado pelo telefone e a loja fechada pede confirmação.
 */
export function PainelLancamento() {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [cardapio, setCardapio] = useState<VisaoDoCardapio>();
  const [loja, setLoja] = useState<VisaoDaLoja>();
  const [pedido, setPedido] = useState<VisaoDoPedido>();
  const [rascunho, setRascunho] = useState(vazio);
  const [busca, setBusca] = useState('');
  const [montandoItem, setMontandoItem] = useState<MontagemDoItem>();
  const [montandoCombo, setMontandoCombo] = useState<MontagemDoCombo>();
  const [cliente, setCliente] = useState<string>();
  const [resultado, setResultado] = useState<VisaoDoPedido>();
  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>();
  // A montagem abre no topo do cardápio: rola até ela quando o toque foi num item lá embaixo.
  const montagem = useRef<HTMLDivElement>(null);
  const emMontagem = montandoItem?.item.id ?? montandoCombo?.combo.id;
  useEffect(() => {
    if (emMontagem) montagem.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [emMontagem]);

  useEffect(() => {
    void Promise.all([api.loja(), api.cardapio(), api.funcionamento()])
      .then(([l, c, f]) => {
        setNomeDaLoja(l.nome);
        setCardapio(c);
        setLoja(f);
        document.title = `Novo pedido · ${l.nome} · Comanda`;
      })
      .catch((e: unknown) => setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível carregar.', erro: true }));
    const id = idGuardado();
    if (id) {
      void api
        .pedido(id)
        .then((v) => (v.status === 'EmMontagem' ? setPedido(v) : guardarId(undefined)))
        .catch(() => guardarId(undefined));
    }
  }, []);

  const mudar = <K extends keyof RascunhoDoBalcao>(campo: K, valor: RascunhoDoBalcao[K]) =>
    setRascunho((r) => ({ ...r, [campo]: valor }));
  const erro = (e: unknown, padrao: string) => setMensagem({ texto: e instanceof ErroDaApi ? e.message : padrao, erro: true });

  /** Põe na sacola do lançamento; o carrinho nasce no primeiro item. */
  const porNoPedido = useCallback(
    async (enviar: (id: string) => Promise<VisaoDoPedido>) => {
      setEnviando(true);
      try {
        let id = pedido?.id;
        if (!id) {
          id = (await api.iniciarPedido()).id;
          guardarId(id);
        }
        setPedido(await enviar(id));
        setMontandoItem(undefined);
        setMontandoCombo(undefined);
        setMensagem(undefined);
      } catch (e) {
        erro(e, 'Não foi possível adicionar.');
      } finally {
        setEnviando(false);
      }
    },
    [pedido?.id],
  );

  function escolherItem(item: ItemDoCardapio) {
    const tamanhos = tamanhosDe(item);
    if (tamanhos.length === 0 && !item.admiteMeioAMeio && !item.opcoes.some((o) => o.tipo === 'Borda')) {
      void porNoPedido((id) => api.adicionarItem(id, { idItem: item.id, idsOpcoes: [], quantidade: 1 }));
      return;
    }
    setMontandoCombo(undefined);
    setMontandoItem({
      item,
      ...(tamanhos.length === 1 ? { idTamanho: tamanhos[0]?.id } : {}),
      idSegundo: '',
      idBorda: '',
      quantidade: 1,
      observacao: '',
    });
  }

  function adicionarItemMontado() {
    const m = montandoItem;
    if (!m) return;
    if (tamanhosDe(m.item).length > 0 && !m.idTamanho) {
      setMensagem({ texto: `Escolha o tamanho de ${m.item.nome}.`, erro: true });
      return;
    }
    void porNoPedido((id) =>
      api.adicionarItem(id, {
        idItem: m.item.id,
        idsOpcoes: [m.idTamanho, m.idBorda].filter((x): x is string => Boolean(x)),
        quantidade: m.quantidade,
        ...(m.idSegundo ? { idSegundoSabor: m.idSegundo } : {}),
        ...(m.observacao.trim() ? { observacao: m.observacao.trim() } : {}),
      }),
    );
  }

  function adicionarComboMontado() {
    const m = montandoCombo;
    if (!m) return;
    const vagas = m.combo.grupos.flatMap((g) => Array.from({ length: g.quantidade }, (_, i) => ({ grupo: g, chave: `${g.id}:${i}` })));
    const falta = vagas.find((v) => !m.escolhas[v.chave]);
    if (falta) {
      setMensagem({ texto: `Escolha: ${falta.grupo.nome}.`, erro: true });
      return;
    }
    void porNoPedido((id) =>
      api.adicionarCombo(id, {
        idCombo: m.combo.id,
        quantidade: m.quantidade,
        escolhas: vagas.map((v) => ({ idGrupo: v.grupo.id, idItem: m.escolhas[v.chave] ?? '', idsOpcoes: [] })),
      }),
    );
  }

  async function remover(idLinha: string) {
    if (!pedido) return;
    try {
      setPedido(await api.removerItem(pedido.id, idLinha));
    } catch (e) {
      erro(e, 'Não foi possível remover.');
    }
  }

  /** UC06: telefone conhecido preenche o nome e o último endereço de entrega. */
  async function procurarCliente() {
    if (rascunho.telefone.replace(/\D/g, '').length < 10) return;
    try {
      const achado = await api.buscarCliente(rascunho.telefone);
      if (!achado) {
        setCliente('Cliente novo.');
        return;
      }
      const zona = loja?.zonas.find((z) => z.nome.toLowerCase() === achado.endereco?.bairro.toLowerCase());
      setRascunho((r) => ({
        ...r,
        nome: r.nome.trim() ? r.nome : achado.nome,
        ...(achado.endereco
          ? {
              logradouro: achado.endereco.logradouro,
              numero: achado.endereco.numero,
              complemento: achado.endereco.complemento ?? '',
              referencia: achado.endereco.referencia ?? '',
              bairro: zona?.nome ?? '',
            }
          : {}),
        // UC06: o último ponto desse cliente, para o mesmo endereço.
        ...(achado.ponto && achado.endereco
          ? { ponto: achado.ponto, pontoPara: { logradouro: achado.endereco.logradouro, numero: achado.endereco.numero, bairro: zona?.nome ?? '' } }
          : {}),
      }));
      setCliente(achado.endereco ? `Cliente de volta: ${achado.nome}. Último endereço preenchido.` : `Cliente de volta: ${achado.nome}.`);
    } catch (e) {
      setCliente(e instanceof ErroDaApi ? e.message : undefined);
    }
  }

  const zona = loja?.zonas.find((z) => z.nome === rascunho.bairro);
  const pontoValido = rascunho.ponto && rascunho.pontoPara && pontoAindaVale(rascunho.pontoPara, rascunho) ? rascunho.ponto : undefined;
  const marcarPonto = (ponto: PontoNoMapa | undefined) =>
    setRascunho((r) => {
      const { ponto: _antigo, pontoPara: _para, ...resto } = r;
      return ponto ? { ...resto, ponto, pontoPara: { logradouro: r.logradouro, numero: r.numero, bairro: r.bairro } } : resto;
    });
  const totais = pedido ? totaisDaSacola(pedido, rascunho.tipo, zona?.taxaCentavos ?? 0) : undefined;
  const pendencias = pendenciasDoLancamento(rascunho, pedido);
  const trocoCentavos = rascunho.forma === 'Dinheiro' ? centavosDe(rascunho.troco) : undefined;

  async function lancar() {
    if (!pedido || !rascunho.forma || pendencias.length > 0) return;
    setEnviando(true);
    setMensagem(undefined);
    try {
      const id = pedido.id;
      await api.definirEntrega(id, {
        tipo: rascunho.tipo,
        nome: rascunho.nome,
        telefone: rascunho.telefone,
        ...(rascunho.tipo === 'Entrega'
          ? {
              endereco: {
                logradouro: rascunho.logradouro,
                numero: rascunho.numero,
                bairro: rascunho.bairro,
                ...(rascunho.complemento.trim() ? { complemento: rascunho.complemento } : {}),
                ...(rascunho.referencia.trim() ? { referencia: rascunho.referencia } : {}),
              },
              ...(pontoValido ? { ponto: pontoValido } : {}),
            }
          : {}),
      });
      await api.definirCanal(id, rascunho.canal);
      await api.definirPagamento(id, rascunho.forma, trocoCentavos, rascunho.forma === 'CartaoNaEntrega' ? rascunho.modalidade : undefined);
      let confirmado: VisaoDoPedido;
      try {
        confirmado = await api.confirmar(id);
      } catch (e) {
        // Loja fechada: o balcão pode lançar mesmo assim, depois de confirmar o aviso.
        if (!(e instanceof ErroDaApi) || e.codigo !== 'FORA_DO_HORARIO' || !window.confirm(e.message)) throw e;
        confirmado = await api.confirmar(id, true);
      }
      guardarId(undefined);
      setResultado(confirmado);
    } catch (e) {
      erro(e, 'Não foi possível lançar o pedido.');
    } finally {
      setEnviando(false);
    }
  }

  function novoLancamento() {
    setResultado(undefined);
    setPedido(undefined);
    setRascunho(vazio());
    setCliente(undefined);
    setMensagem(undefined);
  }

  const termo = busca
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
  const categorias = useMemo(
    () =>
      (cardapio?.categorias ?? [])
        .map((c) => ({
          ...c,
          itens: c.itens.filter(
            (i) =>
              i.disponivel &&
              (!termo ||
                `${i.nome} ${i.descricao ?? ''}`
                  .normalize('NFD')
                  .replace(/\p{Diacritic}/gu, '')
                  .toLowerCase()
                  .includes(termo)),
          ),
        }))
        .filter((c) => c.itens.length > 0),
    [cardapio, termo],
  );

  if (resultado) {
    const pix = resultado.cobranca;
    return (
      <div className="painel">
        <BarraDoPainel ativa="novo" nomeDaLoja={nomeDaLoja} />
        <main className="painel__conteudo">
          <section className="promo-form lancamento__feito" aria-live="polite">
            <h1 className="titulo-tela">Pedido nº {resultado.numero} lançado</h1>
            <p className="corpo">
              {resultado.tipo} · {resultado.canal} · {emReais(resultado.totalCentavos)}
              {resultado.foraDoHorario ? ' · lançado com a loja fechada' : ''}
            </p>
            <p className="corpo">
              {resultado.status === 'AguardandoPagamento'
                ? 'Esperando o Pix: o pedido entra na cozinha assim que o banco confirmar.'
                : 'Já está na fila da cozinha.'}
            </p>
            {pix?.copiaECola ? (
              <div className="lancamento__pix">
                <span className="rotulo">Pix para mandar ao cliente</span>
                <code className="lancamento__codigo">{pix.copiaECola}</code>
                <div className="promo-form__acoes">
                  <P.Botao type="button" variante="secundario" onClick={() => void navigator.clipboard?.writeText(pix.copiaECola ?? '')}>
                    Copiar código
                  </P.Botao>
                  {pix.simulada ? (
                    <P.Botao
                      type="button"
                      variante="fantasma"
                      onClick={() =>
                        void api.simularPix(pix.idPagamento).then(() => setMensagem({ texto: 'Pix simulado: o pedido vai para a cozinha.', erro: false }))
                      }
                    >
                      Simular pagamento
                    </P.Botao>
                  ) : null}
                </div>
              </div>
            ) : null}
            <p className="painel__mensagem corpo" role="status" data-erro={mensagem?.erro || undefined}>
              {mensagem?.texto ?? ' '}
            </p>
            <div className="promo-form__acoes">
              <P.Botao type="button" onClick={novoLancamento}>
                Novo pedido
              </P.Botao>
              <a className="cozinha-telas__link corpo" href="/painel/fila">
                Ver na fila
              </a>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="painel">
      <BarraDoPainel ativa="novo" nomeDaLoja={nomeDaLoja} />
      <main className="painel__conteudo painel__conteudo--largo">
        <div className="painel__titulo">
          <h1 className="titulo-tela">Novo pedido</h1>
          {loja && !loja.aberta ? <span className="legenda lancamento__fechada">Loja fechada agora: o lançamento pede confirmação.</span> : null}
        </div>
        <p className="painel__mensagem corpo" role="status" aria-live="polite" data-erro={mensagem?.erro || undefined}>
          {mensagem?.texto ?? ' '}
        </p>

        <div className="lancamento">
          <section className="lancamento__cardapio" aria-label="Cardápio">
            <input
              className="painel__campo corpo lancamento__busca"
              type="search"
              placeholder="Buscar item ou ingrediente"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />

            {montandoItem ? (
              <div ref={montagem} className="promo-form lancamento__montagem">
                <h2 className="titulo-3">{montandoItem.item.nome}</h2>
                {tamanhosDe(montandoItem.item).length > 0 ? (
                  <div className="promo-form__marcas" role="group" aria-label="Tamanho">
                    {tamanhosDe(montandoItem.item).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className="painel__marca-etiqueta legenda"
                        aria-pressed={montandoItem.idTamanho === t.id}
                        onClick={() => setMontandoItem({ ...montandoItem, idTamanho: t.id, idSegundo: '' })}
                      >
                        {t.nome} · {emReais(precoAtual(t))}
                      </button>
                    ))}
                  </div>
                ) : null}
                {montandoItem.item.admiteMeioAMeio ? (
                  <label className="promo-form__campo">
                    <span className="legenda">Meio a meio</span>
                    <select
                      className="painel__campo corpo"
                      value={montandoItem.idSegundo}
                      onChange={(e) => setMontandoItem({ ...montandoItem, idSegundo: e.target.value })}
                    >
                      <option value="">Só {montandoItem.item.nome}</option>
                      {(cardapio?.categorias ?? [])
                        .flatMap((c) => c.itens)
                        .filter((i) => i.id !== montandoItem.item.id && i.admiteMeioAMeio && i.disponivel)
                        .map((i) => (
                          <option key={i.id} value={i.id}>
                            ½ {montandoItem.item.nome} · ½ {i.nome}
                          </option>
                        ))}
                    </select>
                  </label>
                ) : null}
                {montandoItem.item.opcoes.some((o) => o.tipo === 'Borda') ? (
                  <div className="promo-form__marcas" role="group" aria-label="Borda">
                    {[{ id: '', nome: 'Sem borda', precoCentavos: 0 }, ...montandoItem.item.opcoes.filter((o) => o.tipo === 'Borda')].map((b) => (
                      <button
                        key={b.id || 'sem'}
                        type="button"
                        className="painel__marca-etiqueta legenda"
                        aria-pressed={montandoItem.idBorda === b.id}
                        onClick={() => setMontandoItem({ ...montandoItem, idBorda: b.id })}
                      >
                        {b.nome}
                        {b.precoCentavos ? ` + ${emReais(b.precoCentavos)}` : ''}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="promo-form__linha">
                  <label className="promo-form__campo combo-form__quantidade">
                    <span className="legenda">Quantidade</span>
                    <input
                      className="painel__campo corpo"
                      type="number"
                      min={1}
                      max={20}
                      value={montandoItem.quantidade}
                      onChange={(e) => setMontandoItem({ ...montandoItem, quantidade: Math.max(1, Number(e.target.value) || 1) })}
                    />
                  </label>
                  <label className="promo-form__campo combo-form__nome">
                    <span className="legenda">Observação</span>
                    <input
                      className="painel__campo corpo"
                      maxLength={200}
                      placeholder="Ex.: sem cebola"
                      value={montandoItem.observacao}
                      onChange={(e) => setMontandoItem({ ...montandoItem, observacao: e.target.value })}
                    />
                  </label>
                </div>
                <div className="promo-form__acoes">
                  <P.Botao type="button" disabled={enviando} onClick={adicionarItemMontado}>
                    Adicionar
                  </P.Botao>
                  <P.Botao type="button" variante="fantasma" onClick={() => setMontandoItem(undefined)}>
                    Cancelar
                  </P.Botao>
                </div>
              </div>
            ) : null}

            {montandoCombo ? (
              <div ref={montagem} className="promo-form lancamento__montagem">
                <h2 className="titulo-3">{montandoCombo.combo.nome}</h2>
                {montandoCombo.combo.grupos.flatMap((g) =>
                  Array.from({ length: g.quantidade }, (_, i) => {
                    const chave = `${g.id}:${i}`;
                    return (
                      <label key={chave} className="promo-form__campo">
                        <span className="legenda">
                          {g.nome}
                          {g.quantidade > 1 ? ` ${i + 1}` : ''}
                          {g.tamanho ? ` (${g.tamanho})` : ''}
                        </span>
                        <select
                          className="painel__campo corpo"
                          value={montandoCombo.escolhas[chave] ?? ''}
                          onChange={(e) =>
                            setMontandoCombo({ ...montandoCombo, escolhas: { ...montandoCombo.escolhas, [chave]: e.target.value } })
                          }
                        >
                          <option value="">Escolha…</option>
                          {g.opcoes.map((o) => (
                            <option key={o.idItem} value={o.idItem}>
                              {o.nome}
                              {o.acrescimoCentavos ? ` (+ ${emReais(o.acrescimoCentavos)})` : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  }),
                )}
                <div className="promo-form__acoes">
                  <P.Botao type="button" disabled={enviando} onClick={adicionarComboMontado}>
                    Adicionar combo
                  </P.Botao>
                  <P.Botao type="button" variante="fantasma" onClick={() => setMontandoCombo(undefined)}>
                    Cancelar
                  </P.Botao>
                </div>
              </div>
            ) : null}

            {(cardapio?.combos.length ?? 0) > 0 && !termo ? (
              <div className="lancamento__grupo">
                <h2 className="rotulo">Combos</h2>
                <div className="lancamento__itens">
                  {cardapio?.combos.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      className="lancamento__item"
                      onClick={() => {
                        setMontandoItem(undefined);
                        setMontandoCombo({
                          combo: k,
                          quantidade: 1,
                          escolhas: Object.fromEntries(
                            k.grupos.flatMap((g) => (g.opcoes.length === 1 ? Array.from({ length: g.quantidade }, (_, i) => [`${g.id}:${i}`, g.opcoes[0]?.idItem ?? '']) : [])),
                          ),
                        });
                      }}
                    >
                      <span className="corpo">{k.nome}</span>
                      <span className="legenda texto-suave">{emReais(k.precoPromocionalCentavos ?? k.precoCentavos)}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {categorias.map((c) => (
              <div key={c.id} className="lancamento__grupo">
                <h2 className="rotulo">{c.nome}</h2>
                <div className="lancamento__itens">
                  {c.itens.map((i) => (
                    <button key={i.id} type="button" className="lancamento__item" disabled={enviando} onClick={() => escolherItem(i)}>
                      <span className="corpo">{i.nome}</span>
                      <span className="legenda texto-suave">
                        {tamanhosDe(i).length > 0 ? 'a partir de ' : ''}
                        {emReais(precoAtual(i))}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {categorias.length === 0 && cardapio ? <p className="corpo texto-suave">Nenhum item encontrado.</p> : null}
          </section>

          <section className="lancamento__pedido fila__detalhe" aria-label="Pedido">
            <div className="promo-form__grupo">
              <span className="rotulo">Canal</span>
              <div className="promo-form__marcas" role="group" aria-label="Canal de origem">
                {CANAIS.map((c) => (
                  <button key={c} type="button" className="painel__marca-etiqueta legenda" aria-pressed={rascunho.canal === c} onClick={() => mudar('canal', c)}>
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="promo-form__linha">
              <label className="promo-form__campo promo-form__campo--curto">
                <span className="legenda">Telefone</span>
                <input
                  className="painel__campo corpo"
                  type="tel"
                  inputMode="tel"
                  placeholder="(31) 90000-0000"
                  value={rascunho.telefone}
                  onChange={(e) => {
                    mudar('telefone', e.target.value);
                    setCliente(undefined);
                  }}
                  onBlur={() => void procurarCliente()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void procurarCliente();
                  }}
                />
              </label>
              <label className="promo-form__campo combo-form__nome">
                <span className="legenda">Nome</span>
                <input className="painel__campo corpo" value={rascunho.nome} onChange={(e) => mudar('nome', e.target.value)} />
              </label>
            </div>
            {cliente ? <p className="legenda texto-suave lancamento__cliente">{cliente}</p> : null}

            <div className="promo-form__marcas" role="group" aria-label="Retirada ou entrega">
              {(['Retirada', 'Entrega'] as const).map((t) => (
                <button key={t} type="button" className="painel__marca-etiqueta legenda" aria-pressed={rascunho.tipo === t} onClick={() => mudar('tipo', t)}>
                  {t === 'Retirada' ? 'Retira no balcão' : 'Entrega'}
                </button>
              ))}
            </div>
            {rascunho.tipo === 'Entrega' ? (
              <div className="lancamento__endereco">
                <label className="promo-form__campo">
                  <span className="legenda">Bairro</span>
                  <select className="painel__campo corpo" value={rascunho.bairro} onChange={(e) => mudar('bairro', e.target.value)}>
                    <option value="">Escolha o bairro</option>
                    {loja?.zonas.map((z) => (
                      <option key={z.nome} value={z.nome}>
                        {z.nome} · {emReais(z.taxaCentavos)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="promo-form__linha">
                  <label className="promo-form__campo combo-form__nome">
                    <span className="legenda">Rua</span>
                    <input className="painel__campo corpo" value={rascunho.logradouro} onChange={(e) => mudar('logradouro', e.target.value)} />
                  </label>
                  <label className="promo-form__campo combo-form__quantidade">
                    <span className="legenda">Número</span>
                    <input className="painel__campo corpo" value={rascunho.numero} onChange={(e) => mudar('numero', e.target.value)} />
                  </label>
                </div>
                <div className="promo-form__linha">
                  <label className="promo-form__campo combo-form__nome">
                    <span className="legenda">Complemento</span>
                    <input className="painel__campo corpo" value={rascunho.complemento} onChange={(e) => mudar('complemento', e.target.value)} />
                  </label>
                  <label className="promo-form__campo combo-form__nome">
                    <span className="legenda">Referência</span>
                    <input className="painel__campo corpo" value={rascunho.referencia} onChange={(e) => mudar('referencia', e.target.value)} />
                  </label>
                </div>
                {rascunho.ponto && !pontoValido ? <span className="legenda ponto__aviso">O endereço mudou: cole a localização de novo.</span> : null}
                <CampoDoPonto ponto={pontoValido} aoMudar={marcarPonto} comGps={false} />
              </div>
            ) : null}

            <ul className="fila__itens">
              {!pedido || pedido.linhas.length === 0 ? <li className="corpo texto-suave">Escolha os itens no cardápio.</li> : null}
              {pedido?.linhas.map((l) => (
                <li key={l.id} className="lancamento__linha">
                  <div>
                    <span className="corpo">
                      <strong>{l.quantidade}×</strong> {l.nome}
                    </span>
                    {[...l.opcoes, ...(l.componentes ?? [])].map((o, i) => (
                      <span key={i} className="legenda texto-suave">
                        {o}
                      </span>
                    ))}
                    {l.observacao ? <span className="legenda">Obs.: {l.observacao}</span> : null}
                  </div>
                  <div className="lancamento__linha-acoes">
                    <span className="corpo">{emReais(l.subtotalCentavos)}</span>
                    <button type="button" className="painel__link legenda" onClick={() => void remover(l.id)}>
                      Remover
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            {pedido && totais ? (
              <dl className="fila__totais">
                {pedido.descontos.map((d) => (
                  <div key={d.nome}>
                    <dt className="corpo">{d.nome}</dt>
                    <dd className="corpo">−{emReais(d.valorCentavos)}</dd>
                  </div>
                ))}
                {rascunho.tipo === 'Entrega' ? (
                  <div>
                    <dt className="corpo">Entrega</dt>
                    <dd className="corpo">{!zona ? '—' : totais.ganhouFrete ? 'Grátis' : emReais(totais.taxaCentavos)}</dd>
                  </div>
                ) : null}
                <div className="fila__total">
                  <dt className="nome-item">Total</dt>
                  <dd className="nome-item">{emReais(totais.totalCentavos)}</dd>
                </div>
              </dl>
            ) : null}

            <div className="promo-form__grupo">
              <span className="rotulo">Pagamento</span>
              <div className="lancamento__formas" role="group" aria-label="Forma de pagamento">
                {FORMAS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className="lancamento__forma"
                    aria-pressed={rascunho.forma === f.id}
                    onClick={() => setRascunho((r) => ({ ...r, forma: f.id }))}
                  >
                    <span className="corpo">{f.nome}</span>
                    <span className="legenda texto-suave">{f.detalhe}</span>
                  </button>
                ))}
              </div>
              {rascunho.forma === 'Dinheiro' ? (
                <label className="promo-form__campo promo-form__campo--curto">
                  <span className="legenda">Troco para (opcional)</span>
                  <input className="painel__campo corpo" inputMode="decimal" placeholder="Ex.: 100" value={rascunho.troco} onChange={(e) => mudar('troco', e.target.value)} />
                </label>
              ) : null}
              {rascunho.forma === 'CartaoNaEntrega' ? (
                <div className="promo-form__marcas" role="group" aria-label="Crédito ou débito">
                  {(['Credito', 'Debito'] as ModalidadeDoCartao[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className="painel__marca-etiqueta legenda"
                      aria-pressed={rascunho.modalidade === m}
                      onClick={() => setRascunho((r) => ({ ...r, modalidade: m }))}
                    >
                      {m === 'Credito' ? 'Crédito' : 'Débito'}
                    </button>
                  ))}
                </div>
              ) : null}
              {rascunho.forma === 'PixManual' ? (
                <label className="promo-form__opcao corpo">
                  <input
                    type="checkbox"
                    checked={rascunho.comprovanteConferido ?? false}
                    onChange={(e) => setRascunho((r) => ({ ...r, comprovanteConferido: e.target.checked }))}
                  />
                  Conferi o comprovante no extrato da loja
                </label>
              ) : null}
            </div>

            {pendencias.length > 0 ? <p className="legenda texto-suave">Falta informar {pendencias.join(', ')}.</p> : null}
            <P.Botao type="button" disabled={enviando || pendencias.length > 0} onClick={() => void lancar()}>
              {enviando ? 'Lançando…' : `Lançar pedido${totais ? ` · ${emReais(totais.totalCentavos)}` : ''}`}
            </P.Botao>
          </section>
        </div>
      </main>
    </div>
  );
}
