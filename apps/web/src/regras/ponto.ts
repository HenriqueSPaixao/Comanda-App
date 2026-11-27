// Regras de tela do ponto de entrega (RF-78 a RF-80): a sacola (LJ-03), o lançamento manual
// (PN-07), a fila (PN-03) e a página do entregador (EN-01). Funções puras, com teste (ponto.test.ts).
import type { PontoNoMapa } from '../api';

/** Pior que isso, "localização aproximada" (regra 4). */
const PRECISAO_BOA_M = 100;

export const pontoAproximado = (p: PontoNoMapa) => p.precisaoM !== undefined && p.precisaoM > PRECISAO_BOA_M;

/** De onde veio o ponto e com que precisão: do aparelho informa os metros; do link, não. */
export function descreverPonto(p: PontoNoMapa): string {
  if (p.precisaoM === undefined) return 'Localização marcada pelo link do Maps';
  return `${pontoAproximado(p) ? 'Localização aproximada' : 'Localização marcada'} (± ${p.precisaoM} m)`;
}

/** "Ver no mapa": o alfinete no ponto, sem rota. */
export const linkParaVer = (p: PontoNoMapa) => `https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}`;

/** Códigos do GeolocationPositionError: 1 sem permissão, 2 sem sinal, 3 demorou (regra 3). */
export function erroDaLocalizacao(codigo: number): string {
  if (codigo === 1) return 'Sem permissão para usar a localização. Você pode colar o link do Google Maps.';
  if (codigo === 3) return 'A localização demorou demais. Tente de novo ou cole o link do Google Maps.';
  return 'O aparelho não achou a localização agora. Tente de novo ou cole o link do Google Maps.';
}

export interface EnderecoDoPonto {
  logradouro: string;
  numero: string;
  bairro: string;
}

const normal = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** O ponto foi marcado para um endereço: se a rua, o número ou o bairro mudaram, ele não vale mais. */
export function pontoAindaVale(marcadoPara: EnderecoDoPonto, atual: EnderecoDoPonto): boolean {
  return (
    normal(marcadoPara.logradouro) === normal(atual.logradouro) &&
    normal(marcadoPara.numero) === normal(atual.numero) &&
    normal(marcadoPara.bairro) === normal(atual.bairro)
  );
}
