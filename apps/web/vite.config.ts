import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * Em desenvolvimento (`corepack pnpm --filter @comanda/web dev`), abra
 * http://forneria.localhost:5173 com a API rodando na porta 3000.
 * No Docker, quem serve o build é o Caddy (Caddyfile).
 */
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    allowedHosts: ['.localhost'],
    // Os componentes do design system ficam fora de apps/web.
    fs: { allow: ['../..'] },
    // Mantém o Host original: é por ele que a API descobre o restaurante.
    proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: false } },
  },
});
