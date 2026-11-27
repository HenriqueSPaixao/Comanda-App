import { useEffect, useRef, useState } from 'react';
import {
  type CanalDoPedido,
  type DadosDaEntrega,
  ErroDaApi,
  type FaseDaCozinha,
  type ItemParaAdicionar,
  type VisaoDaLoja,
  type VisaoDoCardapio,
  api,
  tamanhosDe,
} from '../api';
import { BarraDoPainel } from './BarraDoPainel';
import { emReais } from './PainelComum';

type Tipo = 'Entrega' | 'Retirada';
type Pagamento = 'Dinheiro' | 'PixPago' | 'PixAguardando';
const MISTURAR = 'Misturar';

const QUANTIDADES = [1, 3, 5, 10];
const TIPOS: (Tipo | typeof MISTURAR)[] = [MISTURAR, 'Entrega', 'Retirada'];
const PAGAMENTOS: { id: Pagamento | typeof MISTURAR; nome: string }[] = [
  { id: MISTURAR, nome: 'Misturar' },
  { id: 'Dinheiro', nome: 'Dinheiro' },
  { id: 'PixPago', nome: 'Pix já pago' },
  { id: 'PixAguardando', nome: 'Pix esperando pagamento' },
];
const CANAIS: CanalDoPedido[] = ['Site', 'Balcão', 'Telefone', 'WhatsApp'];
const RITMOS = [
  { ms: 0, nome: 'Todos de uma vez' },
  { ms: 5_000, nome: 'Um a cada 5 s' },
  { ms: 20_000, nome: 'Um a cada 20 s' },
];
const NOMES = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Fábio', 'Gabi', 'Heitor', 'Iara', 'João'];
const RUAS = ['Rua das Flores', 'Av. Brasil', 'Rua 7', 'Rua do Comércio', 'Av. Goiás', 'Rua da Paz'];
const OBSERVACOES = ['sem cebola', 'bem assada', 'cortar em 8', 'sem azeitona', 'caprichar no queijo'];

const sortear = <T,>(lista: readonly T[]): T => lista[Math.floor(Math.random() * lista.length)] as T;
const chance = (p: number) => Math.random() < p;
const espera = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

interface Registro {
  ok: boolean;
  texto: string;
}

/** Um item avulso sorteado do cardápio: tamanho, às vezes meio a meio, borda e observação. */
function sortearItem(cardapio: VisaoDoCardapio): ItemParaAdicionar | undefined {
  const itens = cardapio.categorias.flatMap((c) => c.itens).filter((i) => i.disponivel);
  const pizzas = itens.filter((i) => tamanhosDe(i).length > 0);
  const simples = itens.filter((i) => tamanhosDe(i).length === 0 && !i.admiteMeioAMeio);
  const lista = pizzas.length > 0 && (simples.length === 0 || chance(0.75)) ? pizzas : simples;
  if (lista.length === 0) return undefined;
  const item = sortear(lista);
  const idsOpcoes: string[] = [];
  const tamanho = tamanhosDe(item).length > 0 ? sortear(tamanhosDe(item)) : undefined;
  if (tamanho) idsOpcoes.push(tamanho.id);
  const bordas = item.opcoes.filter((o) => o.tipo === 'Borda');
  if (bordas.length > 0 && chance(0.3)) idsOpcoes.push(sortear(bordas).id);
  const sabores = pizzas.filter(
    (p) => p.id !== item.id && p.admiteMeioAMeio && tamanhosDe(p).some((t) => t.nome === tamanho?.nome),
  );
  const segundo = item.admiteMeioAMeio && sabores.length > 0 && chance(0.3) ? sortear(sabores) : undefined;
  return {
    idItem: item.id,
    idsOpcoes,
    quantidade: chance(0.2) ? 2 : 1,
    ...(segundo ? { idSegundoSabor: segundo.id } : {}),
    ...(chance(0.25) ? { observacao: sortear(OBSERVACOES) } : {}),
  };
}

/** Uma linha de opções do gerador (um botão ligado por vez). */
function Chips<T extends string | number>({
  valores,
  valor,
  nome,
  aoEscolher,
  rotulo,
  desligado,
}: {
  valores: readonly T[];
  valor: T;
  nome: (v: T) => string;
  aoEscolher: (v: T) => void;
  rotulo: string;
  desligado: boolean;
}) {
  return (
    <div className="promo-form__grupo">
      <span className="rotulo">{rotulo}</span>
      <div className="promo-form__marcas" role="group" aria-label={rotulo}>
        {valores.map((v) => (
          <button
            key={String(v)}
            type="button"
            className="painel__marca-etiqueta legenda"
            aria-pressed={v === valor}
            disabled={desligado}
            onClick={() => aoEscolher(v)}
          >
            {nome(v)}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Aba Testes do painel (só no ambiente local): cria pedidos pelo mesmo caminho da loja
 * (carrinho, entrega, canal, pagamento e confirmação) para ver a cozinha trabalhar.
 */
export function PainelTestes() {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [cardapio, setCardapio] = useState<VisaoDoCardapio>();
  const [loja, setLoja] = useState<VisaoDaLoja>();
  const [fases, setFases] = useState<FaseDaCozinha[]>([]);
  const [quantidade, setQuantidade] = useState(3);
  const [tipo, setTipo] = useState<Tipo | typeof MISTURAR>(MISTURAR);
  const [pagamento, setPagamento] = useState<Pagamento | typeof MISTURAR>(MISTURAR);
  const [canal, setCanal] = useState<CanalDoPedido | typeof MISTURAR>(MISTURAR);
  const [ritmo, setRitmo] = useState(0);
  const [rodando, setRodando] = useState(false);
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>();
  const parar = useRef(false);

  useEffect(() => {
    void Promise.all([api.loja(), api.cardapio(), api.funcionamento(), api.filaDaCozinha()])
      .then(([l, c, f, fila]) => {
        setNomeDaLoja(l.nome);
        setCardapio(c);
        setLoja(f);
        setFases(fila.fases);
        document.title = `Testes · ${l.nome} · Comanda`;
      })
      .catch((e: unknown) => setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível carregar.', erro: true }));
  }, []);

  async function criarUm(c: VisaoDoCardapio, l: VisaoDaLoja, n: number): Promise<Registro> {
    const tipoDoPedido: Tipo = tipo === MISTURAR ? sortear(['Entrega', 'Retirada'] as const) : tipo;
    const formaDoTeste: Pagamento = pagamento === MISTURAR ? sortear(['Dinheiro', 'PixPago', 'PixAguardando'] as const) : pagamento;
    const canalDoPedido: CanalDoPedido = canal === MISTURAR ? sortear(CANAIS) : canal;
    const { id } = await api.iniciarPedido();

    // De 1 a 3 linhas; às vezes um combo, quando há combo valendo.
    const linhas = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < linhas; i++) {
      const combo = c.combos.length > 0 && chance(0.2) ? sortear(c.combos) : undefined;
      if (combo) {
        await api.adicionarCombo(id, {
          idCombo: combo.id,
          quantidade: 1,
          escolhas: combo.grupos.flatMap((g) =>
            Array.from({ length: g.quantidade }, () => ({ idGrupo: g.id, idItem: sortear(g.opcoes).idItem, idsOpcoes: [] })),
          ),
        });
        continue;
      }
      const item = sortearItem(c);
      if (item) await api.adicionarItem(id, item);
    }

    const zona = l.zonas.length > 0 ? sortear(l.zonas) : undefined;
    const entrega = tipoDoPedido === 'Entrega' && zona;
    const dados: DadosDaEntrega = {
      tipo: entrega ? 'Entrega' : 'Retirada',
      nome: `Teste ${sortear(NOMES)} ${n}`,
      telefone: `(31) 9${String(Math.floor(10_000_000 + Math.random() * 89_999_999))}`,
      ...(entrega ? { endereco: { logradouro: sortear(RUAS), numero: String(10 + Math.floor(Math.random() * 990)), bairro: zona.nome } } : {}),
    };
    const comEntrega = await api.definirEntrega(id, dados);
    if (canalDoPedido !== 'Site') await api.definirCanal(id, canalDoPedido);
    const forma = formaDoTeste === 'Dinheiro' ? 'Dinheiro' : 'Pix';
    // No dinheiro, às vezes o cliente pede troco para a próxima nota de 50.
    const total = comEntrega.totalCentavos;
    const troco = forma === 'Dinheiro' && chance(0.4) ? Math.ceil((total + 1) / 5000) * 5000 : undefined;
    await api.definirPagamento(id, forma, troco);
    const confirmado = await api.confirmar(id);

    let aviso = '';
    if (formaDoTeste === 'PixPago') {
      if (confirmado.cobranca?.simulada) await api.simularPix(confirmado.cobranca.idPagamento);
      else aviso = ' · Pix real: espera o pagamento';
    }
    const itens = confirmado.linhas.map((x) => `${x.quantidade}× ${x.nome}`).join(', ');
    const pagamentoTexto =
      formaDoTeste === 'Dinheiro' ? `Dinheiro${troco ? ` (troco p/ ${emReais(troco)})` : ''}` : formaDoTeste === 'PixPago' ? 'Pix pago' : 'Pix esperando';
    return {
      ok: true,
      texto: `Pedido nº ${confirmado.numero} · ${dados.tipo} · ${pagamentoTexto} · ${canalDoPedido} · ${emReais(confirmado.totalCentavos)} · ${itens}${aviso}`,
    };
  }

  async function gerar() {
    if (!cardapio || !loja) return;
    setRodando(true);
    parar.current = false;
    setMensagem(undefined);
    for (let n = 1; n <= quantidade && !parar.current; n++) {
      try {
        const registro = await criarUm(cardapio, loja, n);
        setRegistros((atual) => [registro, ...atual]);
      } catch (e) {
        setRegistros((atual) => [{ ok: false, texto: e instanceof ErroDaApi ? e.message : 'Falhou ao criar o pedido.' }, ...atual]);
      }
      if (ritmo > 0 && n < quantidade && !parar.current) await espera(ritmo);
    }
    setRodando(false);
  }

  async function esvaziar() {
    if (!window.confirm('Tirar todos os pedidos das telas da cozinha? O status dos pedidos não muda.')) return;
    try {
      const { removidos } = await api.esvaziarCozinha();
      setMensagem({ texto: removidos ? `${removidos} pedidos saíram das telas da cozinha.` : 'A cozinha já estava vazia.', erro: false });
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível esvaziar.', erro: true });
    }
  }

  /** Começar do zero: tira tudo da cozinha e encerra os pedidos em andamento (somem da fila do painel). */
  async function limparTudo() {
    if (!window.confirm('Encerrar todos os pedidos em andamento e esvaziar a cozinha? Eles ficam como cancelados.')) return;
    try {
      const [{ encerrados }, { removidos }] = await Promise.all([api.encerrarPedidosDeTeste(), api.esvaziarCozinha()]);
      setMensagem({ texto: `${encerrados} pedidos encerrados e ${removidos} tirados das telas da cozinha.`, erro: false });
    } catch (e) {
      setMensagem({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível limpar.', erro: true });
    }
  }

  return (
    <div className="painel">
      <BarraDoPainel ativa="testes" nomeDaLoja={nomeDaLoja} />
      <main className="painel__conteudo">
        <div className="painel__titulo">
          <h1 className="titulo-tela">Testes</h1>
        </div>
        <p className="painel__mensagem corpo" role="status" aria-live="polite" data-erro={mensagem?.erro || undefined}>
          {mensagem?.texto ?? ' '}
        </p>

        <div className="cozinha-config">
          <section className="promo-form" aria-labelledby="gerar-titulo">
            <h2 id="gerar-titulo" className="titulo-3">
              Gerar pedidos de teste
            </h2>
            <p className="corpo texto-suave">
              Só no ambiente local. Os pedidos passam pelo mesmo caminho da loja (carrinho, entrega, pagamento e confirmação), com itens sorteados
              do cardápio, e entram na cozinha. Abra as telas da cozinha ao lado para ver chegando.
            </p>
            <Chips desligado={rodando} rotulo="Quantos pedidos" valores={QUANTIDADES} valor={quantidade} nome={(v) => String(v)} aoEscolher={setQuantidade} />
            <Chips desligado={rodando} rotulo="Entrega ou retirada" valores={TIPOS} valor={tipo} nome={(v) => v} aoEscolher={setTipo} />
            <Chips desligado={rodando}
              rotulo="Pagamento"
              valores={PAGAMENTOS.map((p) => p.id)}
              valor={pagamento}
              nome={(v) => PAGAMENTOS.find((p) => p.id === v)?.nome ?? v}
              aoEscolher={setPagamento}
            />
            <Chips desligado={rodando} rotulo="Canal de origem" valores={[MISTURAR, ...CANAIS] as const} valor={canal} nome={(v) => v} aoEscolher={setCanal} />
            <Chips desligado={rodando}
              rotulo="Ritmo"
              valores={RITMOS.map((r) => r.ms)}
              valor={ritmo}
              nome={(v) => RITMOS.find((r) => r.ms === v)?.nome ?? String(v)}
              aoEscolher={setRitmo}
            />
            <div className="promo-form__acoes">
              <P.Botao type="button" disabled={rodando || !cardapio} onClick={() => void gerar()}>
                {rodando ? 'Criando…' : `Criar ${quantidade} ${quantidade === 1 ? 'pedido' : 'pedidos'}`}
              </P.Botao>
              {rodando && ritmo > 0 ? (
                <P.Botao type="button" variante="fantasma" onClick={() => (parar.current = true)}>
                  Parar
                </P.Botao>
              ) : null}
            </div>
            {registros.length > 0 ? (
              <ol className="testes-registro">
                {registros.map((r, i) => (
                  <li key={registros.length - i} className="corpo" data-erro={!r.ok || undefined}>
                    {r.ok ? '✓' : '✗'} {r.texto}
                  </li>
                ))}
              </ol>
            ) : null}
          </section>

          <section className="promo-form" aria-labelledby="cozinha-titulo">
            <h2 id="cozinha-titulo" className="titulo-3">
              Cozinha
            </h2>
            <ul className="cozinha-telas">
              {fases.map((f) => (
                <li key={f.id}>
                  <a className="cozinha-telas__link corpo" href={`/cozinha?estacao=${f.id}`} target="_blank" rel="noreferrer">
                    Tela de {f.nome}
                  </a>
                </li>
              ))}
              <li>
                <a className="cozinha-telas__link corpo" href="/cozinha?estacao=geral" target="_blank" rel="noreferrer">
                  Visão geral
                </a>
              </li>
              <li>
                <a className="cozinha-telas__link corpo" href="/" target="_blank" rel="noreferrer">
                  Loja do cliente
                </a>
              </li>
            </ul>
            <div className="promo-form__acoes">
              <P.Botao type="button" variante="secundario" onClick={() => void esvaziar()}>
                Esvaziar a cozinha
              </P.Botao>
              <P.Botao type="button" variante="secundario" onClick={() => void limparTudo()}>
                Encerrar pedidos de teste
              </P.Botao>
            </div>
            <p className="legenda texto-suave">
              "Esvaziar a cozinha" tira os pedidos das telas da cozinha sem mudar o status deles. "Encerrar pedidos de teste" também encerra, como
              cancelados, todos os pedidos em andamento, e eles somem da fila do painel: é o jeito de começar do zero.
            </p>
            <p className="legenda texto-suave">
              <a href="/painel/fila">Fila do balcão</a> · onde marcar a retirada dos pedidos prontos.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
