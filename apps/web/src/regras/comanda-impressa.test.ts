import { describe, expect, it } from 'vitest';
import type { VisaoDoPedido } from '../api';
import { htmlDaComanda, htmlDoTeste } from './comanda-impressa';

const PEDIDO = {
  id: 'p1',
  numero: 12,
  status: 'EmProducao',
  canal: 'Telefone',
  tipo: 'Entrega',
  confirmadoEm: '2026-12-01T23:20:00.000Z',
  tempoEstimadoMin: 55,
  linhas: [
    {
      id: 'l1',
      quantidade: 2,
      nome: 'Pizza Calabresa',
      opcoes: ['Grande', 'Borda de catupiry'],
      observacao: 'sem cebola <b>já!</b>',
      precoUnitarioCentavos: 4500,
      subtotalCentavos: 9000,
    },
    { id: 'l2', quantidade: 1, nome: 'Combo Família', opcoes: [], componentes: ['Pizza Margherita', 'Guaraná 2 L'], precoUnitarioCentavos: 8000, subtotalCentavos: 8000 },
  ],
  subtotalCentavos: 17000,
  descontos: [{ nome: '2ª pizza −50%', valorCentavos: 2250 }],
  valorDosItensCentavos: 14750,
  taxaEntregaCentavos: 600,
  totalCentavos: 15350,
  economiaCentavos: 2250,
  faltaParaMinimoCentavos: 0,
  cliente: { nome: 'Maria & Cia', telefone: '5531999990000' },
  endereco: { logradouro: 'Rua das Flores', numero: '120', complemento: 'apto 3', bairro: 'Centro', referencia: 'portão azul' },
  forma: 'Dinheiro',
  trocoParaCentavos: 20000,
} as VisaoDoPedido;

const AGORA = new Date('2026-12-01T23:21:00.000Z');
const texto = (html: string) => html.replace(/<style>[\s\S]*<\/style>/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('Comanda impressa (RF-46, 01/12/2026)', () => {
  it('a completa leva a loja, o número, o tipo, os horários, o cliente, o endereço, os itens, os valores e o pagamento', () => {
    const t = texto(htmlDaComanda(PEDIDO, { loja: 'Forneria Guadalupe', largura: 80, formato: 'completa', impressoEm: AGORA }));
    for (const trecho of [
      'Forneria Guadalupe',
      'Pedido nº 12',
      'ENTREGA · Telefone',
      'Confirmado 20:20 · previsto 21:15',
      'Maria &amp; Cia (31) 99999-0000',
      'Rua das Flores, 120, apto 3',
      'Centro',
      'Ref.: portão azul',
      '2× Pizza Calabresa',
      'Grande',
      'Borda de catupiry',
      'Obs.: sem cebola &lt;b&gt;já!&lt;/b&gt;',
      '1× Combo Família',
      'Guaraná 2 L',
      '2ª pizza −50% −R$ 22,50',
      'Entrega R$ 6,00',
      'TOTAL R$ 153,50',
      'Dinheiro · a receber · troco para R$ 200,00',
      'Impressa às 20:21',
    ]) {
      expect(t).toContain(trecho);
    }
  });

  it('a reduzida é a da produção: o número, o tipo, os horários e os itens, sem cliente, endereço nem valores', () => {
    const t = texto(htmlDaComanda(PEDIDO, { loja: 'Forneria Guadalupe', largura: 80, formato: 'reduzida', impressoEm: AGORA }));
    expect(t).toContain('Pedido nº 12');
    expect(t).toContain('2× Pizza Calabresa');
    expect(t).toContain('Obs.: sem cebola');
    for (const fora of ['Maria', '99999', 'Rua das Flores', 'R$', 'Dinheiro']) expect(t).not.toContain(fora);
  });

  // Erro de 01/12/2026: no papel de 58 mm, o telefone ao lado do nome quebrava no meio.
  it('o telefone sai numa linha só dele, sem quebrar', () => {
    const html = htmlDaComanda(PEDIDO, { loja: 'L', largura: 58, formato: 'completa', impressoEm: AGORA });
    expect(html).toContain('<p>Maria &amp; Cia</p><p class="tel">(31) 99999-0000</p>');
    expect(html).toMatch(/\.tel \{ white-space: nowrap; \}/);
  });

  it('a largura do papel vale para a página: 80 ou 58 mm', () => {
    expect(htmlDaComanda(PEDIDO, { loja: 'L', largura: 80, formato: 'completa', impressoEm: AGORA })).toContain('size: 80mm auto');
    expect(htmlDaComanda(PEDIDO, { loja: 'L', largura: 58, formato: 'completa', impressoEm: AGORA })).toContain('size: 58mm auto');
  });

  it('retirada no balcão e Pix pago aparecem assim na comanda', () => {
    const t = texto(
      htmlDaComanda({ ...PEDIDO, tipo: 'Retirada', canal: 'Site', endereco: undefined, forma: 'Pix', taxaEntregaCentavos: 0 } as VisaoDoPedido, {
        loja: 'L',
        largura: 80,
        formato: 'completa',
        impressoEm: AGORA,
      }),
    );
    expect(t).toContain('RETIRADA NO BALCÃO · Site');
    expect(t).toContain('Pix · pago');
    expect(t).not.toContain('Entrega R$');
  });

  it('o teste de impressão mostra a largura escolhida e uma régua para conferir se cabe', () => {
    const t = texto(htmlDoTeste('Forneria Guadalupe', 58, AGORA));
    expect(t).toContain('Teste de impressão');
    expect(t).toContain('58 mm');
    expect(htmlDoTeste('L', 58, AGORA)).toContain('size: 58mm auto');
  });
});
