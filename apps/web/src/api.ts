// Chamadas à API do Comanda. O restaurante vem do endereço da página (forneria.localhost).
import { type PapelNaLoja, destinoDoLogin } from './regras/acesso';
import type { ItemParaOServidor, OpcaoDoCatalogo } from './regras/item-do-cardapio';
import type { DiaComTurnos, PedidoDePausa } from './regras/loja';

export type TipoDeOpcao = 'Tamanho' | 'Borda' | 'Extra';

export interface OpcaoDoItem {
  id: string;
  nome: string;
  tipo: TipoDeOpcao;
  precoCentavos: number;
  /** Só no tamanho que uma promoção valendo agora baixou. */
  precoPromocionalCentavos?: number;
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
  /** Preço "a partir de" com promoção, quando uma promoção valendo agora o baixa. */
  precoPromocionalCentavos?: number;
  /** "Promoção", "2ª pizza −50%". */
  selosDePromocao?: string[];
  /** Nomes das promoções valendo agora ("Terça da pizza"). */
  promocoes?: string[];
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

/** PN-01, "Fora do cardápio" (02/12/2026): o que saiu, do mais recente para o mais antigo. */
export interface ForaDoCardapio {
  /** `itens`: quantos itens saíram junto com a categoria. */
  categorias: { id: string; nome: string; tiradaEm: string; itens: number }[];
  itens: { id: string; nome: string; idCategoria: string; categoria: string; tiradoEm: string }[];
}

export interface VisaoDoCardapio {
  regraMeioAMeio: 'MaiorValor' | 'Media';
  /** Em ordem alfabética. */
  etiquetas: Etiqueta[];
  categorias: CategoriaDoCardapio[];
  /** Entrega grátis valendo agora. */
  entregaGratis?: { nome: string; aPartirDeCentavos: number };
  /** Combos valendo agora, com escolha em todos os grupos. */
  combos: ComboNaLoja[];
}

/** Item que o cliente pode escolher num grupo do combo. */
export interface OpcaoDoGrupo {
  idItem: string;
  nome: string;
  acrescimoCentavos: number;
  admiteMeioAMeio: boolean;
  /** Borda e extras do item. */
  opcoes: OpcaoDoItem[];
}

export interface GrupoNaLoja {
  id: string;
  nome: string;
  quantidade: number;
  tamanho?: string;
  opcoes: OpcaoDoGrupo[];
}

export interface ComboNaLoja {
  id: string;
  nome: string;
  descricao?: string;
  foto?: string;
  precoCentavos: number;
  precoPromocionalCentavos?: number;
  promocoes?: string[];
  grupos: GrupoNaLoja[];
}

export interface EscolhaNoCombo {
  idGrupo: string;
  idItem: string;
  idSegundoSabor?: string;
  idsOpcoes: string[];
}

/** Combo como o painel edita (PN-02). Grupo sem id é grupo novo. */
export interface DadosDoCombo {
  nome: string;
  descricao?: string;
  foto?: string;
  precoCentavos: number;
  grupos: {
    id?: string;
    nome: string;
    quantidade: number;
    idsCategorias: string[];
    idsItens: string[];
    tamanho?: string;
    acrescimos: { idItem: string; centavos: number }[];
  }[];
  vigencia: { inicio?: string; fim?: string; dias: number[]; das?: string; ate?: string };
  ativo: boolean;
}

export interface ComboNoPainel extends DadosDoCombo {
  id: string;
  valendoAgora: boolean;
  /** Grupos sem item disponível: o combo saiu da loja. */
  gruposSemEscolha: string[];
}

export type TipoDePromocao = 'Preco' | 'SegundaPizza' | 'EntregaGratis';
export type FormaDoDesconto = 'PrecoFixo' | 'Percentual' | 'ValorFixo';

/** Promoção como o painel edita (PN-02). Dias: 0 = domingo. */
export interface DadosDaPromocao {
  nome: string;
  tipo: TipoDePromocao;
  forma?: FormaDoDesconto;
  /** Centavos (PrecoFixo, ValorFixo) ou percentual inteiro. */
  valor?: number;
  aPartirDeCentavos?: number;
  idsCategorias: string[];
  idsItens: string[];
  idsCombos?: string[];
  tamanho?: string;
  vigencia: { inicio?: string; fim?: string; dias: number[]; das?: string; ate?: string };
  acumula: boolean;
  ativa: boolean;
}

export interface Promocao extends DadosDaPromocao {
  id: string;
  valendoAgora: boolean;
  rotulo: string;
}

/** Cabeçalho e regras da loja (LJ-01 e LJ-03). */
export interface VisaoDaLoja {
  aberta: boolean;
  /** "Aberta até 23:30", "Fechada · abre amanhã às 18:00", "Pausada · volta às 20:30"; vazio se a loja não tem horário. */
  situacao: string;
  pedidoMinimoCentavos: number;
  /** O preparo; na entrega, soma-se o tempo do bairro (RF-22). */
  tempoEstimadoMin: number;
  zonas: { nome: string; taxaCentavos: number; tempoMin: number }[];
  /** Foto de capa e logo do cabeçalho; ausentes, o cabeçalho mostra só o nome. */
  capa?: string;
  logo?: string;
  /** Ícone do app instalável; ausente, vale o do Comanda (27/11/2026). */
  icone?: string;
  /** Telefone da loja (só dígitos, com DDI): o cliente liga para mudar ou desistir (27/11/2026). */
  telefone?: string;
}

export interface DadosDoBairro {
  nome: string;
  taxaCentavos: number;
  /** Minutos até o bairro, somados ao preparo. */
  tempoMin: number;
}

export interface BairroDaLoja extends DadosDoBairro {
  id: string;
  /** Falso: saiu da sacola, mas continua guardado. */
  ativo: boolean;
}

/** PN-09: as configurações da loja (UC10). */
export interface ConfiguracoesDaLoja {
  situacao: { aberta: boolean; texto: string };
  /** Só enquanto a pausa vale (ISO). */
  pausadaAte?: string;
  /** Sem horário, a loja recebe a qualquer hora. */
  temHorario: boolean;
  horario: DiaComTurnos[];
  pedidoMinimoCentavos: number;
  tempoPreparoMin: number;
  bairros: BairroDaLoja[];
  /** Telefone que o cliente vê no pedido (só dígitos, com DDI). */
  telefone?: string;
}

export type TipoDePedido = 'Entrega' | 'Retirada';
/** O que a loja faz com o dinheiro que já entrou, ao cancelar (UC08, 27/11/2026). */
export type DevolucaoDoPagamento = 'Estornar' | 'DevolverAMao' | 'Compensar';

/** PN-11 · Uma linha do registro de quem fez o quê (RF-74, 01/12/2026). */
export interface LinhaDoRegistro {
  em: string;
  quem: { tipo: 'Pessoa' | 'Tablet'; id: string; nome: string; papel: 'Gestor' | 'Balcao' | 'Cozinha' };
  acao: string;
  /** A frase sem o nome: "cancelou o pedido nº 12: Cliente desistiu". */
  texto: string;
  alvo?: { tipo: 'Pedido'; id: string };
}

/** PN-11 · O registro do dia, da ação mais nova para a mais antiga. */
export interface RegistroDoDia {
  dia: string;
  linhas: LinhaDoRegistro[];
  /** Passou de 2.000 ações: as mais antigas ficaram de fora. */
  cortado: boolean;
}

/** PN-10 · Fechamento do dia (RF-52, 27/11/2026). */
export interface FechamentoDoDia {
  dia: string;
  vendas: { pedidos: number; totalCentavos: number; taxasDeEntregaCentavos: number; descontosCentavos: number; ticketMedioCentavos: number };
  porForma: { forma: string; nome: string; pedidos: number; totalCentavos: number }[];
  porCanal: { canal: string; pedidos: number; totalCentavos: number }[];
  emAberto: { pedidos: number; totalCentavos: number };
  esperandoPix: number;
  pixExpirados: number;
  cancelados: { numero: number; confirmadoEm: string; totalCentavos: number; forma: string; motivo: string; quem?: string; dinheiro: string }[];
  entregadores: { nome: string; telefone: string; entregas: number; taxasCentavos: number; dinheiroCentavos: number; cartaoCentavos: number; saldoCentavos: number }[];
  caixa: { dinheiroNoBalcaoCentavos: number; dinheiroDosEntregadoresCentavos: number; taxasAPagarCentavos: number; aDevolverCentavos: number };
}
/** PixManual = já pago na chave da loja, conferido pelo balcão; CartaoNaEntrega = maquininha. */
export type FormaDePagamento = 'Pix' | 'Dinheiro' | 'PixManual' | 'CartaoNaEntrega';
export type ModalidadeDoCartao = 'Credito' | 'Debito';

/** UC06: o cliente que o balcão achou pelo telefone. */
export interface ClienteConhecido {
  nome: string;
  telefone: string;
  endereco?: DadosDoEndereco;
  /** O último ponto de entrega desse cliente. */
  ponto?: PontoNoMapa;
}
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
  /** Só quando uma promoção baixou o item. */
  precoSemPromocaoCentavos?: number;
  promocoes?: string[];
  /** Só no combo: um texto por item escolhido. */
  componentes?: string[];
}

/** Por onde o pedido chegou: a loja online é 'Site'; os outros o painel marca. */
export type CanalDoPedido = 'Site' | 'Balcão' | 'Telefone' | 'WhatsApp';

export interface VisaoDoPedido {
  id: string;
  status: StatusDoPedido;
  canal: CanalDoPedido;
  numero?: number;
  /** Quando foi confirmado (ISO). */
  confirmadoEm?: string;
  tipo?: TipoDePedido;
  tempoEstimadoMin?: number;
  /** Na entrega, o tempo já soma o caminho até o bairro (UC10). */
  tempoIncluiCaminho?: boolean;
  linhas: LinhaDoPedido[];
  /** Soma das linhas, antes dos descontos do pedido inteiro. */
  subtotalCentavos: number;
  /** Descontos do pedido inteiro, como a 2ª pizza. */
  descontos: { nome: string; valorCentavos: number }[];
  /** Subtotal menos os descontos: base do pedido mínimo e da entrega grátis. */
  valorDosItensCentavos: number;
  taxaEntregaCentavos: number;
  totalCentavos: number;
  economiaCentavos: number;
  entregaGratis?: { nome: string; aPartirDeCentavos: number };
  faltaParaMinimoCentavos: number;
  cliente?: { nome: string; telefone: string };
  endereco?: DadosDoEndereco;
  forma?: FormaDePagamento;
  trocoParaCentavos?: number;
  modalidadeDoCartao?: ModalidadeDoCartao;
  /** O balcão lançou com a loja fechada. */
  foraDoHorario?: boolean;
  /** A última entrega voltou sem sucesso: o pedido está de novo na fila (UC17). */
  entregaNaoFeita?: { motivo: string; em: string };
  /** Cancelado sozinho: hoje, só pelo Pix que venceu sem pagamento (26/11/2026). */
  /** Pix vencido (26/11/2026) ou cancelado pela loja (UC08, 27/11/2026); o link do cliente não traz o texto nem quem. */
  cancelamento?: {
    motivo: 'PixExpirado' | 'PelaLoja';
    em: string;
    texto?: string;
    quem?: string;
    devolucao?: DevolucaoDoPagamento;
    compensacao?: string;
  };
  /** RF-72: a loja mudou o tempo prometido (ISO). */
  tempoAlteradoEm?: string;
  /** Só no painel: o pedido ainda pode ser cancelado e, com o dinheiro dentro, como devolver. */
  cancelavel?: boolean;
  devolucoesPossiveis?: DevolucaoDoPagamento[];
  /** Cancelado com o dinheiro a devolver à mão: por quê (ex.: o gateway recusou o estorno). */
  motivoDaDevolucao?: string;
  /** O Pix entrou com outro valor: o painel avisa e o gestor libera (26/11/2026). */
  pixDivergente?: { valorPagoCentavos: number; em: string };
  /** Link do cliente com o pedido terminado: sem a rua nem o ponto, só o bairro (27/11/2026). */
  dadosOcultos?: { bairro?: string };
  /** Ponto de entrega marcado pelo cliente (RF-80). */
  ponto?: PontoNoMapa & { aproximado: boolean; linkDoMaps: string };
  cobranca?: { idPagamento: string; status: string; qrCode?: string; copiaECola?: string; simulada?: boolean };
  situacaoDoPagamento?: string;
}

/** Rodada 6: quem está conectado e se ainda falta trocar a senha temporária. */
export interface Sessao {
  quem: { tipo: 'Pessoa' | 'Tablet'; id: string; nome: string; papel: PapelNaLoja };
  trocarSenha: boolean;
  /** Só no GET da sessão: a aba Testes existe só no ambiente local. */
  ambienteLocal?: boolean;
}

/** Uma pessoa na tela Equipe (PN-08). */
export interface PessoaDaEquipe {
  id: string;
  nome: string;
  email: string;
  papel: 'Gestor' | 'Balcao';
  ativa: boolean;
  trocarSenha: boolean;
}

export interface TabletConectado {
  id: string;
  nome: string;
  conectado: boolean;
}

/** EN-01: o que a página do entregador mostra (o link é a credencial). */
export interface VisaoDaEntrega {
  numero: number;
  clienteNome: string;
  clienteTelefone: string;
  endereco: string;
  itens: string;
  /** Rota no Maps (até o ponto, se o cliente marcou). Some quando a entrega fecha. */
  linkRota?: string;
  /** Rota no Waze: só com o ponto. */
  linkWaze?: string;
  /** Ponto com precisão pior que 100 m. */
  pontoAproximadoM?: number;
  forma: FormaDePagamento;
  valorACobrarCentavos: number;
  trocoParaCentavos?: number;
  cartao?: ModalidadeDoCartao;
  /** O que cobrar, numa linha: o mesmo texto da mensagem do WhatsApp. */
  cobrar: string;
  saiu: boolean;
  fechada: boolean;
  resultado?: 'Sucesso' | 'Insucesso' | 'Cancelada';
}

/** Entregador guardado pela loja: vira botão no envio. */
export interface Entregador {
  id: string;
  nome: string;
  telefone: string;
}

/** Um dos guardados, ou um novo com nome e WhatsApp. */
export type EscolhaDoEntregador = { id: string } | { nome: string; telefone: string };

export interface EnvioAoEntregador {
  linkDoWhatsApp: string;
  mensagem: string;
  entregador: Entregador;
  entregas: { idEntrega: string; idPedido: string; numero: number }[];
}

/** PN-03: quem levou cada pedido e como terminou. */
export interface EntregaNoPainel {
  idEntrega: string;
  idPedido: string;
  numero: number;
  entregador: string;
  enviadaEm: string;
  saiuEm?: string;
  resultado?: 'Sucesso' | 'Insucesso' | 'Cancelada';
  motivo?: string;
}

/** Fase da cozinha configurada pela loja; cada uma é uma tela de estação. */
export interface FaseDaCozinha {
  id: string;
  nome: string;
  tempoPrevistoMin: number;
  enviaAoEntregador: boolean;
}

/** Um pedido na cozinha (KD-01). */
export interface ComandaNaFila {
  idPedido: string;
  numero: number;
  tipo: TipoDePedido;
  canal: string;
  posicao: number;
  itens: { qtd: number; nome: string; detalhes: string[] }[];
  observacao?: string;
  entrouEm: string;
  situacao: 'Aguardando' | 'EmAndamento' | 'Pronta';
  fase?: { id: string; nome: string; ordem: number; total: number };
  /** Desde quando está na situação atual. */
  desde: string;
  slaMinutos?: number;
  atrasada: boolean;
  acao?: { tipo: 'comecar' | 'concluir'; rotulo: string };
  prontaEm?: string;
}

export interface FilaDaCozinha {
  fases: FaseDaCozinha[];
  naFila: ComandaNaFila[];
  prontos: ComandaNaFila[];
}

export interface ItemParaAdicionar {
  idItem: string;
  idsOpcoes: string[];
  idSegundoSabor?: string;
  quantidade: number;
  observacao?: string;
}

/** Ponto de entrega (RF-78): coordenadas e a precisão do aparelho, em metros (o link do Maps não informa). */
export interface PontoNoMapa {
  latitude: number;
  longitude: number;
  precisaoM?: number;
}

export interface DadosDaEntrega {
  tipo: TipoDePedido;
  nome: string;
  telefone: string;
  endereco?: DadosDoEndereco;
  /** Só com endereço: onde o entregador deve chegar. */
  ponto?: PontoNoMapa;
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
    // Rodada 6: no painel, sessão vencida ou senha temporária levam à tela de login.
    if (typeof window !== 'undefined') {
      const destino = destinoDoLogin(resposta.status, corpo.codigo, window.location.pathname + window.location.search);
      if (destino) window.location.assign(destino);
    }
    throw new ErroDaApi(corpo.mensagem ?? `Erro ${resposta.status}.`, corpo.codigo);
  }
  // Corpo vazio (204, ou 200 com o `null` do controlador) vira undefined: o json() quebraria.
  const texto = await resposta.text();
  return (texto ? JSON.parse(texto) : undefined) as T;
}

export const api = {
  loja: () => pedir<{ nome: string; dominio: string }>('/api/loja'),
  cardapio: () => pedir<VisaoDoCardapio>('/api/cardapio'),
  marcarEsgotado: (idItem: string) => pedir<void>(`/api/cardapio/itens/${idItem}/esgotado`, { method: 'PUT' }),
  marcarDisponivel: (idItem: string) => pedir<void>(`/api/cardapio/itens/${idItem}/esgotado`, { method: 'DELETE' }),
  /** PN-02 (27/11/2026): o catálogo de tamanhos, bordas e extras, as categorias e o item. */
  opcoesDoCatalogo: () => pedir<OpcaoDoCatalogo[]>('/api/cardapio/opcoes'),
  criarCategoria: (nome: string, ordemExibicao: number) =>
    pedir<{ id: string }>('/api/cardapio/categorias', { method: 'POST', body: JSON.stringify({ nome, ordemExibicao }) }),
  editarCategoria: (id: string, nome: string, ordemExibicao: number) =>
    pedir<{ id: string }>(`/api/cardapio/categorias/${id}`, { method: 'PUT', body: JSON.stringify({ nome, ordemExibicao }) }),
  salvarItem: (idCategoria: string, idItem: string | undefined, dados: ItemParaOServidor) =>
    pedir<{ id: string }>(`/api/cardapio/categorias/${idCategoria}/itens${idItem ? `/${idItem}` : ''}`, {
      method: idItem ? 'PUT' : 'POST',
      body: JSON.stringify(dados),
    }),
  /** 02/12/2026: tirar do cardápio sem apagar, e pôr de volta. */
  foraDoCardapio: () => pedir<ForaDoCardapio>('/api/cardapio/fora'),
  tirarItem: (idItem: string) => pedir<void>(`/api/cardapio/itens/${idItem}/fora`, { method: 'PUT' }),
  voltarComItem: (idItem: string) => pedir<void>(`/api/cardapio/itens/${idItem}/fora`, { method: 'DELETE' }),
  tirarCategoria: (id: string) => pedir<void>(`/api/cardapio/categorias/${id}/fora`, { method: 'PUT' }),
  voltarComCategoria: (id: string) => pedir<void>(`/api/cardapio/categorias/${id}/fora`, { method: 'DELETE' }),
  /** A foto já reduzida no navegador vai como o próprio arquivo; volta o caminho para o item. */
  enviarFoto: (foto: Blob) => pedir<{ foto: string }>('/api/cardapio/fotos', { method: 'POST', body: foto, headers: { 'Content-Type': foto.type } }),

  // Etiquetas da loja (PN-01, RF-83).
  criarEtiqueta: (nome: string) => pedir<Etiqueta>('/api/cardapio/etiquetas', { method: 'POST', body: JSON.stringify({ nome }) }),
  renomearEtiqueta: (id: string, nome: string) =>
    pedir<Etiqueta>(`/api/cardapio/etiquetas/${id}`, { method: 'PUT', body: JSON.stringify({ nome }) }),
  removerEtiqueta: (id: string) => pedir<void>(`/api/cardapio/etiquetas/${id}`, { method: 'DELETE' }),
  marcarEtiquetas: (idItem: string, idsEtiquetas: string[]) =>
    pedir<void>(`/api/cardapio/itens/${idItem}/etiquetas`, { method: 'PUT', body: JSON.stringify({ idsEtiquetas }) }),

  // Promoções da loja (PN-02, RF-82).
  promocoes: () => pedir<Promocao[]>('/api/cardapio/promocoes'),
  criarPromocao: (dados: DadosDaPromocao) =>
    pedir<Promocao>('/api/cardapio/promocoes', { method: 'POST', body: JSON.stringify(dados) }),
  alterarPromocao: (id: string, dados: DadosDaPromocao) =>
    pedir<Promocao>(`/api/cardapio/promocoes/${id}`, { method: 'PUT', body: JSON.stringify(dados) }),
  removerPromocao: (id: string) => pedir<void>(`/api/cardapio/promocoes/${id}`, { method: 'DELETE' }),

  // Combos da loja (PN-02, RF-81).
  combos: () => pedir<ComboNoPainel[]>('/api/cardapio/combos'),
  criarCombo: (dados: DadosDoCombo) => pedir<ComboNoPainel>('/api/cardapio/combos', { method: 'POST', body: JSON.stringify(dados) }),
  alterarCombo: (id: string, dados: DadosDoCombo) =>
    pedir<ComboNoPainel>(`/api/cardapio/combos/${id}`, { method: 'PUT', body: JSON.stringify(dados) }),
  removerCombo: (id: string) => pedir<void>(`/api/cardapio/combos/${id}`, { method: 'DELETE' }),

  // Cozinha (UC16): telas de estação e configuração das fases.
  filaDaCozinha: () => pedir<FilaDaCozinha>('/api/cozinha/fila'),
  avancarComanda: (idPedido: string, esperada: { idFase: string; acao: 'comecar' | 'concluir' }) =>
    pedir<FilaDaCozinha>(`/api/cozinha/comandas/${idPedido}/avanco`, { method: 'POST', body: JSON.stringify(esperada) }),
  configurarFases: (fases: (Omit<FaseDaCozinha, 'id'> & { id?: string })[]) =>
    pedir<FilaDaCozinha>('/api/cozinha/fases', { method: 'PUT', body: JSON.stringify({ fases }) }),
  /** Aba Testes (ambiente local): encerra como Cancelado os pedidos em andamento. */
  encerrarPedidosDeTeste: () => pedir<{ encerrados: number }>('/api/painel/testes/encerrar', { method: 'POST' }),
  /** Aba Testes (ambiente local): tira todos os pedidos das telas da cozinha. */
  esvaziarCozinha: () => pedir<{ removidos: number }>('/api/cozinha/testes/esvaziar', { method: 'POST' }),

  // Pedido do cliente (UC01): LJ-01 a LJ-04.
  funcionamento: () => pedir<VisaoDaLoja>('/api/loja/funcionamento'),
  iniciarPedido: () => pedir<{ id: string }>('/api/pedidos', { method: 'POST' }),
  pedido: (id: string) => pedir<VisaoDoPedido>(`/api/pedidos/${id}`),
  adicionarItem: (id: string, item: ItemParaAdicionar) =>
    pedir<VisaoDoPedido>(`/api/pedidos/${id}/itens`, { method: 'POST', body: JSON.stringify(item) }),
  adicionarCombo: (id: string, entrada: { idCombo: string; escolhas: EscolhaNoCombo[]; quantidade: number; observacao?: string }) =>
    pedir<VisaoDoPedido>(`/api/pedidos/${id}/combos`, { method: 'POST', body: JSON.stringify(entrada) }),
  removerItem: (id: string, idLinha: string) =>
    pedir<VisaoDoPedido>(`/api/pedidos/${id}/itens/${idLinha}`, { method: 'DELETE' }),
  definirEntrega: (id: string, dados: DadosDaEntrega) =>
    pedir<VisaoDoPedido>(`/api/pedidos/${id}/entrega`, { method: 'PUT', body: JSON.stringify(dados) }),
  /** PN-03: pedidos em andamento e os do dia. */
  pedidosDoPainel: () => pedir<VisaoDoPedido[]>('/api/painel/pedidos'),
  /** PN-03: o cliente retirou no balcão; no dinheiro, com o valor recebido e o troco. */
  registrarRetirada: (id: string, recebimento?: { valorRecebidoCentavos: number; trocoCentavos: number }) =>
    pedir<VisaoDoPedido>(`/api/pedidos/${id}/retirada`, { method: 'POST', body: JSON.stringify(recebimento ?? {}) }),
  /** Só o painel: pedido do balcão, do telefone ou da conversa no WhatsApp. */
  definirCanal: (id: string, canal: CanalDoPedido) =>
    pedir<VisaoDoPedido>(`/api/pedidos/${id}/canal`, { method: 'PUT', body: JSON.stringify({ canal }) }),
  definirPagamento: (id: string, forma: FormaDePagamento, trocoParaCentavos?: number, modalidade?: ModalidadeDoCartao) =>
    pedir<VisaoDoPedido>(`/api/pedidos/${id}/pagamento`, {
      method: 'PUT',
      body: JSON.stringify({
        forma,
        ...(trocoParaCentavos !== undefined ? { trocoParaCentavos } : {}),
        ...(modalidade ? { modalidade } : {}),
      }),
    }),
  /** `autorizarForaDoHorario`: o balcão confirmou o aviso de loja fechada (UC06). */
  confirmar: (id: string, autorizarForaDoHorario = false) =>
    pedir<VisaoDoPedido>(`/api/pedidos/${id}/confirmacao`, {
      method: 'POST',
      body: JSON.stringify(autorizarForaDoHorario ? { autorizarForaDoHorario } : {}),
    }),
  /** UC06: nome e último endereço do cliente pelo telefone; nulo se é cliente novo. */
  buscarCliente: async (telefone: string) =>
    (await pedir<ClienteConhecido | undefined>(`/api/painel/clientes/${encodeURIComponent(telefone.replace(/\D/g, ''))}`)) ?? null,
  // Entrega pelo WhatsApp (UC17): o painel envia; o entregador usa a página do link.
  enviarAoEntregador: (idsPedidos: string[], entregador: EscolhaDoEntregador) =>
    pedir<EnvioAoEntregador>('/api/painel/entregas', { method: 'POST', body: JSON.stringify({ idsPedidos, entregador }) }),
  entregasDoPainel: () => pedir<EntregaNoPainel[]>('/api/painel/entregas'),
  entregadores: () => pedir<Entregador[]>('/api/painel/entregadores'),
  atualizarEntregador: (id: string, nome: string, telefone: string) =>
    pedir<Entregador>(`/api/painel/entregadores/${id}`, { method: 'PUT', body: JSON.stringify({ nome, telefone }) }),
  tirarEntregadorDaLista: (id: string) => pedir<void>(`/api/painel/entregadores/${id}`, { method: 'DELETE' }),
  entrega: (token: string) => pedir<VisaoDaEntrega>(`/api/entregas/${encodeURIComponent(token)}`),
  sairParaEntrega: (token: string) => pedir<VisaoDaEntrega>(`/api/entregas/${encodeURIComponent(token)}/saida`, { method: 'POST' }),
  darBaixa: (token: string, valorRecebidoCentavos: number, trocoCentavos: number) =>
    pedir<VisaoDaEntrega>(`/api/entregas/${encodeURIComponent(token)}/baixa`, {
      method: 'POST',
      body: JSON.stringify({ valorRecebidoCentavos, trocoCentavos }),
    }),
  naoEntregue: (token: string, motivo: string) =>
    pedir<VisaoDaEntrega>(`/api/entregas/${encodeURIComponent(token)}/insucesso`, { method: 'POST', body: JSON.stringify({ motivo }) }),

  /** RF-78: o link do Google Maps (ou as coordenadas) que a pessoa colou; o link curto o servidor abre. */
  lerLocalizacao: (texto: string) => pedir<PontoNoMapa>('/api/localizacao/leitura', { method: 'POST', body: JSON.stringify({ texto }) }),

  // Rodada 6: login da equipe, a tela Equipe (PN-08) e a conexão do tablet da cozinha.
  sessao: () => pedir<Sessao>('/api/sessao'),
  entrar: (email: string, senha: string) => pedir<Sessao>('/api/sessao', { method: 'POST', body: JSON.stringify({ email, senha }) }),
  sair: () => pedir<void>('/api/sessao', { method: 'DELETE' }),
  trocarSenha: (nova: string, atual?: string) =>
    pedir<Sessao>('/api/sessao/senha', { method: 'PUT', body: JSON.stringify(atual ? { nova, atual } : { nova }) }),
  equipe: () => pedir<PessoaDaEquipe[]>('/api/painel/equipe'),
  adicionarPessoa: (nome: string, email: string, papel: 'Gestor' | 'Balcao') =>
    pedir<{ pessoa: PessoaDaEquipe; senhaTemporaria: string }>('/api/painel/equipe', { method: 'POST', body: JSON.stringify({ nome, email, papel }) }),
  gerarSenha: (id: string) => pedir<{ senhaTemporaria: string }>(`/api/painel/equipe/${id}/senha`, { method: 'POST' }),
  desativarPessoa: (id: string) => pedir<void>(`/api/painel/equipe/${id}`, { method: 'DELETE' }),
  gerarCodigoDeTablet: () => pedir<{ codigo: string; expiraEm: string }>('/api/painel/tablets/codigo', { method: 'POST' }),
  tablets: () => pedir<TabletConectado[]>('/api/painel/tablets'),
  desconectarTablet: (id: string) => pedir<void>(`/api/painel/tablets/${id}`, { method: 'DELETE' }),
  conectarTablet: (codigo: string, nome?: string) =>
    pedir<Sessao>('/api/cozinha/conexao', { method: 'POST', body: JSON.stringify(nome ? { codigo, nome } : { codigo }) }),

  // UC10: configurações da loja (PN-09). Cada mudança devolve as configurações inteiras.
  configuracoesDaLoja: () => pedir<ConfiguracoesDaLoja>('/api/painel/loja'),
  definirHorario: (dias: DiaComTurnos[]) => pedir<ConfiguracoesDaLoja>('/api/painel/loja/horario', { method: 'PUT', body: JSON.stringify({ dias }) }),
  definirRegrasDaLoja: (pedidoMinimoCentavos: number, tempoPreparoMin: number) =>
    pedir<ConfiguracoesDaLoja>('/api/painel/loja/regras', { method: 'PUT', body: JSON.stringify({ pedidoMinimoCentavos, tempoPreparoMin }) }),
  cadastrarBairro: (bairro: DadosDoBairro) => pedir<ConfiguracoesDaLoja>('/api/painel/loja/bairros', { method: 'POST', body: JSON.stringify(bairro) }),
  alterarBairro: (id: string, bairro: DadosDoBairro) =>
    pedir<ConfiguracoesDaLoja>(`/api/painel/loja/bairros/${id}`, { method: 'PUT', body: JSON.stringify(bairro) }),
  definirAtendimento: (id: string, ativo: boolean) =>
    pedir<ConfiguracoesDaLoja>(`/api/painel/loja/bairros/${id}/atendimento`, { method: 'PUT', body: JSON.stringify({ ativo }) }),
  pausarPedidos: (pausa: PedidoDePausa) => pedir<ConfiguracoesDaLoja>('/api/painel/loja/pausa', { method: 'POST', body: JSON.stringify(pausa) }),
  retomarPedidos: () => pedir<ConfiguracoesDaLoja>('/api/painel/loja/pausa', { method: 'DELETE' }),

  /** Só no ambiente local (gateway simulado): faz o papel do banco pagando o Pix. */
  simularPix: (idPagamento: string) => pedir<void>(`/api/pagamentos/${idPagamento}/pix-simulado`, { method: 'POST' }),
  /** LJ-04, depois do Pix expirado: um carrinho novo com os mesmos itens e dados (26/11/2026). */
  refazerPedido: (idPedido: string) => pedir<VisaoDoPedido>(`/api/pedidos/${idPedido}/refazer`, { method: 'POST' }),
  /** PN-03, UC08: gestor ou balcão cancela, com o motivo e, com o dinheiro dentro, a devolução. */
  cancelarPedido: (idPedido: string, dados: { motivo: string; devolucao?: DevolucaoDoPagamento; compensacao?: string }) =>
    pedir<VisaoDoPedido>(`/api/painel/pedidos/${idPedido}/cancelamento`, { method: 'POST', body: JSON.stringify(dados) }),
  /** PN-03, RF-71: muda a ordem do pedido na fila da cozinha. */
  moverNaFila: (idPedido: string, para: 'primeiro' | 'subir' | 'descer') =>
    pedir<FilaDaCozinha>(`/api/cozinha/comandas/${idPedido}/posicao`, { method: 'POST', body: JSON.stringify({ para }) }),
  /** PN-03, RF-72: muda o tempo prometido ao cliente. */
  alterarTempo: (idPedido: string, minutos: number) =>
    pedir<VisaoDoPedido>(`/api/painel/pedidos/${idPedido}/tempo`, { method: 'PUT', body: JSON.stringify({ minutos }) }),
  /** PN-11, só o gestor: o registro de quem fez o quê no dia (padrão: hoje). */
  registro: (dia?: string) => pedir<RegistroDoDia>(`/api/painel/registro${dia ? `?dia=${dia}` : ''}`),
  /** PN-10, só o gestor: o fechamento do dia (padrão: hoje). */
  fechamento: (dia?: string) => pedir<FechamentoDoDia>(`/api/painel/fechamento${dia ? `?dia=${dia}` : ''}`),
  /** PN-09: o telefone que o cliente vê no pedido; vazio tira. */
  definirTelefoneDaLoja: (telefone: string) =>
    pedir<ConfiguracoesDaLoja>('/api/painel/loja/telefone', { method: 'PUT', body: JSON.stringify({ telefone }) }),
  /** PN-03, só o gestor: libera para a cozinha o Pix pago com outro valor, depois de conferir no gateway. */
  liberarPix: (idPedido: string) => pedir<void>(`/api/painel/pedidos/${idPedido}/liberar-pix`, { method: 'POST' }),
};

export const reais = (centavos: number) => window.Comanda.formatarPreco(centavos / 100);

export function tamanhosDe(item: ItemDoCardapio): OpcaoDoItem[] {
  return item.opcoes.filter((o) => o.tipo === 'Tamanho');
}

/** Preço que vale agora: o promocional, quando há. */
export const precoAtual = (o: { precoCentavos: number; precoPromocionalCentavos?: number }) =>
  o.precoPromocionalCentavos ?? o.precoCentavos;

/** Item em promoção valendo agora (de preço ou de 2ª pizza): entra no filtro "Promoções e combos". */
export const emPromocao = (item: ItemDoCardapio) => (item.selosDePromocao?.length ?? 0) > 0;
