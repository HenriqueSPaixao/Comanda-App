import { useEffect, useState } from 'react';
import { ErroDaApi, type VisaoDaEntrega, api } from '../api';
import { baixaDoEntregador, valorSugerido } from '../regras/entrega';
import { telefone } from '../regras/formatos';

const MOTIVOS = ['Cliente ausente', 'Endereço não encontrado', 'Cliente recusou'];

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const emReais = (centavos: number) => moeda.format(centavos / 100);

/**
 * EN-01 · Entrega pelo link (UC17 linhas 6 a 12, RF-76). Abre no celular do entregador, sem
 * login nem instalação: o link é a credencial e expira quando a entrega fecha. Botões
 * grandes, uma ação por vez: "Saí para entrega", depois "Entreguei" ou "Não consegui entregar".
 */
export function Entrega({ token }: { token: string }) {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [entrega, setEntrega] = useState<VisaoDaEntrega>();
  const [falhou, setFalhou] = useState<string>();
  const [recebido, setRecebido] = useState('');
  const [naoEntregue, setNaoEntregue] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [outro, setOutro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();

  useEffect(() => {
    void api
      .loja()
      .then((l) => {
        setNomeDaLoja(l.nome);
        document.title = `Entrega · ${l.nome}`;
      })
      .catch(() => undefined);
    void api
      .entrega(token)
      .then((v) => {
        setEntrega(v);
        setRecebido(valorSugerido(v));
      })
      .catch((e: unknown) => setFalhou(e instanceof ErroDaApi ? e.message : 'Não foi possível abrir a entrega.'));
  }, [token]);

  async function fazer(acao: () => Promise<VisaoDaEntrega>) {
    setEnviando(true);
    setErro(undefined);
    try {
      setEntrega(await acao());
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Sem conexão. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  if (falhou) {
    return (
      <main className="entrega">
        <p className="corpo entrega__falha" role="alert">
          {falhou}
        </p>
      </main>
    );
  }
  if (!entrega) {
    return (
      <main className="entrega">
        <p className="corpo">Carregando…</p>
      </main>
    );
  }

  const baixa = baixaDoEntregador(entrega, recebido);
  const dinheiro = entrega.forma === 'Dinheiro';
  const motivoFinal = motivo === 'Outro' ? outro.trim() : motivo;

  return (
    <main className="entrega">
      <header className="entrega__cab">
        <span className="legenda texto-suave">{nomeDaLoja ?? ' '}</span>
        <h1 className="titulo-tela">Pedido nº {entrega.numero}</h1>
      </header>

      <section className="entrega__bloco" aria-label="Cliente e endereço">
        <p className="nome-item">{entrega.clienteNome}</p>
        <p className="corpo">{entrega.endereco}</p>
        {entrega.pontoAproximadoM ? (
          <p className="legenda ponto__aviso">Localização aproximada (± {entrega.pontoAproximadoM} m): confirme com o cliente.</p>
        ) : null}
        <div className="entrega__atalhos">
          {entrega.linkRota ? (
            <a className="entrega__atalho entrega__atalho--rota" href={entrega.linkRota} target="_blank" rel="noreferrer">
              {entrega.linkWaze ? 'Rota no Maps' : 'Abrir rota'}
            </a>
          ) : null}
          {entrega.linkWaze ? (
            <a className="entrega__atalho entrega__atalho--rota" href={entrega.linkWaze} target="_blank" rel="noreferrer">
              Rota no Waze
            </a>
          ) : null}
          {entrega.clienteTelefone ? (
            <>
              <a className="entrega__atalho" href={`tel:+${entrega.clienteTelefone}`}>
                Ligar · {telefone(entrega.clienteTelefone)}
              </a>
              <a className="entrega__atalho" href={`https://wa.me/${entrega.clienteTelefone}`} target="_blank" rel="noreferrer">
                WhatsApp do cliente
              </a>
            </>
          ) : null}
        </div>
      </section>

      <section className="entrega__bloco" aria-label="Itens">
        <span className="rotulo">Itens</span>
        <p className="corpo">{entrega.itens}</p>
      </section>

      <section className="entrega__cobrar" aria-label="O que cobrar">
        <span className="rotulo">Cobrança</span>
        <p className="nome-item">{entrega.cobrar}</p>
      </section>

      {entrega.fechada ? (
        <p className="entrega__fim corpo" role="status">
          {entrega.resultado === 'Sucesso'
            ? '✓ Entrega concluída. Obrigado!'
            : entrega.resultado === 'Cancelada'
              ? 'A loja cancelou este pedido. Não precisa entregar; se já saiu, volte com ele para a loja.'
              : 'Entrega não feita. A loja já foi avisada.'}
        </p>
      ) : !entrega.saiu ? (
        <P.Botao type="button" tamanho="cozinha" icone="moto" bloco disabled={enviando} onClick={() => void fazer(() => api.sairParaEntrega(token))}>
          {enviando ? 'Salvando…' : 'Saí para entrega'}
        </P.Botao>
      ) : naoEntregue ? null : (
        <section className="entrega__bloco" aria-label="Entreguei">
          {dinheiro ? (
            <>
              <label className="promo-form__campo">
                <span className="legenda">Valor que o cliente entregou (R$)</span>
                <input className="painel__campo corpo entrega__valor" inputMode="decimal" value={recebido} onChange={(e) => setRecebido(e.target.value)} />
              </label>
              <p className="nome-item" aria-live="polite">
                {'erro' in baixa ? baixa.erro : `Troco a devolver: ${emReais(baixa.trocoCentavos)}`}
              </p>
            </>
          ) : null}
          <P.Botao
            type="button"
            tamanho="cozinha"
            icone="check"
            bloco
            disabled={enviando || 'erro' in baixa}
            onClick={() => {
              if ('erro' in baixa) return;
              void fazer(() => api.darBaixa(token, baixa.valorRecebidoCentavos, baixa.trocoCentavos));
            }}
          >
            {entrega.forma === 'CartaoNaEntrega' ? 'Entreguei e recebi no cartão' : 'Entreguei'}
          </P.Botao>
        </section>
      )}

      {!entrega.fechada ? (
        naoEntregue ? (
          <section className="entrega__bloco" aria-label="Não consegui entregar">
            <span className="rotulo">Por que não conseguiu entregar?</span>
            <div className="entrega__motivos" role="group" aria-label="Motivo">
              {[...MOTIVOS, 'Outro'].map((m) => (
                <button key={m} type="button" className="envio__entregador" aria-pressed={motivo === m} onClick={() => setMotivo(m)}>
                  <span className="corpo">{m}</span>
                </button>
              ))}
            </div>
            {motivo === 'Outro' ? (
              <input
                className="painel__campo corpo"
                aria-label="Conte o que aconteceu"
                placeholder="Conte o que aconteceu"
                maxLength={200}
                value={outro}
                onChange={(e) => setOutro(e.target.value)}
              />
            ) : null}
            <P.Botao
              type="button"
              variante="perigo"
              tamanho="cozinha"
              bloco
              disabled={enviando || !motivoFinal}
              onClick={() => void fazer(() => api.naoEntregue(token, motivoFinal))}
            >
              Registrar e voltar à loja
            </P.Botao>
            <button type="button" className="painel__link corpo" onClick={() => setNaoEntregue(false)}>
              Voltar
            </button>
          </section>
        ) : (
          <button type="button" className="painel__link corpo entrega__nao" onClick={() => setNaoEntregue(true)}>
            Não consegui entregar
          </button>
        )
      ) : null}

      {erro ? (
        <p className="corpo entrega__falha" role="alert">
          {erro}
        </p>
      ) : null}
    </main>
  );
}
