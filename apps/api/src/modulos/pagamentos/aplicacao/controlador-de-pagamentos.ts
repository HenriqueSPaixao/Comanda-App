import type { Cobranca, EntregaConcluida, PagamentoAprovado, PedidoRetirado } from '@comanda/contratos';
import { Logger } from '@nestjs/common';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import type { FachadaDePagamentos, PedidoDeCobranca } from '../../../comum/fachadas';
import { tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { NaoEncontrado } from '../../../comum/infra/erros';
import { Pagamento } from '../dominio/pagamento';
import { type AdaptadorDoGateway, GatewaySimulado, type NotificacaoRecebida } from '../infra/gateway-pix';
import type { RepositorioDePagamentos } from '../infra/repositorio-de-pagamentos';

/** Como terminou o webhook. A rota responde 401 só na assinatura inválida; o resto é 200. */
export type ResultadoDoWebhook = 'AssinaturaInvalida' | 'Ignorado' | 'Pendente' | 'Divergente' | 'Aprovado' | 'JaAprovado';

interface CodigoPix {
  qrCode: string;
  copiaECola: string;
}

/** Códigos Pix guardados em memória (a LJ-04 relê o pedido a cada poucos segundos). */
const LIMITE_DE_CODIGOS = 1000;

/**
 * ControladorDePagamentos: a Fachada do módulo Pagamentos (artefato 18 §3.1) e o
 * controlador do webhook do Pix (DC-17). O gateway é chamado fora das transações do
 * banco: uma resposta lenta dele não segura conexão.
 */
export class ControladorDePagamentos implements FachadaDePagamentos {
  private readonly registro = new Logger('ControladorDePagamentos');
  private readonly codigos = new Map<string, CodigoPix>();

  constructor(
    private readonly repositorio: RepositorioDePagamentos,
    private readonly gateway: AdaptadorDoGateway,
    private readonly relogio: () => Date = () => new Date(),
  ) {}

  /**
   * DC-16: cria o pagamento do pedido e, no Pix, a cobrança no gateway.
   * Pedir de novo para o mesmo pedido devolve o mesmo pagamento (o Pedidos pode
   * repetir a confirmação se a gravação dele falhar), e o gateway devolve a mesma
   * cobrança, porque a chave de idempotência é o id do pagamento.
   */
  async solicitarCobranca(pedido: PedidoDeCobranca): Promise<Cobranca> {
    const pagamento = await this.repositorio.emTransacao(async (s) => {
      const valor = Quantia.deCentavos(pedido.valorCentavos);
      const existente = await s.porPedido(pedido.idPedido);
      if (existente) {
        exigir(
          existente.forma === pedido.forma && existente.valor.igual(valor),
          'COBRANCA_DIVERGENTE',
          'Este pedido já tem um pagamento com outra forma ou outro valor.',
        );
        return existente;
      }
      const troco = pedido.trocoParaCentavos !== undefined ? Quantia.deCentavos(pedido.trocoParaCentavos) : undefined;
      const novo = Pagamento.criar(pedido.idPedido, valor, pedido.forma, troco);
      await s.salvar(novo);
      return novo;
    });
    if (pagamento.forma !== 'Pix' || pagamento.status !== 'Pendente') return pagamento.comoCobranca();

    const idExistente = pagamento.idTransacaoExterna;
    if (idExistente) return this.cobrancaPix(pagamento, await this.codigoPix(idExistente));

    const pix = await this.gateway.criarCobrancaPix(pagamento.id, pagamento.valor.centavos);
    await this.repositorio.emTransacao(async (s) => {
      const p = await s.porId(pagamento.id);
      p.associarTransacao(this.gateway.nome, pix.idTransacao); // DC-16, 4
      await s.salvar(p);
    });
    const codigo = { qrCode: pix.qrCode ?? '', copiaECola: pix.copiaECola };
    this.guardarCodigo(pix.idTransacao, codigo);
    return this.cobrancaPix(pagamento, codigo);
  }

  /** LJ-04 ao recarregar: situação do pagamento e, no Pix pendente, o código para pagar. */
  async consultarCobranca(idPagamento: string): Promise<Cobranca> {
    const pagamento = await this.repositorio.emTransacao((s) => s.porId(idPagamento));
    const idTransacao = pagamento.idTransacaoExterna;
    if (pagamento.forma !== 'Pix' || pagamento.status !== 'Pendente' || !idTransacao) return pagamento.comoCobranca();
    return this.cobrancaPix(pagamento, await this.codigoPix(idTransacao));
  }

  /**
   * DC-17 (CO-03): webhook do gateway. Registra a notificação, válida ou não; confere a
   * assinatura; pergunta ao gateway a situação real da cobrança e só então aprova o
   * pagamento e grava o evento PagamentoAprovado na outbox, na mesma transação.
   * Webhook repetido não muda nada.
   */
  async confirmarPagamento(notificacao: NotificacaoRecebida): Promise<ResultadoDoWebhook> {
    const leitura = this.gateway.lerNotificacao(notificacao);
    const idWebhook = await this.repositorio.emTransacao((s) =>
      s.registrarWebhook({
        gateway: this.gateway.nome,
        assinaturaValida: leitura.assinaturaValida,
        ...(leitura.idTransacao ? { idTransacao: leitura.idTransacao } : {}),
        payload: { consulta: notificacao.consulta, corpo: notificacao.corpo },
      }),
    );
    if (!leitura.assinaturaValida) {
      this.registro.warn(`Webhook do ${this.gateway.nome} com assinatura inválida (registro ${idWebhook}).`);
      return 'AssinaturaInvalida';
    }
    const idTransacao = leitura.idTransacao;
    if (!idTransacao) return 'Ignorado';

    // DC-17, 2: a notificação só diz qual cobrança mudou; quem diz se foi paga é o gateway.
    const noGateway = await this.gateway.consultarCobrancaPix(idTransacao);
    return this.repositorio.emTransacao(async (s) => {
      const pagamento = await s.porTransacao(idTransacao);
      if (!pagamento) return 'Ignorado';
      await s.marcarWebhookProcessado(idWebhook, pagamento.id);
      if (noGateway.situacao !== 'Paga') return 'Pendente';
      if (noGateway.valorCentavos !== pagamento.valor.centavos || (noGateway.referencia && noGateway.referencia !== pagamento.id)) {
        this.registro.error(
          `Pix ${idTransacao} pago com valor ou referência diferente do pagamento ${pagamento.id}: não foi aprovado. Conferir no gateway.`,
        );
        return 'Divergente';
      }
      if (!pagamento.aprovar(this.relogio())) return 'JaAprovado';
      await s.salvar(pagamento);
      await s.publicar(this.pagamentoAprovado(pagamento), pagamento.id);
      this.codigos.delete(idTransacao);
      return 'Aprovado';
    });
  }

  /**
   * Só no ambiente local, com o gateway simulado: faz o papel do cliente pagando no app
   * do banco e do gateway avisando, pelo mesmo caminho do webhook de verdade.
   */
  /**
   * Retirada no balcão (decisões de 16 e 17/11/2026): no dinheiro, o balcão informou o valor
   * recebido e o troco, e o pagamento passa a Recebido. O Pix já estava aprovado. Evento
   * repetido não muda nada (inbox).
   */
  aoReceberPedidoRetirado(evento: PedidoRetirado): Promise<void> {
    return this.repositorio.emTransacao(async (s) => {
      if (!(await s.registrarNaInbox(evento.id, 'pagamentos'))) return;
      // Dinheiro e cartão na entrega são recebidos na hora; o Pix já estava aprovado.
      if (evento.dados.forma !== 'Dinheiro' && evento.dados.forma !== 'CartaoNaEntrega') return;
      const pagamento = await s.porId(evento.dados.idPagamento);
      const recebido = pagamento.registrarRecebimento(
        Quantia.deCentavos(evento.dados.valorRecebidoCentavos),
        Quantia.deCentavos(evento.dados.trocoCentavos),
        this.relogio(),
      );
      if (recebido) await s.salvar(pagamento);
    });
  }

  /** DC-18: a baixa do entregador. Já pago não muda nada; dinheiro e cartão viram Recebido. */
  aoReceberEntregaConcluida(evento: EntregaConcluida): Promise<void> {
    return this.repositorio.emTransacao(async (s) => {
      if (!(await s.registrarNaInbox(evento.id, 'pagamentos'))) return;
      if (evento.dados.tipoBaixa === 'JaPagoOnline') return;
      const pagamento = await s.porId(evento.dados.idPagamento);
      const recebido = pagamento.registrarRecebimento(
        Quantia.deCentavos(evento.dados.valorRecebidoCentavos),
        Quantia.deCentavos(evento.dados.trocoCentavos),
        this.relogio(),
      );
      if (recebido) await s.salvar(pagamento);
    });
  }

  async simularPagamentoPix(idPagamento: string): Promise<ResultadoDoWebhook> {
    if (!(this.gateway instanceof GatewaySimulado)) {
      throw new NaoEncontrado('SIMULACAO_INDISPONIVEL', 'A simulação de Pix só existe no ambiente local.');
    }
    const pagamento = await this.repositorio.emTransacao((s) => s.porId(idPagamento));
    const idTransacao = pagamento.idTransacaoExterna;
    exigir(pagamento.forma === 'Pix', 'NAO_E_PIX', 'Este pagamento não é Pix.');
    exigir(idTransacao, 'PIX_SEM_COBRANCA', 'Este Pix ainda não tem cobrança.');
    this.gateway.pagar(idTransacao, pagamento.valor.centavos);
    return this.confirmarPagamento({ consulta: {}, cabecalhos: {}, corpo: { idTransacao } });
  }

  private async codigoPix(idTransacao: string): Promise<CodigoPix> {
    const guardado = this.codigos.get(idTransacao);
    if (guardado) return guardado;
    const pix = await this.gateway.consultarCobrancaPix(idTransacao);
    const codigo = { qrCode: pix.qrCode ?? '', copiaECola: pix.copiaECola };
    this.guardarCodigo(idTransacao, codigo);
    return codigo;
  }

  private guardarCodigo(idTransacao: string, codigo: CodigoPix): void {
    if (this.codigos.size >= LIMITE_DE_CODIGOS) {
      const maisAntigo = this.codigos.keys().next().value;
      if (maisAntigo !== undefined) this.codigos.delete(maisAntigo);
    }
    this.codigos.set(idTransacao, codigo);
  }

  private cobrancaPix(pagamento: Pagamento, codigo: CodigoPix): Cobranca {
    const cobranca = pagamento.comoCobranca(codigo);
    if (this.gateway.simulado) cobranca.simulada = true;
    return cobranca;
  }

  private pagamentoAprovado(pagamento: Pagamento): PagamentoAprovado {
    return {
      id: novoId(),
      tipo: 'PagamentoAprovado',
      idTenant: tenantAtual().idTenant,
      ocorridoEm: this.relogio().toISOString(),
      dados: { idPedido: pagamento.idPedido },
    };
  }
}
