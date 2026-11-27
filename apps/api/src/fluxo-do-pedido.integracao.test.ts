import { existsSync } from 'node:fs';
import { type Kysely, sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
const pagamentos = new ControladorDePagamentos(new RepositorioDePagamentos(bancoPagamentos), new GatewaySimulado());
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
