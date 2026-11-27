import { ErroDeEntrada, NaoEncontrado } from '../infra/erros';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Id vindo da URL: o que não é um id válido simplesmente não existe (404, não 500). */
export function idDoCaminho(valor: string, oQue = 'Pedido'): string {
  if (!UUID.test(valor)) throw new NaoEncontrado('NAO_ENCONTRADO', `${oQue} não encontrado.`);
  return valor;
}

/** Texto que tem de ser um dos valores aceitos (ex.: Entrega ou Retirada). */
export function umDe<T extends string>(corpo: Record<string, unknown>, campo: string, aceitos: readonly T[]): T {
  const valor = corpo[campo];
  if (typeof valor !== 'string' || !aceitos.includes(valor as T)) {
    throw new ErroDeEntrada(campo, `O campo ${campo} deve ser ${aceitos.join(' ou ')}.`);
  }
  return valor as T;
}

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

export function listaDeInteiros(corpo: Record<string, unknown>, campo: string): number[] {
  const valor = corpo[campo] ?? [];
  if (!Array.isArray(valor) || valor.some((v) => typeof v !== 'number' || !Number.isInteger(v))) {
    throw new ErroDeEntrada(campo, `O campo ${campo} deve ser uma lista de números inteiros.`);
  }
  return valor as number[];
}

export function booleanoOpcional(corpo: Record<string, unknown>, campo: string): boolean | undefined {
  return corpo[campo] === undefined || corpo[campo] === null ? undefined : booleano(corpo, campo);
}

export function listaDeTextos(corpo: Record<string, unknown>, campo: string): string[] {
  const valor = corpo[campo] ?? [];
  if (!Array.isArray(valor) || valor.some((v) => typeof v !== 'string')) {
    throw new ErroDeEntrada(campo, `O campo ${campo} deve ser uma lista de textos.`);
  }
  return valor as string[];
}
