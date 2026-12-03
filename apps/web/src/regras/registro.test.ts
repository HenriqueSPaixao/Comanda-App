import { describe, expect, it } from 'vitest';
import type { LinhaDoRegistro } from '../api';
import { doQuem, horaDoRegistro, pessoasDoDia, quemFez } from './registro';

const linha = (id: string, nome: string, papel: LinhaDoRegistro['quem']['papel'], em: string): LinhaDoRegistro => ({
  em,
  quem: { tipo: 'Pessoa', id, nome, papel },
  acao: 'fila',
  texto: 'subiu o pedido nº 3 na fila da cozinha',
});

describe('Registro do dia (RF-74, 01/12/2026)', () => {
  it('a hora no fuso da loja e quem fez, com o papel', () => {
    expect(horaDoRegistro('2026-12-02T00:31:00.000Z')).toBe('21:31');
    expect(quemFez(linha('a', 'Ana', 'Balcao', '2026-12-01T23:00:00.000Z'))).toBe('Ana (Balcão)');
    expect(quemFez(linha('c', 'Carla', 'Gestor', '2026-12-01T23:00:00.000Z'))).toBe('Carla (Gestor)');
  });

  it('o filtro: as pessoas do dia, uma vez cada, em ordem de nome; e as linhas de uma pessoa', () => {
    const linhas = [
      linha('c', 'Carla', 'Gestor', '2026-12-01T23:10:00.000Z'),
      linha('a', 'Ana', 'Balcao', '2026-12-01T23:05:00.000Z'),
      linha('c', 'Carla', 'Gestor', '2026-12-01T23:00:00.000Z'),
    ];
    expect(pessoasDoDia(linhas)).toEqual([
      { id: 'a', nome: 'Ana (Balcão)' },
      { id: 'c', nome: 'Carla (Gestor)' },
    ]);
    expect(doQuem(linhas, 'c').map((l) => l.em)).toEqual(['2026-12-01T23:10:00.000Z', '2026-12-01T23:00:00.000Z']);
    expect(doQuem(linhas, '')).toHaveLength(3);
  });
});
