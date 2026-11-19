import { useCallback, useEffect, useState } from 'react';
import { ErroDaApi, type StatusDoPedido, type VisaoDoPedido, api, reais } from '../api';

const SITUACAO: Record<StatusDoPedido, { texto: string; tom: 'neutro' | 'marca' | 'destaque' | 'sucesso' | 'forte' }> = {
  EmMontagem: { texto: 'Em montagem', tom: 'neutro' },
  AguardandoPagamento: { texto: 'Aguardando pagamento', tom: 'destaque' },
  EmProducao: { texto: 'Pedido confirmado', tom: 'sucesso' },
  Pronto: { texto: 'Pronto', tom: 'sucesso' },
  SaiuParaEntrega: { texto: 'Saiu para entrega', tom: 'marca' },
  Entregue: { texto: 'Entregue', tom: 'sucesso' },
  Cancelado: { texto: 'Cancelado', tom: 'forte' },
};

interface Props {
  idPedido: string;
  inicial?: VisaoDoPedido;
  onNovoPedido: () => void;
}

/** LJ-04 · Pedido confirmado (UC01 linha 14 e UC04). Pix aprovado chega na rodada 3. */
export function PedidoConfirmado({ idPedido, inicial, onNovoPedido }: Props) {
  const C = window.Comanda;
  const [pedido, setPedido] = useState<VisaoDoPedido | undefined>(inicial);
  const [erro, setErro] = useState<string>();
  const [copiado, setCopiado] = useState(false);

  const carregar = useCallback(async () => {
    try {
      setPedido(await api.pedido(idPedido));
      setErro(undefined);
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar o pedido.');
    }
  }, [idPedido]);

  useEffect(() => {
    if (!inicial) void carregar();
    // Sem tempo real até a rodada 4: a situação do pedido é relida a cada 15 s.
    const intervalo = window.setInterval(() => void carregar(), 15_000);
    return () => window.clearInterval(intervalo);
  }, [carregar, inicial]);

  useEffect(() => {
    if (pedido?.numero) document.title = `Pedido nº ${pedido.numero}`;
  }, [pedido?.numero]);

  if (!pedido) {
    return (
      <main className="loja loja--estado" aria-busy={!erro}>
        <p role={erro ? 'alert' : undefined}>{erro ?? 'Carregando o pedido…'}</p>
        {erro ? <C.Botao onClick={onNovoPedido}>Voltar ao cardápio</C.Botao> : null}
      </main>
    );
  }

  const situacao = SITUACAO[pedido.status];
  const pix = pedido.status === 'AguardandoPagamento' ? pedido.cobranca : undefined;

  async function copiar() {
    if (!pix?.copiaECola) return;
    try {
      await navigator.clipboard.writeText(pix.copiaECola);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      setErro('Não deu para copiar. Selecione o código e copie à mão.');
    }
  }

  return (
    <div className="loja confirmado">
      <main className="confirmado__conteudo">
        <section className="confirmado__cab" aria-live="polite">
          <C.Selo tom={situacao.tom} ponto>
            {situacao.texto}
          </C.Selo>
          <h1 className="titulo-1 confirmado__numero">Pedido nº {pedido.numero}</h1>
          {pedido.tempoEstimadoMin ? (
            <p className="corpo">
              {pedido.tipo === 'Retirada'
                ? `Fica pronto para retirar em cerca de ${pedido.tempoEstimadoMin} min.`
                : `Fica pronto em cerca de ${pedido.tempoEstimadoMin} min, mais o caminho até você.`}
            </p>
          ) : null}
        </section>

        {pix ? (
          <section className="confirmado__pix" aria-labelledby="pix-titulo">
            <h2 id="pix-titulo" className="titulo-3">
              Pague com Pix
            </h2>
            {pix.qrCode ? (
              <img className="confirmado__qr" src={pix.qrCode} alt="QR code do Pix" />
            ) : (
              <p className="confirmado__simulado legenda">
                Pix simulado nesta fase do sistema: não há QR code e o código abaixo não paga nada. O Pix de verdade entra na
                próxima rodada.
              </p>
            )}
            <code className="confirmado__codigo">{pix.copiaECola}</code>
            <C.Botao bloco variante="secundario" onClick={() => void copiar()}>
              {copiado ? 'Código copiado' : 'Copiar código Pix'}
            </C.Botao>
            <p className="legenda texto-suave">
              Assim que o banco confirmar, o pedido vai para a cozinha. Esta tela atualiza sozinha.
            </p>
          </section>
        ) : pedido.forma === 'Dinheiro' ? (
          <p className="corpo confirmado__pagamento">
            Pagamento em dinheiro {pedido.tipo === 'Retirada' ? 'no balcão' : 'na entrega'}
            {pedido.trocoParaCentavos ? `, com troco para ${reais(pedido.trocoParaCentavos)}` : ''}.
          </p>
        ) : null}

        <section className="confirmado__resumo" aria-labelledby="resumo-titulo">
          <h2 id="resumo-titulo" className="titulo-3">
            Resumo
          </h2>
          <ul className="sacola__itens">
            {pedido.linhas.map((l) => (
              <li key={l.id} className="sacola__item">
                <div className="sacola__item-texto">
                  <span className="nome-item">
                    {l.quantidade}× {l.nome}
                  </span>
                  {l.opcoes.length ? <span className="legenda texto-suave">{l.opcoes.join(' · ')}</span> : null}
                </div>
                <span className="preco">{reais(l.subtotalCentavos)}</span>
              </li>
            ))}
          </ul>
          <dl>
            {pedido.taxaEntregaCentavos > 0 ? (
              <div>
                <dt className="corpo">Entrega</dt>
                <dd className="preco">{reais(pedido.taxaEntregaCentavos)}</dd>
              </div>
            ) : null}
            <div className="sacola__total">
              <dt className="nome-item">Total</dt>
              <dd className="preco">{reais(pedido.totalCentavos)}</dd>
            </div>
          </dl>
          <p className="corpo texto-suave">
            {pedido.tipo === 'Retirada' || !pedido.endereco
              ? 'Retirada no balcão da loja.'
              : `Entrega em ${pedido.endereco.logradouro}, ${pedido.endereco.numero}${pedido.endereco.complemento ? `, ${pedido.endereco.complemento}` : ''} · ${pedido.endereco.bairro}.`}
          </p>
        </section>

        {erro ? (
          <p className="sacola__aviso" role="alert">
            {erro}
          </p>
        ) : null}
        <C.Botao bloco variante="fantasma" onClick={onNovoPedido}>
          Fazer outro pedido
        </C.Botao>
      </main>
    </div>
  );
}
