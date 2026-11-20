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
  /** Ids das etiquetas da loja marcadas no item. */
  etiquetas: string[];
}

/** Etiqueta criada pela loja (Vegetariana, Picante…); cada uma em uso vira um filtro. */
export interface Etiqueta {
  id: string;
  nome: string;
}

export interface CategoriaDoCardapio {
  id: string;
  nome: string;
  ordemExibicao: number;
  itens: ItemDoCardapio[];
}

export interface VisaoDoCardapio {
  regraMeioAMeio: 'MaiorValor' | 'Media';
  /** Em ordem alfabética. */
  etiquetas: Etiqueta[];
  categorias: CategoriaDoCardapio[];
}

/** Cabeçalho e regras da loja (LJ-01 e LJ-03). */
export interface VisaoDaLoja {
  aberta: boolean;
  /** "Aberta até 23:30", "Fechada · abre amanhã às 18:00"; vazio se a loja não tem horário. */
  situacao: string;
  pedidoMinimoCentavos: number;
  tempoEstimadoMin: number;
  zonas: { nome: string; taxaCentavos: number }[];
  /** Foto de capa e logo do cabeçalho; ausentes, o cabeçalho mostra só o nome. */
  capa?: string;
  logo?: string;
}

export type TipoDePedido = 'Entrega' | 'Retirada';
export type FormaDePagamento = 'Pix' | 'Dinheiro';
export type StatusDoPedido =
  | 'EmMontagem'
  | 'AguardandoPagamento'
  | 'EmProducao'
  | 'Pronto'
  | 'SaiuParaEntrega'
  | 'Entregue'
  | 'Cancelado';

export interface DadosDoEndereco {
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  referencia?: string;
}

export interface LinhaDoPedido {
  id: string;
  quantidade: number;
  nome: string;
  opcoes: string[];
  observacao?: string;
  precoUnitarioCentavos: number;
  subtotalCentavos: number;
}

export interface VisaoDoPedido {
  id: string;
  status: StatusDoPedido;
  numero?: number;
  tipo?: TipoDePedido;
  tempoEstimadoMin?: number;
  linhas: LinhaDoPedido[];
  subtotalCentavos: number;
  taxaEntregaCentavos: number;
  totalCentavos: number;
  faltaParaMinimoCentavos: number;
  cliente?: { nome: string; telefone: string };
  endereco?: DadosDoEndereco;
  forma?: FormaDePagamento;
  trocoParaCentavos?: number;
  cobranca?: { idPagamento: string; status: string; qrCode?: string; copiaECola?: string; simulada?: boolean };
  situacaoDoPagamento?: string;
}

export interface ItemParaAdicionar {
  idItem: string;
  idsOpcoes: string[];
  idSegundoSabor?: string;
  quantidade: number;
  observacao?: string;
}

export interface DadosDaEntrega {
  tipo: TipoDePedido;
  nome: string;
  telefone: string;
  endereco?: DadosDoEndereco;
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

  // Etiquetas da loja (PN-01, RF-83).
  criarEtiqueta: (nome: string) => pedir<Etiqueta>('/api/cardapio/etiquetas', { method: 'POST', body: JSON.stringify({ nome }) }),
  renomearEtiqueta: (id: string, nome: string) =>
    pedir<Etiqueta>(`/api/cardapio/etiquetas/${id}`, { method: 'PUT', body: JSON.stringify({ nome }) }),
  removerEtiqueta: (id: string) => pedir<void>(`/api/cardapio/etiquetas/${id}`, { method: 'DELETE' }),
  marcarEtiquetas: (idItem: string, idsEtiquetas: string[]) =>
    pedir<void>(`/api/cardapio/itens/${idItem}/etiquetas`, { method: 'PUT', body: JSON.stringify({ idsEtiquetas }) }),

  // Pedido do cliente (UC01): LJ-01 a LJ-04.
  funcionamento: () => pedir<VisaoDaLoja>('/api/loja/funcionamento'),
  iniciarPedido: () => pedir<{ id: string }>('/api/pedidos', { method: 'POST' }),
  pedido: (id: string) => pedir<VisaoDoPedido>(`/api/pedidos/${id}`),
  adicionarItem: (id: string, item: ItemParaAdicionar) =>
    pedir<VisaoDoPedido>(`/api/pedidos/${id}/itens`, { method: 'POST', body: JSON.stringify(item) }),
  removerItem: (id: string, idLinha: string) =>
    pedir<VisaoDoPedido>(`/api/pedidos/${id}/itens/${idLinha}`, { method: 'DELETE' }),
  definirEntrega: (id: string, dados: DadosDaEntrega) =>
    pedir<VisaoDoPedido>(`/api/pedidos/${id}/entrega`, { method: 'PUT', body: JSON.stringify(dados) }),
  definirPagamento: (id: string, forma: FormaDePagamento, trocoParaCentavos?: number) =>
    pedir<VisaoDoPedido>(`/api/pedidos/${id}/pagamento`, {
      method: 'PUT',
      body: JSON.stringify(trocoParaCentavos !== undefined ? { forma, trocoParaCentavos } : { forma }),
    }),
  confirmar: (id: string) => pedir<VisaoDoPedido>(`/api/pedidos/${id}/confirmacao`, { method: 'POST' }),
  /** Só no ambiente local (gateway simulado): faz o papel do banco pagando o Pix. */
  simularPix: (idPagamento: string) => pedir<void>(`/api/pagamentos/${idPagamento}/pix-simulado`, { method: 'POST' }),
};

export const reais = (centavos: number) => window.Comanda.formatarPreco(centavos / 100);

export function tamanhosDe(item: ItemDoCardapio): OpcaoDoItem[] {
  return item.opcoes.filter((o) => o.tipo === 'Tamanho');
}
