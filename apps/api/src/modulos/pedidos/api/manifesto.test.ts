import { describe, expect, it } from 'vitest';
import { manifestoDoApp } from './manifesto';

const forneria = { nome: 'Forneria Guadalupe', icone: '/fotos/forneria/icone-512.png' };

describe('Manifesto do app instalável (antes do piloto, 27/11/2026)', () => {
  it('a loja do cliente instala com o nome e o ícone da loja, e abre no cardápio', () => {
    const m = manifestoDoApp('loja', forneria);
    expect(m).toMatchObject({ name: 'Forneria Guadalupe', start_url: '/', scope: '/', display: 'standalone', lang: 'pt-BR' });
    expect(m.icons).toEqual([{ src: '/fotos/forneria/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }]);
  });

  it('loja sem ícone próprio usa o do Comanda', () => {
    const m = manifestoDoApp('loja', { nome: 'Pizzaria Nova' });
    expect(m.icons.map((i) => i.src)).toEqual(['/icones/icone-192.png', '/icones/icone-512.png', '/icones/icone-512-maskable.png']);
  });

  it('painel e cozinha são apps à parte, com a marca Comanda, cada um no seu endereço', () => {
    const painel = manifestoDoApp('painel', forneria);
    expect(painel).toMatchObject({ name: 'Painel · Forneria Guadalupe', short_name: 'Painel', start_url: '/painel/fila', scope: '/painel' });
    expect(painel.icons[0]?.src).toBe('/icones/icone-192.png');
    const cozinha = manifestoDoApp('cozinha', forneria);
    expect(cozinha).toMatchObject({ name: 'Cozinha · Forneria Guadalupe', short_name: 'Cozinha', start_url: '/cozinha', scope: '/cozinha' });
    expect(cozinha.theme_color).toBe('#141416');
  });

  it('nome curto cabe embaixo do ícone', () => {
    expect(manifestoDoApp('loja', forneria).short_name).toBe('Forneria');
    expect(manifestoDoApp('loja', { nome: 'Bar' }).short_name).toBe('Bar');
  });
});
