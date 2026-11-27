import { exigir } from '../../../comum/dominio/erro-de-dominio';

/** Endereços da própria plataforma, que nenhuma loja pode usar. */
const RESERVADOS = new Set(['console', 'www', 'api', 'painel', 'admin', 'app', 'mail', 'email', 'comanda', 'status', 'suporte', 'ajuda']);
/** Letras minúsculas, números e hífens; começa e termina com letra ou número; até 40. */
const SUBDOMINIO = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

/**
 * O endereço da loja nova (CP-01 · D): o subdomínio que o provedor escolhe mais o domínio da
 * plataforma, que é fixo (ex.: "bella" → "bella.comanda.app").
 */
export function enderecoDaLoja(subdominio: string, dominioDaPlataforma: string): string {
  const limpo = subdominio.trim().toLowerCase();
  exigir(SUBDOMINIO.test(limpo), 'ENDERECO_INVALIDO', 'Use no endereço só letras minúsculas, números e hífen (ex.: pizzaria-bella).');
  exigir(!RESERVADOS.has(limpo), 'ENDERECO_RESERVADO', 'Esse endereço não pode ser usado: é da própria plataforma.');
  return `${limpo}.${dominioDaPlataforma}`;
}
