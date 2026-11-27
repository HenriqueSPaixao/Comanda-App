import { type Page, expect, test } from '@playwright/test';
import { pedidoProntoDeEntrega, seletorDoPedido } from './apoio';

// Rodada 5 (UC17) no navegador: o balcão envia o pedido pronto ao WhatsApp do entregador
// (PN-04), o entregador abre o link no celular (EN-01), sai e dá baixa, ou volta sem entregar.
// O wa.me é interceptado: o teste lê a mensagem que iria ao WhatsApp, sem sair da máquina.
test.setTimeout(90_000);

const ENTREGADOR = { nome: 'Moto E2E', whatsapp: '(31) 95555-0000' };

/** Envia o pedido pela fila do painel; devolve o texto que iria ao WhatsApp. */
async function enviarPelaFila(page: Page, { id }: { id: string }): Promise<string> {
  await page.context().route('https://wa.me/**', (rota) => rota.fulfill({ contentType: 'text/plain', body: 'WhatsApp' }));
  await page.goto('/painel/fila');
  await page.getByRole('button', { name: /^Prontos/ }).click();
  await page.locator(seletorDoPedido('fila__linha', id)).click();
  await page.locator('.fila__detalhe').getByRole('button', { name: /enviar ao entregador/i }).click();

  const folha = page.getByRole('dialog', { name: 'Enviar ao entregador' });
  await expect(folha.locator(seletorDoPedido('envio', id))).toBeChecked();
  await folha.getByRole('button', { name: /\+ Novo/ }).click();
  await folha.getByLabel('Nome', { exact: true }).fill(ENTREGADOR.nome);
  await folha.getByLabel('WhatsApp', { exact: true }).fill(ENTREGADOR.whatsapp);

  const janela = page.waitForEvent('popup');
  await folha.getByRole('button', { name: /Enviar pelo WhatsApp · 1 pedido/ }).click();
  const whatsapp = await janela;
  await whatsapp.waitForURL(/wa\.me/);
  const url = new URL(whatsapp.url());
  expect(url.pathname).toBe('/5531955550000');
  await whatsapp.close();
  await expect(page.getByRole('status').filter({ hasText: `Enviado a ${ENTREGADOR.nome}` })).toBeVisible();
  return url.searchParams.get('text') ?? '';
}

const linkDaEntrega = (mensagem: string) => /\/entrega\/[\w-]+/.exec(mensagem)?.[0] ?? '';

test('envio pela fila, saída e baixa com troco pelo link do entregador', async ({ page, browser, request }) => {
  const pedido = await pedidoProntoDeEntrega(request, { forma: 'Dinheiro', trocoParaCentavos: 10000 });
  const mensagem = await enviarPelaFila(page, pedido);
  expect(mensagem).toContain(`*Pedido nº ${pedido.numero}* · Cliente E2E`);
  expect(mensagem).toContain('troco para R$ 100,00');
  await expect(page.locator('.fila__detalhe')).toContainText(`Enviado a ${ENTREGADOR.nome} · esperando sair`);

  // O entregador, no celular.
  const celular = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await celular.goto(linkDaEntrega(mensagem));
  await expect(celular.getByRole('heading', { name: `Pedido nº ${pedido.numero}` })).toBeVisible();
  await expect(celular.getByText(/troco para R\$ 100,00/)).toBeVisible();
  await celular.getByRole('button', { name: 'Saí para entrega' }).tap();
  await expect(celular.getByLabel('Valor que o cliente entregou (R$)')).toHaveValue('100,00');
  const troco = 10000 - pedido.totalCentavos;
  await expect(celular.getByText(new RegExp(`Troco a devolver: R\\$\\s${(troco / 100).toFixed(2).replace('.', ',')}`))).toBeVisible();
  await celular.getByRole('button', { name: 'Entreguei' }).tap();
  await expect(celular.getByRole('status')).toHaveText('✓ Entrega concluída. Obrigado!');
  // O link expirou: só leitura, sem botões.
  await celular.reload();
  await expect(celular.getByRole('button', { name: 'Entreguei' })).toHaveCount(0);
  await celular.close();

  // No painel e na API: entregue, com o dinheiro recebido.
  await expect
    .poll(async () => {
      const p = (await (await request.get(`/api/pedidos/${pedido.id}`)).json()) as { status: string; situacaoDoPagamento?: string };
      return `${p.status}/${p.situacaoDoPagamento}`;
    })
    .toBe('Entregue/Recebido');
  await page.getByRole('button', { name: /^Concluídos hoje/ }).click();
  await expect(page.locator(seletorDoPedido('fila__linha', pedido.id))).toContainText(`Entregue por ${ENTREGADOR.nome}`);
});

test('"não consegui entregar": o pedido volta à fila em destaque e pode ser reenviado', async ({ page, browser, request }) => {
  const pedido = await pedidoProntoDeEntrega(request, { forma: 'CartaoNaEntrega', modalidade: 'Debito' });
  const mensagem = await enviarPelaFila(page, pedido);
  expect(mensagem).toContain('Levar a maquininha');
  expect(mensagem).toContain('no débito');

  const celular = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await celular.goto(linkDaEntrega(mensagem));
  await celular.getByRole('button', { name: 'Saí para entrega' }).tap();
  await celular.getByRole('button', { name: 'Não consegui entregar' }).tap();
  await celular.getByRole('button', { name: 'Cliente ausente' }).tap();
  await celular.getByRole('button', { name: 'Registrar e voltar à loja' }).tap();
  await expect(celular.getByRole('status')).toHaveText('Entrega não feita. A loja já foi avisada.');
  await celular.close();

  await expect
    .poll(async () => ((await (await request.get(`/api/pedidos/${pedido.id}`)).json()) as { status: string }).status)
    .toBe('Pronto');
  await page.reload();
  await page.getByRole('button', { name: /^Prontos/ }).click();
  await page.locator(seletorDoPedido('fila__linha', pedido.id)).click();
  const detalhe = page.locator('.fila__detalhe');
  await expect(detalhe.getByRole('alert')).toContainText('Voltou sem entregar: Cliente ausente');
  await expect(detalhe.getByRole('button', { name: 'Reenviar ao entregador' })).toBeVisible();
});

test('estação que envia: o forno manda o pronto de entrega ao entregador', async ({ page, request }) => {
  const pedido = await pedidoProntoDeEntrega(request, { forma: 'Dinheiro' });
  const fila = (await (await request.get('/api/cozinha/fila')).json()) as { fases: { id: string; enviaAoEntregador: boolean }[] };
  const queEnvia = fila.fases.find((f) => f.enviaAoEntregador);
  expect(queEnvia, 'a loja local precisa de uma fase que envia ao entregador').toBeDefined();
  await page.addInitScript((id) => localStorage.setItem('comanda:estacao', id), queEnvia?.id ?? '');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/cozinha');

  const pronto = page.locator(seletorDoPedido('kds__pronto', pedido.id));
  await pronto.getByRole('button', { name: 'Enviar ao entregador' }).click();
  const folha = page.getByRole('dialog', { name: 'Enviar ao entregador' });
  await expect(folha.locator(seletorDoPedido('envio', pedido.id))).toBeChecked();
  await expect(folha.getByRole('button', { name: ENTREGADOR.nome })).toBeVisible();
  await folha.getByRole('button', { name: 'Fechar' }).click();
  await expect(folha).toBeHidden();
});

test('com o ponto de entrega: a página do entregador tem a rota no Maps e no Waze, e o aviso de aproximada (RF-80)', async ({ browser, request }) => {
  const pedido = await pedidoProntoDeEntrega(request, { forma: 'Dinheiro' }, { latitude: -19.9321, longitude: -43.9378, precisaoM: 350 });
  const envio = await request.post('/api/painel/entregas', {
    headers: { 'Content-Type': 'application/json' },
    data: { idsPedidos: [pedido.id], entregador: { nome: ENTREGADOR.nome, telefone: ENTREGADOR.whatsapp } },
  });
  expect(envio.ok(), await envio.text()).toBe(true);
  const { mensagem } = (await envio.json()) as { mensagem: string };
  expect(mensagem).toContain('Waze: https://waze.com/ul?ll=-19.9321,-43.9378&navigate=yes');

  const celular = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await celular.goto(linkDaEntrega(mensagem));
  await expect(celular.getByRole('link', { name: 'Rota no Maps' })).toHaveAttribute('href', 'https://www.google.com/maps/dir/?api=1&destination=-19.9321,-43.9378');
  await expect(celular.getByRole('link', { name: 'Rota no Waze' })).toHaveAttribute('href', 'https://waze.com/ul?ll=-19.9321,-43.9378&navigate=yes');
  await expect(celular.getByText('Localização aproximada (± 350 m): confirme com o cliente.')).toBeVisible();
  await celular.close();
});
