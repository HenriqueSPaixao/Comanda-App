// Regras de tela do login (rodada 6). Funções puras, com teste (acesso.test.ts).

export type PapelNaLoja = 'Gestor' | 'Balcao' | 'Cozinha';
export type SecaoDoPainel = 'fila' | 'novo' | 'cardapio' | 'promocoes' | 'combos' | 'cozinha' | 'loja' | 'fechamento' | 'equipe' | 'testes';

/** O fechamento do dia (27/11/2026) é só do gestor. */
const TODAS: SecaoDoPainel[] = ['fila', 'novo', 'cardapio', 'promocoes', 'combos', 'cozinha', 'loja', 'fechamento', 'equipe', 'testes'];
/**
 * O balcão opera a loja: fila e novo pedido (o resto é do gestor, decisão de 25/11/2026). Na
 * Loja, o balcão só pausa e reabre os pedidos (UC10).
 */
const DO_BALCAO: SecaoDoPainel[] = ['fila', 'novo', 'loja'];

/** A aba Testes gera pedidos de mentira: só existe no ambiente local (a API responde 404 fora dele). */
export function secoesDoPapel(papel: PapelNaLoja, ambienteLocal = false): SecaoDoPainel[] {
  if (papel === 'Gestor') return ambienteLocal ? TODAS : TODAS.filter((s) => s !== 'testes');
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
