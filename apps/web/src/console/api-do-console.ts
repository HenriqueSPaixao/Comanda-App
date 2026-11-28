// Chamadas à API do console do provedor (rodada 6, parte 2): só em console.<domínio da plataforma>.
import { destinoNoConsole } from '../regras/console';

export class ErroDoConsole extends Error {
  constructor(
    mensagem: string,
    readonly codigo?: string,
  ) {
    super(mensagem);
    this.name = 'ErroDoConsole';
  }
}

export interface SessaoNoConsole {
  conta: { id: string; nome: string; email: string };
  completa: boolean;
}

export interface LojaNoConsole {
  id: string;
  nome: string;
  contratante: string;
  documento: string;
  dominio: string;
  status: 'Ativo' | 'Suspenso';
  cadastradaEm: string;
  pessoas: number;
  gestoresAtivos: number;
}

export interface PessoaNoConsole {
  id: string;
  nome: string;
  email: string;
  papel: 'Gestor' | 'Balcao';
  ativa: boolean;
  trocarSenha: boolean;
}

/** Mensagem entre módulos que esgotou as 10 tentativas (27/11/2026). */
export interface MensagemComFalha {
  modulo: 'plataforma' | 'pedidos' | 'pagamentos' | 'cozinha' | 'entregas';
  id: string;
  idTenant: string;
  tipo: string;
  tentativas: number;
  criadoEm: string;
  ultimoErro?: string;
}

async function pedir<T>(caminho: string, init?: RequestInit): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`/api/console${caminho}`, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers } });
  } catch {
    throw new ErroDoConsole('Sem conexão com o servidor. Tente de novo.');
  }
  if (!resposta.ok) {
    const corpo = (await resposta.json().catch(() => ({}))) as { mensagem?: string; codigo?: string };
    const destino = destinoNoConsole(resposta.status, window.location.pathname);
    if (destino) window.location.assign(destino);
    throw new ErroDoConsole(corpo.mensagem ?? `Erro ${resposta.status}.`, corpo.codigo);
  }
  const texto = await resposta.text();
  return (texto ? JSON.parse(texto) : undefined) as T;
}

const enviar = (metodo: string, corpo?: unknown): RequestInit => ({ method: metodo, ...(corpo !== undefined ? { body: JSON.stringify(corpo) } : {}) });

export const consoleApi = {
  sessao: () => pedir<SessaoNoConsole>('/sessao'),
  entrar: (email: string, senha: string, codigo?: string) =>
    pedir<{ etapa: 'Pronto' | 'Configurar' }>('/sessao', enviar('POST', { email, senha, ...(codigo ? { codigo } : {}) })),
  sair: () => pedir<void>('/sessao/saida', enviar('POST')),
  configurar: (novaSenha: string) => pedir<{ segredo: string; uri: string }>('/configuracao', enviar('POST', { novaSenha })),
  confirmar: (codigo: string) => pedir<void>('/configuracao/confirmacao', enviar('POST', { codigo })),
  lojas: () => pedir<LojaNoConsole[]>('/lojas'),
  loja: (id: string) => pedir<LojaNoConsole & { equipe: PessoaNoConsole[] }>(`/lojas/${id}`),
  cadastrarLoja: (dados: { contratante: string; documento: string; nomeDaLoja: string; subdominio: string }) =>
    pedir<LojaNoConsole>('/lojas', enviar('POST', dados)),
  criarGestor: (id: string, nome: string, email: string) => pedir<{ senhaTemporaria: string }>(`/lojas/${id}/gestores`, enviar('POST', { nome, email })),
  senhaNova: (id: string, idConta: string) => pedir<{ senhaTemporaria: string }>(`/lojas/${id}/gestores/${idConta}/senha`, enviar('POST')),
  situacao: (id: string, status: 'Ativo' | 'Suspenso') => pedir<LojaNoConsole>(`/lojas/${id}/situacao`, enviar('PUT', { status })),
  mensagensComFalha: () => pedir<MensagemComFalha[]>('/mensagens-com-falha'),
  tentarDeNovo: (m: MensagemComFalha) => pedir<void>(`/mensagens-com-falha/${m.modulo}/${m.id}/nova-tentativa`, enviar('POST')),
};
