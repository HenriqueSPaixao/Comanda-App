import type { PontoNoMapa } from '@comanda/contratos';
import { exigir } from './erro-de-dominio';

/** Pior que isso, a tela avisa "localização aproximada" (RF-78, regra 4). */
export const PRECISAO_BOA_M = 100;

const seisCasas = (n: number) => Math.round(n * 1e6) / 1e6;

/**
 * Ponto de entrega (RF-78 a RF-80): latitude e longitude do lugar da entrega, com a precisão
 * que o aparelho informou. Completa o endereço, não o substitui. Objeto de valor do núcleo
 * comum: Pedidos guarda, Entregas monta a rota. 6 casas decimais são cerca de 10 cm.
 */
export class PontoDeEntrega {
  private constructor(private readonly ponto: Readonly<PontoNoMapa>) {}

  static de(dados: PontoNoMapa): PontoDeEntrega {
    const { latitude, longitude, precisaoM } = dados;
    const valido =
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180 &&
      // (0, 0) fica no mar, na costa da África: é o que muito aparelho manda quando não sabe.
      !(latitude === 0 && longitude === 0);
    exigir(valido, 'PONTO_INVALIDO', 'Essa localização não é válida. Tente de novo ou cole o link do Google Maps.');
    if (precisaoM !== undefined) {
      exigir(Number.isFinite(precisaoM) && precisaoM >= 0, 'PRECISAO_INVALIDA', 'A precisão da localização não é válida.');
    }
    return new PontoDeEntrega({
      latitude: seisCasas(latitude),
      longitude: seisCasas(longitude),
      ...(precisaoM !== undefined ? { precisaoM: Math.round(precisaoM) } : {}),
    });
  }

  dados(): PontoNoMapa {
    return { ...this.ponto };
  }

  /** Pela localização do aparelho, com precisão pior que 100 m. O link do Maps não informa. */
  get aproximado(): boolean {
    return this.ponto.precisaoM !== undefined && this.ponto.precisaoM > PRECISAO_BOA_M;
  }

  private get coordenadas(): string {
    return `${this.ponto.latitude},${this.ponto.longitude}`;
  }

  /** Rota no Google Maps até o ponto: endereço público, sem chave de API (regra 8). */
  get linkDoMaps(): string {
    return `https://www.google.com/maps/dir/?api=1&destination=${this.coordenadas}`;
  }

  get linkDoWaze(): string {
    return `https://waze.com/ul?ll=${this.coordenadas}&navigate=yes`;
  }
}
