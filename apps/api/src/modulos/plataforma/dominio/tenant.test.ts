import { describe, expect, it } from 'vitest';
import { Documento } from './documento';
import { Tenant } from './tenant';

const agora = new Date('2026-11-16T10:00:00-03:00');

describe('Documento (CO-07)', () => {
  it('aceita CPF e CNPJ numérico válidos, com ou sem máscara', () => {
    expect(Documento.de('529.982.247-25').tipo).toBe('CPF');
    expect(Documento.de('11.222.333/0001-81').valor).toBe('11222333000181');
  });

  it('aceita o CNPJ alfanumérico (exemplo da Receita Federal)', () => {
    const d = Documento.de('12.ABC.345/01DE-35');
    expect(d.tipo).toBe('CNPJ');
    expect(d.valor).toBe('12ABC34501DE35');
  });

  it('recusa dígito verificador errado e sequências repetidas', () => {
    expect(() => Documento.de('529.982.247-26')).toThrow(/inválido/);
    expect(() => Documento.de('11.222.333/0001-82')).toThrow(/inválido/);
    expect(() => Documento.de('111.111.111-11')).toThrow(/inválido/);
    expect(() => Documento.de('12.ABC.345/01DE-36')).toThrow(/inválido/);
  });
});

describe('Tenant (UC20)', () => {
  it('nasce ativo, com domínio em minúsculas (DC-01)', () => {
    const t = Tenant.criar({ nome: 'Forneria Guadalupe Ltda.', documento: '11.222.333/0001-81' }, 'Forneria.Comanda.App', agora);
    expect(t.status).toBe('Ativo');
    expect(t.dominio).toBe('forneria.comanda.app');
  });

  it('recusa domínio inválido', () => {
    expect(() =>
      Tenant.criar({ nome: 'X', documento: '11.222.333/0001-81' }, 'sem espaço.comanda.app', agora),
    ).toThrow(/Endereço de acesso/);
  });

  it('cria o acesso do gestor com senha temporária guardada só como hash (DC-02)', () => {
    const t = Tenant.criar({ nome: 'Forneria', documento: '11.222.333/0001-81' }, 'forneria.comanda.app', agora);
    const senha = t.criarAcessoDoGestor('Gestor@Forneria.com.br');
    expect(senha).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    const conta = t.contasDeAcesso[0];
    expect(conta?.email).toBe('gestor@forneria.com.br');
    expect(conta?.hashGuardado).not.toContain(senha);
    expect(conta?.verificarSenha(senha)).toBe(true);
    expect(conta?.verificarSenha('ERRADA-0000')).toBe(false);
    expect(conta?.trocarNoProximoAcesso).toBe(true);
  });

  it('o mesmo e-mail não ganha dois acessos', () => {
    const t = Tenant.criar({ nome: 'Forneria', documento: '11.222.333/0001-81' }, 'forneria.comanda.app', agora);
    t.criarAcessoDoGestor('gestor@forneria.com.br');
    expect(() => t.criarAcessoDoGestor('GESTOR@forneria.com.br')).toThrow(/já tem acesso/);
  });
});
