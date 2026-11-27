import { describe, expect, it } from 'vitest';
import { Entregador } from './entregador';

describe('Entregador guardado (decisão de 25/11/2026)', () => {
  it('nasce ativo, com o WhatsApp normalizado', () => {
    const marcos = Entregador.criar(' Marcos ', '(31) 97777-2222');
    expect(marcos.nome).toBe('Marcos');
    expect(marcos.telefone.digitos).toBe('5531977772222');
    expect(marcos.ativo).toBe(true);
  });

  it('troca o nome e o número, com as mesmas conferências', () => {
    const marcos = Entregador.criar('Marcos', '(31) 97777-2222');
    marcos.atualizar('Marcos Silva', '31 98888-3333');
    expect(marcos.nome).toBe('Marcos Silva');
    expect(marcos.telefone.digitos).toBe('5531988883333');
    expect(() => marcos.atualizar(' ', '31 98888-3333')).toThrow(/nome/);
    expect(() => marcos.atualizar('Marcos', '123')).toThrow(/Telefone/);
  });

  it('sai da lista sem apagar o histórico, e volta se receber uma entrega de novo', () => {
    const marcos = Entregador.criar('Marcos', '(31) 97777-2222');
    marcos.tirarDaLista();
    expect(marcos.ativo).toBe(false);
    marcos.voltarParaALista('Marcos');
    expect(marcos.ativo).toBe(true);
  });
});
