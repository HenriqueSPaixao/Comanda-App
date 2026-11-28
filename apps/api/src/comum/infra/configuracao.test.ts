import { describe, expect, it } from 'vitest';
import { lerConfiguracao } from './configuracao';

const mercadoPago = {
  PIX_GATEWAY: 'mercado-pago',
  MERCADO_PAGO_TOKEN_DE_ACESSO: '<TOKEN>',
  MERCADO_PAGO_SEGREDO_DO_WEBHOOK: '<SEGREDO>',
  MERCADO_PAGO_EMAIL_DO_PAGADOR: 'loja@example.com',
};

describe('Configuração do servidor (implantação, 27/11/2026)', () => {
  it('o Pix simulado só vale no ambiente local, mesmo escrito no .env', () => {
    expect(lerConfiguracao({ AMBIENTE_LOCAL: 'true' }).pix.gateway).toBe('simulado');
    expect(lerConfiguracao({ AMBIENTE_LOCAL: 'true', PIX_GATEWAY: 'simulado' }).pix.gateway).toBe('simulado');
    // Regressão: com PIX_GATEWAY=simulado num servidor de verdade, a API subia e o botão de teste "pagava".
    expect(() => lerConfiguracao({ PIX_GATEWAY: 'simulado' })).toThrow(/só vale no ambiente local/);
    expect(() => lerConfiguracao({ AMBIENTE_LOCAL: 'false', PIX_GATEWAY: 'simulado' })).toThrow(/só vale no ambiente local/);
    expect(() => lerConfiguracao({})).toThrow(/PIX_GATEWAY=mercado-pago/);
  });

  it('em produção, com o Mercado Pago completo, sobe fora do ambiente local', () => {
    const config = lerConfiguracao({ ...mercadoPago, DOMINIO_DA_PLATAFORMA: 'Comanda.com.br' });
    expect(config).toMatchObject({ ambienteLocal: false, dominioDaPlataforma: 'comanda.com.br', pix: { gateway: 'mercado-pago' } });
    expect(() => lerConfiguracao({ ...mercadoPago, MERCADO_PAGO_TOKEN_DE_ACESSO: '' })).toThrow(/MERCADO_PAGO_TOKEN_DE_ACESSO/);
  });
});
