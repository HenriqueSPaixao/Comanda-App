// Regras da tela de editar o item do cardápio (PN-02, antes do piloto, 27/11/2026).
// Funções puras, com teste (item-do-cardapio.test.ts).
import type { ItemDoCardapio, TipoDeOpcao } from '../api';
import { centavosDe } from './formatos';

/** Uma opção do catálogo da loja: os tamanhos vêm em faixas (Tradicionais, Especiais…). */
export interface OpcaoDoCatalogo {
  id: string;
  nome: string;
  tipo: TipoDeOpcao;
  faixa?: string;
  precoCentavos: number;
}

export interface FaixaDeTamanhos {
  faixa: string;
  /** "Tradicionais · P 43 · M 46 · G 49". */
  rotulo: string;
  /** Do tamanho mais barato ao mais caro. */
  ids: string[];
}

export interface FormDoItem {
  nome: string;
  descricao: string;
  idCategoria: string;
  /** Vazio = item sem tamanho, com o preço do campo. */
  faixa: string;
  preco: string;
  foto?: string;
  meioAMeio: boolean;
  /** Bordas e extras admitidos. */
  idsAdicionais: string[];
}

export interface ItemParaOServidor {
  nome: string;
  descricao?: string;
  foto?: string;
  admiteMeioAMeio: boolean;
  idsOpcoes: string[];
  precoCentavos?: number;
}

export type ResultadoDoForm =
  | { ok: true; idCategoria: string; dados: ItemParaOServidor }
  | { ok: false; campo: 'nome' | 'preco'; erro: string };

const SEM_FAIXA = 'Tamanhos';
const numero = (centavos: number) => (centavos % 100 === 0 ? String(centavos / 100) : (centavos / 100).toFixed(2).replace('.', ','));

export function faixasDeTamanhos(catalogo: readonly OpcaoDoCatalogo[]): FaixaDeTamanhos[] {
  const porFaixa = new Map<string, OpcaoDoCatalogo[]>();
  for (const o of catalogo) {
    if (o.tipo !== 'Tamanho') continue;
    const faixa = o.faixa ?? SEM_FAIXA;
    porFaixa.set(faixa, [...(porFaixa.get(faixa) ?? []), o]);
  }
  return [...porFaixa.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
    .map(([faixa, tamanhos]) => {
      const ordem = [...tamanhos].sort((a, b) => a.precoCentavos - b.precoCentavos);
      return {
        faixa,
        rotulo: [faixa, ...ordem.map((t) => `${t.nome.charAt(0).toUpperCase()} ${numero(t.precoCentavos)}`)].join(' · '),
        ids: ordem.map((t) => t.id),
      };
    });
}

/** O item (ou um item novo) como o formulário mostra. */
export function formDoItem(item: ItemDoCardapio | undefined, idCategoria: string, catalogo: readonly OpcaoDoCatalogo[]): FormDoItem {
  if (!item) return { nome: '', descricao: '', idCategoria, faixa: '', preco: '', meioAMeio: false, idsAdicionais: [] };
  const idsDoItem = new Set(item.opcoes.map((o) => o.id));
  const faixa = faixasDeTamanhos(catalogo).find((f) => f.ids.some((id) => idsDoItem.has(id)))?.faixa ?? '';
  const form: FormDoItem = {
    nome: item.nome,
    descricao: item.descricao ?? '',
    idCategoria,
    faixa,
    preco: faixa ? '' : (item.precoCentavos / 100).toFixed(2).replace('.', ','),
    meioAMeio: item.admiteMeioAMeio,
    idsAdicionais: item.opcoes.filter((o) => o.tipo !== 'Tamanho').map((o) => o.id),
  };
  if (item.foto) form.foto = item.foto;
  return form;
}

/** Confere o formulário e monta o que vai ao servidor; senão, diz o que falta e em que campo. */
export function paraOServidor(form: FormDoItem, catalogo: readonly OpcaoDoCatalogo[]): ResultadoDoForm {
  const nome = form.nome.trim();
  if (!nome) return { ok: false, campo: 'nome', erro: 'Informe o nome do item.' };
  const faixa = form.faixa ? faixasDeTamanhos(catalogo).find((f) => f.faixa === form.faixa) : undefined;
  const preco = centavosDe(form.preco);
  if (!faixa && !(preco !== undefined && preco > 0)) {
    return { ok: false, campo: 'preco', erro: 'Escolha a faixa de tamanhos ou informe o preço.' };
  }
  const dados: ItemParaOServidor = {
    nome,
    admiteMeioAMeio: form.meioAMeio,
    idsOpcoes: [...(faixa?.ids ?? []), ...form.idsAdicionais],
  };
  if (form.descricao.trim()) dados.descricao = form.descricao.trim();
  if (form.foto) dados.foto = form.foto;
  if (!faixa && preco !== undefined) dados.precoCentavos = preco;
  return { ok: true, idCategoria: form.idCategoria, dados };
}
