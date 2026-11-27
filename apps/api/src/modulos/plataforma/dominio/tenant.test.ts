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

describe('Equipe da loja (rodada 6, decisão de 25/11/2026)', () => {
  const comGestor = () => {
    const t = Tenant.criar({ nome: 'Forneria', documento: '11.222.333/0001-81' }, 'forneria.comanda.app', agora);
    t.criarAcessoDoGestor('gestor@forneria.com.br');
    return t;
  };

  it('o gestor cadastra uma pessoa do balcão, que recebe uma senha temporária', () => {
    const t = comGestor();
    const senha = t.criarAcesso('Bruno', 'bruno@forneria.com.br', 'Balcao');
    const bruno = t.contasDeAcesso.find((c) => c.email === 'bruno@forneria.com.br');
    expect(bruno).toMatchObject({ nome: 'Bruno', papel: 'Balcao', trocarNoProximoAcesso: true });
    expect(bruno?.entrar(senha, agora)).toBe('Ok');
    expect(() => t.criarAcesso('Outro Bruno', 'BRUNO@forneria.com.br', 'Balcao')).toThrow(/já tem acesso/);
  });

  it('a loja nunca fica sem gestor ativo', () => {
    const t = comGestor();
    const gestor = t.contasDeAcesso[0];
    expect(() => t.desativarAcesso(gestor?.id ?? '')).toThrow(/única pessoa gestora/);
    t.criarAcesso('Carla', 'carla@forneria.com.br', 'Gestor');
    t.desativarAcesso(gestor?.id ?? '');
    expect(gestor?.ativa).toBe(false);
  });

  it('senha nova e desativar só para quem é da equipe', () => {
    const t = comGestor();
    expect(() => t.gerarSenhaPara('nao-existe')).toThrow(/não encontrad/);
    expect(() => t.desativarAcesso('nao-existe')).toThrow(/não encontrad/);
  });
});

describe('Loja no console do provedor (rodada 6, parte 2)', () => {
  it('guarda o contratante (razão social) separado do nome da loja', () => {
    const t = Tenant.criar({ nome: 'Pizzaria Bella', contratante: 'Bella Alimentos Ltda.', documento: '11.222.333/0001-81' }, 'bella.comanda.app', agora);
    expect(t.nome).toBe('Pizzaria Bella');
    expect(t.contratante).toBe('Bella Alimentos Ltda.');
  });

  it('suspende e reativa (UC22); repetir não muda nada', () => {
    const t = Tenant.criar({ nome: 'Pizzaria Bella', documento: '11.222.333/0001-81' }, 'bella.comanda.app', agora);
    expect(t.suspender()).toBe(true);
    expect(t.status).toBe('Suspenso');
    expect(t.suspender()).toBe(false);
    expect(t.reativar()).toBe(true);
    expect(t.status).toBe('Ativo');
    expect(t.reativar()).toBe(false);
  });
});

