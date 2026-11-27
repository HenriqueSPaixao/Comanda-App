import { describe, expect, it } from 'vitest';
import { gerarCss, valorNoTema } from './tokens-do-tema.mjs';

describe('Tokens do design system (regressão de 20/11/2026)', () => {
  it('token com o mesmo valor nos dois temas sai com o valor, não "undefined"', () => {
    // O --marca vermelho da Forneria e o --barra-marca do painel saíam como "undefined".
    expect(valorNoTema({ name: 'barra-marca', value: '#13213b' }, 'papel')).toBe('#13213b');
    expect(valorNoTema({ name: 'marca', value: { papel: '#13213b', grafite: '#d9b95c' } }, 'grafite')).toBe('#d9b95c');
  });

  it('referência a outro token vira var(--outro)', () => {
    expect(valorNoTema({ name: 'status-novo', value: { papel: '{marca-acao}' } }, 'papel')).toBe('var(--marca-acao)');
  });

  it('token sem valor no tema para a geração em vez de gravar lixo', () => {
    expect(() => valorNoTema({ name: 'ouro', value: { papel: '#9a7522' } }, 'grafite')).toThrow('ouro');
  });

  it('o CSS gerado dos dois design systems não tem "undefined" nem "{" solto', () => {
    const css = gerarCss();
    expect(css).not.toContain('undefined');
    expect(css).not.toMatch(/:\s*\{[a-z-]+\};/);
    expect(css).toMatch(/\[data-ds="forneria"\]\[data-tema="brasa"\][^}]*--marca: #eb3238;/);
    expect(css).toMatch(/\[data-ds="comanda"\]\[data-tema="papel"\][^}]*--barra-marca: #13213b;/);
  });
});
