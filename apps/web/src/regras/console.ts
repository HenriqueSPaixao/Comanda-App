// Regras de tela do console do provedor (rodada 6, parte 2). Funções puras, com teste (console.test.ts).

/** "Forneria São João & Cia." → "forneria-sao-joao-cia" (até 40 caracteres, como a API aceita). */
export function subdominioSugerido(nomeDaLoja: string): string {
  return nomeDaLoja
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
}

/** A chave do app autenticador em blocos de 4, para digitar sem errar. */
export function chaveEmBlocos(segredo: string): string {
  return segredo.match(/.{1,4}/g)?.join(' ') ?? segredo;
}

/** A API respondeu que falta login: fora da entrada e da configuração, vai para /entrar. */
export function destinoNoConsole(status: number, caminho: string): string | undefined {
  if (status !== 401 || caminho === '/entrar' || caminho === '/configurar') return undefined;
  return '/entrar';
}

/** O painel da loja nova, no mesmo protocolo e porta do console (local: http e 8080). */
export function enderecoDoPainel(dominioDaLoja: string, origemDoConsole: string): string {
  const origem = new URL(origemDoConsole);
  return `${origem.protocol}//${dominioDaLoja}${origem.port ? `:${origem.port}` : ''}/painel`;
}
