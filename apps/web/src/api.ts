// Chamadas à API do Comanda. O restaurante vem do endereço da página (forneria.localhost).

export type TipoDeOpcao = 'Tamanho' | 'Borda' | 'Extra';

export interface OpcaoDoItem {
  id: string;
  nome: string;
  tipo: TipoDeOpcao;
  precoCentavos: number;
}

export interface ItemDoCardapio {
  id: string;
  nome: string;
  descricao?: string;
  precoCentavos: number;
  foto?: string;
  disponivel: boolean;
  admiteMeioAMeio: boolean;
  opcoes: OpcaoDoItem[];
}

export interface CategoriaDoCardapio {
  id: string;
  nome: string;
  ordemExibicao: number;
  itens: ItemDoCardapio[];
}

export interface VisaoDoCardapio {
  regraMeioAMeio: 'MaiorValor' | 'Media';
  categorias: CategoriaDoCardapio[];
}

export class ErroDaApi extends Error {
  constructor(
    mensagem: string,
    readonly codigo?: string,
  ) {
    super(mensagem);
  }
}

async function pedir<T>(caminho: string, init?: RequestInit): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(caminho, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers } });
  } catch {
    throw new ErroDaApi('Sem conexão com o servidor. Confira a internet e tente de novo.');
  }
  if (!resposta.ok) {
    const corpo = (await resposta.json().catch(() => ({}))) as { mensagem?: string; codigo?: string };
    throw new ErroDaApi(corpo.mensagem ?? `Erro ${resposta.status}.`, corpo.codigo);
  }
  return (resposta.status === 204 ? undefined : await resposta.json()) as T;
}

export const api = {
  loja: () => pedir<{ nome: string; dominio: string }>('/api/loja'),
  cardapio: () => pedir<VisaoDoCardapio>('/api/cardapio'),
  marcarEsgotado: (idItem: string) => pedir<void>(`/api/cardapio/itens/${idItem}/esgotado`, { method: 'PUT' }),
  marcarDisponivel: (idItem: string) => pedir<void>(`/api/cardapio/itens/${idItem}/esgotado`, { method: 'DELETE' }),
};

export function tamanhosDe(item: ItemDoCardapio): OpcaoDoItem[] {
  return item.opcoes.filter((o) => o.tipo === 'Tamanho');
}
