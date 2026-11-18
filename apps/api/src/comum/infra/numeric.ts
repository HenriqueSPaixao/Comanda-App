import { Quantia } from '../dominio/quantia';

/** `numeric(10,2)` chega do banco como texto ("43.00"): converte sem passar por ponto flutuante. */
export function quantiaDoBanco(valor: string | number): Quantia {
  const texto = String(valor);
  const partes = /^(\d+)(?:\.(\d{1,2}))?$/.exec(texto);
  if (!partes) throw new Error(`Valor monetário inválido vindo do banco: ${texto}`);
  const reais = Number(partes[1]);
  const centavos = Number((partes[2] ?? '').padEnd(2, '0'));
  return Quantia.deCentavos(reais * 100 + centavos);
}

export function quantiaParaBanco(quantia: Quantia): string {
  const reais = Math.floor(quantia.centavos / 100);
  const centavos = String(quantia.centavos % 100).padStart(2, '0');
  return `${reais}.${centavos}`;
}
