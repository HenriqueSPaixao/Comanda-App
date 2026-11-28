import { Quantia } from '../../../comum/dominio/quantia';
import { type DiaComTurnos, HorarioDeFuncionamento } from '../dominio/horario-de-funcionamento';
import type { Loja } from '../dominio/loja';
import type { RepositorioDePedidos } from '../infra/repositorio-de-pedidos';

export interface BairroDaLoja {
  id: string;
  nome: string;
  taxaCentavos: number;
  tempoMin: number;
  /** Falso: o bairro saiu da sacola, mas continua guardado. */
  ativo: boolean;
}

/** PN-09: o que o gestor vê e muda nas configurações da loja. */
export interface ConfiguracoesDaLoja {
  situacao: { aberta: boolean; texto: string };
  /** Só enquanto a pausa vale. */
  pausadaAte?: string;
  /** Sem horário, a loja recebe a qualquer hora. */
  temHorario: boolean;
  horario: DiaComTurnos[];
  pedidoMinimoCentavos: number;
  tempoPreparoMin: number;
  bairros: BairroDaLoja[];
  /** Telefone que o cliente vê no pedido para mudar ou desistir (só dígitos, com DDI; 27/11/2026). */
  telefone?: string;
}

export type PedidoDePausa = { minutos: number } | { ateOProximoTurno: true };

/**
 * Controlador do UC10, Configurar a Loja (decisões de 26/11/2026): horário por dia, pedido
 * mínimo único, preparo, bairros com taxa e tempo, e a pausa que acaba sozinha. Cada mudança
 * devolve as configurações inteiras, para a tela redesenhar sem outra ida ao servidor.
 */
export class ControladorDaLoja {
  constructor(
    private readonly repositorio: RepositorioDePedidos,
    private readonly relogio: () => Date = () => new Date(),
  ) {}

  configuracoes(): Promise<ConfiguracoesDaLoja> {
    return this.repositorio.emTransacao(async (s) => this.visao(await s.loja()));
  }

  definirHorario(dias: DiaComTurnos[]): Promise<ConfiguracoesDaLoja> {
    return this.mudar((loja) => loja.definirHorario(HorarioDeFuncionamento.dosDias(dias)));
  }

  definirRegras(pedidoMinimoCentavos: number, tempoPreparoMin: number): Promise<ConfiguracoesDaLoja> {
    return this.mudar((loja) => loja.definirRegrasDeEntrega(Quantia.deCentavos(pedidoMinimoCentavos), tempoPreparoMin));
  }

  /** O cliente não cancela pelo site: liga para a loja (decisão de 27/11/2026). Vazio tira. */
  definirTelefone(texto: string): Promise<ConfiguracoesDaLoja> {
    return this.mudar((loja) => loja.definirTelefone(texto));
  }

  cadastrarBairro(nome: string, taxaCentavos: number, tempoMin: number): Promise<ConfiguracoesDaLoja> {
    return this.mudar((loja) => void loja.cadastrarZona(nome, Quantia.deCentavos(taxaCentavos), tempoMin));
  }

  alterarBairro(id: string, dados: { nome: string; taxaCentavos: number; tempoMin: number }): Promise<ConfiguracoesDaLoja> {
    return this.mudar((loja) => void loja.alterarZona(id, { nome: dados.nome, taxa: Quantia.deCentavos(dados.taxaCentavos), tempoMin: dados.tempoMin }));
  }

  definirAtendimento(id: string, ativo: boolean): Promise<ConfiguracoesDaLoja> {
    return this.mudar((loja) => (ativo ? loja.voltarAAtender(id) : loja.pararDeAtender(id)));
  }

  /** Vale também com a loja fechada (pausar a primeira hora do turno) e para trocar a pausa. */
  pausar(pedido: PedidoDePausa): Promise<ConfiguracoesDaLoja> {
    return this.mudar((loja, agora) => {
      if ('minutos' in pedido) loja.pausar(pedido.minutos, agora);
      else loja.pausarAteOProximoTurno(agora);
    });
  }

  retomar(): Promise<ConfiguracoesDaLoja> {
    return this.mudar((loja) => loja.retomar());
  }

  private mudar(mudanca: (loja: Loja, agora: Date) => void): Promise<ConfiguracoesDaLoja> {
    return this.repositorio.emTransacao(async (s) => {
      const loja = await s.loja();
      mudanca(loja, this.relogio());
      await s.salvarLoja(loja);
      return this.visao(loja);
    });
  }

  private visao(loja: Loja): ConfiguracoesDaLoja {
    const agora = this.relogio();
    const pausa = loja.pausadaAte;
    return {
      situacao: loja.situacao(agora),
      ...(pausa && pausa > agora ? { pausadaAte: pausa.toISOString() } : {}),
      temHorario: loja.horario !== undefined,
      horario: (loja.horario ?? HorarioDeFuncionamento.deTexto('')).porDia(),
      pedidoMinimoCentavos: loja.pedidoMinimo.centavos,
      tempoPreparoMin: loja.tempoPreparoPadraoMin,
      bairros: loja.zonas.map((z) => ({ id: z.id, nome: z.nome, taxaCentavos: z.taxa.centavos, tempoMin: z.tempoMin, ativo: z.ativa })),
      ...(loja.telefone ? { telefone: loja.telefone } : {}),
    };
  }
}
