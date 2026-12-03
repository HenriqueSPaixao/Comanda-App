import type { LinhaDoRegistro } from '../api';

const formatoDaHora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const PAPEIS = { Gestor: 'Gestor', Balcao: 'Balcão', Cozinha: 'Cozinha' } as const;

/** "21:31", no fuso da loja (o computador do gestor pode estar em outro). */
export function horaDoRegistro(iso: string): string {
  return formatoDaHora.format(new Date(iso));
}

/** "Ana (Balcão)": o nome e o papel como eram na hora da ação. */
export function quemFez(linha: LinhaDoRegistro): string {
  return `${linha.quem.nome} (${PAPEIS[linha.quem.papel]})`;
}

/** As pessoas que fizeram algo no dia, uma vez cada, em ordem de nome (o filtro "Quem"). */
export function pessoasDoDia(linhas: readonly LinhaDoRegistro[]): { id: string; nome: string }[] {
  const porId = new Map<string, string>();
  for (const l of linhas) if (!porId.has(l.quem.id)) porId.set(l.quem.id, quemFez(l));
  return [...porId].map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** As linhas de uma pessoa (vazio: todas). */
export function doQuem(linhas: readonly LinhaDoRegistro[], idPessoa: string): LinhaDoRegistro[] {
  return idPessoa ? linhas.filter((l) => l.quem.id === idPessoa) : [...linhas];
}
