/** Regra de negócio violada. O código é estável e a mensagem é para pessoas. */
export class ErroDeDominio extends Error {
  constructor(
    readonly codigo: string,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroDeDominio';
  }
}

export function exigir(condicao: unknown, codigo: string, mensagem: string): asserts condicao {
  if (!condicao) throw new ErroDeDominio(codigo, mensagem);
}
