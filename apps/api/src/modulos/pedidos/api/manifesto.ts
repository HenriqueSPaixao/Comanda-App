/** Os três apps que se instalam do mesmo endereço da loja. */
export type AppInstalavel = 'loja' | 'painel' | 'cozinha';
export const APPS_INSTALAVEIS: readonly AppInstalavel[] = ['loja', 'painel', 'cozinha'];

interface IconeDoManifesto {
  src: string;
  sizes: string;
  type: string;
  purpose: string;
}

export interface Manifesto {
  name: string;
  short_name: string;
  lang: string;
  start_url: string;
  scope: string;
  display: 'standalone';
  background_color: string;
  theme_color: string;
  icons: IconeDoManifesto[];
}

/** Ícones do Comanda (design system, logo-final), copiados para apps/web/public/icones. */
const ICONES_DO_COMANDA: IconeDoManifesto[] = [
  { src: '/icones/icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: '/icones/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  { src: '/icones/icone-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
];

/** Cores dos temas (tokens dos design systems): brasa no cliente, papel no painel, grafite na cozinha. */
const CORES: Record<AppInstalavel, { fundo: string; tema: string }> = {
  loja: { fundo: '#120d0a', tema: '#120d0a' },
  painel: { fundo: '#f5f1e8', tema: '#13213b' },
  cozinha: { fundo: '#141416', tema: '#141416' },
};

/** O nome embaixo do ícone: a primeira palavra do nome da loja, que cabe no celular. */
function nomeCurto(nome: string): string {
  return nome.split(/\s+/)[0]?.slice(0, 12) || nome.slice(0, 12);
}

/**
 * Manifesto do app instalável (antes do piloto, 27/11/2026). O cliente instala a loja com o nome
 * e o ícone dela; o painel e a cozinha são apps à parte, com a marca Comanda, cada um aberto no
 * próprio endereço. Sem ícone próprio, a loja usa o do Comanda (a marca da loja é o UC21).
 */
export function manifestoDoApp(app: AppInstalavel, loja: { nome: string; icone?: string }): Manifesto {
  const cores = CORES[app];
  const base = { lang: 'pt-BR', display: 'standalone' as const, background_color: cores.fundo, theme_color: cores.tema };
  if (app === 'loja') {
    return {
      ...base,
      name: loja.nome,
      short_name: nomeCurto(loja.nome),
      start_url: '/',
      scope: '/',
      icons: loja.icone ? [{ src: loja.icone, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] : ICONES_DO_COMANDA,
    };
  }
  const titulo = app === 'painel' ? 'Painel' : 'Cozinha';
  return {
    ...base,
    name: `${titulo} · ${loja.nome}`,
    short_name: titulo,
    start_url: app === 'painel' ? '/painel/fila' : '/cozinha',
    scope: app === 'painel' ? '/painel' : '/cozinha',
    icons: ICONES_DO_COMANDA,
  };
}
