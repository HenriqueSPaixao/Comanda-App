import type {
  Cobranca,
  FormaDePagamento,
  PagamentoAprovado,
  PedidoAptoParaProducao,
  StatusDoPagamento,
  TipoDePedido,
} from '@comanda/contratos';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import type { FachadaDePagamentos, FachadaDoCardapio } from '../../../comum/fachadas';
import { ConflitoDeVersao } from '../../../comum/infra/erros';
import type { DadosDoContato } from '../dominio/cliente';
import type { DadosDoEndereco } from '../dominio/endereco-de-entrega';
import type { Loja } from '../dominio/loja';
import type { Pedido, StatusDoPedido } from '../dominio/pedido';
import type { RepositorioDePedidos } from '../infra/repositorio-de-pedidos';

/** Cabeçalho e regras da loja para as telas LJ-01 e LJ-03. */
export interface VisaoDaLoja {
  aberta: boolean;
  /** "Aberta até 23:30", "Fechada · abre amanhã às 18:00". Vazio se a loja não tem horário. */
  situacao: string;
  pedidoMinimoCentavos: number;
  tempoEstimadoMin: number;
  zonas: { nome: string; taxaCentavos: number }[];
  /** Foto de capa e logo do cabeçalho; ausentes, o cabeçalho mostra só o nome. */
  capa?: string;
  logo?: string;
}

export interface LinhaDaVisao {
  id: string;
  quantidade: number;
  nome: string;
  opcoes: string[];
  observacao?: string;
  precoUnitarioCentavos: number;
  subtotalCentavos: number;
}

/** O pedido como as telas LJ-03 e LJ-04 mostram (dinheiro em centavos). */
export interface VisaoDoPedido {
  id: string;
  status: StatusDoPedido;
  numero?: number;
  tipo?: TipoDePedido;
  tempoEstimadoMin?: number;
  linhas: LinhaDaVisao[];
  subtotalCentavos: number;
  taxaEntregaCentavos: number;
  totalCentavos: number;
  /** Só na entrega em montagem: quanto falta para o pedido mínimo. */
  faltaParaMinimoCentavos: number;
  cliente?: { nome: string; telefone: string };
  endereco?: DadosDoEndereco;
  forma?: FormaDePagamento;
  trocoParaCentavos?: number;
  cobranca?: Cobranca;
  situacaoDoPagamento?: StatusDoPagamento;
}

export interface EntradaDoItemNoPedido {
  idItem: string;
  idsOpcoes: string[];
  idSegundoSabor?: string;
  quantidade: number;
  observacao?: string;
}

function visao(pedido: Pedido, loja: Loja): VisaoDoPedido {
  const v: VisaoDoPedido = {
    id: pedido.id,
    status: pedido.status,
    linhas: pedido.linhas.map((l) => ({
      id: l.id,
      quantidade: l.quantidade,
      nome: l.nomeExibido,
      opcoes: l.opcoes.map((o) => o.nome),
      ...(l.observacao ? { observacao: l.observacao } : {}),
      precoUnitarioCentavos: l.precoUnitario.centavos,
      subtotalCentavos: l.subtotalLinha().centavos,
    })),
    subtotalCentavos: pedido.subtotal().centavos,
    taxaEntregaCentavos: pedido.taxaDeEntrega().centavos,
    totalCentavos: pedido.total().centavos,
    faltaParaMinimoCentavos: pedido.status === 'EmMontagem' ? loja.faltaParaMinimo(pedido).centavos : 0,
  };
  if (pedido.numero !== undefined) v.numero = pedido.numero;
  if (pedido.tipo) v.tipo = pedido.tipo;
  if (pedido.tempoEstimadoMin !== undefined) v.tempoEstimadoMin = pedido.tempoEstimadoMin;
  if (pedido.cliente) v.cliente = { nome: pedido.cliente.nome, telefone: pedido.cliente.telefone.digitos };
  if (pedido.endereco) v.endereco = { ...pedido.endereco.dados };
  if (pedido.forma) v.forma = pedido.forma;
  if (pedido.trocoPara) v.trocoParaCentavos = pedido.trocoPara.centavos;
  return v;
}

/**
 * ControladorDePedidos: a Fachada do módulo Pedidos (artefato 18 §3.1) e o
 * controlador do caso de uso Fazer Pedido (UC01, DC-10 a DC-14).
 * Cardápio e Pagamentos são chamados fora da transação do Pedidos (regra R6).
 */
export class ControladorDePedidos {
  constructor(
    private readonly repositorio: RepositorioDePedidos,
    private readonly cardapio: FachadaDoCardapio,
    private readonly pagamentos: FachadaDePagamentos,
    private readonly relogio: () => Date = () => new Date(),
  ) {}

  /** LJ-01 (cabeçalho) e LJ-03 (bairros, taxa e mínimo). */
  consultarLoja(): Promise<VisaoDaLoja> {
    return this.repositorio.emTransacao(async (s) => {
      const loja = await s.loja();
      const situacao = loja.situacao(this.relogio());
      return {
        aberta: situacao.aberta,
        situacao: situacao.texto,
        pedidoMinimoCentavos: loja.pedidoMinimo.centavos,
        tempoEstimadoMin: loja.tempoPreparoPadraoMin,
        zonas: loja.zonas.map((z) => ({ nome: z.nome, taxaCentavos: z.taxa.centavos })),
        ...(loja.capa ? { capa: loja.capa } : {}),
        ...(loja.logo ? { logo: loja.logo } : {}),
      };
    });
  }

  /** DC-10: o carrinho nasce no primeiro item que o cliente põe. */
  iniciarPedido(): Promise<{ id: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const loja = await s.loja();
      const pedido = loja.novoPedido(this.relogio());
      await s.salvarPedido(pedido, loja.id);
      return { id: pedido.id };
    });
  }

  async consultarPedido(idPedido: string): Promise<VisaoDoPedido> {
    const { v, idPagamento } = await this.repositorio.emTransacao(async (s) => {
      const [loja, pedido] = [await s.loja(), await s.pedido(idPedido)];
      return { v: visao(pedido, loja), idPagamento: pedido.idPagamento };
    });
    if (idPagamento) {
      const cobranca = await this.pagamentos.consultarCobranca(idPagamento);
      v.situacaoDoPagamento = cobranca.status;
      if (v.status === 'AguardandoPagamento') v.cobranca = cobranca;
    }
    return v;
  }

  /** DC-11 (CO-01): o Cardápio cota o preço; a linha guarda a cópia congelada. */
  async adicionarItem(idPedido: string, entrada: EntradaDoItemNoPedido): Promise<VisaoDoPedido> {
    const cotado = await this.cardapio.cotar(entrada.idItem, entrada.idsOpcoes, entrada.idSegundoSabor);
    return this.alterar(idPedido, (pedido) => pedido.adicionarLinha(cotado, entrada.quantidade, entrada.observacao));
  }

  removerItem(idPedido: string, idLinha: string): Promise<VisaoDoPedido> {
    return this.alterar(idPedido, (pedido) => pedido.removerLinha(idLinha));
  }

  /** DC-12: a zona do bairro define a cobertura e a taxa. */
  definirEntrega(idPedido: string, tipo: TipoDePedido, contato: DadosDoContato, endereco?: DadosDoEndereco): Promise<VisaoDoPedido> {
    return this.alterar(idPedido, (pedido, loja) =>
      pedido.definirEntrega(tipo, contato, endereco, endereco ? loja.zonaQueAtende(endereco.bairro) : undefined),
    );
  }

  /** DC-13. */
  definirPagamento(idPedido: string, forma: FormaDePagamento, trocoParaCentavos?: number): Promise<VisaoDoPedido> {
    const troco = trocoParaCentavos !== undefined ? Quantia.deCentavos(trocoParaCentavos) : undefined;
    return this.alterar(idPedido, (pedido) => pedido.definirPagamento(forma, troco));
  }

  /**
   * DC-14 (CO-02): confere, pede a cobrança ao Pagamentos e só então grava número,
   * cobrança e o evento PedidoAptoParaProducao juntos. Se outra confirmação pegou o
   * mesmo número do dia (conflito de versão da Loja), repete; o Pagamentos devolve a
   * mesma cobrança para o mesmo pedido.
   */
  async confirmarPedido(idPedido: string): Promise<VisaoDoPedido> {
    const agora = this.relogio();
    const pedido = await this.repositorio.emTransacao(async (s) => {
      const [loja, p] = [await s.loja(), await s.pedido(idPedido)];
      loja.confirmar(p, agora); // só confere: esta transação não grava nada
      const forma = p.forma;
      exigir(forma, 'PAGAMENTO_NAO_DEFINIDO', 'Escolha a forma de pagamento.');
      return { forma, totalCentavos: p.total().centavos, trocoParaCentavos: p.trocoPara?.centavos };
    });

    const cobranca = await this.pagamentos.solicitarCobranca({
      idPedido,
      forma: pedido.forma,
      valorCentavos: pedido.totalCentavos,
      ...(pedido.trocoParaCentavos !== undefined ? { trocoParaCentavos: pedido.trocoParaCentavos } : {}),
    });

    for (let tentativa = 1; ; tentativa++) {
      try {
        return await this.repositorio.emTransacao(async (s) => {
          const [loja, p] = [await s.loja(), await s.pedido(idPedido)];
          loja.confirmar(p, agora);
          exigir(
            p.total().centavos === pedido.totalCentavos,
            'PEDIDO_MUDOU',
            'O carrinho mudou durante a confirmação. Confira e confirme de novo.',
          );
          p.registrarCobranca(cobranca);
          await s.salvarLoja(loja);
          await s.salvarPedido(p, loja.id);
          if (p.status === 'EmProducao') await s.publicar(this.aptoParaProducao(p, loja, agora), p.id);
          return { ...visao(p, loja), situacaoDoPagamento: cobranca.status, ...(p.status === 'AguardandoPagamento' ? { cobranca } : {}) };
        });
      } catch (erro) {
        if (!(erro instanceof ConflitoDeVersao) || tentativa >= 3) throw erro;
      }
    }
  }

  /**
   * DC-15, caminho 2a (CO-03): o Pix foi aprovado e o pedido vai para a produção, com o
   * evento PedidoAptoParaProducao na outbox. O Pedidos é o único que muda o status do
   * pedido. Evento repetido (entrega "pelo menos uma vez") não muda nada.
   */
  aoReceberPagamentoAprovado(evento: PagamentoAprovado): Promise<void> {
    const agora = this.relogio();
    return this.repositorio.emTransacao(async (s) => {
      if (!(await s.registrarNaInbox(evento.id, 'pedidos'))) return;
      const [loja, pedido] = [await s.loja(), await s.pedido(evento.dados.idPedido)];
      if (!pedido.registrarPagamentoAprovado()) return;
      await s.salvarPedido(pedido, loja.id);
      await s.publicar(this.aptoParaProducao(pedido, loja, agora), pedido.id);
    });
  }

  private alterar(idPedido: string, mudar: (pedido: Pedido, loja: Loja) => void): Promise<VisaoDoPedido> {
    return this.repositorio.emTransacao(async (s) => {
      const [loja, pedido] = [await s.loja(), await s.pedido(idPedido)];
      mudar(pedido, loja);
      await s.salvarPedido(pedido, loja.id);
      return visao(pedido, loja);
    });
  }

  private aptoParaProducao(pedido: Pedido, loja: Loja, agora: Date): PedidoAptoParaProducao {
    return {
      id: novoId(),
      tipo: 'PedidoAptoParaProducao',
      idTenant: loja.idTenant,
      ocorridoEm: agora.toISOString(),
      dados: pedido.dadosDaComanda('Site'),
    };
  }
}
