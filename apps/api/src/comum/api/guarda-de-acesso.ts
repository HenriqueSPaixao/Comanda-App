import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  Inject,
  Injectable,
  SetMetadata,
  UseGuards,
  applyDecorators,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Acao } from '../dominio/permissoes';
import { CONFIGURACAO, type Configuracao } from '../infra/configuracao';
import { COOKIE_DA_SESSAO, type SessaoVerificada, VERIFICADOR_DE_SESSAO, type VerificadorDeSessao, decidirAcesso, lerCookie } from './acesso';

export const CHAVE_DA_ACAO = 'comanda:acao';

/** A requisição, depois da guarda: quem está chamando (para registrar quem fez o quê). */
export type RequisicaoComQuem = Request & { quem?: SessaoVerificada['quem'] };

/**
 * Rota do painel ou da cozinha (rodada 6): exige uma sessão com permissão para a ação.
 * Ex.: `@Exige('cardapio')` só deixa o gestor; `@Exige('fila')`, o gestor e o balcão.
 */
export const Exige = (acao: Acao) => applyDecorators(SetMetadata(CHAVE_DA_ACAO, acao), UseGuards(GuardaDeAcesso));

/**
 * Confere o cookie da sessão pela Plataforma (porta VerificadorDeSessao, R1) e decide pela
 * regra pura `decidirAcesso`. O restaurante já está no contexto: o resolvedor de tenant
 * roda antes, como middleware do Express.
 */
@Injectable()
export class GuardaDeAcesso implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(VERIFICADOR_DE_SESSAO) private readonly verificador: VerificadorDeSessao,
    @Inject(CONFIGURACAO) private readonly config: Configuracao,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const acao = this.reflector.get<Acao | undefined>(CHAVE_DA_ACAO, contexto.getHandler());
    if (!acao) throw new Error('Rota protegida sem a ação: use @Exige(acao).');
    const req = contexto.switchToHttp().getRequest<RequisicaoComQuem>();
    const token = lerCookie(req.headers.cookie, COOKIE_DA_SESSAO);
    const sessao = token ? await this.verificador.verificar(token) : undefined;
    const origem = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const decisao = decidirAcesso({
      sessao,
      acao,
      metodo: req.method,
      host: String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').split(',')[0]?.trim() ?? '',
      ...(origem ? { origem } : {}),
      ambienteLocal: this.config.ambienteLocal,
    });
    if (decisao !== 'ok') throw new HttpException({ codigo: decisao.codigo, mensagem: decisao.mensagem }, decisao.status);
    if (sessao) req.quem = sessao.quem;
    return true;
  }
}
