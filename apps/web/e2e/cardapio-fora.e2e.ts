import { expect, test } from '@playwright/test';
import { pedidoConfirmado, seletorDoPedido } from './apoio';

// 02/12/2026: tirar item e categoria do cardápio sem apagar o histórico dos pedidos. O que saiu
// some da loja e não é mais pedido; o pedido antigo continua com o nome; e dá para pôr de volta.
test.setTimeout(90_000);

const json = { 'Content-Type': 'application/json' };

test('tirar o item e a categoria do cardápio: somem da loja, o pedido antigo não muda, e voltam', async ({ page, request }) => {
  const sufixo = String(Date.now()).slice(-6);
  const categoria = `Fora ${sufixo}`;
  const torta = `Torta ${sufixo}`;
  const suco = `Suco ${sufixo}`;
  const { id: idCategoria } = (await (await request.post('/api/cardapio/categorias', { headers: json, data: { nome: categoria, ordemExibicao: 99 } })).json()) as { id: string };
  const criarItem = async (nome: string) =>
    ((await (await request.post(`/api/cardapio/categorias/${idCategoria}/itens`, { headers: json, data: { nome, precoCentavos: 6000, admiteMeioAMeio: false, idsOpcoes: [] } })).json()) as { id: string }).id;
  const idTorta = await criarItem(torta);
  await criarItem(suco);
  const antigo = await pedidoConfirmado(request, { forma: 'Dinheiro' }, idTorta);

  // Tirar o item, pela tela de editar.
  page.on('dialog', (d) => void d.accept());
  await page.goto('/painel/cardapio');
  await page.getByRole('navigation', { name: 'Categorias' }).getByRole('button', { name: categoria }).click();
  await page.getByRole('button', { name: `Editar ${torta}` }).click();
  await page.getByRole('button', { name: 'Tirar do cardápio' }).click();
  await expect(page.getByRole('status')).toHaveText(`${torta} saiu do cardápio. Os pedidos feitos não mudam.`);
  await expect(page.getByRole('table')).not.toContainText(torta);
  const fora = page.getByRole('region', { name: 'Fora do cardápio' });
  await expect(fora).toContainText(torta);

  // A loja não mostra, e o pedido com ele é recusado.
  const naLoja = JSON.stringify(await (await request.get('/api/cardapio')).json());
  expect(naLoja).not.toContain(torta);
  expect(naLoja).toContain(suco);
  const { id: novo } = (await (await request.post('/api/pedidos')).json()) as { id: string };
  const recusado = await request.post(`/api/pedidos/${novo}/itens`, { headers: json, data: { idItem: idTorta, idsOpcoes: [], quantidade: 1 } });
  expect(recusado.ok()).toBe(false);
  expect(await recusado.text()).toContain(`${torta} saiu do cardápio.`);

  // O pedido antigo continua com o item.
  await page.goto('/painel/fila');
  await page.locator(seletorDoPedido('fila__linha', antigo.id)).click();
  await expect(page.locator('.fila__detalhe')).toContainText(torta);

  // Tirar a categoria inteira; ao pôr de volta, volta o que não tinha saído um a um.
  await page.goto('/painel/cardapio');
  await page.getByRole('navigation', { name: 'Categorias' }).getByRole('button', { name: categoria }).click();
  await page.getByRole('button', { name: 'Tirar a categoria do cardápio' }).click();
  await expect(page.getByRole('status')).toHaveText(`A categoria ${categoria} saiu do cardápio, com 1 item.`);
  await expect(page.getByRole('navigation', { name: 'Categorias' })).not.toContainText(categoria);
  expect(JSON.stringify(await (await request.get('/api/cardapio')).json())).not.toContain(suco);

  await fora.getByRole('button', { name: `Pôr de volta a categoria ${categoria}` }).click();
  await expect(page.getByRole('status')).toHaveText(`A categoria ${categoria} voltou ao cardápio.`);
  await fora.getByRole('button', { name: `Pôr de volta ${torta}` }).click();
  await expect(page.getByRole('status')).toHaveText(`${torta} voltou ao cardápio.`);
  await page.getByRole('navigation', { name: 'Categorias' }).getByRole('button', { name: categoria }).click();
  await expect(page.getByRole('table')).toContainText(torta);
  await expect(page.getByRole('table')).toContainText(suco);
  await expect(fora.getByText(torta)).toHaveCount(0);

  // Limpeza: a categoria de teste sai da loja.
  expect((await request.put(`/api/cardapio/categorias/${idCategoria}/fora`)).ok()).toBe(true);
});
