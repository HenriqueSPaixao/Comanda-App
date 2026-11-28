import { describe, expect, it } from 'vitest';
import { novoId } from '../../../comum/dominio/id';
import { EstornoRecusado, GatewaySimulado } from './gateway-pix';

describe('GatewaySimulado — validade do Pix (26/11/2026)', () => {
  const criado = Date.parse('2026-11-26T20:00:00-03:00');

  it('vence 30 min depois de criado, como no Mercado Pago, mesmo depois de reiniciar o app', async () => {
    let agora = criado + 29 * 60_000;
    const gateway = new GatewaySimulado(() => new Date(agora));
    const { idTransacao } = await gateway.criarCobrancaPix(novoId(criado), 6400);
    expect((await gateway.consultarCobrancaPix(idTransacao)).situacao).toBe('Pendente');
    agora = criado + 30 * 60_000;
    expect((await gateway.consultarCobrancaPix(idTransacao)).situacao).toBe('Expirada');
    // Outra execução do app (sem memória) chega à mesma conclusão pelo id.
    expect((await new GatewaySimulado(() => new Date(agora)).consultarCobrancaPix(idTransacao)).situacao).toBe('Expirada');
  });

  it('o teste pode vencer o Pix na hora; Pix vencido não pode mais ser pago', async () => {
    const gateway = new GatewaySimulado(() => new Date(criado));
    const { idTransacao } = await gateway.criarCobrancaPix(novoId(criado), 6400);
    gateway.expirar(idTransacao);
    expect((await gateway.consultarCobrancaPix(idTransacao)).situacao).toBe('Expirada');
    expect(() => gateway.pagar(idTransacao, 6400)).toThrow(/expirou/);
  });

  it('pago fica pago, com o valor que entrou', async () => {
    const gateway = new GatewaySimulado(() => new Date(criado));
    const { idTransacao } = await gateway.criarCobrancaPix(novoId(criado), 6400);
    gateway.pagar(idTransacao, 640);
    expect(await gateway.consultarCobrancaPix(idTransacao)).toMatchObject({ situacao: 'Paga', valorCentavos: 640 });
  });
});

describe('GatewaySimulado — estorno e cancelamento (UC08, 27/11/2026)', () => {
  const criado = Date.parse('2026-11-27T20:00:00-03:00');

  it('o Pix pago e estornado fica "Estornada"; o teste pode fazer o estorno ser recusado', async () => {
    const gateway = new GatewaySimulado(() => new Date(criado));
    const { idTransacao } = await gateway.criarCobrancaPix(novoId(criado), 6400);
    gateway.pagar(idTransacao, 6400);
    await gateway.estornarPix(idTransacao, 'k');
    expect((await gateway.consultarCobrancaPix(idTransacao)).situacao).toBe('Estornada');
    gateway.recusarEstornos = true;
    await expect(gateway.estornarPix(idTransacao, 'k2')).rejects.toThrow(EstornoRecusado);
  });

  it('a cobrança cancelada não pode mais ser paga', async () => {
    const gateway = new GatewaySimulado(() => new Date(criado));
    const { idTransacao } = await gateway.criarCobrancaPix(novoId(criado), 6400);
    await gateway.cancelarCobrancaPix(idTransacao, 'k');
    expect((await gateway.consultarCobrancaPix(idTransacao)).situacao).toBe('Expirada');
    expect(() => gateway.pagar(idTransacao, 6400)).toThrow(/expirou/);
  });
});
