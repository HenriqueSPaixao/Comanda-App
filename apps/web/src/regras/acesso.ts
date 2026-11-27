// Regras de tela do login (rodada 6). Funções puras, com teste (acesso.test.ts).

export type PapelNaLoja = 'Gestor' | 'Balcao' | 'Cozinha';
export type SecaoDoPainel = 'fila' | 'novo' | 'cardapio' | 'promocoes' | 'combos' | 'cozinha' | 'loja' | 'equipe' | 'testes';

const TODAS: SecaoDoPainel[] = ['fila', 'novo', 'cardapio', 'promocoes', 'combos', 'cozinha', 'loja', 'equipe', 'testes'];
/**
 * O balcão opera a loja: fila e novo pedido (o resto é do gestor, decisão de 25/11/2026). Na
 * Loja, o balcão só pausa e reabre os pedidos (UC10).
 */
const DO_BALCAO: SecaoDoPainel[] = ['fila', 'novo', 'loja'];

export function secoesDoPapel(papel: PapelNaLoja): SecaoDoPainel[] {
  if (papel === 'Gestor') return TODAS;
  if (papel === 'Balcao') return DO_BALCAO;
  return [];
}

/**
 * A API respondeu que falta login (401) ou que a senha temporária precisa ser trocada:
 * numa tela do painel, vai para /entrar e volta depois. A cozinha conecta o tablet por
 * código, e a loja do cliente não tem login.
 */
export function destinoDoLogin(status: number, codigo: string | undefined, caminho: string): string | undefined {
  const pedeLogin = status === 401 || (status === 403 && codigo === 'TROCAR_SENHA');
  if (!pedeLogin || !caminho.startsWith('/painel')) return undefined;
  return `/entrar?volta=${encodeURIComponent(caminho)}`;
}

/** Depois do login, só volta para um caminho do próprio site (nada de mandar para outro endereço). */
export function voltaSegura(volta: string | null): string {
  if (!volta || !volta.startsWith('/') || volta.startsWith('//') || volta.startsWith('/\\') || volta.startsWith('/entrar')) return '/painel/fila';
  return volta;
}
