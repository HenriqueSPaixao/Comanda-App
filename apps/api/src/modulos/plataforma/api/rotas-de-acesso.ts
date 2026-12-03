import { Body, Controller, Delete, Get, HttpCode, HttpException, Inject, Param, Post, Put, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { COOKIE_DA_SESSAO, lerCookie, mesmaOrigem } from '../../../comum/api/acesso';
import { idDoCaminho, objeto, texto, textoOpcional, umDe } from '../../../comum/api/entrada';
import { Exige } from '../../../comum/api/guarda-de-acesso';
import { Registra, nomeDoPapel } from '../../../comum/api/registro-de-acoes';
import { LimitePorEndereco } from '../../../comum/api/limite-por-endereco';
import { CONFIGURACAO, type Configuracao } from '../../../comum/infra/configuracao';
import { ControladorDeAcesso } from '../aplicacao/controlador-de-acesso';

const DIA_EM_SEGUNDOS = 24 * 3600;

const hostDa = (req: Request) => String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').split(',')[0]?.trim() ?? '';

/**
 * O cookie da sessão: HttpOnly (o JavaScript da página não lê), SameSite=Lax (não vai em
 * envio de formulário de outro site) e Secure no HTTPS. A validade de verdade é a do servidor.
 */
function cookieDaSessao(req: Request, token: string, tipo: 'Pessoa' | 'Tablet'): string {
  const https = String(req.headers['x-forwarded-proto'] ?? req.protocol ?? '').split(',')[0]?.trim() === 'https';
  const maxAge = tipo === 'Tablet' ? 400 * DIA_EM_SEGUNDOS : 7 * DIA_EM_SEGUNDOS;
  return `${COOKIE_DA_SESSAO}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${https ? '; Secure' : ''}`;
}
const APAGAR_COOKIE = `${COOKIE_DA_SESSAO}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

function exigirMesmaOrigem(req: Request): void {
  const origem = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  if (!mesmaOrigem(origem, hostDa(req))) throw new HttpException({ codigo: 'ORIGEM_INVALIDA', mensagem: 'Pedido de outro site recusado.' }, 403);
}

const naoEntrou = () => new HttpException({ codigo: 'LOGIN_NECESSARIO', mensagem: 'Entre com o seu e-mail e senha.' }, 401);

/**
 * Rotas do login (rodada 6): entrar e sair, a sessão atual, trocar a senha, a tela Equipe
 * (PN-08, só o gestor) e a conexão do tablet da cozinha por código.
 */
@Controller('api')
export class RotasDeAcesso {
  constructor(
    @Inject(ControladorDeAcesso) private readonly controlador: ControladorDeAcesso,
    @Inject(CONFIGURACAO) private readonly config: Configuracao,
    @Inject(LimitePorEndereco) private readonly limite: LimitePorEndereco,
  ) {}

  @Post('sessao')
  @HttpCode(200)
  async entrar(@Body() corpo: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    exigirMesmaOrigem(req);
    const c = objeto(corpo);
    const entrada = await this.limite.proteger('loja', req, () => this.controlador.entrar(texto(c, 'email'), texto(c, 'senha')));
    res.setHeader('Set-Cookie', cookieDaSessao(req, entrada.token, 'Pessoa'));
    return entrada.sessao;
  }

  /** Quem está conectado (a barra do painel e a cozinha perguntam ao abrir). */
  @Get('sessao')
  async atual(@Req() req: Request) {
    const token = lerCookie(req.headers.cookie, COOKIE_DA_SESSAO);
    const sessao = token ? await this.controlador.verificar(token) : undefined;
    if (!sessao) throw naoEntrou();
    // A barra do painel só mostra a aba Testes no ambiente local.
    return { ...sessao, ambienteLocal: this.config.ambienteLocal };
  }

  @Delete('sessao')
  @HttpCode(204)
  async sair(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    exigirMesmaOrigem(req);
    const token = lerCookie(req.headers.cookie, COOKIE_DA_SESSAO);
    if (token) await this.controlador.sair(token);
    res.setHeader('Set-Cookie', APAGAR_COOKIE);
  }

  /** Primeiro acesso (sem a atual) ou troca pela própria pessoa (com a atual). */
  @Put('sessao/senha')
  async trocarSenha(@Body() corpo: unknown, @Req() req: Request) {
    exigirMesmaOrigem(req);
    const token = lerCookie(req.headers.cookie, COOKIE_DA_SESSAO);
    if (!token) throw naoEntrou();
    const c = objeto(corpo);
    return this.controlador.trocarSenha(token, texto(c, 'nova'), textoOpcional(c, 'atual'));
  }

  // ---- PN-08 · Equipe (só o gestor) ----------------------------------------------

  @Get('painel/equipe')
  @Exige('equipe')
  equipe() {
    return this.controlador.equipe();
  }

  /** A senha temporária sai uma única vez, para o gestor passar à pessoa. */
  @Post('painel/equipe')
  @Exige('equipe')
  @Registra<{ pessoa: { nome: string; papel: string } }>(({ resposta }) => `adicionou ${resposta.pessoa.nome} à equipe, como ${nomeDoPapel(resposta.pessoa.papel)}`)
  adicionar(@Body() corpo: unknown) {
    const c = objeto(corpo);
    return this.controlador.adicionarPessoa(texto(c, 'nome'), texto(c, 'email'), umDe(c, 'papel', ['Gestor', 'Balcao'] as const));
  }

  @Post('painel/equipe/:id/senha')
  @Exige('equipe')
  @HttpCode(200)
  @Registra<{ nome: string }>(({ resposta }) => `gerou uma senha nova para ${resposta.nome}`)
  gerarSenha(@Param('id') id: string) {
    return this.controlador.gerarSenha(idDoCaminho(id, 'Pessoa'));
  }

  @Delete('painel/equipe/:id')
  @Exige('equipe')
  @HttpCode(204)
  @Registra<{ nome: string }>(({ resposta }) => `tirou ${resposta.nome} da equipe`)
  desativar(@Param('id') id: string) {
    return this.controlador.desativarPessoa(idDoCaminho(id, 'Pessoa'));
  }

  // ---- Tablets da cozinha ----------------------------------------------------------

  /** "Conectar tablet": o código de 6 dígitos vale 10 minutos. */
  @Post('painel/tablets/codigo')
  @Exige('equipe')
  @HttpCode(200)
  @Registra(() => 'gerou um código para conectar um tablet')
  gerarCodigo() {
    return this.controlador.gerarCodigoDeTablet();
  }

  @Get('painel/tablets')
  @Exige('equipe')
  tablets() {
    return this.controlador.tablets();
  }

  @Delete('painel/tablets/:id')
  @Exige('equipe')
  @HttpCode(204)
  @Registra<{ nome: string }>(({ resposta }) => `desconectou o tablet ${resposta.nome}`)
  desconectar(@Param('id') id: string) {
    return this.controlador.desconectarTablet(idDoCaminho(id, 'Tablet'));
  }

  /** KD-01, primeiro uso: o tablet digita o código e fica conectado à cozinha. */
  @Post('cozinha/conexao')
  @HttpCode(200)
  async conectar(@Body() corpo: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    exigirMesmaOrigem(req);
    const c = objeto(corpo);
    const entrada = await this.limite.proteger('loja', req, () => this.controlador.conectarTablet(texto(c, 'codigo'), textoOpcional(c, 'nome')));
    res.setHeader('Set-Cookie', cookieDaSessao(req, entrada.token, 'Tablet'));
    return entrada.sessao;
  }
}
