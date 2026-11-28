import { useCallback, useEffect, useState } from 'react';
import {
  type ComboNaLoja,
  ErroDaApi,
  type EscolhaNoCombo,
  type ItemDoCardapio,
  type ItemParaAdicionar,
  type VisaoDaLoja,
  type VisaoDoCardapio,
  type VisaoDoPedido,
  api,
} from '../api';
import { usarIconeDaLoja } from '../instalavel';
import { LojaCardapio } from './LojaCardapio';
import { MontarCombo } from './MontarCombo';
import { MontarItem } from './MontarItem';
import { PedidoConfirmado } from './PedidoConfirmado';
import { Sacola } from './Sacola';

type Rota = { tela: 'cardapio' } | { tela: 'sacola' } | { tela: 'pedido'; id: string };

function rotaAtual(): Rota {
  const caminho = window.location.pathname;
  if (caminho === '/sacola') return { tela: 'sacola' };
  const pedido = /^\/pedido\/([0-9a-f-]{36})$/i.exec(caminho)?.[1];
  return pedido ? { tela: 'pedido', id: pedido } : { tela: 'cardapio' };
}

/** O carrinho em montagem fica no servidor; o aparelho guarda só o id dele. */
const CHAVE_DO_PEDIDO = 'comanda:pedido';
function idGuardado(): string | undefined {
  try {
    return localStorage.getItem(CHAVE_DO_PEDIDO) ?? undefined;
  } catch {
    return undefined;
  }
}
function guardarId(id: string | undefined): void {
  try {
    if (id) localStorage.setItem(CHAVE_DO_PEDIDO, id);
    else localStorage.removeItem(CHAVE_DO_PEDIDO);
  } catch {
    // sem armazenamento local: o carrinho vale só enquanto a página está aberta
  }
}

/** Loja do cliente (UC01): cardápio, montar item, sacola e pedido confirmado. Tema do restaurante. */
export function Loja() {
  const C = window.Comanda;
  const [rota, setRota] = useState<Rota>(rotaAtual);
  const [nomeDaLoja, setNomeDaLoja] = useState<string>();
  const [cardapio, setCardapio] = useState<VisaoDoCardapio>();
  const [funcionamento, setFuncionamento] = useState<VisaoDaLoja>();
  const [pedido, setPedido] = useState<VisaoDoPedido>();
  const [confirmado, setConfirmado] = useState<VisaoDoPedido>();
  const [itemAberto, setItemAberto] = useState<ItemDoCardapio>();
  const [comboAberto, setComboAberto] = useState<ComboNaLoja>();
  const [erro, setErro] = useState<string>();
  const [aviso, setAviso] = useState<string>();

  const ir = useCallback((caminho: string) => {
    window.history.pushState(null, '', caminho);
    setRota(rotaAtual());
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const aoNavegar = () => setRota(rotaAtual());
    window.addEventListener('popstate', aoNavegar);
    return () => window.removeEventListener('popstate', aoNavegar);
  }, []);

  const carregar = useCallback(async () => {
    try {
      const [loja, visao, regras] = await Promise.all([
        api.loja(),
        api.cardapio(),
        api.funcionamento().catch(() => undefined),
      ]);
      setNomeDaLoja(loja.nome);
      setCardapio(visao);
      setFuncionamento(regras);
      usarIconeDaLoja(regras?.icone);
      setErro(undefined);
    } catch (e) {
      setErro(e instanceof ErroDaApi ? e.message : 'Não foi possível carregar o cardápio.');
    }
  }, []);

  useEffect(() => {
    void carregar();
    // Sem tempo real nesta fase: esgotado, horário e taxas aparecem em até 15 s
    // ou quando o cliente volta para a aba.
    const intervalo = window.setInterval(() => void carregar(), 15_000);
    const aoVoltar = () => void carregar();
    window.addEventListener('focus', aoVoltar);
    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener('focus', aoVoltar);
    };
  }, [carregar]);

  // Recupera o carrinho em montagem deste aparelho.
  useEffect(() => {
    const id = idGuardado();
    if (!id) return;
    api
      .pedido(id)
      .then((v) => (v.status === 'EmMontagem' ? setPedido(v) : guardarId(undefined)))
      .catch(() => guardarId(undefined));
  }, []);

  useEffect(() => {
    if (rota.tela === 'cardapio' && nomeDaLoja) document.title = `${nomeDaLoja} · Cardápio`;
  }, [rota, nomeDaLoja]);

  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso(undefined), 3000);
    return () => window.clearTimeout(t);
  }, [aviso]);

  /** Põe na sacola: item avulso ou combo. Começa um carrinho se ainda não há um em montagem. */
  const porNaSacola = useCallback(
    async (enviar: (idPedido: string) => Promise<VisaoDoPedido>) => {
      const novoPedido = async () => {
        const { id } = await api.iniciarPedido();
        guardarId(id);
        return id;
      };
      let id = pedido?.status === 'EmMontagem' ? pedido.id : await novoPedido();
      let visao: VisaoDoPedido;
      try {
        visao = await enviar(id);
      } catch (e) {
        // O carrinho guardado já foi confirmado em outra aba ou sumiu: começa outro.
        if (!(e instanceof ErroDaApi) || !['PEDIDO_FECHADO', 'PEDIDO_INEXISTENTE', 'PEDIDO_JA_CONFIRMADO'].includes(e.codigo ?? '')) throw e;
        id = await novoPedido();
        visao = await enviar(id);
      }
      setPedido(visao);
      setItemAberto(undefined);
      setComboAberto(undefined);
      setAviso(`${visao.linhas.at(-1)?.nome ?? 'Item'} na sacola.`);
    },
    [pedido],
  );

  const adicionar = useCallback(
    (entrada: ItemParaAdicionar) => porNaSacola((id) => api.adicionarItem(id, entrada)),
    [porNaSacola],
  );

  const adicionarCombo = useCallback(
    (entrada: { idCombo: string; escolhas: EscolhaNoCombo[]; quantidade: number; observacao?: string }) =>
      porNaSacola((id) => api.adicionarCombo(id, entrada)),
    [porNaSacola],
  );

  const remover = useCallback(
    async (idLinha: string) => {
      if (!pedido) return;
      try {
        setPedido(await api.removerItem(pedido.id, idLinha));
      } catch (e) {
        setAviso(e instanceof ErroDaApi ? e.message : 'Não foi possível remover o item.');
      }
    },
    [pedido],
  );

  if (rota.tela === 'pedido') {
    return (
      <PedidoConfirmado
        idPedido={rota.id}
        {...(confirmado?.id === rota.id ? { inicial: confirmado } : {})}
        onNovoPedido={() => ir('/')}
        {...(funcionamento?.telefone ? { telefoneDaLoja: funcionamento.telefone } : {})}
        onRefazer={(novo) => {
          // Pix expirado (26/11/2026): o carrinho novo, com os mesmos itens e dados, vira o deste aparelho.
          guardarId(novo.id);
          setPedido(novo);
          ir('/sacola');
        }}
      />
    );
  }

  if (erro && !cardapio) {
    return (
      <main className="loja loja--estado">
        <p role="alert">{erro}</p>
        <C.Botao onClick={() => void carregar()}>Tentar de novo</C.Botao>
      </main>
    );
  }
  if (!cardapio || !nomeDaLoja) {
    return (
      <main className="loja loja--estado" aria-busy="true">
        <p>Carregando o cardápio…</p>
      </main>
    );
  }

  if (rota.tela === 'sacola') {
    if (!pedido || pedido.linhas.length === 0 || !funcionamento) {
      return (
        <main className="loja loja--estado">
          <p>{funcionamento ? 'A sacola está vazia.' : 'Esta loja ainda não está recebendo pedidos pelo site.'}</p>
          <C.Botao onClick={() => ir('/')}>Ver o cardápio</C.Botao>
        </main>
      );
    }
    return (
      <Sacola
        pedido={pedido}
        funcionamento={funcionamento}
        onRemover={remover}
        onVoltar={() => ir('/')}
        onConfirmado={(v) => {
          guardarId(undefined);
          setPedido(undefined);
          setConfirmado(v);
          ir(`/pedido/${v.id}`);
        }}
      />
    );
  }

  const quantidade = pedido?.linhas.reduce((soma, l) => soma + l.quantidade, 0) ?? 0;
  return (
    <>
      <LojaCardapio
        nomeDaLoja={nomeDaLoja}
        cardapio={cardapio}
        {...(funcionamento ? { funcionamento } : {})}
        quantidadeNoCarrinho={quantidade}
        totalDoCarrinhoCentavos={pedido?.valorDosItensCentavos ?? 0}
        onAbrirItem={setItemAberto}
        onAbrirCombo={setComboAberto}
        onAdicionarDireto={(item) =>
          void adicionar({ idItem: item.id, idsOpcoes: [], quantidade: 1 }).catch((e: unknown) =>
            setAviso(e instanceof ErroDaApi ? e.message : 'Não foi possível adicionar.'),
          )
        }
        onAbrirSacola={() => ir('/sacola')}
      />
      {itemAberto ? (
        <MontarItem item={itemAberto} cardapio={cardapio} onFechar={() => setItemAberto(undefined)} onAdicionar={adicionar} />
      ) : null}
      {comboAberto ? (
        <MontarCombo
          combo={comboAberto}
          regraMeioAMeio={cardapio.regraMeioAMeio}
          onFechar={() => setComboAberto(undefined)}
          onAdicionar={adicionarCombo}
        />
      ) : null}
      {erro || aviso ? (
        <p className="loja__aviso" role="status">
          {aviso ?? erro}
        </p>
      ) : null}
    </>
  );
}
