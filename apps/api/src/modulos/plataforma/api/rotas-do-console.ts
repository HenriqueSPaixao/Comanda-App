import {
  Body,
  type CanActivate,
  Controller,
  type ExecutionContext,
  Get,
  HttpCode,
  HttpException,
  Inject,
  Injectable,
  Param,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { lerCookie, mesmaOrigem } from '../../../comum/api/acesso';
import { idDoCaminho, objeto, texto, textoOpcional, umDe } from '../../../comum/api/entrada';
import { LimitePorEndereco } from '../../../comum/api/limite-por-endereco';
import { DistribuidorDeEventos, MODULOS_COM_OUTBOX } from '../../../comum/infra/distribuidor-de-eventos';
import { ControladorDoConsole } from '../aplicacao/controlador-do-console';

const COOKIE = 'comanda_console';
/** Token do controlador; nulo quando falta a CHAVE_DO_CONSOLE (console desligado). */
export const CONSOLE = 'ControladorDoConsole';

const hostDa = (req: Request) => String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').split(',')[0]?.trim() ?? '';

/** SameSite=Strict: o console nunca é aberto a partir de outro site. Vale no máximo 12 h. */
function cookieDoConsole(req: Request, token: string): string {
  const https = String(req.headers['x-forwarded-proto'] ?? req.protocol ?? '').split(',')[0]?.trim() === 'https';
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${12 * 3600}${https ? '; Secure' : ''}`;
}
const APAGAR = `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;

function exigirMesmaOrigem(req: Request): void {
  const origem = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  if (!mesmaOrigem(origem, hostDa(req))) throw new HttpException({ codigo: 'ORIGEM_INVALIDA', mensagem: 'Pedido de outro site recusado.' }, 403);
}

function ligado(controlador: ControladorDoConsole | null): ControladorDoConsole {
  if (!controlador) throw new HttpException({ codigo: 'CONSOLE_DESLIGADO', mensagem: 'Console desligado: falta a CHAVE_DO_CONSOLE no servidor.' }, 503);
  return controlador;
}

const naoEntrou = () => new HttpException({ codigo: 'LOGIN_NECESSARIO', mensagem: 'Entre com e-mail, senha e o código do app.' }, 401);

/** Só a sessão completa (senha e app autenticador) passa; mudanças conferem a origem. */
@Injectable()
export class GuardaDoConsole implements CanActivate {
  constructor(@Inject(CONSOLE) private readonly controlador: ControladorDoConsole | null) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const req = contexto.switchToHttp().getRequest<Request>();
    const doProvedor = ligado(this.controlador);
    if (req.method !== 'GET') exigirMesmaOrigem(req);
    const token = lerCookie(req.headers.cookie, COOKIE);
    if (!token || !(await doProvedor.verificarCompleta(token))) throw naoEntrou();
    return true;
  }
}

/** Rotas do console do provedor (rodada 6, parte 2): só em console.<domínio da plataforma>. */
@Controller('api/console')
export class RotasDoConsole {
  constructor(
    @Inject(CONSOLE) private readonly controlador: ControladorDoConsole | null,
    @Inject(LimitePorEndereco) private readonly limite: LimitePorEndereco,
    @Inject(DistribuidorDeEventos) private readonly distribuidor: DistribuidorDeEventos,
  ) {}

  @Post('sessao')
  @HttpCode(200)
  async entrar(@Body() corpo: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    exigirMesmaOrigem(req);
    const c = objeto(corpo);
    const doProvedor = ligado(this.controlador);
    const { token, etapa } = await this.limite.proteger('console', req, () =>
      doProvedor.entrar(texto(c, 'email'), texto(c, 'senha'), textoOpcional(c, 'codigo')),
    );
    res.setHeader('Set-Cookie', cookieDoConsole(req, token));
    return { etapa };
  }

  @Get('sessao')
  async atual(@Req() req: Request) {
    const token = lerCookie(req.headers.cookie, COOKIE);
    const sessao = token ? await ligado(this.controlador).verificar(token) : undefined;
    if (!sessao) throw naoEntrou();
    return sessao;
  }

  @Post('sessao/saida')
  @HttpCode(204)
  async sair(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    exigirMesmaOrigem(req);
    const token = lerCookie(req.headers.cookie, COOKIE);
    if (token) await ligado(this.controlador).sair(token);
    res.setHeader('Set-Cookie', APAGAR);
  }

  /** Primeiro acesso: a senha própria e o segredo do app (para o QR). */
  @Post('configuracao')
  @HttpCode(200)
  configurar(@Body() corpo: unknown, @Req() req: Request) {
    exigirMesmaOrigem(req);
    const token = lerCookie(req.headers.cookie, COOKIE);
    if (!token) throw naoEntrou();
    return ligado(this.controlador).configurar(token, texto(objeto(corpo), 'novaSenha'));
  }

  @Post('configuracao/confirmacao')
  @HttpCode(204)
  async confirmar(@Body() corpo: unknown, @Req() req: Request) {
    exigirMesmaOrigem(req);
    const token = lerCookie(req.headers.cookie, COOKIE);
    if (!token) throw naoEntrou();
    await ligado(this.controlador).confirmar(token, texto(objeto(corpo), 'codigo'));
  }

  @Get('lojas')
  @UseGuards(GuardaDoConsole)
  lojas() {
    return ligado(this.controlador).lojas();
  }

  @Get('lojas/:id')
  @UseGuards(GuardaDoConsole)
  loja(@Param('id') id: string) {
    return ligado(this.controlador).loja(idDoCaminho(id, 'Loja'));
  }

  /** CP-01. */
  @Post('lojas')
  @UseGuards(GuardaDoConsole)
  cadastrar(@Body() corpo: unknown) {
    const c = objeto(corpo);
    return ligado(this.controlador).cadastrarLoja({
      contratante: texto(c, 'contratante'),
      documento: texto(c, 'documento'),
      nomeDaLoja: texto(c, 'nomeDaLoja'),
      subdominio: texto(c, 'subdominio'),
    });
  }

  /** CP-02: a senha temporária sai uma única vez. */
  @Post('lojas/:id/gestores')
  @UseGuards(GuardaDoConsole)
  criarGestor(@Param('id') id: string, @Body() corpo: unknown) {
    const c = objeto(corpo);
    return ligado(this.controlador).criarGestor(idDoCaminho(id, 'Loja'), texto(c, 'nome'), texto(c, 'email'));
  }

  @Post('lojas/:id/gestores/:idConta/senha')
  @UseGuards(GuardaDoConsole)
  @HttpCode(200)
  senhaNova(@Param('id') id: string, @Param('idConta') idConta: string) {
    return ligado(this.controlador).senhaNovaParaGestor(idDoCaminho(id, 'Loja'), idDoCaminho(idConta, 'Pessoa'));
  }

  /** UC22. */
  @Put('lojas/:id/situacao')
  @UseGuards(GuardaDoConsole)
  situacao(@Param('id') id: string, @Body() corpo: unknown) {
    const status = umDe(objeto(corpo), 'status', ['Ativo', 'Suspenso'] as const);
    const controlador = ligado(this.controlador);
    return status === 'Suspenso' ? controlador.suspender(idDoCaminho(id, 'Loja')) : controlador.reativar(idDoCaminho(id, 'Loja'));
  }

  /** Mensagens entre módulos que esgotaram as tentativas, de todas as lojas (27/11/2026). */
  @Get('mensagens-com-falha')
  @UseGuards(GuardaDoConsole)
  mensagensComFalha() {
    return this.distribuidor.mensagensComFalha();
  }

  /** Depois de corrigir a causa: manda a mensagem de novo. */
  @Post('mensagens-com-falha/:modulo/:id/nova-tentativa')
  @UseGuards(GuardaDoConsole)
  @HttpCode(204)
  async tentarDeNovo(@Param('modulo') modulo: string, @Param('id') id: string): Promise<void> {
    const m = umDe({ modulo }, 'modulo', MODULOS_COM_OUTBOX);
    if (!(await this.distribuidor.tentarDeNovo(m, idDoCaminho(id, 'Mensagem')))) {
      throw new HttpException({ codigo: 'NAO_ESTA_PARADA', mensagem: 'Essa mensagem não está mais parada. Atualize a lista.' }, 409);
    }
  }
}
