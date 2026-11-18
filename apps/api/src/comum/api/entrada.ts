import { ErroDeEntrada } from '../infra/erros';

/** Leitura defensiva do corpo da requisição: só tipos; regra de negócio fica no domínio. */
export function objeto(corpo: unknown): Record<string, unknown> {
  if (typeof corpo !== 'object' || corpo === null || Array.isArray(corpo)) {
    throw new ErroDeEntrada('corpo', 'Envie um objeto JSON.');
  }
  return corpo as Record<string, unknown>;
}

export function texto(corpo: Record<string, unknown>, campo: string): string {
  const valor = corpo[campo];
  if (typeof valor !== 'string') throw new ErroDeEntrada(campo, `O campo ${campo} deve ser um texto.`);
  return valor;
}

export function textoOpcional(corpo: Record<string, unknown>, campo: string): string | undefined {
  const valor = corpo[campo];
  if (valor === undefined || valor === null) return undefined;
  if (typeof valor !== 'string') throw new ErroDeEntrada(campo, `O campo ${campo} deve ser um texto.`);
  return valor;
}

export function inteiro(corpo: Record<string, unknown>, campo: string): number {
  const valor = corpo[campo];
  if (typeof valor !== 'number' || !Number.isInteger(valor)) {
    throw new ErroDeEntrada(campo, `O campo ${campo} deve ser um número inteiro.`);
  }
  return valor;
}

export function inteiroOpcional(corpo: Record<string, unknown>, campo: string): number | undefined {
  return corpo[campo] === undefined || corpo[campo] === null ? undefined : inteiro(corpo, campo);
}

export function booleano(corpo: Record<string, unknown>, campo: string): boolean {
  const valor = corpo[campo];
  if (typeof valor !== 'boolean') throw new ErroDeEntrada(campo, `O campo ${campo} deve ser verdadeiro ou falso.`);
  return valor;
}

export function listaDeTextos(corpo: Record<string, unknown>, campo: string): string[] {
  const valor = corpo[campo] ?? [];
  if (!Array.isArray(valor) || valor.some((v) => typeof v !== 'string')) {
    throw new ErroDeEntrada(campo, `O campo ${campo} deve ser uma lista de textos.`);
  }
  return valor as string[];
}
