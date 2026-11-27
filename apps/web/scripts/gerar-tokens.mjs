// Gera src/estilos/tokens.gerado.css a partir do tokens.json dos dois design systems.
// A montagem fica em tokens-do-tema.mjs, que tem teste; aqui só se grava o arquivo.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gerarCss } from './tokens-do-tema.mjs';

const destino = resolve(dirname(fileURLToPath(import.meta.url)), '../src/estilos/tokens.gerado.css');
mkdirSync(dirname(destino), { recursive: true });
writeFileSync(destino, gerarCss(), 'utf8');
console.log(`tokens gerados em ${destino}`);
