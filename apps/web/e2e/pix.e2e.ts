import { expect, test } from '@playwright/test';
import { pedidoComPix, seletorDoPedido } from './apoio';

// Antes do piloto (decisões de 26/11/2026), no navegador: o Pix que vence sem pagamento cancela
// o pedido e o cliente refaz com um toque; o Pix pago com outro valor fica em vermelho na fila
// até o gestor conferir e liberar. O gateway simulado faz o papel do Mercado Pago.
test.setTimeout(60_000);

const json = { 'Content-Type': 'application/json' };
const celular = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

test('Pix expirado: o pedido é cancelado e "Fazer o pedido de novo" volta a sacola com os mesmos itens', async ({ browser, request }) => {
  const pedido = await pedidoComPix(request);
  const original = (await (await request.get(`/api/pedidos/${pedido.id}`)).json()) as { linhas: { nome: string }[] };
  expect((await request.post(`/api/pagamentos/${pedido.idPagamento}/pix-simulado/expiracao`)).status()).toBe(204);
  await expect
    .poll(async () => ((await (await request.get(`/api/pedidos/${pedido.id}`)).json()) as { status: string }).status, { timeout: 10_000 })
    .toBe('Cancelado');
  // Pedido terminado: o link não traz mais a rua nem o telefone inteiro (27/11/2026).
  const visto = (await (await request.get(`/api/pedidos/${pedido.id}`)).json()) as {
    cliente?: { nome: string; telefone: string };
    endereco?: unknown;
    dadosOcultos?: { bairro?: string };
  };
  expect(visto.endereco).toBeUndefined();
  expect(visto.cliente).toEqual({ nome: 'Cliente', telefone: '(31) •••••-4242' });
  expect(visto.dadosOcultos).toEqual({ bairro: 'Centro' });

  const cliente = await browser.newPage(celular);
  await cliente.goto(`/pedido/${pedido.id}`);
  await expect(cliente.getByRole('heading', { name: 'O Pix expirou' })).toBeVisible();
  await expect(cliente.getByText('Pix expirado', { exact: true })).toBeVisible();
  await expect(cliente.getByText('Entrega no bairro Centro.')).toBeVisible();
  await cliente.getByRole('button', { name: 'Fazer o pedido de novo' }).tap();
  await cliente.waitForURL(/\/sacola$/);

  const idNovo = await cliente.evaluate(() => localStorage.getItem('comanda:pedido'));
  expect(idNovo).toBeTruthy();
  expect(idNovo).not.toBe(pedido.id);
  const novo = (await (await request.get(`/api/pedidos/${idNovo}`)).json()) as { status: string; totalCentavos: number; linhas: { nome: string }[] };
  expect(novo).toMatchObject({ status: 'EmMontagem', totalCentavos: pedido.totalCentavos });
  expect(novo.linhas.map((l) => l.nome)).toEqual(original.linhas.map((l) => l.nome));
  for (const linha of original.linhas) await expect(cliente.getByText(linha.nome).first()).toBeVisible();
  await cliente.close();
});

test('Pix com outro valor: o cliente espera a conferência, a fila avisa em vermelho e o gestor libera', async ({ page, browser, request }) => {
  const pedido = await pedidoComPix(request);
  const pago = await request.post(`/api/pagamentos/${pedido.idPagamento}/pix-simulado`, { headers: json, data: { valorCentavos: 100 } });
  expect(pago.status(), await pago.text()).toBe(204);
  await expect
    .poll(
      async () =>
        ((await (await request.get(`/api/pedidos/${pedido.id}`)).json()) as { pixDivergente?: { valorPagoCentavos: number } }).pixDivergente
          ?.valorPagoCentavos,
      { timeout: 10_000 },
    )
    .toBe(100);

  const cliente = await browser.newPage(celular);
  await cliente.goto(`/pedido/${pedido.id}`);
  await expect(cliente.getByRole('heading', { name: 'Recebemos um Pix com valor diferente' })).toBeVisible();
  await expect(cliente.getByText('Pagamento em conferência', { exact: true })).toBeVisible();
  await cliente.close();

  await page.goto('/painel/fila');
  await page.getByRole('button', { name: /^Esperando Pix/ }).click();
  await page.locator(seletorDoPedido('fila__linha', pedido.id)).click();
  const detalhe = page.locator('.fila__detalhe');
  await expect(detalhe.getByRole('alert')).toContainText('Pix pago com valor diferente: entrou R$ 1,00');
  await detalhe.getByRole('button', { name: 'Liberar para a cozinha' }).click();
  await expect(page.getByRole('status').filter({ hasText: `Pedido nº ${pedido.numero} liberado para a cozinha.` })).toBeVisible();
  await expect
    .poll(async () => ((await (await request.get(`/api/pedidos/${pedido.id}`)).json()) as { status: string }).status, { timeout: 10_000 })
    .toBe('EmProducao');
});
