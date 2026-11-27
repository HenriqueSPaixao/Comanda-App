import type { PromocoesDoPedido, SegundaPizzaDoPedido } from '@comanda/contratos';
import { Quantia } from '../../../comum/dominio/quantia';
import type { LinhaDeItem } from './linha-de-item';

/** Desconto sobre o pedido inteiro, como a sacola mostra ("2ª pizza 50%: −R$ 24,50"). */
export interface DescontoDoPedido {
  id: string;
  nome: string;
  valor: Quantia;
}

export interface ResultadoDasPromocoes {
  /** Linhas em que a promoção do item saiu porque a 2ª pizza deu um preço menor. */
  semPromocao: ReadonlySet<string>;
  descontos: DescontoDoPedido[];
}

/** Até este número de linhas com escolha, o cálculo testa todas as combinações (2^10). */
const LINHAS_COM_ESCOLHA = 10;

function descontoDaSegunda(promocao: SegundaPizzaDoPedido, baseCentavos: number): number {
  return promocao.forma === 'Percentual'
    ? Math.round((baseCentavos * promocao.valor) / 100)
    : Math.min(promocao.valor, baseCentavos);
}

function somaDasLinhas(linhas: readonly LinhaDeItem[], semPromocao: ReadonlySet<string>): number {
  return linhas.reduce((soma, l) => soma + l.subtotalLinha(!semPromocao.has(l.id)).centavos, 0);
}

/**
 * 2ª pizza com desconto (RF-82, SRS §3.2.1.5). As pizzas que entram na promoção são
 * ordenadas da mais cara para a mais barata e formam pares; o desconto vai na mais
 * barata de cada par. O meio a meio conta como uma pizza. A borda e os extras não
 * entram na conta do desconto.
 *
 * Sem acúmulo (o padrão), a pizza que já tem promoção de preço fica com ela ou entra
 * nos pares sem ela: o cálculo testa as combinações e fica com o menor total para o
 * cliente. Se uma das duas promoções acumula, a pizza entra nos pares com o preço
 * promocional. Com mais de uma 2ª pizza valendo, vale a que dá o menor total.
 */
export function calcularPromocoes(
  linhas: readonly LinhaDeItem[],
  regras: PromocoesDoPedido | undefined,
): ResultadoDasPromocoes {
  let melhor: ResultadoDasPromocoes & { total: number } = {
    total: somaDasLinhas(linhas, new Set()),
    semPromocao: new Set(),
    descontos: [],
  };

  for (const promocao of regras?.segundaPizza ?? []) {
    const elegiveis = linhas.filter((l) => promocao.idsItens.includes(l.idItem));
    const conflita = (l: LinhaDeItem) => l.temPromocao && !promocao.acumula && !l.promocaoAcumula;
    const comEscolha = elegiveis.filter(conflita).slice(0, LINHAS_COM_ESCOLHA);

    for (let mascara = 0; mascara < 1 << comEscolha.length; mascara++) {
      const semPromocao = new Set(comEscolha.filter((_, i) => mascara & (1 << i)).map((l) => l.id));
      const bases: number[] = [];
      for (const l of elegiveis) {
        if (conflita(l) && !semPromocao.has(l.id)) continue; // fica com a promoção do item
        const base = semPromocao.has(l.id) ? l.precoBaseSemPromocao : l.precoBase;
        for (let i = 0; i < l.quantidade; i++) bases.push(base.centavos);
      }
      bases.sort((a, b) => b - a);
      let desconto = 0;
      for (let i = 1; i < bases.length; i += 2) desconto += descontoDaSegunda(promocao, bases[i] ?? 0);
      if (desconto === 0) continue;

      const total = somaDasLinhas(linhas, semPromocao) - desconto;
      if (total < melhor.total) {
        melhor = {
          total,
          semPromocao,
          descontos: [{ id: promocao.id, nome: promocao.nome, valor: Quantia.deCentavos(desconto) }],
        };
      }
    }
  }
  return { semPromocao: melhor.semPromocao, descontos: melhor.descontos };
}
