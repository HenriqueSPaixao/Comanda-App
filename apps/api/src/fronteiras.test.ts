import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Regras de fronteira do artefato 18 §3.2, checadas no build:
 * - R1: um módulo não importa nada de dentro de outro módulo;
 * - o domínio não importa nada de fora (só `comum/dominio`, contratos e node:crypto).
 */
const raiz = resolve(__dirname);
const modulos = resolve(raiz, 'modulos');

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    return statSync(caminho).isDirectory() ? arquivos(caminho) : caminho.endsWith('.ts') ? [caminho] : [];
  });
}

function imports(arquivo: string): string[] {
  const texto = readFileSync(arquivo, 'utf8');
  return [...texto.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1] ?? '');
}

function moduloDe(caminho: string): string | undefined {
  const partes = relative(modulos, caminho).split(sep);
  return partes[0] === '..' ? undefined : partes[0];
}

describe('Fronteiras entre módulos', () => {
  const todos = arquivos(modulos).filter((a) => !a.endsWith('.test.ts'));

  it('R1: nenhum módulo importa o interior de outro', () => {
    const violacoes: string[] = [];
    for (const arquivo of todos) {
      const meu = moduloDe(arquivo);
      for (const alvo of imports(arquivo).filter((i) => i.startsWith('.'))) {
        const destino = resolve(arquivo, '..', alvo);
        const dele = moduloDe(destino);
        if (dele && dele !== meu) violacoes.push(`${relative(raiz, arquivo)} → ${alvo}`);
      }
    }
    expect(violacoes).toEqual([]);
  });

  it('o domínio só depende de comum/dominio, contratos e node:crypto', () => {
    const permitidos = (alvo: string, destino: string) =>
      alvo === '@comanda/contratos' ||
      alvo === 'node:crypto' ||
      destino.includes(`${sep}dominio${sep}`) ||
      destino.endsWith(`${sep}dominio`);
    const violacoes: string[] = [];
    for (const arquivo of todos.filter((a) => a.includes(`${sep}dominio${sep}`))) {
      for (const alvo of imports(arquivo)) {
        const destino = alvo.startsWith('.') ? resolve(arquivo, '..', alvo) : alvo;
        if (!permitidos(alvo, destino)) violacoes.push(`${relative(raiz, arquivo)} → ${alvo}`);
      }
    }
    expect(violacoes).toEqual([]);
  });
});
