import type { AlvoDaAcao, EntradaDoRegistro, QuemFez } from '../../../comum/dominio/registro';
import { diaNaLoja } from '../../../comum/dominio/data';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import type { Acao } from '../../../comum/dominio/permissoes';

/** Cabe na coluna `texto` (varchar 300) com as reticências. */
export const LIMITE_DO_TEXTO = 300;

/**
 * RF-74 (01/12/2026): uma linha do registro de quem fez o quê. Só se acrescenta: não muda nem
 * sai (o papel do banco não tem UPDATE nem DELETE). O nome e o papel ficam como eram na hora.
 */
export interface LinhaDoRegistro {
  id: string;
  em: Date;
  /** O dia na loja (AAAA-MM-DD, fuso de São Paulo): a ação das 23h30 não cai no dia seguinte. */
  dia: string;
  quem: QuemFez;
  acao: Acao;
  texto: string;
  alvo?: AlvoDaAcao;
}

export function novaLinha(entrada: EntradaDoRegistro, agora: Date): LinhaDoRegistro {
  const limpo = entrada.texto.replace(/\s+/g, ' ').trim();
  exigir(limpo.length > 0, 'REGISTRO_SEM_TEXTO', 'A ação precisa de um texto para o registro.');
  const texto = limpo.length > LIMITE_DO_TEXTO ? `${limpo.slice(0, LIMITE_DO_TEXTO - 1)}…` : limpo;
  return {
    id: novoId(agora.getTime()),
    em: agora,
    dia: diaNaLoja(agora),
    quem: { ...entrada.quem },
    acao: entrada.acao,
    texto,
    ...(entrada.alvo ? { alvo: { ...entrada.alvo } } : {}),
  };
}
