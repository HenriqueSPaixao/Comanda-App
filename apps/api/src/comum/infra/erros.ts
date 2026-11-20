/** Dado de entrada mal formado (não é regra de negócio). Vira HTTP 400. */
export class ErroDeEntrada extends Error {
  constructor(
    readonly campo: string,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroDeEntrada';
  }
}

/** Bloqueio otimista: outra pessoa gravou antes (DF-07 do artefato 19). Vira HTTP 409. */
export class ConflitoDeVersao extends Error {
  constructor() {
    super('Outra pessoa alterou estes dados agora há pouco. Recarregue e tente de novo.');
    this.name = 'ConflitoDeVersao';
  }
}

/** O recurso pedido não existe para este restaurante. Vira HTTP 404. */
export class NaoEncontrado extends Error {
  constructor(
    readonly codigo: string,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'NaoEncontrado';
  }
}

/** Um serviço de fora (gateway de pagamento) não respondeu ou recusou. Vira HTTP 503. */
export class ServicoExternoIndisponivel extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ServicoExternoIndisponivel';
  }
}
