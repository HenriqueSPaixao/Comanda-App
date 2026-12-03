import { existsSync } from 'node:fs';
import { type Kysely, sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { diaNaLoja } from './comum/dominio/data';
import { novoId } from './comum/dominio/id';
import { Quantia } from './comum/dominio/quantia';
import { criarBanco } from './comum/infra/banco';
import { lerConfiguracao } from './comum/infra/configuracao';
import { executarNoTenant } from './comum/infra/contexto-do-tenant';
import { DistribuidorDeEventos } from './comum/infra/distribuidor-de-eventos';
import { ControladorDoCardapio } from './modulos/cardapio/aplicacao/controlador-do-cardapio';
import { Cardapio } from './modulos/cardapio/dominio/cardapio';
import { type BancoDoCardapio, RepositorioDeCardapios } from './modulos/cardapio/infra/repositorio-de-cardapios';
import { AssinanteDeEventosDePagamentos } from './modulos/pagamentos/api/assinante-de-eventos';
import { ControladorDePagamentos } from './modulos/pagamentos/aplicacao/controlador-de-pagamentos';
import { GatewaySimulado } from './modulos/pagamentos/infra/gateway-pix';
import { type BancoDePagamentos, RepositorioDePagamentos } from './modulos/pagamentos/infra/repositorio-de-pagamentos';
import { ControladorDePedidos } from './modulos/pedidos/aplicacao/controlador-de-pedidos';
import { HorarioDeFuncionamento } from './modulos/pedidos/dominio/horario-de-funcionamento';
import { Loja } from './modulos/pedidos/dominio/loja';
import { type BancoDePedidos, RepositorioDePedidos } from './modulos/pedidos/infra/repositorio-de-pedidos';
import { AssinanteDeEventosDoPedidos } from './modulos/pedidos/api/assinante-de-eventos';

// Rodadas 2 e 3 de ponta a ponta no PostgreSQL do docker compose (porta 5433), com os três
// módulos ligados como no monólito: Pedidos chama Cardápio e Pagamentos pelas Fachadas, e
// o distribuidor leva os eventos de uma outbox ao assinante do outro módulo.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');
const config = lerConfiguracao({ BANCO_HOST: 'localhost', BANCO_PORTA: '5433', ...process.env });
const bancoCardapio = criarBanco<BancoDoCardapio>(config, 'mod_cardapio');
const bancoPedidos = criarBanco<BancoDePedidos>(config, 'mod_pedidos');
const bancoPagamentos = criarBanco<BancoDePagamentos>(config, 'mod_pagamentos');

const cardapios = new RepositorioDeCardapios(bancoCardapio);
const pedidos = new RepositorioDePedidos(bancoPedidos);
const cardapio = new ControladorDoCardapio(cardapios);
const gateway = new GatewaySimulado();
const repositorioDePagamentos = new RepositorioDePagamentos(bancoPagamentos);
const pagamentos = new ControladorDePagamentos(repositorioDePagamentos, gateway);
/** A conferência periódica só olha o Pix com mais de 2 min: este relógio está 3 min à frente. */
const conferencia = new ControladorDePagamentos(repositorioDePagamentos, gateway, () => new Date(Date.now() + 3 * 60_000));
const controlador = new ControladorDePedidos(pedidos, cardapio, pagamentos);
const distribuidor = new DistribuidorDeEventos(criarBanco(config, 'comanda_distribuidor'));
new AssinanteDeEventosDoPedidos(distribuidor, controlador).onModuleInit();
new AssinanteDeEventosDePagamentos(distribuidor, pagamentos).onModuleInit();
// A API rodando no Docker também distribui: a cozinha dela pode receber os pedidos deste teste.
const bancoCozinha = criarBanco<Record<string, never>>(config, 'mod_cozinha');
/** Eventos criados à mão neste teste: a inbox não tem tenant e sai pelos ids. */
const eventosDoTeste: string[] = [];

const tenant = { idTenant: novoId(), nome: 'Pizzaria de Teste', dominio: 'teste.localhost' };
const noTenant = <T>(fn: () => Promise<T>) => executarNoTenant(tenant, fn);
const ids = { calabresa: '', coca: '', media: '', catupiry: '' };
const contato = { nome: 'Carla M.', telefone: '(31) 99999-0000' };
const endereco = { logradouro: 'Rua das Flores', numero: '120', bairro: 'centro' };

async function apagar<B>(db: Kysely<B>, tabelas: string[]): Promise<void> {
  await db.transaction().execute(async (trx) => {
    await sql`select set_config('app.tenant_id', ${tenant.idTenant}, true)`.execute(trx);
    for (const t of tabelas) await sql`delete from ${sql.table(t)} where tenant_id = ${tenant.idTenant}`.execute(trx);
  });
}

beforeAll(async () => {
  await noTenant(() =>
    cardapios.emTransacao(async (s) => {
      const c = Cardapio.criar(tenant.idTenant);
      const media = c.cadastrarOpcao('Média', 'Tamanho', Quantia.deReais(46), 'Tradicionais');
      const catupiry = c.cadastrarOpcao('Catupiry', 'Borda', Quantia.deReais(10));
      const pizzas = c.salvarCategoria(undefined, 'Pizzas', 1);
      const bebidas = c.salvarCategoria(undefined, 'Bebidas', 2);
      ids.calabresa = c.salvarItem(pizzas.id, undefined, { nome: 'Calabresa', admiteMeioAMeio: true, idsOpcoes: [media.id, catupiry.id] }).id;
      ids.coca = c.salvarItem(bebidas.id, undefined, { nome: 'Coca-Cola 2 L', preco: Quantia.deReais(12), admiteMeioAMeio: false, idsOpcoes: [] }).id;
      ids.media = media.id;
      ids.catupiry = catupiry.id;
      await s.salvar(c);
    }),
  );
  await noTenant(() =>
    pedidos.emTransacao(async (s) => {
      const loja = Loja.criar(tenant.idTenant, tenant.nome, new Date());
      loja.definirRegrasDeEntrega(Quantia.deReais(30), 40);
      loja.definirHorario(HorarioDeFuncionamento.deTexto('dom=00:00-24:00;seg=00:00-24:00;ter=00:00-24:00;qua=00:00-24:00;qui=00:00-24:00;sex=00:00-24:00;sab=00:00-24:00'));
      loja.cadastrarZona('Centro', Quantia.deReais(6));
      await s.salvarLoja(loja);
    }),
  );
});

afterAll(async () => {
  // A inbox não tem tenant: sai pelos ids dos eventos que o Pagamentos publicou neste teste.
  const eventos = await bancoPagamentos.selectFrom('pagamentos.outbox').select('id').where('tenant_id', '=', tenant.idTenant).execute();
  const idsDePagamentos = [...eventos.map((e) => e.id), ...eventosDoTeste];
  if (idsDePagamentos.length > 0) await bancoPedidos.deleteFrom('pedidos.inbox').where('evento_id', 'in', idsDePagamentos).execute();
  const dePedidos = (await bancoPedidos.selectFrom('pedidos.outbox').select('id').where('tenant_id', '=', tenant.idTenant).execute()).map((e) => e.id);
  if (dePedidos.length > 0) {
    await bancoPagamentos.deleteFrom('pagamentos.inbox').where('evento_id', 'in', dePedidos).execute();
    await sql`delete from cozinha.inbox where evento_id in (${sql.join(dePedidos)})`.execute(bancoCozinha);
  }
  await apagar(bancoCozinha, ['cozinha.etapa_producao', 'cozinha.comanda_producao', 'cozinha.fila_producao', 'cozinha.outbox']);
  await apagar(bancoPedidos, ['pedidos.outbox', 'pedidos.linha_opcao', 'pedidos.linha_item', 'pedidos.pedido', 'pedidos.endereco_entrega', 'pedidos.cliente', 'pedidos.zona_entrega', 'pedidos.loja']);
  await apagar(bancoPagamentos, ['pagamentos.webhook_recebido', 'pagamentos.outbox', 'pagamentos.pagamento']);
  await apagar(bancoCardapio, ['cardapio.item_opcao', 'cardapio.item_cardapio', 'cardapio.categoria', 'cardapio.opcao_customizacao', 'cardapio.cardapio']);
  await Promise.all([bancoCardapio.destroy(), bancoPedidos.destroy(), bancoPagamentos.destroy(), bancoCozinha.destroy(), distribuidor.onApplicationShutdown()]);
});

/** O caminho da LJ-01 à LJ-03, até antes de confirmar. */
async function montarPedido(forma: 'Pix' | 'Dinheiro', trocoParaCentavos?: number): Promise<string> {
  const { id } = await controlador.iniciarPedido();
  await controlador.adicionarItem(id, { idItem: ids.calabresa, idsOpcoes: [ids.media, ids.catupiry], quantidade: 1, observacao: 'sem cebola' });
  await controlador.adicionarItem(id, { idItem: ids.coca, idsOpcoes: [], quantidade: 1 });
  await controlador.definirEntrega(id, 'Entrega', contato, endereco);
  await controlador.definirPagamento(id, forma, trocoParaCentavos);
  return id;
}

/** O dia da loja (AAAA-MM-DD) de um instante ISO, como a numeração dos pedidos. */
const diaDoPedido = (iso: string) => diaNaLoja(new Date(iso));

/** Distribui os eventos até o pedido chegar onde se espera (a API no Docker também distribui). */
async function esperarPedido(id: string, chegou: (v: Awaited<ReturnType<typeof controlador.consultarPedido>>) => boolean) {
  let v = await controlador.consultarPedido(id);
  for (let tentativa = 0; tentativa < 20 && !chegou(v); tentativa++) {
    await distribuidor.distribuirPendentes({ idTenant: tenant.idTenant });
    v = await controlador.consultarPedido(id);
    if (!chegou(v)) await new Promise((r) => setTimeout(r, 250));
  }
  return v;
}

async function confirmarComPix(): Promise<{ id: string; idPagamento: string; idTransacao: string; totalCentavos: number }> {
  const id = await montarPedido('Pix');
  const v = await controlador.confirmarPedido(id);
  const idPagamento = v.cobranca?.idPagamento ?? '';
  return { id, idPagamento, idTransacao: `simulado-${idPagamento}`, totalCentavos: v.totalCentavos };
}

describe('Pix antes do piloto (26/11/2026): expirado, aviso perdido e valor diferente', () => {
  it('o Pix expira: a conferência cancela o pedido, e "fazer de novo" monta outro carrinho igual', () =>
    noTenant(async () => {
      const { id, idTransacao, totalCentavos } = await confirmarComPix();
      gateway.expirar(idTransacao);
      expect((await pagamentos.conferirPendentes()).expirados).toBe(0); // ainda não passou o tempo de espera
      expect((await conferencia.conferirPendentes()).expirados).toBe(1);
      expect((await conferencia.conferirPendentes()).expirados).toBe(0); // não confere de novo

      const v = await esperarPedido(id, (p) => p.status === 'Cancelado');
      expect(v).toMatchObject({ status: 'Cancelado', situacaoDoPagamento: 'Expirado', cancelamento: { motivo: 'PixExpirado' } });
      expect(v.cobranca).toBeUndefined();

      const novo = await controlador.refazerPedido(id);
      expect(novo).toMatchObject({ status: 'EmMontagem', tipo: 'Entrega', forma: 'Pix', totalCentavos });
      expect(novo.id).not.toBe(id);
      expect(novo.linhas.map((l) => l.nome)).toEqual(['Calabresa', 'Coca-Cola 2 L']);
      expect(novo.numero).toBeUndefined();
    }));

  it('o cliente pagou, mas o aviso do gateway se perdeu: a conferência aprova e o pedido vai à cozinha', () =>
    noTenant(async () => {
      const { id, idTransacao, totalCentavos } = await confirmarComPix();
      gateway.pagar(idTransacao, totalCentavos);
      expect((await conferencia.conferirPendentes()).aprovados).toBe(1);
      expect(await esperarPedido(id, (p) => p.status === 'EmProducao')).toMatchObject({ status: 'EmProducao', situacaoDoPagamento: 'Aprovado' });
    }));

  it('Pix com outro valor: o pedido espera com o aviso, e só vai à cozinha quando o gestor libera', () =>
    noTenant(async () => {
      const { id, idPagamento } = await confirmarComPix();
      expect(await pagamentos.simularPagamentoPix(idPagamento, 640)).toBe('Divergente');
      expect(await pagamentos.simularPagamentoPix(idPagamento, 640)).toBe('Divergente'); // aviso repetido

      const v = await esperarPedido(id, (p) => p.pixDivergente !== undefined);
      expect(v).toMatchObject({ status: 'AguardandoPagamento', situacaoDoPagamento: 'Divergente', pixDivergente: { valorPagoCentavos: 640 } });
      const naFila = (await controlador.listarPedidosDoPainel()).find((p) => p.id === id);
      expect(naFila?.pixDivergente?.valorPagoCentavos).toBe(640);

      const ana = { id: novoId(), nome: 'Ana Gestora' };
      await controlador.liberarPixDivergente(id, ana);
      const liberado = await esperarPedido(id, (p) => p.status === 'EmProducao');
      expect(liberado).toMatchObject({ status: 'EmProducao', situacaoDoPagamento: 'Aprovado' });
      expect(liberado.pixDivergente).toBeUndefined();
      const gravado = await noTenant(() =>
        bancoPagamentos.transaction().execute(async (trx) => {
          await sql`select set_config('app.tenant_id', ${tenant.idTenant}, true)`.execute(trx);
          return trx.selectFrom('pagamentos.pagamento').select(['liberado_por_nome', 'valor_recebido']).where('id', '=', idPagamento).executeTakeFirst();
        }),
      );
      expect(gravado).toMatchObject({ liberado_por_nome: 'Ana Gestora', valor_recebido: '6.40' });
    }));

  it('liberar só vale para o Pix com outro valor', () =>
    noTenant(async () => {
      const { id } = await confirmarComPix();
      await expect(controlador.liberarPixDivergente(id, { id: novoId(), nome: 'Ana' })).rejects.toThrow(/valor diferente/);
      await expect(controlador.refazerPedido(id)).rejects.toThrow(/Pix expirou/);
    }));
});

describe('Cancelar pedido (UC08, 27/11/2026)', () => {
  const ana = { id: novoId(), nome: 'Ana Gestora' };
  const lerSituacao = async (id: string) => (await esperarPedido(id, (v) => v.situacaoDoPagamento === 'Cancelado')).situacaoDoPagamento;

  it('dinheiro na cozinha: cancela com motivo e quem; o evento leva o pagamento e a cobrança deixa de valer', () =>
    noTenant(async () => {
      const id = await montarPedido('Dinheiro');
      const confirmado = await controlador.confirmarPedido(id);
      expect(confirmado).toMatchObject({ status: 'EmProducao', cancelavel: true });
      expect(confirmado.devolucoesPossiveis).toBeUndefined();

      const v = await controlador.cancelarPedido(id, { motivo: 'Cliente desistiu' }, ana);
      expect(v).toMatchObject({ status: 'Cancelado', cancelamento: { motivo: 'PelaLoja', texto: 'Cliente desistiu', quem: 'Ana Gestora' } });
      expect(v.cancelavel).toBeUndefined();
      await expect(controlador.cancelarPedido(id, { motivo: 'De novo' }, ana)).rejects.toThrow(/já foi cancelado/);

      const [evento] = await bancoPedidos.selectFrom('pedidos.outbox').select(['payload']).where('agregado_id', '=', id).where('tipo', '=', 'PedidoCancelado').execute();
      const dados = (typeof evento?.payload === 'string' ? JSON.parse(evento.payload) : evento?.payload) as { dados: { idPedido: string; idPagamento?: string } };
      expect(dados.dados).toMatchObject({ idPedido: id, idPagamento: confirmado.cobranca?.idPagamento ?? expect.any(String) });
      expect(await lerSituacao(id)).toBe('Cancelado');

      // Fechamento do dia: o cancelado vem com o motivo e quem cancelou.
      const doDia = await controlador.pedidosParaOFechamento(confirmado.confirmadoEm ? diaDoPedido(confirmado.confirmadoEm) : '', []);
      expect(doDia.find((p) => p.idPedido === id)).toMatchObject({ status: 'Cancelado', cancelamento: { motivo: 'PelaLoja', texto: 'Cliente desistiu', quem: 'Ana Gestora' } });
    }));

  it('Pix pago: a escolha da devolução é obrigatória, e a compensação diz o combinado', () =>
    noTenant(async () => {
      const { id, idPagamento } = await confirmarComPix();
      await pagamentos.simularPagamentoPix(idPagamento);
      const pago = await esperarPedido(id, (v) => v.status === 'EmProducao');
      expect(pago.devolucoesPossiveis).toEqual(['Estornar', 'Compensar']);
      await expect(controlador.cancelarPedido(id, { motivo: 'Cliente desistiu' }, ana)).rejects.toThrow(/dinheiro já entrou/);
      await expect(controlador.cancelarPedido(id, { motivo: 'Cliente desistiu', devolucao: 'Compensar' }, ana)).rejects.toThrow(/combinado/);
    }));

  it('estorno pelo gateway: o Pix volta; recusado, a loja devolve à mão com o motivo', () =>
    noTenant(async () => {
      const cancelado = (idPedido: string, idPagamento: string) => {
        const evento = {
          id: novoId(),
          tipo: 'PedidoCancelado' as const,
          idTenant: tenant.idTenant,
          ocorridoEm: new Date().toISOString(),
          dados: { idPedido, idPagamento, devolucao: 'Estornar' as const },
        };
        eventosDoTeste.push(evento.id);
        return evento;
      };
      const situacao = async (idPagamento: string) => (await pagamentos.situacoesDosPagamentos([idPagamento]))[0];

      const a = await confirmarComPix();
      await pagamentos.simularPagamentoPix(a.idPagamento);
      await pagamentos.aoReceberPedidoCancelado(cancelado(a.id, a.idPagamento));
      expect((await situacao(a.idPagamento))?.status).toBe('Estornado');
      expect((await gateway.consultarCobrancaPix(a.idTransacao)).situacao).toBe('Estornada');

      const b = await confirmarComPix();
      await pagamentos.simularPagamentoPix(b.idPagamento);
      gateway.recusarEstornos = true;
      try {
        await pagamentos.aoReceberPedidoCancelado(cancelado(b.id, b.idPagamento));
      } finally {
        gateway.recusarEstornos = false;
      }
      expect(await situacao(b.idPagamento)).toMatchObject({ status: 'ADevolver', motivoDevolucao: expect.stringMatching(/recusou o estorno.*Devolva ao cliente à mão/) });
    }));
});

describe('Tempo prometido (RF-72, 01/12/2026)', () => {
  it('o balcão muda o tempo do pedido em andamento, e o cliente vê quando a loja mudou', () =>
    noTenant(async () => {
      const id = await montarPedido('Dinheiro');
      expect((await controlador.confirmarPedido(id)).tempoEstimadoMin).toBe(40);
      const v = await controlador.alterarTempo(id, 70);
      expect(v.tempoEstimadoMin).toBe(70);
      expect(v.tempoAlteradoEm).toEqual(expect.any(String));
      const relido = await controlador.consultarPeloLink(id);
      expect(relido).toMatchObject({ tempoEstimadoMin: 70, tempoAlteradoEm: v.tempoAlteradoEm });
      await expect(controlador.alterarTempo(id, 300)).rejects.toThrow(/5 a 240/);
    }));
});

describe('Mensagens com falha no console (27/11/2026)', () => {
  it('a que esgotou as 10 tentativas aparece com o último erro; "tentar de novo" volta a distribuir', async () => {
    const id = novoId();
    const evento = { id, tipo: 'PagamentoExpirado', idTenant: tenant.idTenant, ocorridoEm: new Date().toISOString(), dados: { idPedido: novoId() } };
    await bancoPedidos
      .insertInto('pedidos.outbox')
      .values({ id, tenant_id: tenant.idTenant, tipo: evento.tipo, agregado_id: evento.dados.idPedido, payload: JSON.stringify(evento), publicado_em: null, tentativas: 10 })
      .execute();

    const parada = (await distribuidor.mensagensComFalha()).find((m) => m.id === id);
    expect(parada).toMatchObject({ modulo: 'pedidos', tipo: 'PagamentoExpirado', idTenant: tenant.idTenant, tentativas: 10 });
    expect(await distribuidor.tentarDeNovo('pedidos', id)).toBe(true);
    expect(await distribuidor.tentarDeNovo('pedidos', id)).toBe(false); // já saiu da lista
    await expect(distribuidor.tentarDeNovo('outro' as 'pedidos', id)).rejects.toThrow(/módulo/);

    // O pedido do evento não existe: a nova tentativa falha de novo e o erro fica gravado.
    await distribuidor.distribuirPendentes({ idTenant: tenant.idTenant });
    const linha = await bancoPedidos.selectFrom('pedidos.outbox').select(['tentativas', 'ultimo_erro', 'publicado_em']).where('id', '=', id).executeTakeFirst();
    expect(linha?.publicado_em).toBeNull();
    expect(linha?.tentativas).toBeGreaterThanOrEqual(1);
    expect(linha?.ultimo_erro).toMatch(/Pedido/);
  });
});

describe('Fazer Pedido (UC01) de ponta a ponta', () => {
  it('carrinho: cota no Cardápio, soma a taxa da zona e remove item', () =>
    noTenant(async () => {
      const { id } = await controlador.iniciarPedido();
      let v = await controlador.adicionarItem(id, { idItem: ids.calabresa, idsOpcoes: [ids.media, ids.catupiry], quantidade: 2 });
      expect(v.linhas[0]).toMatchObject({ nome: 'Calabresa', opcoes: ['Média', 'Catupiry'], precoUnitarioCentavos: 5600, subtotalCentavos: 11200 });
      v = await controlador.adicionarItem(id, { idItem: ids.coca, idsOpcoes: [], quantidade: 1 });
      v = await controlador.definirEntrega(id, 'Entrega', contato, endereco);
      expect(v).toMatchObject({ subtotalCentavos: 12400, taxaEntregaCentavos: 600, totalCentavos: 13000 });

      const coca = v.linhas[1]?.id ?? '';
      v = await controlador.removerItem(id, coca);
      expect(v.linhas).toHaveLength(1);

      // Recarregar a página lê o mesmo pedido do banco.
      const relido = await controlador.consultarPedido(id);
      expect(relido).toMatchObject({ status: 'EmMontagem', totalCentavos: 11800, cliente: { nome: 'Carla M.', telefone: '5531999990000' } });
      expect(relido.endereco).toMatchObject({ logradouro: 'Rua das Flores', bairro: 'centro' });
    }));

  it('bairro fora da área não entra; retirada não cobra taxa', () =>
    noTenant(async () => {
      const { id } = await controlador.iniciarPedido();
      await controlador.adicionarItem(id, { idItem: ids.coca, idsOpcoes: [], quantidade: 3 });
      await expect(controlador.definirEntrega(id, 'Entrega', contato, { ...endereco, bairro: 'Lugar Nenhum' })).rejects.toThrow(/não entrega neste bairro/);
      const v = await controlador.definirEntrega(id, 'Retirada', contato);
      expect(v).toMatchObject({ tipo: 'Retirada', taxaEntregaCentavos: 0, totalCentavos: 3600 });
    }));

  it('dinheiro: confirma, numera, vai para a cozinha e grava o evento na outbox', () =>
    noTenant(async () => {
      const id = await montarPedido('Dinheiro', 10000);
      const v = await controlador.confirmarPedido(id);
      expect(v).toMatchObject({ status: 'EmProducao', tempoEstimadoMin: 40, situacaoDoPagamento: 'PendenteRecebimento' });
      expect(v.numero).toBeGreaterThan(0);
      expect(v.cobranca).toBeUndefined();

      const eventos = await bancoPedidos
        .selectFrom('pedidos.outbox')
        .select(['tipo', 'payload'])
        .where('agregado_id', '=', id)
        .execute();
      expect(eventos.map((e) => e.tipo)).toEqual(['PedidoAptoParaProducao']);
      await expect(controlador.adicionarItem(id, { idItem: ids.coca, idsOpcoes: [], quantidade: 1 })).rejects.toThrow(/não pode mais ser alterado/);
    }));

  it('Pix: confirma aguardando pagamento, com o código do gateway simulado', () =>
    noTenant(async () => {
      const id = await montarPedido('Pix');
      const v = await controlador.confirmarPedido(id);
      expect(v).toMatchObject({ status: 'AguardandoPagamento', situacaoDoPagamento: 'Pendente' });
      expect(v.cobranca?.copiaECola).toMatch(/PIX SIMULADO/);
      const relido = await controlador.consultarPedido(id);
      expect(relido.cobranca?.copiaECola).toBe(v.cobranca?.copiaECola);
    }));

  it('Pix (rodada 3): o webhook aprova, o distribuidor leva o pedido à produção e nada se repete', () =>
    noTenant(async () => {
      const id = await montarPedido('Pix');
      const idPagamento = (await controlador.confirmarPedido(id)).cobranca?.idPagamento ?? '';
      const idTransacao = `simulado-${idPagamento}`;
      const webhook = { consulta: {}, cabecalhos: {}, corpo: { idTransacao } };

      // Assinatura que não confere fica registrada e é recusada; antes de pagar, o gateway diz pendente.
      expect(await pagamentos.confirmarPagamento({ ...webhook, corpo: { idTransacao: 'forjado' } })).toBe('AssinaturaInvalida');
      expect(await pagamentos.confirmarPagamento(webhook)).toBe('Pendente');
      expect(await pagamentos.simularPagamentoPix(idPagamento)).toBe('Aprovado');
      expect(await pagamentos.confirmarPagamento(webhook)).toBe('JaAprovado');

      // O evento leva o pedido à produção pelo distribuidor. O do app, se estiver rodando, pode
      // pegar o evento antes e ainda estar entregando: espera a mudança por até 5 s.
      let v = await controlador.consultarPedido(id);
      for (let tentativa = 0; tentativa < 20 && v.status !== 'EmProducao'; tentativa++) {
        await distribuidor.distribuirPendentes({ idTenant: tenant.idTenant });
        v = await controlador.consultarPedido(id);
        if (v.status !== 'EmProducao') await new Promise((r) => setTimeout(r, 250));
      }
      expect(v).toMatchObject({ status: 'EmProducao', situacaoDoPagamento: 'Aprovado' });
      expect(v.cobranca).toBeUndefined();

      // Entrega repetida do mesmo evento: a inbox barra e a cozinha não recebe o pedido duas vezes.
      const [aprovado] = await bancoPagamentos
        .selectFrom('pagamentos.outbox')
        .select(['payload', 'publicado_em'])
        .where('agregado_id', '=', idPagamento)
        .execute();
      expect(aprovado?.publicado_em).not.toBeNull();
      const evento = typeof aprovado?.payload === 'string' ? JSON.parse(aprovado.payload) : aprovado?.payload;
      await controlador.aoReceberPagamentoAprovado(evento);
      const paraCozinha = await bancoPedidos.selectFrom('pedidos.outbox').select('tipo').where('agregado_id', '=', id).execute();
      expect(paraCozinha.map((e) => e.tipo)).toEqual(['PedidoAptoParaProducao']);

      const registros = await noTenant(() =>
        bancoPagamentos.transaction().execute(async (trx) => {
          await sql`select set_config('app.tenant_id', ${tenant.idTenant}, true)`.execute(trx);
          return trx.selectFrom('pagamentos.webhook_recebido').select(['assinatura_valida', 'processado']).where('id_transacao', '=', idTransacao).execute();
        }),
      );
      expect(registros).toHaveLength(3);
      expect(registros.every((r) => r.assinatura_valida && r.processado)).toBe(true);
    }));

  it('duas confirmações ao mesmo tempo recebem números diferentes', () =>
    noTenant(async () => {
      const [a, b] = await Promise.all([montarPedido('Dinheiro'), montarPedido('Dinheiro')]);
      const [va, vb] = await Promise.all([controlador.confirmarPedido(a), controlador.confirmarPedido(b)]);
      expect(va.numero).toBeDefined();
      expect(vb.numero).toBeDefined();
      expect(va.numero).not.toBe(vb.numero);
    }));

  it('retirada no balcão (rodada 4): pronto, retirado com troco, e Pagamentos registra o dinheiro', () =>
    noTenant(async () => {
      const { id } = await controlador.iniciarPedido();
      await controlador.adicionarItem(id, { idItem: ids.coca, idsOpcoes: [], quantidade: 2 });
      await controlador.definirEntrega(id, 'Retirada', contato);
      await controlador.definirPagamento(id, 'Dinheiro');
      expect((await controlador.confirmarPedido(id)).status).toBe('EmProducao');
      await expect(controlador.registrarRetirada(id, { valorRecebidoCentavos: 5000, trocoCentavos: 2600 })).rejects.toThrow(/não pode passar a Entregue/);

      const pronto = { id: novoId(), tipo: 'PedidoPronto' as const, idTenant: tenant.idTenant, ocorridoEm: new Date().toISOString(), dados: { idPedido: id } };
      eventosDoTeste.push(pronto.id);
      await controlador.aoReceberPedidoPronto(pronto);
      const lista = await controlador.listarPedidosDoPainel();
      expect(lista.find((p) => p.id === id)).toMatchObject({ status: 'Pronto', tipo: 'Retirada', totalCentavos: 2400, canal: 'Site' });

      await expect(controlador.registrarRetirada(id, { valorRecebidoCentavos: 5000, trocoCentavos: 2000 })).rejects.toThrow(/troco não confere/);
      const v = await controlador.registrarRetirada(id, { valorRecebidoCentavos: 5000, trocoCentavos: 2600 });
      expect(v.status).toBe('Entregue');
      await controlador.registrarRetirada(id, { valorRecebidoCentavos: 5000, trocoCentavos: 2600 }); // toque repetido
      const eventos = await bancoPedidos.selectFrom('pedidos.outbox').select('tipo').where('agregado_id', '=', id).orderBy('criado_em').execute();
      expect(eventos.map((e) => e.tipo)).toEqual(['PedidoAptoParaProducao', 'PedidoRetirado']);

      // O distribuidor leva PedidoRetirado ao Pagamentos (o da API no Docker também pode levar).
      let situacao = (await controlador.consultarPedido(id)).situacaoDoPagamento;
      for (let tentativa = 0; tentativa < 20 && situacao !== 'Recebido'; tentativa++) {
        await distribuidor.distribuirPendentes({ idTenant: tenant.idTenant });
        situacao = (await controlador.consultarPedido(id)).situacaoDoPagamento;
        if (situacao !== 'Recebido') await new Promise((r) => setTimeout(r, 250));
      }
      expect(situacao).toBe('Recebido');
    }));

  it('lançamento manual (UC06): por telefone, o Pix já pago na chave da loja vai direto à cozinha', () =>
    noTenant(async () => {
      const { id } = await controlador.iniciarPedido();
      await controlador.adicionarItem(id, { idItem: ids.calabresa, idsOpcoes: [ids.media], quantidade: 1 });
      await controlador.definirCanal(id, 'Telefone');
      await controlador.definirEntrega(id, 'Retirada', contato);
      await controlador.definirPagamento(id, 'PixManual');
      const v = await controlador.confirmarPedido(id);
      expect(v).toMatchObject({ status: 'EmProducao', canal: 'Telefone', forma: 'PixManual', situacaoDoPagamento: 'Aprovado' });
      expect(v.cobranca).toBeUndefined();
      const eventos = await bancoPedidos.selectFrom('pedidos.outbox').select('tipo').where('agregado_id', '=', id).execute();
      expect(eventos.map((e) => e.tipo)).toEqual(['PedidoAptoParaProducao']);
    }));

  it('cartão na entrega (RF-84): a retirada no balcão registra o recebimento no cartão', () =>
    noTenant(async () => {
      const { id } = await controlador.iniciarPedido();
      await controlador.adicionarItem(id, { idItem: ids.coca, idsOpcoes: [], quantidade: 1 });
      await controlador.definirCanal(id, 'Balcão');
      await controlador.definirEntrega(id, 'Retirada', contato);
      await controlador.definirPagamento(id, 'CartaoNaEntrega', undefined, 'Debito');
      expect(await controlador.confirmarPedido(id)).toMatchObject({ status: 'EmProducao', situacaoDoPagamento: 'PendenteRecebimento' });

      const pronto = { id: novoId(), tipo: 'PedidoPronto' as const, idTenant: tenant.idTenant, ocorridoEm: new Date().toISOString(), dados: { idPedido: id } };
      eventosDoTeste.push(pronto.id);
      await controlador.aoReceberPedidoPronto(pronto);
      expect((await controlador.registrarRetirada(id)).status).toBe('Entregue');

      let situacao = (await controlador.consultarPedido(id)).situacaoDoPagamento;
      for (let tentativa = 0; tentativa < 20 && situacao !== 'Recebido'; tentativa++) {
        await distribuidor.distribuirPendentes({ idTenant: tenant.idTenant });
        situacao = (await controlador.consultarPedido(id)).situacaoDoPagamento;
        if (situacao !== 'Recebido') await new Promise((r) => setTimeout(r, 250));
      }
      expect(situacao).toBe('Recebido');
    }));

  it('busca o cliente pelo telefone, com o último endereço de entrega (UC06)', () =>
    noTenant(async () => {
      const id = await montarPedido('Dinheiro');
      await controlador.confirmarPedido(id);
      const cliente = await controlador.buscarCliente('31 99999-0000');
      expect(cliente).toMatchObject({ nome: 'Carla M.', endereco: { logradouro: 'Rua das Flores', numero: '120' } });
      expect(await controlador.buscarCliente('(31) 90000-1111')).toBeNull();
      await expect(controlador.buscarCliente('123')).rejects.toThrow(/telefone/i);
    }));
});
