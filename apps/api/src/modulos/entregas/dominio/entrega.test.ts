import type { FormaDePagamento, ResumoParaEntrega } from '@comanda/contratos';
import { describe, expect, it } from 'vitest';
import { Quantia } from '../../../comum/dominio/quantia';
import { Entrega } from './entrega';
import { Entregador } from './entregador';

const reais = Quantia.deReais;
const agora = new Date('2026-11-20T20:30:00-03:00');
const marcos = Entregador.criar('Marcos', '(31) 97777-2222');

function resumo(forma: FormaDePagamento, extra: Partial<ResumoParaEntrega> = {}): ResumoParaEntrega {
  const r: ResumoParaEntrega = {
    idPedido: 'p-1038',
    idPagamento: 'pag-1038',
    numero: 1038,
    clienteNome: 'Pedro L.',
    clienteTelefone: '5531988881111',
    endereco: 'Av. Brasil, 455 · Funcionários',
    itens: '1x Sertaneja · 1x Guaraná 2 L',
    forma,
    valorACobrarCentavos: forma === 'Dinheiro' || forma === 'CartaoNaEntrega' ? 8000 : 0,
    ...extra,
  };
  if (forma === 'Dinheiro' && !('trocoParaCentavos' in extra)) r.trocoParaCentavos = 10000;
  return r;
}

describe('Entrega pelo link (UC17)', () => {
  it('guarda só o hash do token e acha a entrega por ele', () => {
    const { entrega, token } = Entrega.criar(resumo('Pix'), marcos, agora);
    expect(token).not.toBe(entrega.tokenHash);
    expect(Entrega.hashDoToken(token)).toBe(entrega.tokenHash);
    expect(entrega.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('link de rota é uma busca no Maps pelo endereço', () => {
    const { entrega } = Entrega.criar(resumo('Pix'), marcos, agora);
    expect(entrega.visao().linkRota).toContain('google.com/maps/search');
    expect(entrega.visao().linkRota).toContain(encodeURIComponent('Av. Brasil'));
  });

  it('Pix: sai, entrega e dá baixa como já pago (CO-06)', () => {
    const { entrega } = Entrega.criar(resumo('Pix'), marcos, agora);
    expect(entrega.iniciar(agora)).toBe(true);
    expect(entrega.iniciar(agora)).toBe(false);
    const baixa = entrega.concluir(Quantia.ZERO, Quantia.ZERO, agora);
    expect(baixa.tipoBaixa).toBe('JaPagoOnline');
    expect(entrega.visao().fechada).toBe(true);
  });

  it('dinheiro: troco tem de fechar a conta', () => {
    const { entrega } = Entrega.criar(resumo('Dinheiro'), marcos, agora);
    entrega.iniciar(agora);
    expect(() => entrega.concluir(reais(100), reais(10), agora)).toThrow(/não confere/);
    const baixa = entrega.concluir(reais(100), reais(20), agora);
    expect(baixa.tipoBaixa).toBe('RecebidoDinheiro');
    expect(baixa.troco.centavos).toBe(2000);
  });

  it('não conclui sem ter saído (exceção do CO-06)', () => {
    const { entrega } = Entrega.criar(resumo('Pix'), marcos, agora);
    expect(() => entrega.concluir(Quantia.ZERO, Quantia.ZERO, agora)).toThrow(/Saí para entrega/);
  });

  it('insucesso exige motivo, não cria baixa e fecha o link', () => {
    const { entrega } = Entrega.criar(resumo('Dinheiro'), marcos, agora);
    entrega.iniciar(agora);
    expect(() => entrega.registrarInsucesso('  ', agora)).toThrow(/motivo/);
    entrega.registrarInsucesso('Cliente ausente', agora);
    expect(entrega.baixa).toBeUndefined();
    expect(entrega.visao().resultado).toBe('Insucesso');
    expect(() => entrega.iniciar(agora)).toThrow(/fechada/);
  });
});

describe('Entrega: formas do balcão e o que cobrar (rodada 5)', () => {
  it('cartão na entrega: a baixa é "recebido no cartão", com o valor exato e sem troco (RF-84)', () => {
    const { entrega } = Entrega.criar(resumo('CartaoNaEntrega', { cartao: 'Debito' }), marcos, agora);
    entrega.iniciar(agora);
    expect(() => entrega.concluir(reais(100), reais(20), agora)).toThrow(/cartão/);
    const baixa = entrega.concluir(reais(80), Quantia.ZERO, agora);
    expect(baixa.tipoBaixa).toBe('RecebidoCartao');
    expect(baixa.valorRecebido.centavos).toBe(8000);
  });

  it('Pix já pago na chave da loja: baixa como já pago, sem valor a receber', () => {
    // Caía no ramo do dinheiro e gravava "RecebidoDinheiro" de R$ 0,00.
    const { entrega } = Entrega.criar(resumo('PixManual'), marcos, agora);
    entrega.iniciar(agora);
    expect(entrega.concluir(Quantia.ZERO, Quantia.ZERO, agora).tipoBaixa).toBe('JaPagoOnline');
  });

  it('diz ao entregador o que cobrar, do mesmo jeito na mensagem e na página', () => {
    const cobrar = (r: ResumoParaEntrega) => Entrega.criar(r, marcos, agora).entrega.visao().cobrar;
    expect(cobrar(resumo('Dinheiro'))).toBe('Receber R$ 80,00 em dinheiro · troco para R$ 100,00 (levar R$ 20,00)');
    expect(cobrar(resumo('Dinheiro', { trocoParaCentavos: undefined }))).toBe('Receber R$ 80,00 em dinheiro · sem troco');
    expect(cobrar(resumo('CartaoNaEntrega', { cartao: 'Credito' }))).toBe('Levar a maquininha · cobrar R$ 80,00 no crédito');
    expect(cobrar(resumo('Pix'))).toBe('Já pago · não cobrar nada');
    expect(cobrar(resumo('PixManual'))).toBe('Já pago · não cobrar nada');
  });

  it('a visão leva o entregador, para o painel mostrar quem saiu com o pedido', () => {
    const { entrega } = Entrega.criar(resumo('Pix'), marcos, agora);
    expect(entrega.idEntregador).toBe(marcos.id);
    expect(entrega.aberta).toBe(true);
    entrega.iniciar(agora);
    entrega.registrarInsucesso('Cliente ausente', agora);
    expect(entrega.aberta).toBe(false);
    expect(entrega.motivoDoInsucesso).toBe('Cliente ausente');
  });
});

describe('Rota até o ponto de entrega (RF-80)', () => {
  const ponto = { latitude: -19.9321, longitude: -43.9378, precisaoM: 350 };

  it('com ponto: rota no Maps e no Waze até ele, com o aviso de localização aproximada', () => {
    const v = Entrega.criar(resumo('Pix', { ponto }), marcos, agora).entrega.visao();
    expect(v.linkRota).toBe('https://www.google.com/maps/dir/?api=1&destination=-19.9321,-43.9378');
    expect(v.linkWaze).toBe('https://waze.com/ul?ll=-19.9321,-43.9378&navigate=yes');
    expect(v.pontoAproximadoM).toBe(350);
  });

  it('sem ponto: busca do endereço em texto no Maps; sem Waze, que precisa das coordenadas', () => {
    const v = Entrega.criar(resumo('Pix'), marcos, agora).entrega.visao();
    expect(v.linkRota).toContain('google.com/maps/search');
    expect(v.linkWaze).toBeUndefined();
  });

  it('fechada, a página não mostra mais o ponto nem a rota (regra 7, LGPD)', () => {
    const { entrega } = Entrega.criar(resumo('Pix', { ponto }), marcos, agora);
    entrega.iniciar(agora);
    entrega.concluir(Quantia.ZERO, Quantia.ZERO, agora);
    const v = entrega.visao();
    expect(v.fechada).toBe(true);
    expect(v.linkRota).toBeUndefined();
    expect(v.linkWaze).toBeUndefined();
    expect(v.endereco).toBe('Av. Brasil, 455 · Funcionários');
  });
});

describe('Pedido cancelado pela loja (UC08, 27/11/2026)', () => {
  it('a entrega aberta fecha como cancelada: o link fica só de leitura, sem rota, e o toque repetido não muda nada', () => {
    const { entrega } = Entrega.criar(resumo('Dinheiro'), marcos, agora);
    entrega.iniciar(agora);
    expect(entrega.cancelar(agora)).toBe(true);
    expect(entrega.cancelar(agora)).toBe(false);
    expect(entrega.visao()).toMatchObject({ fechada: true, resultado: 'Cancelada' });
    expect(entrega.visao().linkRota).toBeUndefined();
    expect(() => entrega.concluir(reais(100), reais(20), agora)).toThrow(/fechada/);
  });

  it('a entrega já fechada não muda', () => {
    const { entrega } = Entrega.criar(resumo('Pix'), marcos, agora);
    entrega.iniciar(agora);
    entrega.concluir(Quantia.ZERO, Quantia.ZERO, agora);
    expect(entrega.cancelar(agora)).toBe(false);
    expect(entrega.resultado).toBe('Sucesso');
  });
});
