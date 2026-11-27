import { useEffect, useState } from 'react';
import {
  type DadosDaEntrega,
  ErroDaApi,
  type FormaDePagamento,
  type PontoNoMapa,
  type TipoDePedido,
  type VisaoDaLoja,
  type VisaoDoPedido,
  api,
  reais,
} from '../api';
import { totaisDaSacola } from '../regras/lancamento';
import { textoDoTempo } from '../regras/loja';
import { type EnderecoDoPonto, pontoAindaVale } from '../regras/ponto';
import { CampoDoPonto } from './CampoDoPonto';

const FORA_DA_LISTA = '__fora__';
const CHAVE_CONTATO = 'comanda:contato';

interface Contato {
  nome: string;
  telefone: string;
  logradouro: string;
  numero: string;
  complemento: string;
  referencia: string;
  bairro: string;
  /** Ponto de entrega (RF-78) e o endereço para o qual foi marcado. */
  ponto?: PontoNoMapa;
  pontoPara?: EnderecoDoPonto;
}
type CampoDeTexto = Exclude<keyof Contato, 'ponto' | 'pontoPara'>;

/**
 * O cliente não redigita o contato no próximo pedido. Fica só neste aparelho: antes do login,
 * o servidor nunca devolve endereço ou ponto a quem só digitou um telefone (RF-79, regra 7).
 */
function contatoGuardado(): Contato {
  const vazio = { nome: '', telefone: '', logradouro: '', numero: '', complemento: '', referencia: '', bairro: '' };
  try {
    return { ...vazio, ...(JSON.parse(localStorage.getItem(CHAVE_CONTATO) ?? '{}') as Partial<Contato>) };
  } catch {
    return vazio;
  }
}

/** "R$ 100" ou "100,50" → centavos; vazio = sem troco. */
function lerReais(texto: string): number | undefined | 'invalido' {
  const limpo = texto.replace(/[R$\s.]/g, '').replace(',', '.');
  if (!limpo) return undefined;
  const valor = Number(limpo);
  return Number.isFinite(valor) && valor > 0 ? Math.round(valor * 100) : 'invalido';
}

interface Props {
  pedido: VisaoDoPedido;
  funcionamento: VisaoDaLoja;
  onRemover: (idLinha: string) => Promise<void>;
  onVoltar: () => void;
  onConfirmado: (pedido: VisaoDoPedido) => void;
}

/** LJ-03 · Finalizar pedido (UC01, linhas 7–14). */
export function Sacola({ pedido, funcionamento, onRemover, onVoltar, onConfirmado }: Props) {
  const C = window.Comanda;
  const [tipo, setTipo] = useState<TipoDePedido>(pedido.tipo ?? 'Entrega');
  const [contato, setContato] = useState<Contato>(contatoGuardado);
  // RF-79, regra 6: "Entregar no mesmo lugar?" quando há endereço guardado neste aparelho.
  const [perguntarMesmoLugar, setPerguntarMesmoLugar] = useState(() => contatoGuardado().logradouro.trim() !== '');
  const [forma, setForma] = useState<FormaDePagamento | undefined>(pedido.forma);
  const [troco, setTroco] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();

  useEffect(() => {
    document.title = 'Sua sacola';
  }, []);

  const mudar = (campo: CampoDeTexto) => (e: { target: { value: string } }) => {
    setContato((c) => ({ ...c, [campo]: e.target.value }));
    setErro(undefined);
  };

  // O ponto vale para o endereço em que foi marcado; mudou a rua, o número ou o bairro, marca de novo.
  const pontoValido = contato.ponto && contato.pontoPara && pontoAindaVale(contato.pontoPara, contato) ? contato.ponto : undefined;
  const pontoPerdido = contato.ponto !== undefined && !pontoValido;
  const marcarPonto = (ponto: PontoNoMapa | undefined) =>
    setContato((c) => {
      const { ponto: _antigo, pontoPara: _para, ...resto } = c;
      return ponto ? { ...resto, ponto, pontoPara: { logradouro: c.logradouro, numero: c.numero, bairro: c.bairro } } : resto;
    });

  const zona = funcionamento.zonas.find((z) => z.nome === contato.bairro);
  const foraDaArea = tipo === 'Entrega' && contato.bairro === FORA_DA_LISTA;
  const taxaDaZona = tipo === 'Entrega' ? (zona?.taxaCentavos ?? 0) : 0;
  // Entrega grátis (RF-82) sobre os itens já com os descontos, como no servidor (regras/lancamento.ts).
  const {
    ganhouFrete,
    faltaParaFreteCentavos: faltaParaFrete,
    taxaCentavos: taxa,
    totalCentavos: total,
    economiaCentavos: economia,
  } = totaisDaSacola(pedido, tipo, zona?.taxaCentavos ?? 0);
  const faltaMinimo = tipo === 'Entrega' ? Math.max(0, funcionamento.pedidoMinimoCentavos - pedido.valorDosItensCentavos) : 0;
  const trocoLido = forma === 'Dinheiro' ? lerReais(troco) : undefined;
  const trocoInvalido = trocoLido === 'invalido' || (typeof trocoLido === 'number' && trocoLido < total);
  const vazia = pedido.linhas.length === 0;

  const pendencias: string[] = [];
  if (!contato.nome.trim()) pendencias.push('seu nome');
  if (contato.telefone.replace(/\D/g, '').length < 10) pendencias.push('seu telefone com DDD');
  if (tipo === 'Entrega' && (!contato.logradouro.trim() || !contato.numero.trim())) pendencias.push('a rua e o número');
  if (tipo === 'Entrega' && !zona) pendencias.push('o bairro');
  if (!forma) pendencias.push('a forma de pagamento');

  const aviso = !funcionamento.aberta
    ? `A loja está fechada agora${funcionamento.situacao ? ` (${funcionamento.situacao.replace(/^Fechada · /, '')})` : ''}.`
    : foraDaArea
      ? 'A loja ainda não entrega no seu bairro. Que tal retirar no balcão?'
      : faltaMinimo > 0
        ? `Faltam ${reais(faltaMinimo)} para o pedido mínimo de entrega (${reais(funcionamento.pedidoMinimoCentavos)}).`
        : trocoInvalido
          ? `O troco deve ser para pelo menos ${reais(total)}.`
          : undefined;
  const podeConfirmar = !vazia && !aviso && pendencias.length === 0 && !enviando;

  async function confirmar() {
    if (!forma) return;
    setEnviando(true);
    setErro(undefined);
    try {
      const dados: DadosDaEntrega = { tipo, nome: contato.nome, telefone: contato.telefone };
      if (tipo === 'Entrega') {
        dados.endereco = {
          logradouro: contato.logradouro,
          numero: contato.numero,
          bairro: contato.bairro,
          ...(contato.complemento.trim() ? { complemento: contato.complemento } : {}),
          ...(contato.referencia.trim() ? { referencia: contato.referencia } : {}),
        };
        if (pontoValido) dados.ponto = pontoValido;
      }
      await api.definirEntrega(pedido.id, dados);
      await api.definirPagamento(pedido.id, forma, typeof trocoLido === 'number' ? trocoLido : undefined);
      const confirmado = await api.confirmar(pedido.id);
      try {
        const { ponto: _ponto, pontoPara: _para, ...semPonto } = contato;
        localStorage.setItem(CHAVE_CONTATO, JSON.stringify(pontoValido ? contato : semPonto));
      } catch {
        // sem armazenamento local: o cliente só digita de novo no próximo pedido
      }
      onConfirmado(confirmado);
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível confirmar. Tente de novo.');
      setEnviando(false);
    }
  }

  return (
    <div className="loja sacola">
      <header className="sacola__cab">
        <C.Botao variante="fantasma" onClick={onVoltar}>
          ‹ Cardápio
        </C.Botao>
        <h1 className="titulo-2 sacola__titulo">Sua sacola</h1>
      </header>

      <main className="sacola__conteudo">
        <section aria-labelledby="sacola-itens">
          <h2 id="sacola-itens" className="titulo-3">
            Itens
          </h2>
          {vazia ? (
            <p className="corpo texto-suave">A sacola está vazia.</p>
          ) : (
            <ul className="sacola__itens">
              {pedido.linhas.map((l) => (
                <li key={l.id} className="sacola__item">
                  <div className="sacola__item-texto">
                    <span className="nome-item">
                      {l.quantidade}× {l.nome}
                    </span>
                    {l.opcoes.length ? <span className="legenda texto-suave">{l.opcoes.join(' · ')}</span> : null}
                    {l.componentes?.map((c, i) => (
                      <span key={i} className="legenda texto-suave">
                        {c}
                      </span>
                    ))}
                    {l.observacao ? <span className="legenda texto-suave">Obs.: {l.observacao}</span> : null}
                    {l.promocoes?.length ? <span className="legenda sacola__promocao">{l.promocoes.join(' · ')}</span> : null}
                  </div>
                  <div className="sacola__item-acoes">
                    {l.precoSemPromocaoCentavos ? (
                      <s className="legenda texto-suave">{reais(l.precoSemPromocaoCentavos * l.quantidade)}</s>
                    ) : null}
                    <span className="preco">{reais(l.subtotalCentavos)}</span>
                    <C.Botao variante="fantasma" aria-label={`Remover ${l.nome}`} onClick={() => void onRemover(l.id)}>
                      Remover
                    </C.Botao>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <C.GrupoOpcoes
          titulo="Como você quer receber?"
          obrigatorio
          opcoes={[
            { id: 'Entrega', nome: 'Entrega', detalhe: zona ? `Taxa ${reais(zona.taxaCentavos)}` : 'Taxa pelo bairro' },
            { id: 'Retirada', nome: 'Retirar no balcão', detalhe: 'Sem taxa' },
          ]}
          selecionada={tipo}
          onSelecionar={(id) => setTipo(id as TipoDePedido)}
        />

        <fieldset className="sacola__grupo">
          <legend className="titulo-3">Seus dados</legend>
          <label className="campo">
            <span className="rotulo">Nome</span>
            <input className="campo__entrada corpo" autoComplete="name" value={contato.nome} onChange={mudar('nome')} />
          </label>
          <label className="campo">
            <span className="rotulo">Telefone (WhatsApp)</span>
            <input
              className="campo__entrada corpo"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="(00) 90000-0000"
              value={contato.telefone}
              onChange={mudar('telefone')}
            />
          </label>
        </fieldset>

        {tipo === 'Entrega' ? (
          <fieldset className="sacola__grupo">
            <legend className="titulo-3">Endereço de entrega</legend>
            {perguntarMesmoLugar ? (
              <div className="ponto__mesmo-lugar" role="group" aria-label="Entregar no mesmo lugar?">
                <p className="corpo">
                  Entregar no mesmo lugar? {contato.logradouro}, {contato.numero}
                  {contato.bairro && contato.bairro !== FORA_DA_LISTA ? ` · ${contato.bairro}` : ''}
                  {pontoValido ? ' · com a localização marcada' : ''}
                </p>
                <span className="ponto__acoes">
                  <C.Botao variante="secundario" onClick={() => setPerguntarMesmoLugar(false)}>
                    Sim, mesmo lugar
                  </C.Botao>
                  <C.Botao
                    variante="fantasma"
                    onClick={() => {
                      const { ponto: _ponto, pontoPara: _para, ...resto } = contato;
                      setContato({ ...resto, logradouro: '', numero: '', complemento: '', referencia: '', bairro: '' });
                      setPerguntarMesmoLugar(false);
                    }}
                  >
                    Outro endereço
                  </C.Botao>
                </span>
              </div>
            ) : null}
            <label className="campo">
              <span className="rotulo">Bairro</span>
              <select className="campo__entrada corpo" value={contato.bairro} onChange={mudar('bairro')}>
                <option value="">Escolha o bairro</option>
                {funcionamento.zonas.map((z) => (
                  <option key={z.nome} value={z.nome}>
                    {z.nome} · {reais(z.taxaCentavos)}
                  </option>
                ))}
                <option value={FORA_DA_LISTA}>Meu bairro não está na lista</option>
              </select>
            </label>
            <div className="campo__linha">
              <label className="campo campo--largo">
                <span className="rotulo">Rua</span>
                <input className="campo__entrada corpo" autoComplete="address-line1" value={contato.logradouro} onChange={mudar('logradouro')} />
              </label>
              <label className="campo campo--estreito">
                <span className="rotulo">Número</span>
                <input className="campo__entrada corpo" inputMode="numeric" value={contato.numero} onChange={mudar('numero')} />
              </label>
            </div>
            <label className="campo">
              <span className="rotulo">Complemento (opcional)</span>
              <input className="campo__entrada corpo" placeholder="Ex.: ap. 32, bloco B" value={contato.complemento} onChange={mudar('complemento')} />
            </label>
            <label className="campo">
              <span className="rotulo">Ponto de referência (opcional)</span>
              <input className="campo__entrada corpo" placeholder="Ex.: portão azul" value={contato.referencia} onChange={mudar('referencia')} />
            </label>
            <div className="campo">
              <span className="rotulo">Localização para o entregador (opcional)</span>
              <span className="legenda texto-suave">Ajuda o entregador a chegar certo. O endereço continua valendo.</span>
              {pontoPerdido ? <span className="legenda ponto__aviso">O endereço mudou: marque a localização de novo.</span> : null}
              <CampoDoPonto ponto={pontoValido} aoMudar={marcarPonto} />
            </div>
          </fieldset>
        ) : null}

        <C.GrupoOpcoes
          titulo="Pagamento"
          obrigatorio
          opcoes={[
            { id: 'Pix', nome: 'Pix', detalhe: 'Pague agora pelo app do banco' },
            { id: 'Dinheiro', nome: 'Dinheiro', detalhe: tipo === 'Entrega' ? 'Pague ao entregador' : 'Pague no balcão' },
          ]}
          selecionada={forma ?? null}
          onSelecionar={(id) => setForma(id as FormaDePagamento)}
        />
        {forma === 'Dinheiro' ? (
          <label className="campo">
            <span className="rotulo">Troco para quanto? (deixe vazio se não precisar)</span>
            <input
              className="campo__entrada corpo"
              inputMode="decimal"
              placeholder="Ex.: 100"
              value={troco}
              aria-invalid={trocoInvalido}
              onChange={(e) => setTroco(e.target.value)}
            />
          </label>
        ) : null}

        <section className="sacola__resumo" aria-labelledby="sacola-resumo">
          <h2 id="sacola-resumo" className="titulo-3">
            Resumo
          </h2>
          <dl>
            <div>
              <dt className="corpo">Subtotal</dt>
              <dd className="preco">{reais(pedido.subtotalCentavos)}</dd>
            </div>
            {pedido.descontos.map((d) => (
              <div key={d.nome} className="sacola__desconto">
                <dt className="corpo">{d.nome}</dt>
                <dd className="preco">−{reais(d.valorCentavos)}</dd>
              </div>
            ))}
            <div>
              <dt className="corpo">Entrega</dt>
              <dd className="preco">
                {tipo === 'Retirada' ? (
                  'Grátis'
                ) : !zona ? (
                  '—'
                ) : ganhouFrete ? (
                  <>
                    <s className="legenda texto-suave">{reais(taxaDaZona)}</s> Grátis
                  </>
                ) : (
                  reais(taxa)
                )}
              </dd>
            </div>
            <div className="sacola__total">
              <dt className="nome-item">Total</dt>
              <dd className="preco">{reais(total)}</dd>
            </div>
          </dl>
          {economia > 0 ? <p className="legenda sacola__economia">Você economizou {reais(economia)} com as promoções.</p> : null}
          {faltaParaFrete > 0 ? (
            <p className="legenda texto-suave">Faltam {reais(faltaParaFrete)} para a entrega grátis.</p>
          ) : null}
          <p className="legenda texto-suave">
            {/* RF-22: com o bairro escolhido, o preparo mais o tempo até lá (UC10). */}
            {textoDoTempo(tipo, funcionamento.tempoEstimadoMin + (tipo === 'Entrega' ? (zona?.tempoMin ?? 0) : 0), tipo === 'Entrega' && (zona?.tempoMin ?? 0) > 0)}
          </p>
        </section>

        {aviso || erro ? (
          <p className="sacola__aviso" role="alert">
            {erro ?? aviso}
          </p>
        ) : pendencias.length > 0 && !vazia ? (
          <p className="legenda texto-suave">Falta informar {pendencias.join(', ')}.</p>
        ) : null}
      </main>

      <footer className="sacola__rodape">
        <C.Botao bloco disabled={!podeConfirmar} onClick={() => void confirmar()}>
          {enviando ? 'Confirmando…' : `Confirmar pedido · ${reais(total)}`}
        </C.Botao>
      </footer>
    </div>
  );
}
