import { describe, expect, it } from 'vitest';
import { descreverPonto, erroDaLocalizacao, linkParaVer, pontoAproximado, pontoAindaVale } from './ponto';

describe('Ponto de entrega nas telas (RF-78 a RF-80)', () => {
  it('diz de onde veio o ponto e a precisão', () => {
    expect(descreverPonto({ latitude: -19.9321, longitude: -43.9378, precisaoM: 12 })).toBe('Localização marcada (± 12 m)');
    expect(descreverPonto({ latitude: -19.9321, longitude: -43.9378, precisaoM: 350 })).toBe('Localização aproximada (± 350 m)');
    expect(descreverPonto({ latitude: -19.9321, longitude: -43.9378 })).toBe('Localização marcada pelo link do Maps');
  });

  it('pior que 100 m é aproximado (regra 4)', () => {
    expect(pontoAproximado({ latitude: -19.9, longitude: -43.9, precisaoM: 101 })).toBe(true);
    expect(pontoAproximado({ latitude: -19.9, longitude: -43.9, precisaoM: 100 })).toBe(false);
    expect(pontoAproximado({ latitude: -19.9, longitude: -43.9 })).toBe(false);
  });

  it('"Ver no mapa" mostra o alfinete no ponto', () => {
    expect(linkParaVer({ latitude: -19.9321, longitude: -43.9378 })).toBe('https://www.google.com/maps/search/?api=1&query=-19.9321,-43.9378');
  });

  it('explica o erro do GPS e oferece o link do Maps (regra 3)', () => {
    expect(erroDaLocalizacao(1)).toBe('Sem permissão para usar a localização. Você pode colar o link do Google Maps.');
    expect(erroDaLocalizacao(2)).toBe('O aparelho não achou a localização agora. Tente de novo ou cole o link do Google Maps.');
    expect(erroDaLocalizacao(3)).toBe('A localização demorou demais. Tente de novo ou cole o link do Google Maps.');
  });

  it('o ponto guardado vale só para o mesmo endereço; mudou a rua, o número ou o bairro, marca de novo', () => {
    const marcado = { logradouro: 'Rua das Flores', numero: '120', bairro: 'Centro' };
    expect(pontoAindaVale(marcado, { logradouro: ' rua das flores ', numero: '120', bairro: 'Centro' })).toBe(true);
    expect(pontoAindaVale(marcado, { logradouro: 'Rua das Flores', numero: '121', bairro: 'Centro' })).toBe(false);
    expect(pontoAindaVale(marcado, { logradouro: 'Rua das Flores', numero: '120', bairro: 'Setor Norte' })).toBe(false);
    expect(pontoAindaVale(marcado, { logradouro: 'Rua Flores', numero: '120', bairro: 'Centro' })).toBe(false);
    // Acento e maiúscula não contam.
    expect(pontoAindaVale({ ...marcado, logradouro: 'Rua São José' }, { ...marcado, logradouro: 'rua sao jose' })).toBe(true);
  });
});
