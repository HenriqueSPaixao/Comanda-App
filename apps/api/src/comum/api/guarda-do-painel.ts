import { type CanActivate, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { CONFIGURACAO, type Configuracao } from '../infra/configuracao';

/**
 * Protege as rotas do painel. Nesta rodada não há login: as rotas só abrem com
 * PAINEL_SEM_LOGIN=true, que vale apenas no ambiente local. O login do gestor
 * entra numa rodada seguinte, antes de qualquer publicação na internet.
 */
@Injectable()
export class GuardaDoPainel implements CanActivate {
  constructor(@Inject(CONFIGURACAO) private readonly config: Configuracao) {}

  canActivate(): boolean {
    if (!this.config.painelSemLogin) {
      throw new UnauthorizedException({
        codigo: 'LOGIN_NECESSARIO',
        mensagem: 'O painel exige login, que ainda não foi implementado.',
      });
    }
    return true;
  }
}
