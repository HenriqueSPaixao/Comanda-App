import { useCallback, useEffect, useState } from 'react';
import { ErroDaApi, type FechamentoDoDia, api } from '../api';
import { diaDeHoje, textoDoAcerto } from '../regras/fechamento';
import { horaComData, telefone } from '../regras/formatos';
import { BarraDoPainel } from './BarraDoPainel';
import { emReais } from './PainelComum';

/**
 * PN-10 · Fechamento do dia (RF-52, decisões de 27/11/2026). Só o gestor. As vendas por forma de
 * pagamento e por canal, o acerto de cada entregador (ele fica com a taxa do bairro de cada
 * corrida), o caixa e os cancelados com o destino do dinheiro. "Imprimir" sai sem a barra.
 */
export function PainelFechamento() {
  const P = window.ComandaPainel;
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [dia, setDia] = useState(diaDeHoje());
  const [fechamento, setFechamento] = useState<FechamentoDoDia>();
  const [erro, setErro] = useState<string>();

  const carregar = useCallback(async (qual: string) => {
    try {
      setFechamento(await api.fechamento(qual));
      setErro(undefined);
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar o fechamento.');
    }
  }, []);

  useEffect(() => {
    void api.loja().then((l) => {
      setNomeDaLoja(l.nome);
      document.title = `Fechamento · ${l.nome} · Comanda`;
    });
  }, []);

  useEffect(() => {
    void carregar(dia);
  }, [carregar, dia]);

  const f = fechamento;
  return (
    <div className="painel">
      <BarraDoPainel ativa="fechamento" nomeDaLoja={nomeDaLoja} />
      <main className="painel__conteudo fechamento">
        <div className="painel__titulo">
          <h1 className="titulo-tela">Fechamento do dia</h1>
          <div className="fechamento__acoes">
            <label className="promo-form__campo promo-form__campo--curto">
              <span className="legenda">Dia</span>
              <input className="painel__campo corpo" type="date" value={dia} max={diaDeHoje()} onChange={(e) => e.target.value && setDia(e.target.value)} />
            </label>
            <P.Botao type="button" variante="secundario" onClick={() => window.print()}>
              Imprimir
            </P.Botao>
          </div>
        </div>

        <p className="painel__mensagem corpo" role="status" data-erro={erro ? true : undefined}>
          {erro ?? ' '}
        </p>

        {!f ? (
          <p className="corpo">Carregando…</p>
        ) : (
          <>
            <section className="fechamento__resumo" aria-label="Resumo do dia">
              <div>
                <span className="legenda texto-suave">Vendas</span>
                <strong className="titulo-2">{emReais(f.vendas.totalCentavos)}</strong>
                <span className="legenda">
                  {f.vendas.pedidos} {f.vendas.pedidos === 1 ? 'pedido' : 'pedidos'} · ticket médio {emReais(f.vendas.ticketMedioCentavos)}
                </span>
              </div>
              <div>
                <span className="legenda texto-suave">Taxas de entrega pagas pelos clientes</span>
                <strong className="titulo-3">{emReais(f.vendas.taxasDeEntregaCentavos)}</strong>
              </div>
              <div>
                <span className="legenda texto-suave">Promoções (o que os clientes economizaram)</span>
                <strong className="titulo-3">{emReais(f.vendas.descontosCentavos)}</strong>
              </div>
              <div data-alerta={f.emAberto.pedidos > 0 || undefined}>
                <span className="legenda texto-suave">Ainda em aberto</span>
                <strong className="titulo-3">{emReais(f.emAberto.totalCentavos)}</strong>
                <span className="legenda">
                  {f.emAberto.pedidos} {f.emAberto.pedidos === 1 ? 'pedido não entregue' : 'pedidos não entregues'}
                </span>
              </div>
            </section>

            <div className="fechamento__colunas">
              <section className="equipe__bloco" aria-labelledby="fechamento-formas">
                <h2 id="fechamento-formas" className="titulo-3">
                  Por forma de pagamento
                </h2>
                <table className="painel__tabela">
                  <tbody>
                    {f.porForma.length === 0 ? (
                      <tr>
                        <td className="corpo texto-suave">Nenhuma venda.</td>
                      </tr>
                    ) : null}
                    {f.porForma.map((x) => (
                      <tr key={x.forma} className="corpo">
                        <th scope="row">{x.nome}</th>
                        <td>{x.pedidos}</td>
                        <td className="painel__preco">{emReais(x.totalCentavos)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section className="equipe__bloco" aria-labelledby="fechamento-canais">
                <h2 id="fechamento-canais" className="titulo-3">
                  Por canal
                </h2>
                <table className="painel__tabela">
                  <tbody>
                    {f.porCanal.map((x) => (
                      <tr key={x.canal} className="corpo">
                        <th scope="row">{x.canal}</th>
                        <td>{x.pedidos}</td>
                        <td className="painel__preco">{emReais(x.totalCentavos)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </div>

            <section className="equipe__bloco" aria-labelledby="fechamento-entregadores">
              <h2 id="fechamento-entregadores" className="titulo-3">
                Acerto com os entregadores
              </h2>
              <p className="legenda texto-suave">O entregador fica com a taxa do bairro de cada corrida, mesmo quando o cliente ganhou a entrega grátis, e devolve o dinheiro que recebeu.</p>
              {f.entregadores.length === 0 ? <p className="corpo texto-suave">Nenhuma entrega concluída neste dia.</p> : null}
              {f.entregadores.length > 0 ? (
                <table className="painel__tabela" aria-label="Entregadores">
                  <thead>
                    <tr className="rotulo">
                      <th scope="col">Entregador</th>
                      <th scope="col">Entregas</th>
                      <th scope="col">Taxas dele</th>
                      <th scope="col">Dinheiro recebido</th>
                      <th scope="col">Cartão</th>
                      <th scope="col">Acerto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {f.entregadores.map((e) => (
                      <tr key={e.telefone} className="corpo">
                        <th scope="row">
                          {e.nome}
                          <span className="legenda texto-suave"> · {telefone(e.telefone)}</span>
                        </th>
                        <td>{e.entregas}</td>
                        <td className="painel__preco">{emReais(e.taxasCentavos)}</td>
                        <td className="painel__preco">{emReais(e.dinheiroCentavos)}</td>
                        <td className="painel__preco">{emReais(e.cartaoCentavos)}</td>
                        <td className="corpo-forte">{textoDoAcerto(e)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </section>

            <section className="equipe__bloco" aria-labelledby="fechamento-caixa">
              <h2 id="fechamento-caixa" className="titulo-3">
                Caixa
              </h2>
              <dl className="fechamento__caixa">
                <div>
                  <dt className="corpo">Dinheiro recebido no balcão</dt>
                  <dd className="painel__preco">{emReais(f.caixa.dinheiroNoBalcaoCentavos)}</dd>
                </div>
                <div>
                  <dt className="corpo">Dinheiro com os entregadores</dt>
                  <dd className="painel__preco">{emReais(f.caixa.dinheiroDosEntregadoresCentavos)}</dd>
                </div>
                <div>
                  <dt className="corpo">Taxas a pagar aos entregadores</dt>
                  <dd className="painel__preco">{emReais(f.caixa.taxasAPagarCentavos)}</dd>
                </div>
                <div data-alerta={f.caixa.aDevolverCentavos > 0 || undefined}>
                  <dt className="corpo">Pix a devolver à mão</dt>
                  <dd className="painel__preco">{emReais(f.caixa.aDevolverCentavos)}</dd>
                </div>
              </dl>
            </section>

            <section className="equipe__bloco" aria-labelledby="fechamento-cancelados">
              <h2 id="fechamento-cancelados" className="titulo-3">
                Cancelados pela loja
              </h2>
              {f.cancelados.length === 0 ? <p className="corpo texto-suave">Nenhum pedido cancelado pela loja neste dia.</p> : null}
              {f.cancelados.length > 0 ? (
                <table className="painel__tabela" aria-label="Cancelados">
                  <thead>
                    <tr className="rotulo">
                      <th scope="col">Pedido</th>
                      <th scope="col">Valor</th>
                      <th scope="col">Motivo</th>
                      <th scope="col">Quem</th>
                      <th scope="col">Dinheiro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {f.cancelados.map((c) => (
                      <tr key={c.numero} className="corpo" data-alerta={c.dinheiro.startsWith('A devolver') || undefined}>
                        <th scope="row">
                          nº {c.numero}
                          <span className="legenda texto-suave"> · {horaComData(c.confirmadoEm)}</span>
                        </th>
                        <td className="painel__preco">{emReais(c.totalCentavos)}</td>
                        <td>{c.motivo}</td>
                        <td>{c.quem ?? ''}</td>
                        <td>{c.dinheiro}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
              <p className="legenda texto-suave">
                Pix que expiraram sem pagamento: {f.pixExpirados}. Esperando o Pix agora: {f.esperandoPix}.
              </p>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
