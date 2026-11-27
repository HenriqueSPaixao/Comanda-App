// Monta o CSS dos tokens a partir do tokens.json dos dois design systems (sem gravar nada).
// Cada sistema fica isolado por atributo no <html>: data-ds="forneria" (telas do
// cliente) ou data-ds="comanda" (painel, KDS, entregador), e data-tema com o tema.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(aqui, '../../..');
const SISTEMAS = [
  { ds: 'forneria', arquivo: 'design-system/forneria-guadalupe/project/tokens.json' },
  { ds: 'comanda', arquivo: 'design-system/comanda/project/tokens.json' },
];

/**
 * Valor do token no tema. Texto simples vale nos dois temas; "{outro-token}" vira
 * var(--outro-token). Token sem valor no tema para a geração, em vez de gravar "undefined".
 */
export function valorNoTema(token, tema) {
  const valor = typeof token.value === 'string' ? token.value : token.value[tema];
  if (valor === undefined) throw new Error(`O token ${token.name} não tem valor no tema ${tema}.`);
  return valor.replace(/^\{([\w-]+)\}$/, 'var(--$1)');
}

/** O CSS inteiro, com um bloco por sistema e tema e as classes de tipografia. */
export function gerarCss(sistemas = SISTEMAS) {
  const linhas = ['/* Gerado por scripts/gerar-tokens.mjs a partir do tokens.json. Não edite à mão. */'];
  for (const { ds, arquivo } of sistemas) {
    const t = JSON.parse(readFileSync(resolve(raiz, arquivo), 'utf8'));
    const temas = t.color.themes.map((tema) => tema.id);
    const fixos = [];
    for (const [familia, valor] of Object.entries(t.type.families)) fixos.push(`--font-${familia}: ${valor};`);
    for (const grupo of ['spacing', 'radius', 'tamanho']) {
      for (const token of t[grupo].tokens) fixos.push(`--${token.name}: ${token.value};`);
    }

    for (const tema of temas) {
      const vars = [...fixos];
      for (const token of [...t.color.tokens, ...t.shadow.tokens]) vars.push(`--${token.name}: ${valorNoTema(token, tema)};`);
      linhas.push(`:root[data-ds="${ds}"][data-tema="${tema}"] {\n  ${vars.join('\n  ')}\n}`);
    }

    for (const grupo of t.type.groups) {
      for (const estilo of grupo.styles) {
        const regras = [
          `font-family: var(--font-${grupo.family});`,
          `font-size: ${estilo.fontSize};`,
          `line-height: ${estilo.lineHeight};`,
          `font-weight: ${estilo.fontWeight};`,
        ];
        if (estilo.letterSpacing) regras.push(`letter-spacing: ${estilo.letterSpacing};`);
        if (estilo.textTransform) regras.push(`text-transform: ${estilo.textTransform};`);
        linhas.push(`:root[data-ds="${ds}"] .${estilo.name} { ${regras.join(' ')} }`);
      }
    }
  }
  return `${linhas.join('\n\n')}\n`;
}
