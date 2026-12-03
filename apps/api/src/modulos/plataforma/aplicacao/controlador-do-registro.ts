import type { AlvoDaAcao, EntradaDoRegistro, QuemFez, RegistroDeAcoes } from '../../../comum/api/registro-de-acoes';
import { diaNaLoja } from '../../../comum/dominio/data';
import type { Acao } from '../../../comum/dominio/permissoes';
import { novaLinha } from '../dominio/registro-de-acao';
import type { RepositorioDoRegistro } from '../infra/repositorio-do-registro';

/** Um dia cheio passa de mil ações? A tela mostra as 2.000 mais novas e avisa que cortou. */
export const LINHAS_POR_DIA = 2000;

export interface LinhaNaTela {
  em: string;
  quem: QuemFez;
  acao: Acao;
  texto: string;
  alvo?: AlvoDaAcao;
}

export interface RegistroDoDia {
  dia: string;
  linhas: LinhaNaTela[];
  /** Passou de LINHAS_POR_DIA: as mais antigas ficaram de fora da tela. */
  cortado: boolean;
}

/**
 * RF-74 (01/12/2026): grava o que a equipe fez (porta RegistroDeAcoes, chamada pelo
 * interceptador das rotas) e mostra o dia ao gestor (PN-11).
 */
export class ControladorDoRegistro implements RegistroDeAcoes {
  constructor(
    private readonly repositorio: RepositorioDoRegistro,
    private readonly relogio: () => Date = () => new Date(),
  ) {}

  async registrar(entrada: EntradaDoRegistro): Promise<void> {
    await this.repositorio.acrescentar(novaLinha(entrada, this.relogio()));
  }

  async doDia(dia: string = diaNaLoja(this.relogio())): Promise<RegistroDoDia> {
    const linhas = await this.repositorio.doDia(dia, LINHAS_POR_DIA + 1);
    return {
      dia,
      linhas: linhas.slice(0, LINHAS_POR_DIA).map((l) => ({
        em: l.em.toISOString(),
        quem: l.quem,
        acao: l.acao,
        texto: l.texto,
        ...(l.alvo ? { alvo: l.alvo } : {}),
      })),
      cortado: linhas.length > LINHAS_POR_DIA,
    };
  }
}
