import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { idDoCaminho, inteiro, listaDeTextos, objeto, texto, textoOpcional } from '../../../comum/api/entrada';
import { Exige } from '../../../comum/api/guarda-de-acesso';
import { Registra, osPedidos } from '../../../comum/api/registro-de-acoes';
import { NaoEncontrado } from '../../../comum/infra/erros';
import { ControladorDeEntregas, type EnvioAoEntregador, type EscolhaDoEntregador, type VisaoDoEntregador } from '../aplicacao/controlador-de-entregas';

/** O token do link (base64url de 32 bytes). Outro formato nem chega ao banco. */
function tokenDoCaminho(valor: string): string {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(valor)) {
    throw new NaoEncontrado('ENTREGA_NAO_ENCONTRADA', 'Entrega não encontrada. Confira o link que chegou no WhatsApp.');
  }
  return valor;
}

function lerEntregador(corpo: Record<string, unknown>): EscolhaDoEntregador {
  const e = objeto(corpo.entregador);
  const id = textoOpcional(e, 'id');
  return id ? { id: idDoCaminho(id, 'Entregador') } : { nome: texto(e, 'nome'), telefone: texto(e, 'telefone') };
}

/**
 * Endereço da loja como o navegador a vê (https://dominio), para os links da mensagem.
 * O Caddy repassa o Host e o protocolo; o restaurante já foi resolvido pelo mesmo Host.
 */
function origemDa(req: Request): string {
  const protocolo = String(req.headers['x-forwarded-proto'] ?? req.protocol ?? 'https').split(',')[0]?.trim() || 'https';
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').split(',')[0]?.trim();
  return `${protocolo}://${host}`;
}

/**
 * Rotas HTTP de Entregas (UC17). As do entregador (EN-01) não têm login: o link único é a
 * credencial e expira quando a entrega fecha (RF-76). As do envio são do painel.
 */
@Controller('api')
export class RotasDeEntregas {
  constructor(@Inject(ControladorDeEntregas) private readonly controlador: ControladorDeEntregas) {}

  /** EN-01 · A a E. */
  @Get('entregas/:token')
  abrir(@Param('token') token: string) {
    return this.controlador.abrirEntrega(tokenDoCaminho(token));
  }

  /** EN-01 · F: "Saí para entrega". */
  @Post('entregas/:token/saida')
  @HttpCode(200)
  sair(@Param('token') token: string) {
    return this.controlador.iniciarEntrega(tokenDoCaminho(token));
  }

  /** EN-01 · J: "Entreguei", com o valor recebido e o troco. */
  @Post('entregas/:token/baixa')
  @HttpCode(200)
  darBaixa(@Param('token') token: string, @Body() corpo: unknown) {
    const c = objeto(corpo);
    return this.controlador.registrarBaixa(tokenDoCaminho(token), {
      valorRecebidoCentavos: inteiro(c, 'valorRecebidoCentavos'),
      trocoCentavos: inteiro(c, 'trocoCentavos'),
    });
  }

  /** EN-01 · M: "Não consegui entregar", com o motivo. */
  @Post('entregas/:token/insucesso')
  @HttpCode(200)
  naoEntregue(@Param('token') token: string, @Body() corpo: unknown) {
    return this.controlador.registrarInsucesso(tokenDoCaminho(token), texto(objeto(corpo), 'motivo'));
  }

  /** PN-04 · D: envia os pedidos escolhidos ao entregador; devolve o link do WhatsApp. */
  @Post('painel/entregas')
  @Exige('entregas')
  @Registra<EnvioAoEntregador>(({ resposta }) => `enviou ${osPedidos(resposta.entregas.map((e) => e.numero))} com ${resposta.entregador.nome}`)
  enviar(@Body() corpo: unknown, @Req() req: Request) {
    const c = objeto(corpo);
    return this.controlador.enviarEntregas({ idsPedidos: listaDeTextos(c, 'idsPedidos'), entregador: lerEntregador(c) }, origemDa(req));
  }

  /** PN-03: quem levou cada pedido e como terminou. */
  @Get('painel/entregas')
  @Exige('entregas')
  doPainel() {
    return this.controlador.entregasDoPainel();
  }

  @Get('painel/entregadores')
  @Exige('entregas')
  entregadores() {
    return this.controlador.listarEntregadores();
  }

  @Put('painel/entregadores/:id')
  @Exige('entregas')
  @Registra<VisaoDoEntregador>(({ resposta }) => `mudou o entregador ${resposta.nome}`)
  atualizarEntregador(@Param('id') id: string, @Body() corpo: unknown) {
    const c = objeto(corpo);
    return this.controlador.atualizarEntregador(idDoCaminho(id, 'Entregador'), texto(c, 'nome'), texto(c, 'telefone'));
  }

  /** Tira dos botões do envio; o histórico das entregas continua. */
  @Delete('painel/entregadores/:id')
  @Exige('entregas')
  @HttpCode(204)
  @Registra<{ nome: string }>(({ resposta }) => `tirou ${resposta.nome} da lista de entregadores`)
  tirarDaLista(@Param('id') id: string) {
    return this.controlador.tirarEntregadorDaLista(idDoCaminho(id, 'Entregador'));
  }
}
