import { useEffect, useRef, useState } from 'react';
import { type Entregador, type EnvioAoEntregador, ErroDaApi, type EscolhaDoEntregador, api } from '../api';
import { telefone as telefoneFormatado } from '../regras/formatos';

/** Um pedido pronto de entrega que pode ir nesta saída. */
export interface CandidatoAoEnvio {
  idPedido: string;
  numero: number;
  /** "Ana · Centro" no painel; os itens na cozinha. */
  detalhe: string;
}

const NOVO = 'novo';

/**
 * PN-04 · Enviar ao entregador (UC17 linha 1, RF-75, decisões de 25/11/2026). Serve à fila
 * do balcão e à estação que envia na cozinha. O operador marca os pedidos da saída, toca no
 * entregador guardado (ou digita um novo) e o WhatsApp da loja abre com a mensagem pronta:
 * endereço, itens, o que cobrar e o link de cada pedido. Lá, é só tocar em enviar.
 */
export function EnviarAoEntregador({
  candidatos,
  marcados: iniciais,
  naCozinha = false,
  aoFechar,
  aoEnviar,
}: {
  candidatos: CandidatoAoEnvio[];
  marcados: string[];
  naCozinha?: boolean;
  aoFechar: () => void;
  aoEnviar: (envio: EnvioAoEntregador) => void;
}) {
  const P = window.ComandaPainel;
  const caixa = useRef<HTMLDialogElement>(null);
  const [marcados, setMarcados] = useState(() => new Set(iniciais));
  const [entregadores, setEntregadores] = useState<Entregador[]>();
  const [escolhido, setEscolhido] = useState<string>();
  const [nome, setNome] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [editando, setEditando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();
  /** O navegador bloqueou a janela: o link fica num botão para o operador tocar. */
  const [linkPendente, setLinkPendente] = useState<string>();

  useEffect(() => {
    caixa.current?.showModal();
    void api
      .entregadores()
      .then((lista) => {
        setEntregadores(lista);
        setEscolhido(lista[0]?.id ?? NOVO);
      })
      .catch(() => {
        setEntregadores([]);
        setEscolhido(NOVO);
      });
  }, []);

  const quantos = marcados.size;
  const novo = escolhido === NOVO;
  const pronto = quantos > 0 && (novo ? nome.trim() !== '' && whatsapp.replace(/\D/g, '').length >= 10 : Boolean(escolhido));

  function alternar(id: string) {
    setMarcados((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(id)) proximo.delete(id);
      else proximo.add(id);
      return proximo;
    });
  }

  async function enviar() {
    if (!pronto || !escolhido) return;
    // A janela abre já no toque (o navegador só deixa abrir assim); o endereço vem depois.
    const janela = window.open('about:blank', '_blank');
    setEnviando(true);
    setErro(undefined);
    try {
      const entregador: EscolhaDoEntregador = novo ? { nome, telefone: whatsapp } : { id: escolhido };
      const envio = await api.enviarAoEntregador(
        candidatos.filter((c) => marcados.has(c.idPedido)).map((c) => c.idPedido),
        entregador,
      );
      aoEnviar(envio);
      if (janela) {
        janela.location.href = envio.linkDoWhatsApp;
        caixa.current?.close();
      } else {
        setLinkPendente(envio.linkDoWhatsApp);
      }
    } catch (e) {
      janela?.close();
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível enviar.');
    } finally {
      setEnviando(false);
    }
  }

  async function salvarEntregador(e: Entregador, nomeNovo: string, telefoneNovo: string) {
    try {
      const salvo = await api.atualizarEntregador(e.id, nomeNovo, telefoneNovo);
      setEntregadores((lista) => lista?.map((x) => (x.id === salvo.id ? salvo : x)));
      setErro(undefined);
    } catch (err) {
      setErro(err instanceof ErroDaApi ? err.message : 'Não foi possível salvar.');
    }
  }

  async function tirarDaLista(e: Entregador) {
    try {
      await api.tirarEntregadorDaLista(e.id);
      setEntregadores((lista) => lista?.filter((x) => x.id !== e.id));
      if (escolhido === e.id) setEscolhido(NOVO);
    } catch (err) {
      setErro(err instanceof ErroDaApi ? err.message : 'Não foi possível tirar da lista.');
    }
  }

  return (
    <dialog ref={caixa} className="envio" data-cozinha={naCozinha || undefined} aria-labelledby="envio-titulo" onClose={aoFechar}>
      <div className="envio__cab">
        <h2 id="envio-titulo" className="titulo-3">
          Enviar ao entregador
        </h2>
        <button type="button" className="envio__fechar" aria-label="Fechar" onClick={() => caixa.current?.close()}>
          ×
        </button>
      </div>

      {linkPendente ? (
        <div className="envio__grupo">
          <p className="corpo">A mensagem está pronta. Toque para abrir o WhatsApp da loja e enviar.</p>
          <a className="envio__abrir" href={linkPendente} target="_blank" rel="noreferrer" onClick={() => caixa.current?.close()}>
            Abrir o WhatsApp
          </a>
        </div>
      ) : (
        <>
          <fieldset className="envio__grupo">
            <legend className="rotulo">Pedidos desta saída</legend>
            {candidatos.length === 0 ? <p className="corpo texto-suave">Nenhum pedido de entrega pronto.</p> : null}
            <ul className="envio__pedidos">
              {candidatos.map((c) => (
                <li key={c.idPedido}>
                  <label className="envio__pedido">
                    <input type="checkbox" data-pedido={c.idPedido} checked={marcados.has(c.idPedido)} onChange={() => alternar(c.idPedido)} />
                    <span className="numero-pedido">#{c.numero}</span>
                    <span className="corpo">{c.detalhe}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>

          <fieldset className="envio__grupo">
            <legend className="rotulo">Entregador</legend>
            {!entregadores ? (
              <p className="corpo texto-suave">Carregando…</p>
            ) : (
              <div className="envio__entregadores" role="group" aria-label="Escolha o entregador">
                {entregadores.map((e) => (
                  <button key={e.id} type="button" className="envio__entregador" aria-pressed={escolhido === e.id} onClick={() => setEscolhido(e.id)}>
                    <span className="corpo">{e.nome}</span>
                    <span className="legenda texto-suave">{telefoneFormatado(e.telefone)}</span>
                  </button>
                ))}
                <button type="button" className="envio__entregador" aria-pressed={novo} onClick={() => setEscolhido(NOVO)}>
                  <span className="corpo">+ Novo</span>
                  <span className="legenda texto-suave">Nome e WhatsApp</span>
                </button>
              </div>
            )}
            {novo ? (
              <div className="promo-form__linha">
                <label className="promo-form__campo combo-form__nome">
                  <span className="legenda">Nome</span>
                  <input className="painel__campo corpo" value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} />
                </label>
                <label className="promo-form__campo promo-form__campo--curto">
                  <span className="legenda">WhatsApp</span>
                  <input
                    className="painel__campo corpo"
                    type="tel"
                    inputMode="tel"
                    placeholder="(31) 90000-0000"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                  />
                </label>
              </div>
            ) : null}
            {entregadores && entregadores.length > 0 ? (
              <button type="button" className="painel__link legenda envio__editar" aria-expanded={editando} onClick={() => setEditando(!editando)}>
                {editando ? 'Fechar a lista' : 'Trocar número ou tirar da lista'}
              </button>
            ) : null}
            {editando ? (
              <ul className="envio__lista">
                {entregadores?.map((e) => (
                  <EdicaoDoEntregador key={e.id} entregador={e} aoSalvar={salvarEntregador} aoTirar={tirarDaLista} />
                ))}
              </ul>
            ) : null}
          </fieldset>

          <p className="legenda texto-suave">
            O WhatsApp da loja abre com a mensagem pronta: endereço, itens, o que cobrar e o link de cada pedido. Lá, é só tocar em enviar.
          </p>
          {erro ? (
            <p className="corpo envio__erro" role="alert">
              {erro}
            </p>
          ) : null}
          <P.Botao type="button" icone="moto" tamanho={naCozinha ? 'cozinha' : 'padrao'} bloco disabled={!pronto || enviando} onClick={() => void enviar()}>
            {enviando ? 'Enviando…' : `Enviar pelo WhatsApp · ${quantos} ${quantos === 1 ? 'pedido' : 'pedidos'}`}
          </P.Botao>
        </>
      )}
    </dialog>
  );
}

function EdicaoDoEntregador({
  entregador,
  aoSalvar,
  aoTirar,
}: {
  entregador: Entregador;
  aoSalvar: (e: Entregador, nome: string, telefone: string) => Promise<void>;
  aoTirar: (e: Entregador) => Promise<void>;
}) {
  const [nome, setNome] = useState(entregador.nome);
  const [whatsapp, setWhatsapp] = useState(telefoneFormatado(entregador.telefone));
  return (
    <li className="envio__edicao">
      <input className="painel__campo corpo" aria-label={`Nome de ${entregador.nome}`} value={nome} onChange={(e) => setNome(e.target.value)} />
      <input
        className="painel__campo corpo"
        aria-label={`WhatsApp de ${entregador.nome}`}
        type="tel"
        value={whatsapp}
        onChange={(e) => setWhatsapp(e.target.value)}
      />
      <button type="button" className="painel__link legenda" onClick={() => void aoSalvar(entregador, nome, whatsapp)}>
        Salvar
      </button>
      <button type="button" className="painel__link legenda" onClick={() => void aoTirar(entregador)}>
        Tirar da lista
      </button>
    </li>
  );
}
