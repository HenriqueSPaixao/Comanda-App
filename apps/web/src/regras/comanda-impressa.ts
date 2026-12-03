// A comanda para a impressora térmica (RF-46, 01/12/2026): uma página HTML pequena, do tamanho
// do papel, que o navegador imprime. Funções puras, com teste (comanda-impressa.test.ts).
import type { VisaoDoPedido } from '../api';
import { telefone } from './formatos';
import type { FormatoDaComanda, Largura } from './impressora';
import { previstoPara } from './ordem-da-fila';
import { pagamentoNaFila } from './situacao-do-pedido';

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const emReais = (centavos: number) => moeda.format(centavos / 100).replace(/ /g, ' ');
const formatoDaHora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const hora = (instante: string | Date) => formatoDaHora.format(new Date(instante));

/** Todo texto que vem do pedido passa por aqui: o nome do cliente não vira HTML. */
function esc(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * Papel térmico: 80 mm imprime uns 72 mm; 58 mm, uns 48 mm. Letra preta e grossa, porque a
 * térmica clareia o cinza; sem margem da página, que a impressora já tem a dela.
 */
function estilo(largura: Largura): string {
  const fonte = largura === 80 ? 13 : 11;
  return `@page { size: ${largura}mm auto; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; background: #fff; color: #000; }
body { width: ${largura}mm; padding: 3mm ${largura === 80 ? 4 : 2}mm 6mm; font: 700 ${fonte}px/1.35 'Courier New', Courier, monospace; }
h1 { margin: 1mm 0; font-size: ${fonte + 9}px; text-align: center; }
p { margin: 0; }
hr { border: 0; border-top: 1px dashed #000; margin: 2mm 0; }
ul { list-style: none; margin: 0; padding: 0; }
li + li { margin-top: 1.5mm; }
.centro { text-align: center; }
.tipo { font-size: ${fonte + 2}px; }
.item { font-size: ${fonte + 2}px; }
.det { padding-left: 4mm; font-weight: 400; }
.obs { padding-left: 4mm; text-decoration: underline; }
.linha { display: flex; justify-content: space-between; gap: 2mm; }
.total { font-size: ${fonte + 3}px; }
.regua { overflow: hidden; white-space: nowrap; }
.tel { white-space: nowrap; }`;
}

function pagina(titulo: string, largura: Largura, corpo: string): string {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>${estilo(largura)}</style></head><body>${corpo}</body></html>`;
}

const linhaDeValor = (rotulo: string, valor: string, classe = 'linha') =>
  `<p class="${classe}"><span>${esc(rotulo)}</span><span>${esc(valor)}</span></p>`;

export interface OpcoesDaComanda {
  loja: string;
  largura: Largura;
  formato: FormatoDaComanda;
  impressoEm: Date;
}

/** A comanda do pedido: completa (balcão e entrega) ou reduzida (só a produção). */
export function htmlDaComanda(p: VisaoDoPedido, o: OpcoesDaComanda): string {
  const completa = o.formato === 'completa';
  const tipo = p.tipo === 'Retirada' ? 'RETIRADA NO BALCÃO' : 'ENTREGA';
  const previsto = previstoPara(p);
  const partes: string[] = [];

  partes.push(
    `<header class="centro">${completa ? `<p>${esc(o.loja)}</p>` : ''}<h1>Pedido nº ${p.numero ?? ''}</h1>` +
      `<p class="tipo">${tipo} · ${esc(p.canal)}</p>` +
      (p.confirmadoEm ? `<p>Confirmado ${hora(p.confirmadoEm)}${previsto ? ` · previsto ${previsto}` : ''}</p>` : '') +
      `</header><hr>`,
  );

  if (completa && p.cliente) {
    // O telefone numa linha só dele: no papel de 58 mm, ao lado do nome, ele quebrava no meio.
    partes.push(`<p>${esc(p.cliente.nome)}</p><p class="tel">${esc(telefone(p.cliente.telefone))}</p>`);
  }
  if (completa && p.endereco) {
    const e = p.endereco;
    partes.push(
      `<p>${esc(`${e.logradouro}, ${e.numero}${e.complemento ? `, ${e.complemento}` : ''}`)}</p><p>${esc(e.bairro)}</p>` +
        (e.referencia ? `<p>Ref.: ${esc(e.referencia)}</p>` : '') +
        (p.ponto ? `<p>Ponto marcado no mapa${p.ponto.aproximado ? ' (aproximado)' : ''}</p>` : ''),
    );
  }
  if (completa && (p.cliente || p.endereco)) partes.push('<hr>');

  partes.push(
    `<ul>${p.linhas
      .map(
        (l) =>
          `<li><p class="item">${l.quantidade}× ${esc(l.nome)}</p>` +
          [...l.opcoes, ...(l.componentes ?? [])].map((d) => `<p class="det">${esc(d)}</p>`).join('') +
          (l.observacao ? `<p class="obs">Obs.: ${esc(l.observacao)}</p>` : '') +
          `</li>`,
      )
      .join('')}</ul><hr>`,
  );

  if (completa) {
    partes.push(
      linhaDeValor('Itens', emReais(p.subtotalCentavos)) +
        p.descontos.map((d) => linhaDeValor(d.nome, `−${emReais(d.valorCentavos)}`)).join('') +
        (p.taxaEntregaCentavos > 0 ? linhaDeValor('Entrega', emReais(p.taxaEntregaCentavos)) : '') +
        linhaDeValor('TOTAL', emReais(p.totalCentavos), 'linha total') +
        `<p>${esc(pagamentoNaFila(p))}</p><hr>`,
    );
  }

  partes.push(`<p class="centro">Impressa às ${hora(o.impressoEm)}</p>`);
  return pagina(`Pedido nº ${p.numero ?? ''}`, o.largura, partes.join(''));
}

/** "Imprimir teste": confere se a impressora responde e se a largura escolhida cabe no papel. */
export function htmlDoTeste(loja: string, largura: Largura, agora: Date): string {
  const regua = largura === 80 ? 42 : 30;
  return pagina(
    'Teste de impressão',
    largura,
    `<header class="centro"><p>${esc(loja)}</p><h1>Teste de impressão</h1><p>Papel de ${largura} mm</p></header><hr>` +
      `<p class="regua">${'1234567890'.repeat(5).slice(0, regua)}</p>` +
      `<p>Se a linha de números acima saiu inteira, a largura está certa.</p><hr>` +
      `<p class="centro">Impressa às ${hora(agora)}</p>`,
  );
}
