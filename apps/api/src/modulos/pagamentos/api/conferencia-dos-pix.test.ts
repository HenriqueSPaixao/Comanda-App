import { describe, expect, it } from 'vitest';
import { tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { ConferenciaDosPix } from './conferencia-dos-pix';

const lojas = [
  { id: 'loja-a', nome: 'A', dominio: 'a.localhost' },
  { id: 'loja-b', nome: 'B', dominio: 'b.localhost' },
  { id: 'loja-c', nome: 'C', dominio: 'c.localhost' },
];
const vazio = { conferidos: 0, aprovados: 0, expirados: 0, divergentes: 0, estornos: 0 };

describe('ConferenciaDosPix (26/11/2026)', () => {
  it('confere loja por loja, cada uma no próprio contexto; a falha de uma não para as outras', async () => {
    const vistas: string[] = [];
    const conferencia = new ConferenciaDosPix(
      { todas: async () => lojas },
      {
        conferirPendentes: async () => {
          const { idTenant } = tenantAtual();
          vistas.push(idTenant);
          if (idTenant === 'loja-b') throw new Error('banco fora do ar');
          return { ...vazio, conferidos: 1 };
        },
      },
    );
    expect(await conferencia.conferirAgora()).toEqual({ lojas: 3, falhas: 1, conferidos: 2 });
    expect(vistas).toEqual(['loja-a', 'loja-b', 'loja-c']);
  });

  it('uma rodada por vez: pedir de novo enquanto confere espera a mesma rodada', async () => {
    let chamadas = 0;
    const conferencia = new ConferenciaDosPix(
      { todas: async () => lojas.slice(0, 1) },
      {
        conferirPendentes: async () => {
          chamadas++;
          await new Promise((r) => setTimeout(r, 20));
          return vazio;
        },
      },
    );
    await Promise.all([conferencia.conferirAgora(), conferencia.conferirAgora()]);
    expect(chamadas).toBe(1);
  });
});
