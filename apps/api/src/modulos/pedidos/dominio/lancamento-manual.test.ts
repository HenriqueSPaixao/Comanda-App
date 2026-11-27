import type { Cobranca, FormaDePagamento, ItemCotado, StatusDoPagamento } from '@comanda/contratos';
import { describe, expect, it } from 'vitest';
import { Quantia } from '../../../comum/dominio/quantia';
import { HorarioDeFuncionamento } from './horario-de-funcionamento';
import { Loja } from './loja';
import type { CanalDoPedido, ModalidadeDoCartao } from './pedido';

const reais = Quantia.deReais;
/** Terça, 24/11/2026, 10h: a loja de teste só abre às 18h. */
const tercaDeManha = new Date('2026-11-24T10:00:00-03:00');
/** Mesma terça, 20h: aberta. */
const tercaANoite = new Date('2026-11-24T20:00:00-03:00');
const pizza: ItemCotado = { idItem: 'calabresa', nome: 'Calabresa', precoUnitarioCentavos: 4900, precoBaseCentavos: 4900, opcoesAplicadas: [] };
const contato = { nome: 'Dona Maria', telefone: '(31) 98888-7777' };
const endereco = { logradouro: 'Rua das Flores', numero: '120', bairro: 'Centro' };

function lojaDeTeste() {
  const loja = Loja.criar('tenant', 'Forneria Guadalupe', tercaDeManha);
  loja.definirRegrasDeEntrega(reais(30), 40);
  loja.definirHorario(HorarioDeFuncionamento.deTexto('ter=18:00-23:30'));
  loja.cadastrarZona('Centro', reais(6));
  return loja;
}

function pedido(
  loja: Loja,
  { canal = 'Telefone', forma = 'Dinheiro', modalidade, entrega = false }: {
    canal?: CanalDoPedido;
    forma?: FormaDePagamento;
    modalidade?: ModalidadeDoCartao;
    entrega?: boolean;
  } = {},
) {
  const p = loja.novoPedido(tercaDeManha);
  p.adicionarLinha(pizza, 1);
  if (canal !== 'Site') p.definirCanal(canal);
  if (entrega) p.definirEntrega('Entrega', contato, endereco, loja.zonaQueAtende('Centro'));
  else p.definirEntrega('Retirada', contato);
  p.definirPagamento(forma, undefined, modalidade);
  return p;
}

const cobranca = (status: StatusDoPagamento): Cobranca => ({ idPagamento: 'pag-1', status });

describe('Lançamento manual (UC06): loja fechada', () => {
  it('o pedido do site é recusado, mesmo com autorização', () => {
    const loja = lojaDeTeste();
    const doSite = pedido(loja, { canal: 'Site' });
    expect(() => loja.confirmar(doSite, tercaDeManha, { foraDoHorario: true })).toThrow('não está recebendo pedidos');
  });

  it('o balcão confirma o aviso e o pedido guarda que entrou fora do horário', () => {
    const loja = lojaDeTeste();
    const porTelefone = pedido(loja);
    expect(() => loja.confirmar(porTelefone, tercaDeManha)).toThrow('Lançar mesmo assim?');
    loja.confirmar(porTelefone, tercaDeManha, { foraDoHorario: true });
    expect(porTelefone.numero).toBe(1);
    expect(porTelefone.lancadoForaDoHorario).toBe(true);
  });

  it('o aviso diz quando a loja abre, sem repetir "fechada" (regressão de 25/11/2026)', () => {
    // O balcão via "A loja está fechada agora (fechada · abre hoje às 18:00)".
    const loja = lojaDeTeste();
    expect(() => loja.confirmar(pedido(loja), tercaDeManha)).toThrow('A loja está fechada agora (abre hoje às 18:00). Lançar mesmo assim?');
    const semHorario = lojaDeTeste();
    semHorario.definirHorario(HorarioDeFuncionamento.deTexto(''));
    expect(() => semHorario.confirmar(pedido(semHorario), tercaDeManha)).toThrow('A loja está fechada agora. Lançar mesmo assim?');
  });

  it('com a loja aberta, não precisa de autorização', () => {
    const loja = lojaDeTeste();
    const p = pedido(loja);
    loja.confirmar(p, tercaANoite);
    expect(p.lancadoForaDoHorario).toBe(false);
  });
});

describe('Lançamento manual (UC06): formas de pagamento (RF-42, RF-84)', () => {
  it('Pix já pago na chave da loja só pelo balcão, e sem troco', () => {
    const loja = lojaDeTeste();
    expect(() => pedido(loja, { canal: 'Site', forma: 'PixManual' })).toThrow('só no lançamento pelo balcão');
    const p = pedido(loja, { forma: 'PixManual' });
    expect(p.forma).toBe('PixManual');
    expect(() => p.definirPagamento('PixManual', reais(100))).toThrow('Troco só vale');
  });

  it('cartão na entrega pede crédito ou débito e não tem troco', () => {
    const loja = lojaDeTeste();
    expect(() => pedido(loja, { forma: 'CartaoNaEntrega' })).toThrow('crédito ou débito');
    const p = pedido(loja, { forma: 'CartaoNaEntrega', modalidade: 'Credito' });
    expect(p.modalidadeDoCartao).toBe('Credito');
    expect(() => p.definirPagamento('CartaoNaEntrega', reais(100), 'Debito')).toThrow('Troco só vale');
  });

  it('vai para a cozinha quando o pagamento não está pendente', () => {
    const casos: [FormaDePagamento, StatusDoPagamento, string][] = [
      ['PixManual', 'Aprovado', 'EmProducao'],
      ['Pix', 'Pendente', 'AguardandoPagamento'],
      ['CartaoNaEntrega', 'PendenteRecebimento', 'EmProducao'],
      ['Dinheiro', 'PendenteRecebimento', 'EmProducao'],
    ];
    for (const [forma, status, esperado] of casos) {
      const loja = lojaDeTeste();
      const p = pedido(loja, { forma, ...(forma === 'CartaoNaEntrega' ? { modalidade: 'Debito' as const } : {}) });
      loja.confirmar(p, tercaANoite);
      p.registrarCobranca(cobranca(status));
      expect(p.status, forma).toBe(esperado);
    }
  });

  it('retirada no cartão: o balcão só confirma que passou o cartão', () => {
    const loja = lojaDeTeste();
    const p = pedido(loja, { forma: 'CartaoNaEntrega', modalidade: 'Debito' });
    loja.confirmar(p, tercaANoite);
    p.registrarCobranca(cobranca('PendenteRecebimento'));
    p.registrarPronto();
    expect(p.registrarRetirada()).toBe(true);
    expect(p.status).toBe('Entregue');
  });

  it('o entregador leva a maquininha e cobra o total no cartão', () => {
    const loja = lojaDeTeste();
    const p = pedido(loja, { forma: 'CartaoNaEntrega', modalidade: 'Credito', entrega: true });
    loja.confirmar(p, tercaANoite);
    p.registrarCobranca(cobranca('PendenteRecebimento'));
    p.registrarPronto();
    expect(p.resumoParaEntrega()).toMatchObject({ forma: 'CartaoNaEntrega', cartao: 'Credito', valorACobrarCentavos: 5500 });
  });
});
