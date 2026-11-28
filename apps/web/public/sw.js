// Service worker do Comanda (antes do piloto, 27/11/2026): deixa a loja, o painel e a cozinha
// abrirem sem internet e mostrarem o aviso, em vez da página de erro do navegador.
// A API nunca passa por aqui: pedido, fila e pagamento são sempre da rede.
const CACHE = 'comanda-v1';
// Toda tela é o mesmo index.html (o Caddy devolve ele para qualquer caminho).
const CASCA = '/__casca';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    (async () => {
      for (const nome of await caches.keys()) if (nome !== CACHE) await caches.delete(nome);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return;
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (pedido.mode === 'navigate') {
    // Rede primeiro: a tela sai sempre da versão mais nova; sem rede, da última guardada.
    evento.respondWith(
      (async () => {
        try {
          const resposta = await fetch(pedido);
          if (resposta.ok) {
            const cache = await caches.open(CACHE);
            await cache.put(CASCA, resposta.clone());
          }
          return resposta;
        } catch {
          const guardada = await caches.match(CASCA);
          return guardada ?? new Response('<!doctype html><meta charset="utf-8"><p>Sem internet.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        }
      })(),
    );
    return;
  }

  // Arquivos do build têm o hash no nome: o guardado vale para sempre. Fotos e ícones: o
  // guardado na hora, e a versão nova da rede para a próxima vez.
  const imutavel = url.pathname.startsWith('/assets/');
  if (imutavel || url.pathname.startsWith('/fotos/') || url.pathname.startsWith('/icones/')) {
    evento.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const guardada = await cache.match(pedido);
        const daRede = fetch(pedido)
          .then((resposta) => {
            if (resposta.ok) void cache.put(pedido, resposta.clone());
            return resposta;
          })
          .catch(() => undefined);
        if (guardada && imutavel) return guardada;
        if (guardada) {
          evento.waitUntil(daRede);
          return guardada;
        }
        return (await daRede) ?? Response.error();
      })(),
    );
  }
});
