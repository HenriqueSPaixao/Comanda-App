import type {
  Cobranca,
  EntregaConcluida,
  EntregaIniciada,
  EntregaMalSucedida,
  EscolhaNoCombo,
  FormaDePagamento,
  PagamentoAprovado,
  PedidoAptoParaProducao,
  PedidoPronto,
  PedidoRetirado,
  PontoNoMapa,
  ResumoParaEntrega,
  StatusDoPagamento,
  TenantProvisionado,
  TipoDePedido,
} from '@comanda/contratos';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { PontoDeEntrega } from '../../../comum/dominio/ponto-de-entrega';
import { Quantia } from '../../../comum/dominio/quantia';
import type { FachadaDePagamentos, FachadaDoCardapio } from '../../../comum/fachadas';
import { CanalTempoReal, salaDaFila, salaDoPedido } from '../../../comum/infra/canal-tempo-real';
import { tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { diaNaLoja } from '../../../comum/dominio/data';
import { ConflitoDeVersao, NaoEncontrado } from '../../../comum/infra/erros';
import type { DadosDoContato } from '../dominio/cliente';
import type { DadosDoEndereco } from '../dominio/endereco-de-entrega';
import { lerPontoDoTexto } from '../dominio/leitura-do-ponto';
import { HorarioDeFuncionamento } from '../dominio/horario-de-funcionamento';
import { Loja } from '../dominio/loja';
import type { CanalDoPedido, ModalidadeDoCartao, Pedido, StatusDoPedido } from '../dominio/pedido';
import { Telefone } from '../../../comum/dominio/telefone';
import type { ClienteConhecido, RepositorioDePedidos } from '../infra/repositorio-de-pedidos';

/** Cabeçalho e regras da loja para as telas LJ-01 e LJ-03. */
export interface VisaoDaLoja {
  aberta: boolean;
  /** "Aberta até 23:30", "Fechada · abre amanhã às 18:00", "Pausada · volta às 20:30". Vazio se a loja não tem horário. */
  situacao: string;
  pedidoMinimoCentavos: number;
  /** O preparo; na entrega, a sacola soma o tempo do bairro (RF-22). */
  tempoEstimadoMin: number;
  /** Só os bairros atendidos (UC10). */
  zonas: { nome: string; taxaCentavos: number; tempoMin: number }[];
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
  /** Só quando uma promoção baixou o item: o preço sem ela, para a sacola riscar. */
  precoSemPromocaoCentavos?: number;
  promocoes?: string[];
  /** Só no combo: um texto por item escolhido ("Calabresa (Grande) · Catupiry"). */
  componentes?: string[];
}

/** O pedido como as telas LJ-03 e LJ-04 mostram (dinheiro em centavos). */
export interface VisaoDoPedido {
  id: string;
  status: StatusDoPedido;
  canal: CanalDoPedido;
  numero?: number;
  /** Quando o pedido foi confirmado (ISO): a fila do painel conta o tempo daí. */
  confirmadoEm?: string;
  tipo?: TipoDePedido;
  tempoEstimadoMin?: number;
  /** Na entrega, o tempo já soma o caminho até o bairro (UC10); senão, é só o preparo. */
  tempoIncluiCaminho?: boolean;
  linhas: LinhaDaVisao[];
  /** Soma das linhas, antes dos descontos do pedido inteiro. */
  subtotalCentavos: number;
  /** Descontos do pedido inteiro, como a 2ª pizza (RF-82). */
  descontos: { nome: string; valorCentavos: number }[];
  /** Subtotal menos os descontos: base do pedido mínimo e da entrega grátis. */
  valorDosItensCentavos: number;
  taxaEntregaCentavos: number;
  totalCentavos: number;
  /** Quanto o cliente economizou com as promoções. */
  economiaCentavos: number;
  /** Entrega grátis valendo para este pedido, alcançada ou não. */
  entregaGratis?: { nome: string; aPartirDeCentavos: number };
  /** Só na entrega em montagem: quanto falta para o pedido mínimo. */
  faltaParaMinimoCentavos: number;
  cliente?: { nome: string; telefone: string };
  endereco?: DadosDoEndereco;
  forma?: FormaDePagamento;
  trocoParaCentavos?: number;
  /** Cartão na entrega: crédito ou débito. */
  modalidadeDoCartao?: ModalidadeDoCartao;
  /** O balcão lançou com a loja fechada (UC06). */
  foraDoHorario?: boolean;
  /** A última entrega voltou sem sucesso: o painel mostra em destaque (UC17). */
  entregaNaoFeita?: { motivo: string; em: string };
  /** Ponto de entrega marcado pelo cliente (RF-80): o painel mostra "Ver no mapa". */
  ponto?: PontoNoMapa & { aproximado: boolean; linkDoMaps: string };
  cobranca?: Cobranca;
  situacaoDoPagamento?: StatusDoPagamento;
}

export interface EntradaDoComboNoPedido {
  idCombo: string;
  escolhas: EscolhaNoCombo[];
  quantidade: number;
  observacao?: string;
}

export interface EntradaDoItemNoPedido {
  idItem: string;
  idsOpcoes: string[];
  idSegundoSabor?: string;
  quantidade: number;
  observacao?: string;
}

/** Porta da infraestrutura: abrir o link curto até o link longo (pedidos/infra). */
export interface AberturaDeLinkCurto {
  resolver(link: string): Promise<string>;
}

/** O pedido como as telas mostram (exportada para o teste da visão). */
export function visaoDoPedido(pedido: Pedido, loja: Loja): VisaoDoPedido {
  const v: VisaoDoPedido = {
    id: pedido.id,
    status: pedido.status,
    canal: pedido.canal,
    linhas: pedido.linhas.map((l) => {
      const comPromocao = pedido.usaPromocaoNaLinha(l.id);
      // Sem a promoção do item quando a 2ª pizza deu um total menor ao cliente.
      const preco = l.temPromocao && !comPromocao ? l.precoSemPromocao : l.precoUnitario;
      return {
        id: l.id,
        quantidade: l.quantidade,
        nome: l.nomeExibido,
        opcoes: l.componentes ? [] : l.detalhes(),
        ...(l.componentes ? { componentes: l.detalhes() } : {}),
        ...(l.observacao ? { observacao: l.observacao } : {}),
        precoUnitarioCentavos: preco.centavos,
        subtotalCentavos: preco.multiplicar(l.quantidade).centavos,
        ...(comPromocao
          ? { precoSemPromocaoCentavos: l.precoSemPromocao.centavos, promocoes: l.promocoes.map((p) => p.nome) }
          : {}),
      };
    }),
    subtotalCentavos: pedido.subtotal().centavos,
    descontos: pedido.descontos().map((d) => ({ nome: d.nome, valorCentavos: d.valor.centavos })),
    valorDosItensCentavos: pedido.valorDosItens().centavos,
    taxaEntregaCentavos: pedido.taxaDeEntrega().centavos,
    totalCentavos: pedido.total().centavos,
    economiaCentavos: pedido.economia().centavos,
    faltaParaMinimoCentavos: pedido.status === 'EmMontagem' ? loja.faltaParaMinimo(pedido).centavos : 0,
  };
  if (pedido.entregaGratis) {
    v.entregaGratis = { nome: pedido.entregaGratis.nome, aPartirDeCentavos: pedido.entregaGratis.aPartirDeCentavos };
  }
  if (pedido.numero !== undefined) v.numero = pedido.numero;
  if (pedido.confirmadoEm) v.confirmadoEm = pedido.confirmadoEm.toISOString();
  if (pedido.tipo) v.tipo = pedido.tipo;
  if (pedido.tempoEstimadoMin !== undefined) v.tempoEstimadoMin = pedido.tempoEstimadoMin;
  if (pedido.tipo === 'Entrega' && (pedido.endereco?.zona.tempoMin ?? 0) > 0) v.tempoIncluiCaminho = true;
  if (pedido.cliente) v.cliente = { nome: pedido.cliente.nome, telefone: pedido.cliente.telefone.digitos };
  if (pedido.endereco) v.endereco = { ...pedido.endereco.dados };
  if (pedido.forma) v.forma = pedido.forma;
  if (pedido.trocoPara) v.trocoParaCentavos = pedido.trocoPara.centavos;
  if (pedido.modalidadeDoCartao) v.modalidadeDoCartao = pedido.modalidadeDoCartao;
  if (pedido.lancadoForaDoHorario) v.foraDoHorario = true;
  if (pedido.entregaNaoFeita) v.entregaNaoFeita = { motivo: pedido.entregaNaoFeita.motivo, em: pedido.entregaNaoFeita.em.toISOString() };
  const ponto = pedido.endereco?.ponto;
  if (ponto) v.ponto = { ...ponto.dados(), aproximado: ponto.aproximado, linkDoMaps: ponto.linkDoMaps };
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
    private readonly canal: CanalTempoReal = new CanalTempoReal(),
    /** Abre o link curto do Google Maps (maps.app.goo.gl); na API, o ResolvedorDeLinkCurto. */
    private readonly linkCurto?: AberturaDeLinkCurto,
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
        zonas: loja.zonas.filter((z) => z.ativa).map((z) => ({ nome: z.nome, taxaCentavos: z.taxa.centavos, tempoMin: z.tempoMin })),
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
      return { v: visaoDoPedido(pedido, loja), idPagamento: pedido.idPagamento };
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

  /** RF-81: o Cardápio cota o combo com as escolhas; a linha guarda o preço e as escolhas congelados. */
  async adicionarCombo(idPedido: string, entrada: EntradaDoComboNoPedido): Promise<VisaoDoPedido> {
    const cotado = await this.cardapio.cotarCombo(entrada.idCombo, entrada.escolhas);
    return this.alterar(idPedido, (pedido) => pedido.adicionarLinha(cotado, entrada.quantidade, entrada.observacao));
  }

  removerItem(idPedido: string, idLinha: string): Promise<VisaoDoPedido> {
    return this.alterar(idPedido, (pedido) => pedido.removerLinha(idLinha));
  }

  /** DC-12: a zona do bairro define a cobertura e a taxa. O ponto, se veio, completa o endereço (RF-78). */
  definirEntrega(
    idPedido: string,
    tipo: TipoDePedido,
    contato: DadosDoContato,
    endereco?: DadosDoEndereco,
    ponto?: PontoNoMapa,
  ): Promise<VisaoDoPedido> {
    const marcado = ponto ? PontoDeEntrega.de(ponto) : undefined;
    return this.alterar(idPedido, (pedido, loja) =>
      pedido.definirEntrega(tipo, contato, endereco, endereco ? loja.zonaQueAtende(endereco.bairro) : undefined, marcado),
    );
  }

  /**
   * RF-78, regra 5: o que o cliente (ou o balcão, UC06) colou no campo do ponto. O link curto
   * do app do Google Maps é aberto aqui, fora de qualquer transação.
   */
  async lerPonto(texto: string): Promise<PontoNoMapa> {
    exigir(texto.length <= 2000, 'PONTO_ILEGIVEL', 'O link é longo demais. Copie de novo pelo botão Compartilhar do Google Maps.');
    let lido = lerPontoDoTexto(texto);
    if ('linkCurto' in lido) {
      exigir(this.linkCurto, 'LINK_SEM_RESPOSTA', 'O link do Google Maps não abriu. Tente de novo, ou use "Usar minha localização".');
      lido = lerPontoDoTexto(await this.linkCurto.resolver(lido.linkCurto));
    }
    exigir('ponto' in lido, 'LINK_SEM_COORDENADAS', 'Esse link não traz a localização exata.');
    return lido.ponto.dados();
  }

  /** PN-03: a fila do balcão, com cliente, valor e pagamento de cada pedido. */
  listarPedidosDoPainel(): Promise<VisaoDoPedido[]> {
    return this.repositorio.emTransacao(async (s) => {
      const loja = await s.loja();
      return (await s.pedidosDoPainel(diaNaLoja(this.relogio()))).map((p) => visaoDoPedido(p, loja));
    });
  }

  /**
   * PN-03, botão E: o cliente retirou no balcão (decisões de 16 e 17/11/2026). No dinheiro,
   * o balcão informa o valor recebido e o troco. Publica PedidoRetirado: a Cozinha tira o
   * pedido dos prontos e Pagamentos registra o recebimento. Toque repetido não muda nada.
   */
  async registrarRetirada(
    idPedido: string,
    recebimento?: { valorRecebidoCentavos: number; trocoCentavos: number },
  ): Promise<VisaoDoPedido> {
    const agora = this.relogio();
    const v = await this.repositorio.emTransacao(async (s) => {
      const [loja, pedido] = [await s.loja(), await s.pedido(idPedido)];
      const valores = recebimento
        ? { valorRecebido: Quantia.deCentavos(recebimento.valorRecebidoCentavos), troco: Quantia.deCentavos(recebimento.trocoCentavos) }
        : undefined;
      if (pedido.registrarRetirada(valores)) {
        await s.salvarPedido(pedido, loja.id);
        await s.publicar(this.retirado(pedido, loja, agora, valores), pedido.id);
      }
      return visaoDoPedido(pedido, loja);
    });
    this.avisarPedido(idPedido, v.status, tenantAtual().idTenant);
    return v;
  }

  /** Ambiente local (aba Testes): encerra os pedidos em andamento, de qualquer dia. */
  async encerrarPedidosDeTeste(): Promise<{ encerrados: number }> {
    const encerrados = await this.repositorio.emTransacao(async (s) => {
      const loja = await s.loja();
      let total = 0;
      for (const pedido of await s.pedidosDoPainel(diaNaLoja(this.relogio()))) {
        if (!pedido.encerrarParaTeste()) continue;
        await s.salvarPedido(pedido, loja.id);
        total++;
      }
      return total;
    });
    this.canal.avisar({ sala: salaDaFila(tenantAtual().idTenant), evento: 'fila', dados: {} });
    return { encerrados };
  }

  /** O painel marca o canal de origem (balcão, telefone, WhatsApp) antes de confirmar. */
  definirCanal(idPedido: string, canal: CanalDoPedido): Promise<VisaoDoPedido> {
    return this.alterar(idPedido, (pedido) => pedido.definirCanal(canal));
  }

  /** DC-13. */
  definirPagamento(
    idPedido: string,
    forma: FormaDePagamento,
    trocoParaCentavos?: number,
    modalidade?: ModalidadeDoCartao,
  ): Promise<VisaoDoPedido> {
    const troco = trocoParaCentavos !== undefined ? Quantia.deCentavos(trocoParaCentavos) : undefined;
    return this.alterar(idPedido, (pedido) => pedido.definirPagamento(forma, troco, modalidade));
  }

  /**
   * UC06: o balcão digita o telefone e recebe o nome e o último endereço de entrega, se o
   * cliente já pediu antes. Telefone inválido é erro (promessa rejeitada, não exceção
   * síncrona: regressão de 25/11/2026); cliente novo devolve nulo.
   */
  async buscarCliente(telefone: string): Promise<ClienteConhecido | null> {
    const digitos = Telefone.de(telefone).digitos;
    return this.repositorio.emTransacao(async (s) => (await s.clientePorTelefone(digitos)) ?? null);
  }

  /**
   * DC-14 (CO-02): confere, pede a cobrança ao Pagamentos e só então grava número,
   * cobrança e o evento PedidoAptoParaProducao juntos. Se outra confirmação pegou o
   * mesmo número do dia (conflito de versão da Loja), repete; o Pagamentos devolve a
   * mesma cobrança para o mesmo pedido.
   */
  async confirmarPedido(idPedido: string, autorizacao: { foraDoHorario?: boolean } = {}): Promise<VisaoDoPedido> {
    const agora = this.relogio();
    const pedido = await this.repositorio.emTransacao(async (s) => {
      const [loja, p] = [await s.loja(), await s.pedido(idPedido)];
      loja.confirmar(p, agora, autorizacao); // só confere: esta transação não grava nada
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
          loja.confirmar(p, agora, autorizacao);
          exigir(
            p.total().centavos === pedido.totalCentavos,
            'PEDIDO_MUDOU',
            'O carrinho mudou durante a confirmação. Confira e confirme de novo.',
          );
          p.registrarCobranca(cobranca);
          await s.salvarLoja(loja);
          await s.salvarPedido(p, loja.id);
          if (p.status === 'EmProducao') await s.publicar(this.aptoParaProducao(p, loja, agora), p.id);
          return { ...visaoDoPedido(p, loja), situacaoDoPagamento: cobranca.status, ...(p.status === 'AguardandoPagamento' ? { cobranca } : {}) };
        }).then((v) => {
          this.avisarPedido(v.id, v.status, tenantAtual().idTenant);
          return v;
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
  async aoReceberPagamentoAprovado(evento: PagamentoAprovado): Promise<void> {
    const agora = this.relogio();
    const mudou = await this.repositorio.emTransacao(async (s) => {
      if (!(await s.registrarNaInbox(evento.id, 'pedidos'))) return false;
      const [loja, pedido] = [await s.loja(), await s.pedido(evento.dados.idPedido)];
      if (!pedido.registrarPagamentoAprovado()) return false;
      await s.salvarPedido(pedido, loja.id);
      await s.publicar(this.aptoParaProducao(pedido, loja, agora), pedido.id);
      return true;
    });
    if (mudou) this.avisarPedido(evento.dados.idPedido, 'EmProducao', evento.idTenant);
  }

  /** CO-05 (caminho 2b): a cozinha terminou; o pedido fica Pronto e o cliente vê na hora. */
  async aoReceberPedidoPronto(evento: PedidoPronto): Promise<void> {
    const mudou = await this.repositorio.emTransacao(async (s) => {
      if (!(await s.registrarNaInbox(evento.id, 'pedidos'))) return false;
      const [loja, pedido] = [await s.loja(), await s.pedido(evento.dados.idPedido)];
      if (!pedido.registrarPronto()) return false;
      await s.salvarPedido(pedido, loja.id);
      return true;
    });
    if (mudou) this.avisarPedido(evento.dados.idPedido, 'Pronto', evento.idTenant);
  }

  /**
   * Loja nova cadastrada no console (UC20): nasce fechada (horário vazio) e sem bairros, até
   * o gestor configurar (UC10). Sem horário, a Loja ficaria aberta.
   */
  aoReceberTenantProvisionado(evento: TenantProvisionado): Promise<void> {
    return this.repositorio.emTransacao(async (s) => {
      if (!(await s.registrarNaInbox(evento.id, 'pedidos'))) return;
      const existe = await s.loja().then(
        () => true,
        (erro: unknown) => {
          if (erro instanceof NaoEncontrado) return false;
          throw erro;
        },
      );
      if (existe) return;
      const loja = Loja.criar(evento.dados.idTenant, evento.dados.nomeDaLoja, new Date(evento.ocorridoEm));
      loja.definirHorario(HorarioDeFuncionamento.deTexto(''));
      await s.salvarLoja(loja);
    });
  }

  /** FachadaDePedidos (DC-22, mensagem 1): o que vai ao entregador. */
  resumoParaEntrega(idPedido: string): Promise<ResumoParaEntrega> {
    return this.repositorio.emTransacao(async (s) => (await s.pedido(idPedido)).resumoParaEntrega());
  }

  /** DC-15 (2c): o entregador saiu; o cliente vê "Saiu para entrega". */
  aoReceberEntregaIniciada(evento: EntregaIniciada): Promise<void> {
    return this.mudarPelaEntrega(evento.id, evento.dados.idPedido, evento.idTenant, (p) => p.registrarSaida(evento.dados.idEntrega));
  }

  /** DC-15 (2d): o entregador deu baixa; o pedido fecha. */
  aoReceberEntregaConcluida(evento: EntregaConcluida): Promise<void> {
    return this.mudarPelaEntrega(evento.id, evento.dados.idPedido, evento.idTenant, (p) => p.registrarEntrega());
  }

  /** "Não consegui entregar" (decisão de 25/11/2026): o pedido volta à fila com o motivo. */
  aoReceberEntregaMalSucedida(evento: EntregaMalSucedida): Promise<void> {
    const { idPedido, idEntrega, motivo } = evento.dados;
    return this.mudarPelaEntrega(evento.id, idPedido, evento.idTenant, (p) =>
      p.registrarEntregaNaoFeita(idEntrega, motivo, new Date(evento.ocorridoEm)),
    );
  }

  private async mudarPelaEntrega(idEvento: string, idPedido: string, idTenant: string, mudar: (p: Pedido) => boolean): Promise<void> {
    let status: StatusDoPedido | undefined;
    await this.repositorio.emTransacao(async (s) => {
      if (!(await s.registrarNaInbox(idEvento, 'pedidos'))) return;
      const [loja, pedido] = [await s.loja(), await s.pedido(idPedido)];
      if (!mudar(pedido)) return;
      await s.salvarPedido(pedido, loja.id);
      status = pedido.status;
    });
    if (status) this.avisarPedido(idPedido, status, idTenant);
  }

  /** Avisa o acompanhamento do cliente e a fila do painel (RF-73), depois de gravar. */
  private avisarPedido(idPedido: string, status: StatusDoPedido, idTenant: string): void {
    this.canal.avisar({ sala: salaDoPedido(idPedido), evento: 'pedido', dados: { idPedido, status } });
    this.canal.avisar({ sala: salaDaFila(idTenant), evento: 'fila', dados: {} });
  }

  /**
   * Toda mudança na montagem renova as promoções do pedido inteiro (2ª pizza e entrega
   * grátis), perguntadas ao Cardápio fora da transação do Pedidos (regra R6).
   */
  private async alterar(idPedido: string, mudar: (pedido: Pedido, loja: Loja) => void): Promise<VisaoDoPedido> {
    const promocoes = await this.cardapio.promocoesDoPedido();
    return this.repositorio.emTransacao(async (s) => {
      const [loja, pedido] = [await s.loja(), await s.pedido(idPedido)];
      mudar(pedido, loja);
      pedido.atualizarPromocoes(promocoes);
      await s.salvarPedido(pedido, loja.id);
      return visaoDoPedido(pedido, loja);
    });
  }

  private retirado(
    pedido: Pedido,
    loja: Loja,
    agora: Date,
    valores?: { valorRecebido: Quantia; troco: Quantia },
  ): PedidoRetirado {
    const { idPagamento, forma } = pedido;
    exigir(idPagamento && forma, 'PEDIDO_NAO_CONFIRMADO', 'Pedido sem confirmação.');
    // No cartão, o balcão passou o valor do pedido, sem troco (Pagamentos confere).
    const recebido = forma === 'CartaoNaEntrega' ? { valorRecebido: pedido.total(), troco: Quantia.ZERO } : valores;
    return {
      id: novoId(),
      tipo: 'PedidoRetirado',
      idTenant: loja.idTenant,
      ocorridoEm: agora.toISOString(),
      dados: {
        idPedido: pedido.id,
        idPagamento,
        forma,
        valorRecebidoCentavos: recebido?.valorRecebido.centavos ?? 0,
        trocoCentavos: recebido?.troco.centavos ?? 0,
      },
    };
  }

  private aptoParaProducao(pedido: Pedido, loja: Loja, agora: Date): PedidoAptoParaProducao {
    return {
      id: novoId(),
      tipo: 'PedidoAptoParaProducao',
      idTenant: loja.idTenant,
      ocorridoEm: agora.toISOString(),
      dados: pedido.dadosDaComanda(),
    };
  }
}
