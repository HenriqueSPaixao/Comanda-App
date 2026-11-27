import { describe, expect, it } from 'vitest';
import { ehDoGoogle, lerPontoDoTexto } from './leitura-do-ponto';

/** As coordenadas lidas, ou o link curto a abrir. */
function ler(texto: string) {
  const r = lerPontoDoTexto(texto);
  return 'ponto' in r ? r.ponto.dados() : r;
}
const PRACA = { latitude: -19.9321, longitude: -43.9378 };

describe('Ler o ponto do que o cliente colou (RF-78, regra 5)', () => {
  it('coordenadas digitadas', () => {
    expect(ler('-19.9321, -43.9378')).toEqual(PRACA);
    expect(ler('-19.9321,-43.9378')).toEqual(PRACA);
    expect(ler('  -19.9321 -43.9378 ')).toEqual(PRACA);
  });

  it('link do Google Maps com o mapa centrado (@lat,lng)', () => {
    expect(ler('https://www.google.com/maps/@-19.9321,-43.9378,17z')).toEqual(PRACA);
    expect(ler('https://www.google.com.br/maps/@-19.9321,-43.9378,17z?entry=ttu')).toEqual(PRACA);
  });

  it('link de um lugar: vale o alfinete (!3d!4d), não o centro do mapa (@)', () => {
    const link =
      'https://www.google.com/maps/place/Pra%C3%A7a+da+Liberdade/@-19.93,-43.94,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d-19.9321!4d-43.9378';
    expect(ler(link)).toEqual(PRACA);
  });

  it('link com a localização na consulta (?q=, query=, destination=), como o do WhatsApp Web', () => {
    expect(ler('https://maps.google.com/maps?q=-19.9321%2C-43.9378&z=17&hl=pt-BR')).toEqual(PRACA);
    expect(ler('https://maps.google.com/?q=-19.9321,-43.9378')).toEqual(PRACA);
    expect(ler('https://www.google.com/maps/search/?api=1&query=-19.9321,-43.9378')).toEqual(PRACA);
    expect(ler('https://www.google.com/maps/dir/?api=1&destination=-19.9321,-43.9378')).toEqual(PRACA);
  });

  it('links do Waze e do Apple Mapas (iPhone)', () => {
    expect(ler('https://waze.com/ul?ll=-19.9321,-43.9378&navigate=yes')).toEqual(PRACA);
    expect(ler('https://www.waze.com/live-map/directions?to=ll.-19.9321%2C-43.9378')).toEqual(PRACA);
    expect(ler('https://maps.apple.com/?ll=-19.9321,-43.9378&q=Local')).toEqual(PRACA);
  });

  it('link curto do app do Google Maps: o servidor abre depois', () => {
    expect(ler('https://maps.app.goo.gl/AbCdEf123')).toEqual({ linkCurto: 'https://maps.app.goo.gl/AbCdEf123' });
    expect(ler('https://goo.gl/maps/AbC123')).toEqual({ linkCurto: 'https://goo.gl/maps/AbC123' });
  });

  it('link só com o nome do lugar é recusado, com a explicação', () => {
    expect(() => ler('https://www.google.com/maps/place/Pra%C3%A7a+da+Liberdade')).toThrow(/não traz a localização exata/);
  });

  it('link de outro site ou texto qualquer é recusado', () => {
    expect(() => ler('https://exemplo.com/?q=-19.9,-43.9')).toThrow(/link do Google Maps/);
    expect(() => ler('http://maps.app.goo.gl/AbCdEf123')).toThrow(/link do Google Maps/);
    expect(() => ler('Rua das Flores, 120')).toThrow(/Cole o link/);
  });

  it('só domínios do Google contam como do Google', () => {
    expect(ehDoGoogle('www.google.com.br')).toBe(true);
    expect(ehDoGoogle('maps.app.goo.gl')).toBe(true);
    expect(ehDoGoogle('consent.google.com')).toBe(true);
    expect(ehDoGoogle('google.com.evil.com')).toBe(false);
    expect(ehDoGoogle('evilgoogle.com')).toBe(false);
  });
});
