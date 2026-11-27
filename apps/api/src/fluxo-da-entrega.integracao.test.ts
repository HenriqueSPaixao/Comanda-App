import { existsSync } from 'node:fs';
import type { FormaDePagamento, PontoNoMapa } from '@comanda/contratos';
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
import { ControladorDeEntregas } from './modulos/entregas/aplicacao/controlador-de-entregas';
import { type BancoDeEntregas, RepositorioDeEntregas } from './modulos/entregas/infra/repositorio-de-entregas';
import { AssinanteDeEventosDePagamentos } from './modulos/pagamentos/api/assinante-de-eventos';
import { ControladorDePagamentos } from './modulos/pagamentos/aplicacao/controlador-de-pagamentos';
import { GatewaySimulado } from './modulos/pagamentos/infra/gateway-pix';
import { type BancoDePagamentos, RepositorioDePagamentos } from './modulos/pagamentos/infra/repositorio-de-pagamentos';
import { AssinanteDeEventosDoPedidos } from './modulos/pedidos/api/assinante-de-eventos';
import { ControladorDePedidos } from './modulos/pedidos/aplicacao/controlador-de-pedidos';
import { HorarioDeFuncionamento } from './modulos/pedidos/dominio/horario-de-funcionamento';
import { Loja } from './modulos/pedidos/dominio/loja';
import { type BancoDePedidos, RepositorioDePedidos } from './modulos/pedidos/infra/repositorio-de-pedidos';

// Rodada 5 (UC17) de ponta a ponta no PostgreSQL do docker compose: o painel envia os pedidos
// prontos ao WhatsApp do entregador; pelo link, ele sai, entrega e dá baixa, ou volta sem
// entregar. Entregas pede o resumo ao Pedidos pela Fachada, e os eventos da outbox de
// Entregas mudam o Pedido e o Pagamento pelo distribuidor.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');
const config = lerConfiguracao({ BANCO_HOST: 'localhost', BANCO_PORTA: '5433', ...process.env });
const bancoCardapio = criarBanco<BancoDoCardapio>(config, 'mod_cardapio');
const bancoPedidos = criarBanco<BancoDePedidos>(config, 'mod_pedidos');
const bancoPagamentos = criarBanco<BancoDePagamentos>(config, 'mod_pagamentos');
const bancoEntregas = criarBanco<BancoDeEntregas>(config, 'mod_entregas');
const bancoCozinha = criarBanco<Record<string, never>>(config, 'mod_cozinha');

const cardapios = new RepositorioDeCardapios(bancoCardapio);
const pagamentos = new ControladorDePagamentos(new RepositorioDePagamentos(bancoPagamentos), new GatewaySimulado());
const pedidos = new ControladorDePedidos(new RepositorioDePedidos(bancoPedidos), new ControladorDoCardapio(cardapios), pagamentos);
const entregas = new ControladorDeEntregas(new RepositorioDeEntregas(bancoEntregas), pedidos);
const distribuidor = new DistribuidorDeEventos(criarBanco(config, 'comanda_distribuidor'));
new AssinanteDeEventosDoPedidos(distribuidor, pedidos).onModuleInit();
new AssinanteDeEventosDePagamentos(distribuidor, pagamentos).onModuleInit();
/** Eventos criados à mão (PedidoPronto): a inbox não tem tenant e sai pelos ids. */
const eventosDoTeste: string[] = [];

const tenant = { idTenant: novoId(), nome: 'Pizzaria de Teste', dominio: 'entrega.localhost' };
const noTenant = <T>(fn: () => Promise<T>) => executarNoTenant(tenant, fn);
const ORIGEM = 'https://entrega.localhost';
let idDaCoca = '';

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
      const bebidas = c.salvarCategoria(undefined, 'Bebidas', 1);
      idDaCoca = c.salvarItem(bebidas.id, undefined, { nome: 'Coca-Cola 2 L', preco: Quantia.deReais(12), admiteMeioAMeio: false, idsOpcoes: [] }).id;
      await s.salvar(c);
    }),
  );
  await noTenant(() =>
    new RepositorioDePedidos(bancoPedidos).emTransacao(async (s) => {
      const loja = Loja.criar(tenant.idTenant, tenant.nome, new Date());
      loja.definirRegrasDeEntrega(Quantia.ZERO, 40);
      loja.definirHorario(HorarioDeFuncionamento.deTexto('dom=00:00-24:00;seg=00:00-24:00;ter=00:00-24:00;qua=00:00-24:00;qui=00:00-24:00;sex=00:00-24:00;sab=00:00-24:00'));
      loja.cadastrarZona('Centro', Quantia.deReais(6));
      await s.salvarLoja(loja);
    }),
  );
});

afterAll(async () => {
  const idsDe = async (db: Kysely<never>, tabela: string) =>
    (await sql<{ id: string }>`select id from ${sql.table(tabela)} where tenant_id = ${tenant.idTenant}`.execute(db)).rows.map((r) => r.id);
  const deEntregas = await idsDe(bancoEntregas as never, 'entregas.outbox');
  const dePedidos = await idsDe(bancoPedidos as never, 'pedidos.outbox');
  const dePagamentos = await idsDe(bancoPagamentos as never, 'pagamentos.outbox');
  const paraPedidos = [...deEntregas, ...dePagamentos, ...eventosDoTeste];
  if (paraPedidos.length) await sql`delete from pedidos.inbox where evento_id in (${sql.join(paraPedidos)})`.execute(bancoPedidos);
  const paraPagamentos = [...deEntregas, ...dePedidos];
  if (paraPagamentos.length) await sql`delete from pagamentos.inbox where evento_id in (${sql.join(paraPagamentos)})`.execute(bancoPagamentos);
  const paraCozinha = [...deEntregas, ...dePedidos];
  if (paraCozinha.length) await sql`delete from cozinha.inbox where evento_id in (${sql.join(paraCozinha)})`.execute(bancoCozinha);
  await apagar(bancoCozinha, ['cozinha.etapa_producao', 'cozinha.comanda_producao', 'cozinha.fila_producao', 'cozinha.outbox']);
  await apagar(bancoEntregas, ['entregas.baixa_pagamento', 'entregas.entrega', 'entregas.entregador', 'entregas.outbox']);
  await apagar(bancoPedidos, ['pedidos.outbox', 'pedidos.linha_opcao', 'pedidos.linha_item', 'pedidos.pedido', 'pedidos.endereco_entrega', 'pedidos.cliente', 'pedidos.zona_entrega', 'pedidos.loja']);
  await apagar(bancoPagamentos, ['pagamentos.webhook_recebido', 'pagamentos.outbox', 'pagamentos.pagamento']);
  await apagar(bancoCardapio, ['cardapio.item_opcao', 'cardapio.item_cardapio', 'cardapio.categoria', 'cardapio.opcao_customizacao', 'cardapio.cardapio']);
  await Promise.all([bancoCardapio.destroy(), bancoPedidos.destroy(), bancoPagamentos.destroy(), bancoEntregas.destroy(), bancoCozinha.destroy(), distribuidor.onApplicationShutdown()]);
});

/** Pedido de entrega (2 Cocas + R$ 6 de taxa = R$ 30), confirmado e pronto na cozinha. */
async function prontoParaEntregar(
  forma: FormaDePagamento,
  extra: { troco?: number; cartao?: 'Credito' | 'Debito'; ponto?: PontoNoMapa } = {},
): Promise<string> {
  const { id } = await pedidos.iniciarPedido();
  await pedidos.adicionarItem(id, { idItem: idDaCoca, idsOpcoes: [], quantidade: 2 });
  await pedidos.definirEntrega(
    id,
    'Entrega',
    { nome: 'Carla M.', telefone: '(31) 99999-0000' },
    { logradouro: 'Rua das Flores', numero: '120', bairro: 'Centro' },
    extra.ponto,
  );
  await pedidos.definirPagamento(id, forma, extra.troco, extra.cartao);
  await pedidos.confirmarPedido(id);
  const pronto = { id: novoId(), tipo: 'PedidoPronto' as const, idTenant: tenant.idTenant, ocorridoEm: new Date().toISOString(), dados: { idPedido: id } };
  eventosDoTeste.push(pronto.id);
  await pedidos.aoReceberPedidoPronto(pronto);
  return id;
}

/** Os tokens dos links da entrega, na ordem da mensagem. */
const tokensDa = (mensagem: string) => [...mensagem.matchAll(/\/entrega\/([\w-]+)/g)].map((m) => m[1] ?? '');

/** Distribui até a condição valer (a API no Docker também distribui e pode chegar antes). */
async function esperar(condicao: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 20; i++) {
    await distribuidor.distribuirPendentes({ idTenant: tenant.idTenant });
    if (await condicao()) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('A condição não chegou a valer depois de 5 s.');
}

describe('Realizar Entrega (UC17) de ponta a ponta', () => {
  let marcos = '';
  let tokens: string[] = [];
  let ids: string[] = [];

  it('envia dois pedidos numa mensagem só; o entregador fica guardado', () =>
    noTenant(async () => {
      ids = [await prontoParaEntregar('Dinheiro', { troco: 5000 }), await prontoParaEntregar('CartaoNaEntrega', { cartao: 'Credito' })];
      const envio = await entregas.enviarEntregas({ idsPedidos: ids, entregador: { nome: 'Marcos', telefone: '(31) 97777-2222' } }, ORIGEM);

      expect(envio.linkDoWhatsApp.startsWith('https://wa.me/5531977772222?text=')).toBe(true);
      expect(decodeURIComponent(envio.linkDoWhatsApp.split('text=')[1] ?? '')).toBe(envio.mensagem);
      expect(envio.mensagem).toContain('2 entregas · Pizzaria de Teste');
      expect(envio.mensagem).toContain('Receber R$ 30,00 em dinheiro · troco para R$ 50,00 (levar R$ 20,00)');
      expect(envio.mensagem).toContain('Levar a maquininha · cobrar R$ 30,00 no crédito');
      tokens = tokensDa(envio.mensagem);
      expect(tokens).toHaveLength(2);
      expect(envio.mensagem).toContain(`${ORIGEM}/entrega/`);

      const lista = await entregas.listarEntregadores();
      expect(lista).toEqual([{ id: envio.entregador.id, nome: 'Marcos', telefone: '5531977772222' }]);
      marcos = envio.entregador.id;
    }));

  it('o mesmo pedido não sai duas vezes; pedido que não está pronto não sai', () =>
    noTenant(async () => {
      await expect(entregas.enviarEntregas({ idsPedidos: [ids[0] ?? ''], entregador: { id: marcos } }, ORIGEM)).rejects.toThrow(/já está com Marcos/);
      const { id } = await pedidos.iniciarPedido();
      await expect(entregas.enviarEntregas({ idsPedidos: [id], entregador: { id: marcos } }, ORIGEM)).rejects.toThrow(/não está pronto/);
    }));

  it('pelo link: sai, entrega com troco; o pedido fica Entregue e o dinheiro, Recebido', () =>
    noTenant(async () => {
      const [token] = tokens;
      const [id] = ids;
      expect(await entregas.abrirEntrega(token ?? '')).toMatchObject({ saiu: false, fechada: false, cobrar: expect.stringContaining('troco para R$ 50,00') });
      await entregas.iniciarEntrega(token ?? '');
      await esperar(async () => (await pedidos.consultarPedido(id ?? '')).status === 'SaiuParaEntrega');

      await expect(entregas.registrarBaixa(token ?? '', { valorRecebidoCentavos: 5000, trocoCentavos: 1000 })).rejects.toThrow(/troco não confere/);
      const fechada = await entregas.registrarBaixa(token ?? '', { valorRecebidoCentavos: 5000, trocoCentavos: 2000 });
      expect(fechada).toMatchObject({ fechada: true, resultado: 'Sucesso' });
      await esperar(async () => {
        const p = await pedidos.consultarPedido(id ?? '');
        return p.status === 'Entregue' && p.situacaoDoPagamento === 'Recebido';
      });
      // O link expirou: só leitura.
      await expect(entregas.iniciarEntrega(token ?? '')).rejects.toThrow(/já foi fechada/);
    }));

  it('cartão na entrega: o entregador confirma o valor no cartão e o pagamento fica Recebido', () =>
    noTenant(async () => {
      const [, token] = tokens;
      const [, id] = ids;
      await entregas.iniciarEntrega(token ?? '');
      await entregas.registrarBaixa(token ?? '', { valorRecebidoCentavos: 3000, trocoCentavos: 0 });
      await esperar(async () => {
        const p = await pedidos.consultarPedido(id ?? '');
        return p.status === 'Entregue' && p.situacaoDoPagamento === 'Recebido';
      });
    }));

  it('"não consegui entregar": o pedido volta à fila com o motivo e é reenviado a outro entregador', () =>
    noTenant(async () => {
      const id = await prontoParaEntregar('Dinheiro');
      const [token] = tokensDa((await entregas.enviarEntregas({ idsPedidos: [id], entregador: { id: marcos } }, ORIGEM)).mensagem);
      await entregas.iniciarEntrega(token ?? '');
      await expect(entregas.registrarInsucesso(token ?? '', ' ')).rejects.toThrow(/motivo/);
      await entregas.registrarInsucesso(token ?? '', 'Cliente ausente');
      await esperar(async () => {
        const p = await pedidos.consultarPedido(id);
        return p.status === 'Pronto' && p.entregaNaoFeita?.motivo === 'Cliente ausente';
      });
      const noPainel = (await entregas.entregasDoPainel()).find((e) => e.idPedido === id);
      expect(noPainel).toMatchObject({ entregador: 'Marcos', resultado: 'Insucesso', motivo: 'Cliente ausente' });

      const reenvio = await entregas.enviarEntregas({ idsPedidos: [id], entregador: { nome: 'Zé', telefone: '(31) 96666-1111' } }, ORIGEM);
      await entregas.iniciarEntrega(tokensDa(reenvio.mensagem)[0] ?? '');
      await esperar(async () => {
        const p = await pedidos.consultarPedido(id);
        return p.status === 'SaiuParaEntrega' && p.entregaNaoFeita === undefined;
      });
    }));

  it('link que não existe não abre nada', () =>
    noTenant(async () => {
      await expect(entregas.abrirEntrega('nao-existe')).rejects.toThrow(/não encontrada/);
    }));

  it('entregadores: troca o número, tira da lista e volta quando recebe de novo pelo mesmo número', () =>
    noTenant(async () => {
      await entregas.atualizarEntregador(marcos, 'Marcos S.', '(31) 98888-1111');
      expect((await entregas.listarEntregadores()).find((e) => e.id === marcos)).toMatchObject({ nome: 'Marcos S.', telefone: '5531988881111' });
      await entregas.tirarEntregadorDaLista(marcos);
      expect((await entregas.listarEntregadores()).some((e) => e.id === marcos)).toBe(false);

      const id = await prontoParaEntregar('Dinheiro');
      const envio = await entregas.enviarEntregas({ idsPedidos: [id], entregador: { nome: 'Marcos', telefone: '31988881111' } }, ORIGEM);
      expect(envio.entregador.id).toBe(marcos);
      expect((await entregas.listarEntregadores()).some((e) => e.id === marcos)).toBe(true);
    }));
});

describe('Ponto de entrega (RF-78 a RF-80) de ponta a ponta', () => {
  // O link curto é aberto por um resolvedor falso: o teste não sai da máquina.
  const linkLongo = 'https://www.google.com/maps/place/Pra%C3%A7a/@-19.93,-43.94,17z/data=!3d-19.9321!4d-43.9378';
  const comLinkCurto = new ControladorDePedidos(new RepositorioDePedidos(bancoPedidos), new ControladorDoCardapio(cardapios), pagamentos, undefined, undefined, {
    resolver: async () => linkLongo,
  });

  it('lê o link do Maps colado, e o curto o servidor abre', () =>
    noTenant(async () => {
      await expect(pedidos.lerPonto('https://maps.google.com/maps?q=-19.9321%2C-43.9378&z=17')).resolves.toEqual({ latitude: -19.9321, longitude: -43.9378 });
      await expect(comLinkCurto.lerPonto('https://maps.app.goo.gl/AbC123')).resolves.toEqual({ latitude: -19.9321, longitude: -43.9378 });
      await expect(pedidos.lerPonto('https://www.google.com/maps/place/Pra%C3%A7a+da+Liberdade')).rejects.toThrow(/não traz a localização exata/);
    }));

  it('o ponto vai ao painel, à mensagem e à página do entregador, e some quando a entrega fecha', () =>
    noTenant(async () => {
      const id = await prontoParaEntregar('Dinheiro', { ponto: { latitude: -19.9321, longitude: -43.9378, precisaoM: 15 } });
      expect((await pedidos.consultarPedido(id)).ponto).toEqual({
        latitude: -19.9321,
        longitude: -43.9378,
        precisaoM: 15,
        aproximado: false,
        linkDoMaps: 'https://www.google.com/maps/dir/?api=1&destination=-19.9321,-43.9378',
      });
      // UC06: o balcão acha o cliente pelo telefone com o último ponto.
      expect((await pedidos.buscarCliente('(31) 99999-0000'))?.ponto).toEqual({ latitude: -19.9321, longitude: -43.9378, precisaoM: 15 });

      const envio = await entregas.enviarEntregas({ idsPedidos: [id], entregador: { nome: 'Rita', telefone: '(31) 94444-1111' } }, ORIGEM);
      expect(envio.mensagem).toContain('Rota: https://www.google.com/maps/dir/?api=1&destination=-19.9321,-43.9378');
      expect(envio.mensagem).toContain('Waze: https://waze.com/ul?ll=-19.9321,-43.9378&navigate=yes');
      const [token] = tokensDa(envio.mensagem);
      expect(await entregas.abrirEntrega(token ?? '')).toMatchObject({ linkWaze: 'https://waze.com/ul?ll=-19.9321,-43.9378&navigate=yes' });

      await entregas.iniciarEntrega(token ?? '');
      await entregas.registrarBaixa(token ?? '', { valorRecebidoCentavos: 3000, trocoCentavos: 0 });
      const fechada = await entregas.abrirEntrega(token ?? '');
      expect(fechada.fechada).toBe(true);
      expect(fechada.linkWaze).toBeUndefined();
      expect(fechada.linkRota).toBeUndefined();
    }));

  it('localização aproximada: o entregador é avisado para confirmar com o cliente', () =>
    noTenant(async () => {
      const id = await prontoParaEntregar('Dinheiro', { ponto: { latitude: -19.9321, longitude: -43.9378, precisaoM: 350 } });
      expect((await pedidos.consultarPedido(id)).ponto?.aproximado).toBe(true);
      const envio = await entregas.enviarEntregas({ idsPedidos: [id], entregador: { nome: 'Rita', telefone: '(31) 94444-1111' } }, ORIGEM);
      expect(envio.mensagem).toContain('Localização aproximada (± 350 m): confirme com o cliente');
    }));
});
