import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put, UseGuards } from '@nestjs/common';
import {
  booleano,
  inteiro,
  inteiroOpcional,
  listaDeTextos,
  objeto,
  texto,
  textoOpcional,
} from '../../../comum/api/entrada';
import { GuardaDoPainel } from '../../../comum/api/guarda-do-painel';
import { ControladorDoCardapio, type EntradaDoItem } from '../aplicacao/controlador-do-cardapio';

function lerItem(corpo: Record<string, unknown>): EntradaDoItem {
  const descricao = textoOpcional(corpo, 'descricao');
  const foto = textoOpcional(corpo, 'foto');
  const precoCentavos = inteiroOpcional(corpo, 'precoCentavos');
  return {
    nome: texto(corpo, 'nome'),
    admiteMeioAMeio: booleano(corpo, 'admiteMeioAMeio'),
    idsOpcoes: listaDeTextos(corpo, 'idsOpcoes'),
    ...(descricao !== undefined ? { descricao } : {}),
    ...(foto !== undefined ? { foto } : {}),
    ...(precoCentavos !== undefined ? { precoCentavos } : {}),
  };
}

/** Rotas HTTP do Cardápio (camada api). A leitura é pública; as mudanças são do painel. */
@Controller('api/cardapio')
export class RotasDoCardapio {
  constructor(@Inject(ControladorDoCardapio) private readonly controlador: ControladorDoCardapio) {}

  /** LJ-01 e PN-01. */
  @Get()
  consultar() {
    return this.controlador.consultarCardapio();
  }

  @Get('opcoes')
  @UseGuards(GuardaDoPainel)
  opcoes() {
    return this.controlador.consultarOpcoes();
  }

  /** PN-01, botão F. */
  @Post('categorias')
  @UseGuards(GuardaDoPainel)
  criarCategoria(@Body() corpo: unknown) {
    const c = objeto(corpo);
    return this.controlador.salvarCategoria(undefined, texto(c, 'nome'), inteiro(c, 'ordemExibicao'));
  }

  @Put('categorias/:id')
  @UseGuards(GuardaDoPainel)
  editarCategoria(@Param('id') id: string, @Body() corpo: unknown) {
    const c = objeto(corpo);
    return this.controlador.salvarCategoria(id, texto(c, 'nome'), inteiro(c, 'ordemExibicao'));
  }

  /** PN-02, botão H (item novo). */
  @Post('categorias/:idCategoria/itens')
  @UseGuards(GuardaDoPainel)
  criarItem(@Param('idCategoria') idCategoria: string, @Body() corpo: unknown) {
    return this.controlador.salvarItem(idCategoria, undefined, lerItem(objeto(corpo)));
  }

  @Put('categorias/:idCategoria/itens/:id')
  @UseGuards(GuardaDoPainel)
  editarItem(@Param('idCategoria') idCategoria: string, @Param('id') id: string, @Body() corpo: unknown) {
    return this.controlador.salvarItem(idCategoria, id, lerItem(objeto(corpo)));
  }

  /** PN-01, chave C ligada (CO-04). */
  @Put('itens/:id/esgotado')
  @HttpCode(204)
  @UseGuards(GuardaDoPainel)
  async marcarEsgotado(@Param('id') id: string): Promise<void> {
    await this.controlador.marcarEsgotado(id);
  }

  /** PN-01, chave C desligada. */
  @Delete('itens/:id/esgotado')
  @HttpCode(204)
  @UseGuards(GuardaDoPainel)
  async marcarDisponivel(@Param('id') id: string): Promise<void> {
    await this.controlador.marcarDisponivel(id);
  }
}
