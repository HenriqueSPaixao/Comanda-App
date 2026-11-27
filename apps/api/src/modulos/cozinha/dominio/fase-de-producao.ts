import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { mesmoTexto } from '../../../comum/dominio/data';

/**
 * Fase da produção, configurada pela loja (decisão de 20/11/2026). Cada fase tem a
 * sua tela de estação no tablet ("Preparo" do preparador, "Forno" do forneleiro).
 */
export interface FaseDeProducao {
  id: string;
  nome: string;
  tempoPrevistoMin: number;
  /** Esta estação envia o pedido pronto ao entregador (a loja escolhe; o balcão sempre pode). */
  enviaAoEntregador: boolean;
}

export type DadosDaFase = Omit<FaseDeProducao, 'id'> & { id?: string };

const FASES_POR_LOJA = 6;

/** A Forneria começa com um preparador e um forneleiro, que envia ao entregador. */
export function fasesPadrao(): FaseDeProducao[] {
  return [
    { id: novoId(), nome: 'Preparo', tempoPrevistoMin: 15, enviaAoEntregador: false },
    { id: novoId(), nome: 'Forno', tempoPrevistoMin: 12, enviaAoEntregador: true },
  ];
}

/** Confere as fases do painel, na ordem em que vão acontecer. Fase sem id é fase nova. */
export function validarFases(fases: readonly DadosDaFase[]): FaseDeProducao[] {
  exigir(fases.length > 0, 'FASES_OBRIGATORIAS', 'A cozinha precisa de pelo menos uma fase.');
  exigir(fases.length <= FASES_POR_LOJA, 'FASES_DEMAIS', `A cozinha tem no máximo ${FASES_POR_LOJA} fases.`);
  const limpas = fases.map((f): FaseDeProducao => {
    const nome = f.nome.trim().replace(/\s+/g, ' ');
    exigir(nome.length > 0, 'NOME_OBRIGATORIO', 'Dê um nome a cada fase ("Preparo", "Forno").');
    exigir(nome.length <= 30, 'NOME_LONGO', 'O nome da fase tem no máximo 30 caracteres.');
    exigir(
      Number.isInteger(f.tempoPrevistoMin) && f.tempoPrevistoMin >= 1 && f.tempoPrevistoMin <= 180,
      'TEMPO_INVALIDO',
      `O tempo previsto de ${nome} vai de 1 a 180 minutos.`,
    );
    return { id: f.id ?? novoId(), nome, tempoPrevistoMin: f.tempoPrevistoMin, enviaAoEntregador: f.enviaAoEntregador };
  });
  for (const [i, fase] of limpas.entries()) {
    exigir(
      !limpas.slice(0, i).some((outra) => mesmoTexto(outra.nome, fase.nome) || outra.id === fase.id),
      'FASE_REPETIDA',
      `A fase ${fase.nome} aparece duas vezes.`,
    );
  }
  return limpas;
}
