import { Body, Controller, Delete, Get, Header, HttpCode, Inject, Param, Post, Put, Query, Req } from '@nestjs/common';
import {
  idDoCaminho,
  inteiro,
  inteiroOpcional,
  listaDeTextos,
  objeto,
  texto,
  textoOpcional,
  umDe,
} from '../../../comum/api/entrada';
import type { EscolhaNoCombo, PontoNoMapa } from '@comanda/contratos';
import { Exige, type RequisicaoComQuem } from '../../../comum/api/guarda-de-acesso';
import { NaoRegistra, Registra, doPedido, emReais, oPedido } from '../../../comum/api/registro-de-acoes';
import { ErroDeEntrada } from '../../../comum/infra/erros';
import { CANAIS_DO_PEDIDO } from '../dominio/pedido';
import { booleanoOpcional } from '../../../comum/api/entrada';
import type { DadosDoEndereco } from '../dominio/endereco-de-entrega';
import { ControladorDePedidos, type VisaoDoPedido } from '../aplicacao/controlador-de-pedidos';
import { tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { APPS_INSTALAVEIS, type AppInstalavel, manifestoDoApp } from './manifesto';

const DEVOLUCOES = ['Estornar', 'DevolverAMao', 'Compensar'] as const;

function lerEndereco(corpo: Record<string, unknown>): DadosDoEndereco | undefined {
  if (corpo.endereco === undefined || corpo.endereco === null) return undefined;
  const e = objeto(corpo.endereco);
  const complemento = textoOpcional(e, 'complemento');
  const referencia = textoOpcional(e, 'referencia');
  return {
    logradouro: texto(e, 'logradouro'),
    numero: texto(e, 'numero'),
    bairro: texto(e, 'bairro'),
    ...(complemento !== undefined ? { complemento } : {}),
    ...(referencia !== undefined ? { referencia } : {}),
  };
}

/** O ponto de entrega que a tela mandou (RF-78): do aparelho ou lido de um link. */
function lerPonto(corpo: Record<string, unknown>): PontoNoMapa | undefined {
  if (corpo.ponto === undefined || corpo.ponto === null) return undefined;
  const p = objeto(corpo.ponto);
  const numero = (campo: string) => {
    const valor = p[campo];
    if (typeof valor !== 'number' || !Number.isFinite(valor)) throw new ErroDeEntrada(campo, `O campo ${campo} deve ser um número.`);
    return valor;
  };
  const precisao = p.precisaoM === undefined || p.precisaoM === null ? undefined : numero('precisaoM');
  return { latitude: numero('latitude'), longitude: numero('longitude'), ...(precisao !== undefined ? { precisaoM: precisao } : {}) };
}

function lerEscolhas(corpo: Record<string, unknown>): EscolhaNoCombo[] {
  if (!Array.isArray(corpo.escolhas)) throw new ErroDeEntrada('escolhas', 'O campo escolhas deve ser uma lista.');
  return corpo.escolhas.map((valor) => {
    const e = objeto(valor);
    const idSegundoSabor = textoOpcional(e, 'idSegundoSabor');
    return {
      idGrupo: texto(e, 'idGrupo'),
      idItem: texto(e, 'idItem'),
      idsOpcoes: listaDeTextos(e, 'idsOpcoes'),
      ...(idSegundoSabor ? { idSegundoSabor } : {}),
    };
  });
}

/**
 * Rotas HTTP do Pedidos (camada api): as telas LJ-01 a LJ-04 do cliente.
 * Sem login no Ciclo 1 (captura mínima): quem tem o id do pedido acompanha o pedido.
 */
@Controller('api')
export class RotasDePedidos {
  constructor(@Inject(ControladorDePedidos) private readonly controlador: ControladorDePedidos) {}

  /** LJ-01: aberta ou fechada; LJ-03: bairros, taxas e pedido mínimo. */
  @Get('loja/funcionamento')
  funcionamento() {
    return this.controlador.consultarLoja();
  }

  /** O manifesto do app instalável: a loja do cliente, o painel ou a cozinha (27/11/2026). */
  @Get('loja/manifesto')
  @Header('Content-Type', 'application/manifest+json; charset=utf-8')
  @Header('Cache-Control', 'no-cache')
  async manifesto(@Query('app') app?: string) {
    const qual: AppInstalavel = APPS_INSTALAVEIS.find((a) => a === app) ?? 'loja';
    const { icone } = await this.controlador.consultarLoja();
    return manifestoDoApp(qual, { nome: tenantAtual().nome, ...(icone ? { icone } : {}) });
  }

  @Post('pedidos')
  iniciar() {
    return this.controlador.iniciarPedido();
  }

  @Get('pedidos/:id')
  consultar(@Param('id') id: string) {
    return this.controlador.consultarPeloLink(idDoCaminho(id));
  }

  /** LJ-04, "Fazer o pedido de novo" depois do Pix expirado: devolve o carrinho novo. */
  @Post('pedidos/:id/refazer')
  refazer(@Param('id') id: string) {
    return this.controlador.refazerPedido(idDoCaminho(id));
  }

  /**
   * PN-03, UC08 (27/11/2026): gestor ou balcão cancela o pedido, com o motivo e, com o dinheiro
   * dentro, a escolha da devolução (Estornar, DevolverAMao ou Compensar, com o combinado).
   */
  @Post('painel/pedidos/:id/cancelamento')
  @Exige('pedido.cancelar')
  @HttpCode(200)
  @Registra<VisaoDoPedido>(({ corpo, resposta }) => ({ texto: cancelamentoNoRegistro(resposta.numero, corpo), alvo: doPedido(resposta.id) }))
  cancelar(@Param('id') id: string, @Body() corpo: unknown, @Req() req: RequisicaoComQuem) {
    const quem = req.quem;
    if (!quem) throw new ErroDeEntrada('sessao', 'Entre de novo para cancelar o pedido.');
    const c = objeto(corpo);
    const devolucao = c.devolucao === undefined || c.devolucao === null ? undefined : umDe(c, 'devolucao', DEVOLUCOES);
    const compensacao = textoOpcional(c, 'compensacao');
    return this.controlador.cancelarPedido(
      idDoCaminho(id),
      { motivo: texto(c, 'motivo'), ...(devolucao ? { devolucao } : {}), ...(compensacao !== undefined ? { compensacao } : {}) },
      { id: quem.id, nome: quem.nome },
    );
  }

  /** PN-03, RF-72 (01/12/2026): o gestor ou o balcão muda o tempo prometido ao cliente. */
  @Put('painel/pedidos/:id/tempo')
  @Exige('fila')
  @Registra<VisaoDoPedido>(({ resposta: r }) => ({
    texto: `mudou o tempo prometido ${r.numero ? `do pedido nº ${r.numero}` : 'de um pedido'} para ${r.tempoEstimadoMin} min`,
    alvo: doPedido(r.id),
  }))
  alterarTempo(@Param('id') id: string, @Body() corpo: unknown) {
    return this.controlador.alterarTempo(idDoCaminho(id), inteiro(objeto(corpo), 'minutos'));
  }

  /** PN-03: o gestor conferiu no gateway o Pix pago com outro valor e libera para a cozinha. */
  @Post('painel/pedidos/:id/liberar-pix')
  @Exige('pagamento.liberar')
  @HttpCode(204)
  @Registra<{ id: string; numero?: number }>(({ resposta }) => ({
    texto: `liberou para a cozinha ${oPedido(resposta.numero)}, pago com Pix de valor diferente`,
    alvo: doPedido(resposta.id),
  }))
  liberarPix(@Param('id') id: string, @Req() req: RequisicaoComQuem) {
    const quem = req.quem;
    if (!quem) throw new ErroDeEntrada('sessao', 'Entre de novo para liberar o Pix.');
    return this.controlador.liberarPixDivergente(idDoCaminho(id), { id: quem.id, nome: quem.nome });
  }

  /** LJ-02, botão G (CO-01). */
  @Post('pedidos/:id/itens')
  adicionarItem(@Param('id') id: string, @Body() corpo: unknown) {
    const c = objeto(corpo);
    const idSegundoSabor = textoOpcional(c, 'idSegundoSabor');
    const observacao = textoOpcional(c, 'observacao');
    return this.controlador.adicionarItem(idDoCaminho(id), {
      idItem: texto(c, 'idItem'),
      idsOpcoes: listaDeTextos(c, 'idsOpcoes'),
      quantidade: inteiro(c, 'quantidade'),
      ...(idSegundoSabor ? { idSegundoSabor } : {}),
      ...(observacao !== undefined ? { observacao } : {}),
    });
  }

  /** LJ-02 do combo (RF-81). */
  @Post('pedidos/:id/combos')
  adicionarCombo(@Param('id') id: string, @Body() corpo: unknown) {
    const c = objeto(corpo);
    const observacao = textoOpcional(c, 'observacao');
    return this.controlador.adicionarCombo(idDoCaminho(id), {
      idCombo: texto(c, 'idCombo'),
      escolhas: lerEscolhas(c),
      quantidade: inteiro(c, 'quantidade'),
      ...(observacao !== undefined ? { observacao } : {}),
    });
  }

  /** Painel: canal de origem do pedido lançado pelo balcão (só o painel marca canal que não é o site). */
  @Put('pedidos/:id/canal')
  @Exige('lancamento')
  @NaoRegistra('o canal é marcado antes de o pedido existir de verdade; o pedido lançado aparece na fila com o canal')
  definirCanal(@Param('id') id: string, @Body() corpo: unknown) {
    return this.controlador.definirCanal(idDoCaminho(id), umDe(objeto(corpo), 'canal', CANAIS_DO_PEDIDO));
  }

  /** PN-03: a fila do balcão (pedidos em andamento e os do dia). */
  @Get('painel/pedidos')
  @Exige('fila')
  pedidosDoPainel() {
    return this.controlador.listarPedidosDoPainel();
  }

  /** Aba Testes (ambiente local, como todo o painel sem login): encerra os pedidos de teste em andamento. */
  @Post('painel/testes/encerrar')
  @Exige('testes')
  @NaoRegistra('só no ambiente local (aba Testes)')
  encerrarPedidosDeTeste() {
    return this.controlador.encerrarPedidosDeTeste();
  }

  /** PN-03, botão E: o cliente retirou no balcão. No dinheiro, vão o valor recebido e o troco (F). */
  @Post('pedidos/:id/retirada')
  @Exige('retirada')
  @Registra<VisaoDoPedido>(({ corpo, resposta: r }) => ({
    texto: `entregou no balcão ${oPedido(r.numero)}${
      typeof corpo.valorRecebidoCentavos === 'number'
        ? ` (recebeu ${emReais(corpo.valorRecebidoCentavos)}, troco de ${emReais(Number(corpo.trocoCentavos ?? 0))})`
        : ''
    }`,
    alvo: doPedido(r.id),
  }))
  registrarRetirada(@Param('id') id: string, @Body() corpo: unknown) {
    const c = objeto(corpo ?? {});
    const valor = inteiroOpcional(c, 'valorRecebidoCentavos');
    const troco = inteiroOpcional(c, 'trocoCentavos');
    return this.controlador.registrarRetirada(
      idDoCaminho(id),
      valor !== undefined ? { valorRecebidoCentavos: valor, trocoCentavos: troco ?? 0 } : undefined,
    );
  }

  /** LJ-03, botão K. */
  @Delete('pedidos/:id/itens/:idLinha')
  removerItem(@Param('id') id: string, @Param('idLinha') idLinha: string) {
    return this.controlador.removerItem(idDoCaminho(id), idDoCaminho(idLinha, 'Item'));
  }

  /** LJ-03, campos A a E. */
  @Put('pedidos/:id/entrega')
  definirEntrega(@Param('id') id: string, @Body() corpo: unknown) {
    const c = objeto(corpo);
    const endereco = lerEndereco(c);
    return this.controlador.definirEntrega(
      idDoCaminho(id),
      umDe(c, 'tipo', ['Entrega', 'Retirada'] as const),
      { nome: texto(c, 'nome'), telefone: texto(c, 'telefone') },
      endereco,
      endereco ? lerPonto(c) : undefined,
    );
  }

  /** LJ-03 e PN-07: o link do Google Maps (ou as coordenadas) que o cliente colou (RF-78, regra 5). */
  @Post('localizacao/leitura')
  @HttpCode(200)
  lerLocalizacao(@Body() corpo: unknown) {
    return this.controlador.lerPonto(texto(objeto(corpo), 'texto'));
  }

  /** LJ-03, campos F e G. */
  @Put('pedidos/:id/pagamento')
  definirPagamento(@Param('id') id: string, @Body() corpo: unknown) {
    const c = objeto(corpo);
    // O domínio confere o resto: Pix já pago só no balcão, cartão com crédito ou débito.
    const modalidade = c.modalidade === undefined || c.modalidade === null ? undefined : umDe(c, 'modalidade', ['Credito', 'Debito'] as const);
    return this.controlador.definirPagamento(
      idDoCaminho(id),
      umDe(c, 'forma', ['Pix', 'Dinheiro', 'PixManual', 'CartaoNaEntrega'] as const),
      inteiroOpcional(c, 'trocoParaCentavos'),
      modalidade,
    );
  }

  /** LJ-03, botão I (CO-02). */
  @Post('pedidos/:id/confirmacao')
  @HttpCode(200)
  confirmar(@Param('id') id: string, @Body() corpo: unknown) {
    // Só o balcão pode lançar com a loja fechada: o domínio recusa para o pedido do site.
    const foraDoHorario = booleanoOpcional(objeto(corpo ?? {}), 'autorizarForaDoHorario') ?? false;
    return this.controlador.confirmarPedido(idDoCaminho(id), { foraDoHorario });
  }

  /** UC06: o balcão busca o cliente pelo telefone (nome e último endereço). */
  @Get('painel/clientes/:telefone')
  @Exige('lancamento')
  buscarCliente(@Param('telefone') telefone: string) {
    return this.controlador.buscarCliente(telefone);
  }
}

/** RF-74: "cancelou o pedido nº 12: Cliente desistiu; Pix: estorno pelo app". */
function cancelamentoNoRegistro(numero: number | undefined, corpo: Record<string, unknown>): string {
  const dinheiro =
    corpo.devolucao === 'Estornar'
      ? '; Pix: estorno pelo app'
      : corpo.devolucao === 'DevolverAMao'
        ? '; Pix: a loja devolve à mão'
        : corpo.devolucao === 'Compensar'
          ? `; compensação: ${String(corpo.compensacao ?? '')}`
          : '';
  return `cancelou ${oPedido(numero)}: ${String(corpo.motivo)}${dinheiro}`;
}
