import { describe, expect, it } from 'vitest';
import { PontoDeEntrega } from './ponto-de-entrega';

describe('Ponto de entrega (RF-78 a RF-80)', () => {
  it('guarda latitude e longitude com 6 casas (cerca de 10 cm) e a precisão em metros', () => {
    const p = PontoDeEntrega.de({ latitude: -19.92451234567, longitude: -43.93520987654, precisaoM: 12.4 });
    expect(p.dados()).toEqual({ latitude: -19.924512, longitude: -43.93521, precisaoM: 12 });
    expect(p.aproximado).toBe(false);
  });

  it('pior que 100 m é aproximado (regra 4)', () => {
    expect(PontoDeEntrega.de({ latitude: -19.9245, longitude: -43.9352, precisaoM: 350 }).aproximado).toBe(true);
    expect(PontoDeEntrega.de({ latitude: -19.9245, longitude: -43.9352, precisaoM: 100 }).aproximado).toBe(false);
    // Do link do Maps não vem precisão: o alfinete foi posto à mão.
    expect(PontoDeEntrega.de({ latitude: -19.9245, longitude: -43.9352 }).aproximado).toBe(false);
  });

  it('recusa coordenadas fora do mapa e o (0, 0), que é o "não sei" de muito aparelho', () => {
    expect(() => PontoDeEntrega.de({ latitude: 91, longitude: 0.5 })).toThrow(/localização/);
    expect(() => PontoDeEntrega.de({ latitude: -19.9, longitude: -181 })).toThrow(/localização/);
    expect(() => PontoDeEntrega.de({ latitude: Number.NaN, longitude: -43.9 })).toThrow(/localização/);
    expect(() => PontoDeEntrega.de({ latitude: 0, longitude: 0 })).toThrow(/localização/);
    expect(() => PontoDeEntrega.de({ latitude: -19.9, longitude: -43.9, precisaoM: -5 })).toThrow(/precisão/);
  });

  it('rota até o ponto no Maps e no Waze, pelos endereços públicos, sem chave de API (regra 8)', () => {
    const p = PontoDeEntrega.de({ latitude: -19.924512, longitude: -43.9352 });
    expect(p.linkDoMaps).toBe('https://www.google.com/maps/dir/?api=1&destination=-19.924512,-43.9352');
    expect(p.linkDoWaze).toBe('https://waze.com/ul?ll=-19.924512,-43.9352&navigate=yes');
  });
});
