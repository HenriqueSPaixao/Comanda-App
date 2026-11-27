import { describe, expect, it } from 'vitest';
import { Telefone } from '../../../comum/dominio/telefone';
import { type ParadaDaMensagem, linkDoWhatsApp, mensagemDoEntregador } from './mensagem-do-entregador';

const parada = (numero: number, extra: Partial<ParadaDaMensagem> = {}): ParadaDaMensagem => ({
  numero,
  clienteNome: 'Pedro L.',
  endereco: 'Av. Brasil, 455 · Funcionários',
  itens: '1x Sertaneja · 1x Guaraná 2 L',
  cobrar: 'Já pago · não cobrar nada',
  linkRota: 'https://www.google.com/maps/search/?api=1&query=Av.%20Brasil',
  linkDaEntrega: `https://forneria.comanda.app/entrega/token-${numero}`,
  ...extra,
});

describe('Mensagem ao entregador (RF-75, envio agrupado de 25/11/2026)', () => {
  it('uma entrega: saudação, pedido, endereço, itens, o que cobrar, rota e o link da entrega', () => {
    const texto = mensagemDoEntregador('Forneria Guadalupe', 'Marcos Silva', [
      parada(12, { cobrar: 'Receber R$ 53,00 em dinheiro · sem troco' }),
    ]);
    expect(texto).toBe(
      [
        'Olá, Marcos! 1 entrega · Forneria Guadalupe',
        '',
        '*Pedido nº 12* · Pedro L.',
        'Av. Brasil, 455 · Funcionários',
        '1x Sertaneja · 1x Guaraná 2 L',
        'Receber R$ 53,00 em dinheiro · sem troco',
        'Rota: https://www.google.com/maps/search/?api=1&query=Av.%20Brasil',
        'Saída e entrega: https://forneria.comanda.app/entrega/token-12',
      ].join('\n'),
    );
  });

  it('várias entregas numa mensagem só, na ordem escolhida, cada uma com o seu link', () => {
    const texto = mensagemDoEntregador('Forneria Guadalupe', 'Marcos', [parada(12), parada(13, { clienteNome: 'Ana' })]);
    expect(texto.startsWith('Olá, Marcos! 2 entregas · Forneria Guadalupe')).toBe(true);
    expect(texto.indexOf('*Pedido nº 12*')).toBeLessThan(texto.indexOf('*Pedido nº 13* · Ana'));
    expect(texto).toContain('/entrega/token-12');
    expect(texto).toContain('/entrega/token-13');
  });

  it('sem entregas, não há mensagem', () => {
    expect(() => mensagemDoEntregador('Forneria Guadalupe', 'Marcos', [])).toThrow(/pelo menos um pedido/);
  });

  it('o link wa.me abre o WhatsApp da loja com o número do entregador e o texto prontos', () => {
    const link = linkDoWhatsApp(Telefone.de('(31) 97777-2222'), 'Olá, Marcos!\nPedido nº 12 & mais');
    const url = new URL(link);
    expect(url.origin + url.pathname).toBe('https://wa.me/5531977772222');
    expect(url.searchParams.get('text')).toBe('Olá, Marcos!\nPedido nº 12 & mais');
  });
});

describe('Mensagem com o ponto de entrega (RF-80)', () => {
  it('com o ponto, leva também a rota no Waze', () => {
    const texto = mensagemDoEntregador('Forneria Guadalupe', 'Marcos', [
      parada(12, { linkRota: 'https://www.google.com/maps/dir/?api=1&destination=-19.9321,-43.9378', linkWaze: 'https://waze.com/ul?ll=-19.9321,-43.9378&navigate=yes' }),
    ]);
    expect(texto).toContain('Rota: https://www.google.com/maps/dir/?api=1&destination=-19.9321,-43.9378');
    expect(texto).toContain('Waze: https://waze.com/ul?ll=-19.9321,-43.9378&navigate=yes');
  });

  it('localização aproximada: avisa o entregador para conferir com o cliente', () => {
    const texto = mensagemDoEntregador('Forneria Guadalupe', 'Marcos', [parada(12, { pontoAproximadoM: 350 })]);
    expect(texto).toContain('Localização aproximada (± 350 m): confirme com o cliente');
  });
});
