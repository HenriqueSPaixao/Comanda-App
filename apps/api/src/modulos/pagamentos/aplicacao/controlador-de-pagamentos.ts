import type {
  Cobranca,
  EntregaConcluida,
  PagamentoAprovado,
  PagamentoDivergente,
  PagamentoExpirado,
  PedidoCancelado,
  PedidoRetirado,
} from '@comanda/contratos';
import { Logger } from '@nestjs/common';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import type { FachadaDePagamentos, PedidoDeCobranca, SituacaoDoPagamento } from '../../../comum/fachadas';
import { tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { NaoEncontrado } from '../../../comum/infra/erros';
import { Pagamento, type QuemLiberou } from '../dominio/pagamento';
import { type AdaptadorDoGateway, type CobrancaPixNoGateway, EstornoRecusado, GatewaySimulado, type NotificacaoRecebida } from '../infra/gateway-pix';
import type { RepositorioDePagamentos } from '../infra/repositorio-de-pagamentos';

/** Como terminou o webhook. A rota responde 401 só na assinatura inválida; o resto é 200. */
export type ResultadoDoWebhook = 'AssinaturaInvalida' | 'Ignorado' | 'Pendente' | 'Divergente' | 'Aprovado' | 'JaAprovado' | 'Expirado' | 'Estornado';

/** O que uma rodada da conferência periódica fez numa loja. */
export interface ResumoDaConferencia {
  conferidos: number;
  aprovados: number;
  expirados: number;
  divergentes: number;
  /** Estornos que tinham ficado no meio do caminho e foram refeitos (UC08). */
  estornos: number;
}

/**
 * A conferência só olha o Pix criado há mais de 2 min: o aviso do gateway costuma chegar
 * antes, e ela é a rede de segurança para o aviso perdido (decisão de 26/11/2026).
 */
const ESPERA_ANTES_DE_CONFERIR_MS = 2 * 60_000;

type EventoDePagamentos = PagamentoAprovado | PagamentoExpirado | PagamentoDivergente;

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
   * assinatura; pergunta ao gateway a situação real da cobrança e só então aplica ao
   * pagamento, com o evento na outbox na mesma transação. Webhook repetido não muda nada.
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
    return this.aplicarSituacao(idTransacao, noGateway, idWebhook);
  }

  /**
   * Conferência periódica, numa loja (decisão de 26/11/2026): pergunta ao gateway pelos Pix
   * ainda pendentes e aplica o que ele disser, pelo mesmo caminho do webhook. Pega o Pix pago
   * cujo aviso se perdeu (servidor fora do ar) e o Pix que venceu sem pagamento.
   */
  async conferirPendentes(): Promise<ResumoDaConferencia> {
    const antes = new Date(this.relogio().getTime() - ESPERA_ANTES_DE_CONFERIR_MS);
    const transacoes = await this.repositorio.emTransacao((s) => s.pixPendentes(antes));
    const resumo: ResumoDaConferencia = { conferidos: 0, aprovados: 0, expirados: 0, divergentes: 0, estornos: 0 };
    // O estorno pedido que não teve resposta (gateway fora do ar, app reiniciado) é refeito aqui.
    for (const idPagamento of await this.repositorio.emTransacao((s) => s.estornosPendentes())) {
      await this.estornar(idPagamento);
      resumo.estornos++;
    }
    for (const idTransacao of transacoes) {
      let noGateway: CobrancaPixNoGateway;
      try {
        noGateway = await this.gateway.consultarCobrancaPix(idTransacao);
      } catch (erro) {
        this.registro.warn(`Conferência do Pix ${idTransacao}: o gateway não respondeu (${String(erro)}). Fica para a próxima rodada.`);
        continue;
      }
      const resultado = await this.aplicarSituacao(idTransacao, noGateway);
      resumo.conferidos++;
      if (resultado === 'Aprovado') resumo.aprovados++;
      else if (resultado === 'Expirado') resumo.expirados++;
      else if (resultado === 'Divergente') resumo.divergentes++;
    }
    return resumo;
  }

  /**
   * O gestor conferiu no gateway e liberou o Pix pago com outro valor (decisão de 26/11/2026):
   * o pagamento é aprovado, com quem liberou, e o pedido vai à cozinha pelo evento de sempre.
   */
  async liberarPixDivergente(idPagamento: string, quem: QuemLiberou): Promise<void> {
    await this.repositorio.emTransacao(async (s) => {
      const pagamento = await s.porId(idPagamento);
      if (!pagamento.liberar(quem, this.relogio())) return;
      await s.salvar(pagamento);
      await s.publicar(this.evento<PagamentoAprovado>('PagamentoAprovado', { idPedido: pagamento.idPedido }), pagamento.id);
      this.registro.log(`Pix ${pagamento.id} pago com valor diferente liberado por ${quem.nome} (${quem.id}).`);
    });
  }

  /**
   * UC08 (decisões de 27/11/2026): a loja cancelou o pedido. Sem dinheiro dentro, o pagamento
   * só deixa de valer (o Pix ainda aberto é cancelado no gateway). Com o dinheiro dentro, vale a
   * escolha da loja: estorno pelo gateway, devolver à mão ou compensar. O estorno sai fora da
   * transação do banco; se o gateway não responder, a conferência periódica refaz.
   */
  async aoReceberPedidoCancelado(evento: PedidoCancelado): Promise<void> {
    const { idPagamento, devolucao } = evento.dados;
    if (!idPagamento) return;
    const depois = await this.repositorio.emTransacao(async (s): Promise<{ estornar?: boolean; cancelarCobranca?: string } | undefined> => {
      if (!(await s.registrarNaInbox(evento.id, 'pagamentos'))) return undefined;
      const pagamento = await s.porId(idPagamento);
      const { status } = pagamento;
      if (status === 'Pendente' || status === 'PendenteRecebimento') {
        pagamento.cancelar();
        await s.salvar(pagamento);
        return status === 'Pendente' && pagamento.idTransacaoExterna ? { cancelarCobranca: pagamento.idTransacaoExterna } : {};
      }
      if (status !== 'Aprovado' && status !== 'Divergente') return {};
      if (devolucao === 'Estornar' && pagamento.forma === 'Pix') {
        pagamento.pedirEstorno();
        await s.salvar(pagamento);
        return { estornar: true };
      }
      if (devolucao === 'Compensar') pagamento.compensar();
      else {
        pagamento.devolverAMao(
          devolucao === 'DevolverAMao' ? 'Devolva ao cliente pela chave Pix dele.' : 'Pedido cancelado sem a escolha da devolução: confira com o cliente.',
        );
      }
      await s.salvar(pagamento);
      return {};
    });
    if (depois?.cancelarCobranca) {
      try {
        await this.gateway.cancelarCobrancaPix(depois.cancelarCobranca, `${idPagamento}-cancelamento`);
      } catch (erro) {
        // Se o cliente ainda pagar o Pix antigo, a conferência acha e estorna.
        this.registro.warn(`Cancelar a cobrança do pagamento ${idPagamento} no gateway falhou: ${String(erro)}.`);
      }
    }
    if (depois?.estornar) await this.estornar(idPagamento);
  }

  /**
   * Pede o estorno ao gateway e grava a resposta. Recusa definitiva: a loja devolve à mão, com o
   * motivo. Gateway fora do ar: fica "EstornoPedido", e a conferência tenta de novo (a chave de
   * idempotência impede devolver duas vezes).
   */
  async estornar(idPagamento: string): Promise<void> {
    const pagamento = await this.repositorio.emTransacao((s) => s.porId(idPagamento));
    const idTransacao = pagamento.idTransacaoExterna;
    if (pagamento.status !== 'EstornoPedido' || !idTransacao) return;
    let recusa: string | undefined;
    try {
      await this.gateway.estornarPix(idTransacao, `${idPagamento}-estorno`);
    } catch (erro) {
      if (!(erro instanceof EstornoRecusado)) {
        this.registro.warn(`Estorno do pagamento ${idPagamento}: o gateway não respondeu (${String(erro)}). A conferência tenta de novo.`);
        return;
      }
      recusa = erro.message;
    }
    await this.repositorio.emTransacao(async (s) => {
      const atual = await s.porId(idPagamento);
      if (recusa) atual.devolverAMao(`${recusa} Devolva ao cliente à mão.`);
      else atual.confirmarEstorno(this.relogio());
      await s.salvar(atual);
    });
    if (recusa) this.registro.error(`Estorno do pagamento ${idPagamento} recusado: ${recusa}`);
  }

  /** Fila e fechamento do dia: a situação de cada pagamento, de uma vez. */
  situacoesDosPagamentos(ids: readonly string[]): Promise<SituacaoDoPagamento[]> {
    return this.repositorio.emTransacao(async (s) =>
      (await s.porIds(ids)).map((p) => {
        const e = p.copiaDoEstado();
        return {
          idPagamento: e.id,
          status: e.status,
          valorCentavos: e.valor.centavos,
          ...(e.valorRecebido ? { valorRecebidoCentavos: e.valorRecebido.centavos } : {}),
          ...(e.motivoDevolucao ? { motivoDevolucao: e.motivoDevolucao } : {}),
        };
      }),
    );
  }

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

  /**
   * Só no ambiente local, com o gateway simulado: faz o papel do cliente pagando no app
   * do banco e do gateway avisando, pelo mesmo caminho do webhook de verdade. O valor
   * diferente serve ao teste do Pix divergente.
   */
  async simularPagamentoPix(idPagamento: string, valorCentavos?: number): Promise<ResultadoDoWebhook> {
    const { gateway, pagamento, idTransacao } = await this.pixSimulado(idPagamento);
    gateway.pagar(idTransacao, valorCentavos ?? pagamento.valor.centavos);
    return this.confirmarPagamento({ consulta: {}, cabecalhos: {}, corpo: { idTransacao } });
  }

  /** Só no ambiente local: vence o Pix na hora e aplica como a conferência faria. */
  async simularExpiracaoPix(idPagamento: string): Promise<ResultadoDoWebhook> {
    const { gateway, idTransacao } = await this.pixSimulado(idPagamento);
    gateway.expirar(idTransacao);
    return this.aplicarSituacao(idTransacao, await gateway.consultarCobrancaPix(idTransacao));
  }

  /**
   * O que o gateway disse sobre a cobrança, aplicado ao pagamento (webhook e conferência).
   * Pago com o valor certo: aprovado. Pago com outro valor: divergente, à espera do gestor.
   * Vencido: expirado, e o pedido é cancelado. Nada se repete.
   */
  private aplicarSituacao(idTransacao: string, noGateway: CobrancaPixNoGateway, idWebhook?: string): Promise<ResultadoDoWebhook> {
    return this.repositorio.emTransacao(async (s) => {
      const pagamento = await s.porTransacao(idTransacao);
      if (!pagamento) return 'Ignorado';
      if (idWebhook) await s.marcarWebhookProcessado(idWebhook, pagamento.id);
      const agora = this.relogio();

      if (noGateway.situacao === 'Estornada') {
        if (pagamento.status === 'Estornado') return 'Estornado';
        if (pagamento.status !== 'EstornoPedido' && pagamento.status !== 'Aprovado' && pagamento.status !== 'Divergente') return 'Ignorado';
        if (pagamento.status !== 'EstornoPedido') {
          this.registro.warn(`Pix ${idTransacao} estornado fora do Comanda (painel do gateway): confira o pedido ${pagamento.idPedido}.`);
        }
        pagamento.confirmarEstorno(agora);
        await s.salvar(pagamento);
        return 'Estornado';
      }

      if (noGateway.situacao === 'Expirada') {
        if (!pagamento.expirar()) return pagamento.status === 'Expirado' ? 'Expirado' : 'Ignorado';
        await s.salvar(pagamento);
        await s.publicar(this.evento<PagamentoExpirado>('PagamentoExpirado', { idPedido: pagamento.idPedido }), pagamento.id);
        this.codigos.delete(idTransacao);
        return 'Expirado';
      }
      if (noGateway.situacao !== 'Paga') return 'Pendente';

      if (pagamento.status === 'Cancelado') {
        // O cliente pagou o Pix antigo de um pedido já cancelado: o dinheiro volta pelo estorno,
        // que a conferência periódica faz em seguida.
        pagamento.pagoDepoisDeCancelado();
        await s.salvar(pagamento);
        this.registro.warn(`Pix ${idTransacao} pago depois do cancelamento do pedido ${pagamento.idPedido}: estorno pedido.`);
        return 'Ignorado';
      }

      if (noGateway.valorCentavos !== pagamento.valor.centavos || (noGateway.referencia && noGateway.referencia !== pagamento.id)) {
        if (pagamento.marcarDivergente(Quantia.deCentavos(noGateway.valorCentavos), agora)) {
          this.registro.error(
            `Pix ${idTransacao} pago com valor ou referência diferente do pagamento ${pagamento.id}: espera o gestor conferir no gateway.`,
          );
          await s.salvar(pagamento);
          await s.publicar(
            this.evento<PagamentoDivergente>('PagamentoDivergente', { idPedido: pagamento.idPedido, valorPagoCentavos: noGateway.valorCentavos }),
            pagamento.id,
          );
          this.codigos.delete(idTransacao);
        }
        return 'Divergente';
      }
      if (pagamento.status !== 'Pendente' && pagamento.status !== 'Aprovado') {
        // Pago depois de vencido não acontece no Pix; se acontecer, o dinheiro precisa voltar ao cliente.
        this.registro.error(`Pix ${idTransacao} pago, mas o pagamento ${pagamento.id} está ${pagamento.status}: conferir e devolver pelo gateway.`);
        return 'Ignorado';
      }
      if (!pagamento.aprovar(agora)) return 'JaAprovado';
      await s.salvar(pagamento);
      await s.publicar(this.evento<PagamentoAprovado>('PagamentoAprovado', { idPedido: pagamento.idPedido }), pagamento.id);
      this.codigos.delete(idTransacao);
      return 'Aprovado';
    });
  }

  private async pixSimulado(idPagamento: string): Promise<{ gateway: GatewaySimulado; pagamento: Pagamento; idTransacao: string }> {
    const gateway = this.gateway;
    if (!(gateway instanceof GatewaySimulado)) {
      throw new NaoEncontrado('SIMULACAO_INDISPONIVEL', 'A simulação de Pix só existe no ambiente local.');
    }
    const pagamento = await this.repositorio.emTransacao((s) => s.porId(idPagamento));
    const idTransacao = pagamento.idTransacaoExterna;
    exigir(pagamento.forma === 'Pix', 'NAO_E_PIX', 'Este pagamento não é Pix.');
    exigir(idTransacao, 'PIX_SEM_COBRANCA', 'Este Pix ainda não tem cobrança.');
    return { gateway, pagamento, idTransacao };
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

  private evento<E extends EventoDePagamentos>(tipo: E['tipo'], dados: E['dados']): E {
    return { id: novoId(), tipo, idTenant: tenantAtual().idTenant, ocorridoEm: this.relogio().toISOString(), dados } as E;
  }
}
