// Site instalável no celular (antes do piloto, 27/11/2026): manifesto, cor da barra, ícone do
// iPhone e o service worker que deixa a tela abrir sem internet.

export type AppInstalavel = 'loja' | 'painel' | 'cozinha';

/** A cor da barra do celular em cada app: a mesma do manifesto (tema brasa, marinho, grafite). */
const COR_DA_BARRA: Record<AppInstalavel, string> = { loja: '#120d0a', painel: '#13213b', cozinha: '#141416' };

function noCabecalho(tag: 'link' | 'meta', atributos: Record<string, string>): HTMLElement {
  const el = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos)) el.setAttribute(nome, valor);
  document.head.append(el);
  return el;
}

export function prepararAppInstalavel(app: AppInstalavel): void {
  noCabecalho('link', { rel: 'manifest', href: `/api/loja/manifesto?app=${app}` });
  noCabecalho('meta', { name: 'theme-color', content: COR_DA_BARRA[app] });
  noCabecalho('link', { rel: 'apple-touch-icon', href: '/icones/apple-touch-icon-180.png', id: 'icone-do-app' });
  if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}

/** A loja com ícone próprio: o iPhone usa o dela ao pôr na tela de início. */
export function usarIconeDaLoja(icone: string | undefined): void {
  const link = document.getElementById('icone-do-app');
  if (icone && link) link.setAttribute('href', icone);
}
