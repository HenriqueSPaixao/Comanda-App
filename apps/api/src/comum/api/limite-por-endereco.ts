import { HttpException } from '@nestjs/common';
import type { Request } from 'express';
import { ErroDeDominio } from '../dominio/erro-de-dominio';
import { LimiteDeTentativas } from '../dominio/limite-de-tentativas';

/** Onde se entra: o painel e a cozinha da loja, ou o console do provedor. */
export type AreaDeEntrada = 'loja' | 'console';

/** Os erros que são tentativa errada: senha (ou código do app) e código do tablet. */
const TENTATIVA_ERRADA = new Set(['ACESSO_NEGADO', 'CODIGO_INVALIDO']);
const MIN = 60_000;

/**
 * Limite de tentativas erradas por endereço de rede nas rotas de entrada (antes do piloto,
 * 27/11/2026). Na loja, 20 erros em 15 min bloqueiam o endereço por 15 min: a equipe de uma
 * loja divide o mesmo Wi-Fi, e o bloqueio por conta (5 erros) continua valendo. No console,
 * que poucas pessoas usam, 10 erros bastam. O endereço vem do Caddy (trust proxy no main.ts).
 */
export class LimitePorEndereco {
  private readonly limites: Record<AreaDeEntrada, LimiteDeTentativas>;

  constructor(relogio: () => number = () => Date.now()) {
    const regra = { janelaMs: 15 * MIN, bloqueioMs: 15 * MIN, chavesNoMaximo: 10_000 };
    this.limites = {
      loja: new LimiteDeTentativas({ ...regra, maximo: 20 }, relogio),
      console: new LimiteDeTentativas({ ...regra, maximo: 10 }, relogio),
    };
  }

  async proteger<T>(area: AreaDeEntrada, req: Request, entrar: () => Promise<T>): Promise<T> {
    const limite = this.limites[area];
    const endereco = req.ip ?? req.socket?.remoteAddress ?? 'desconhecido';
    const espera = limite.esperaEmMs(endereco);
    if (espera > 0) {
      throw new HttpException(
        { codigo: 'MUITAS_TENTATIVAS', mensagem: `Muitas tentativas erradas deste endereço. Tente de novo em ${Math.ceil(espera / MIN)} min.` },
        429,
      );
    }
    try {
      return await entrar();
    } catch (erro) {
      if (erro instanceof ErroDeDominio && TENTATIVA_ERRADA.has(erro.codigo)) limite.registrarFalha(endereco);
      throw erro;
    }
  }
}
