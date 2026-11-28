import { describe, expect, it } from 'vitest';
import { ACOES, pode } from './permissoes';

describe('Papéis e permissões (decisão de 25/11/2026)', () => {
  it('o gestor pode tudo', () => {
    for (const acao of ACOES) expect(pode('Gestor', acao), acao).toBe(true);
  });

  it('o balcão opera a loja, mas não mexe no cardápio nem nas configurações', () => {
    for (const acao of ['fila', 'lancamento', 'retirada', 'entregas', 'cozinha.operar', 'loja.pausar', 'pedido.cancelar'] as const) expect(pode('Balcao', acao), acao).toBe(true);
    for (const acao of ['cardapio', 'cozinha.configurar', 'testes', 'equipe', 'loja', 'pagamento.liberar', 'fechamento'] as const) expect(pode('Balcao', acao), acao).toBe(false);
  });

  it('o tablet da cozinha opera a cozinha e envia ao entregador (a estação que envia), e nada mais', () => {
    expect(pode('Cozinha', 'cozinha.operar')).toBe(true);
    expect(pode('Cozinha', 'entregas')).toBe(true);
    for (const acao of ['fila', 'lancamento', 'retirada', 'cardapio', 'cozinha.configurar', 'testes', 'equipe', 'loja', 'loja.pausar'] as const) {
      expect(pode('Cozinha', acao), acao).toBe(false);
    }
  });
});
