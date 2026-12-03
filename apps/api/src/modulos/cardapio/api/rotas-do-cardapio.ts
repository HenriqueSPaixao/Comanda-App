import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import {
  booleano,
  booleanoOpcional,
  inteiro,
  inteiroOpcional,
  listaDeInteiros,
  listaDeTextos,
  objeto,
  texto,
  textoOpcional,
  umDe,
} from '../../../comum/api/entrada';
import { Exige } from '../../../comum/api/guarda-de-acesso';
import { NaoRegistra, Registra, emReais } from '../../../comum/api/registro-de-acoes';
import { tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { ErroDeEntrada } from '../../../comum/infra/erros';
import { ARMAZEM_DE_FOTOS, type ArmazemDeFotos } from '../infra/fotos-em-pasta';
import { ControladorDoCardapio, type EntradaDoItem } from '../aplicacao/controlador-do-cardapio';
import type { DadosDoCombo } from '../dominio/combo';
import type { DadosDaPromocao, Vigencia } from '../dominio/promocao';

const TIPOS_DE_PROMOCAO = ['Preco', 'SegundaPizza', 'EntregaGratis'] as const;
const FORMAS_DO_DESCONTO = ['PrecoFixo', 'Percentual', 'ValorFixo'] as const;

/** Vigência da promoção ou do combo (dias 0 = domingo). */
function lerVigencia(corpo: Record<string, unknown>): Vigencia {
  const v = objeto(corpo.vigencia ?? {});
  const vigencia: Vigencia = { dias: listaDeInteiros(v, 'dias') };
  for (const campo of ['inicio', 'fim', 'das', 'ate'] as const) {
    const valor = textoOpcional(v, campo);
    if (valor) vigencia[campo] = valor;
  }
  return vigencia;
}

/** Lista de objetos do corpo: cada um passa por `ler`. */
function listaDe<T>(corpo: Record<string, unknown>, campo: string, ler: (o: Record<string, unknown>) => T): T[] {
  const valor = corpo[campo] ?? [];
  if (!Array.isArray(valor)) throw new ErroDeEntrada(campo, `O campo ${campo} deve ser uma lista.`);
  return valor.map((v) => ler(objeto(v)));
}

/** Combo como chega da tela PN-02 (dinheiro em centavos). */
function lerCombo(corpo: Record<string, unknown>): DadosDoCombo {
  const descricao = textoOpcional(corpo, 'descricao');
  const foto = textoOpcional(corpo, 'foto');
  return {
    nome: texto(corpo, 'nome'),
    precoCentavos: inteiro(corpo, 'precoCentavos'),
    vigencia: lerVigencia(corpo),
    ativo: booleanoOpcional(corpo, 'ativo') ?? true,
    ...(descricao !== undefined ? { descricao } : {}),
    ...(foto !== undefined ? { foto } : {}),
    grupos: listaDe(corpo, 'grupos', (g) => {
      const id = textoOpcional(g, 'id');
      const tamanho = textoOpcional(g, 'tamanho');
      return {
        nome: texto(g, 'nome'),
        quantidade: inteiro(g, 'quantidade'),
        idsCategorias: listaDeTextos(g, 'idsCategorias'),
        idsItens: listaDeTextos(g, 'idsItens'),
        acrescimos: listaDe(g, 'acrescimos', (a) => ({ idItem: texto(a, 'idItem'), centavos: inteiro(a, 'centavos') })),
        ...(id ? { id } : {}),
        ...(tamanho ? { tamanho } : {}),
      };
    }),
  };
}

/** Promoção como chega da tela PN-02 (dinheiro em centavos, dias 0 = domingo). */
function lerPromocao(corpo: Record<string, unknown>): DadosDaPromocao {
  const vigencia = lerVigencia(corpo);
  const dados: DadosDaPromocao = {
    nome: texto(corpo, 'nome'),
    tipo: umDe(corpo, 'tipo', TIPOS_DE_PROMOCAO),
    idsCategorias: listaDeTextos(corpo, 'idsCategorias'),
    idsItens: listaDeTextos(corpo, 'idsItens'),
    idsCombos: listaDeTextos(corpo, 'idsCombos'),
    vigencia,
    acumula: booleanoOpcional(corpo, 'acumula') ?? false,
    ativa: booleanoOpcional(corpo, 'ativa') ?? true,
  };
  if (corpo.forma !== undefined && corpo.forma !== null) dados.forma = umDe(corpo, 'forma', FORMAS_DO_DESCONTO);
  const valor = inteiroOpcional(corpo, 'valor');
  if (valor !== undefined) dados.valor = valor;
  const aPartirDe = inteiroOpcional(corpo, 'aPartirDeCentavos');
  if (aPartirDe !== undefined) dados.aPartirDeCentavos = aPartirDe;
  const tamanho = textoOpcional(corpo, 'tamanho');
  if (tamanho) dados.tamanho = tamanho;
  return dados;
}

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
  constructor(
    @Inject(ControladorDoCardapio) private readonly controlador: ControladorDoCardapio,
    @Inject(ARMAZEM_DE_FOTOS) private readonly fotos: ArmazemDeFotos,
  ) {}

  /**
   * PN-02, botão E: a foto do item, já reduzida pelo navegador, chega como o próprio arquivo
   * (corpo em image/jpeg, image/png ou image/webp). Devolve o caminho, que vai no item ao salvar.
   */
  @Post('fotos')
  @Exige('cardapio')
  @NaoRegistra('a foto entra no registro quando o item é salvo')
  async enviarFoto(@Req() req: Request): Promise<{ foto: string }> {
    const corpo: unknown = req.body;
    if (!Buffer.isBuffer(corpo) || corpo.length === 0) throw new ErroDeEntrada('foto', 'Envie a foto como arquivo de imagem (JPEG, PNG ou WebP).');
    return { foto: await this.fotos.guardar(tenantAtual().idTenant, corpo) };
  }

  /** LJ-01 e PN-01. */
  @Get()
  consultar() {
    return this.controlador.consultarCardapio();
  }

  @Get('opcoes')
  @Exige('cardapio')
  opcoes() {
    return this.controlador.consultarOpcoes();
  }

  /** PN-01, botão F. */
  @Post('categorias')
  @Exige('cardapio')
  @Registra(({ corpo }) => `criou a categoria ${String(corpo.nome)}`)
  criarCategoria(@Body() corpo: unknown) {
    const c = objeto(corpo);
    return this.controlador.salvarCategoria(undefined, texto(c, 'nome'), inteiro(c, 'ordemExibicao'));
  }

  @Put('categorias/:id')
  @Exige('cardapio')
  @Registra(({ corpo }) => `mudou a categoria ${String(corpo.nome)}`)
  editarCategoria(@Param('id') id: string, @Body() corpo: unknown) {
    const c = objeto(corpo);
    return this.controlador.salvarCategoria(id, texto(c, 'nome'), inteiro(c, 'ordemExibicao'));
  }

  /** PN-02, botão H (item novo). */
  @Post('categorias/:idCategoria/itens')
  @Exige('cardapio')
  @Registra(({ corpo }) => `criou o item ${itemNoRegistro(corpo)}`)
  criarItem(@Param('idCategoria') idCategoria: string, @Body() corpo: unknown) {
    return this.controlador.salvarItem(idCategoria, undefined, lerItem(objeto(corpo)));
  }

  @Put('categorias/:idCategoria/itens/:id')
  @Exige('cardapio')
  @Registra(({ corpo }) => `mudou o item ${itemNoRegistro(corpo)}`)
  editarItem(@Param('idCategoria') idCategoria: string, @Param('id') id: string, @Body() corpo: unknown) {
    return this.controlador.salvarItem(idCategoria, id, lerItem(objeto(corpo)));
  }

  /** PN-01, etiquetas da loja (RF-83). */
  @Post('etiquetas')
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `criou a etiqueta ${resposta.nome}`)
  criarEtiqueta(@Body() corpo: unknown) {
    return this.controlador.cadastrarEtiqueta(texto(objeto(corpo), 'nome'));
  }

  @Put('etiquetas/:id')
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `renomeou uma etiqueta para ${resposta.nome}`)
  renomearEtiqueta(@Param('id') id: string, @Body() corpo: unknown) {
    return this.controlador.renomearEtiqueta(id, texto(objeto(corpo), 'nome'));
  }

  @Delete('etiquetas/:id')
  @HttpCode(204)
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `removeu a etiqueta ${resposta.nome}`)
  removerEtiqueta(@Param('id') id: string) {
    return this.controlador.removerEtiqueta(id);
  }

  /** PN-01: marca no item exatamente as etiquetas enviadas (lista vazia tira todas). */
  @Put('itens/:id/etiquetas')
  @HttpCode(204)
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `mudou as etiquetas de ${resposta.nome}`)
  marcarEtiquetas(@Param('id') id: string, @Body() corpo: unknown) {
    return this.controlador.marcarEtiquetas(id, listaDeTextos(objeto(corpo), 'idsEtiquetas'));
  }

  /** PN-02, promoções da loja (RF-82). */
  @Get('promocoes')
  @Exige('cardapio')
  promocoes() {
    return this.controlador.listarPromocoes();
  }

  @Post('promocoes')
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `criou a promoção ${resposta.nome}`)
  criarPromocao(@Body() corpo: unknown) {
    return this.controlador.cadastrarPromocao(lerPromocao(objeto(corpo)));
  }

  @Put('promocoes/:id')
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `mudou a promoção ${resposta.nome}`)
  editarPromocao(@Param('id') id: string, @Body() corpo: unknown) {
    return this.controlador.alterarPromocao(id, lerPromocao(objeto(corpo)));
  }

  @Delete('promocoes/:id')
  @HttpCode(204)
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `apagou a promoção ${resposta.nome}`)
  removerPromocao(@Param('id') id: string) {
    return this.controlador.removerPromocao(id);
  }

  /** PN-02, combos da loja (RF-81). */
  @Get('combos')
  @Exige('cardapio')
  combos() {
    return this.controlador.listarCombos();
  }

  @Post('combos')
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `criou o combo ${resposta.nome}`)
  criarCombo(@Body() corpo: unknown) {
    return this.controlador.cadastrarCombo(lerCombo(objeto(corpo)));
  }

  @Put('combos/:id')
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `mudou o combo ${resposta.nome}`)
  editarCombo(@Param('id') id: string, @Body() corpo: unknown) {
    return this.controlador.alterarCombo(id, lerCombo(objeto(corpo)));
  }

  @Delete('combos/:id')
  @HttpCode(204)
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `apagou o combo ${resposta.nome}`)
  removerCombo(@Param('id') id: string) {
    return this.controlador.removerCombo(id);
  }

  /** PN-01, "Fora do cardápio" (02/12/2026): o que saiu, para pôr de volta. */
  @Get('fora')
  @Exige('cardapio')
  foraDoCardapio() {
    return this.controlador.consultarForaDoCardapio();
  }

  /** PN-02, "Tirar do cardápio": sai da loja sem ser apagado; os pedidos feitos não mudam. */
  @Put('itens/:id/fora')
  @HttpCode(204)
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `tirou ${resposta.nome} do cardápio`)
  tirarItem(@Param('id') id: string) {
    return this.controlador.tirarItem(id);
  }

  @Delete('itens/:id/fora')
  @HttpCode(204)
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `pôs ${resposta.nome} de volta no cardápio`)
  voltarComItem(@Param('id') id: string) {
    return this.controlador.voltarComItem(id);
  }

  /** PN-01, "Tirar a categoria do cardápio": sai com os itens dela. */
  @Put('categorias/:id/fora')
  @HttpCode(204)
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `tirou a categoria ${resposta.nome} do cardápio`)
  tirarCategoria(@Param('id') id: string) {
    return this.controlador.tirarCategoria(id);
  }

  @Delete('categorias/:id/fora')
  @HttpCode(204)
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `pôs a categoria ${resposta.nome} de volta no cardápio`)
  voltarComCategoria(@Param('id') id: string) {
    return this.controlador.voltarComCategoria(id);
  }

  /** PN-01, chave C ligada (CO-04). */
  @Put('itens/:id/esgotado')
  @HttpCode(204)
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `marcou ${resposta.nome} como esgotado`)
  marcarEsgotado(@Param('id') id: string) {
    return this.controlador.marcarEsgotado(id);
  }

  /** PN-01, chave C desligada. */
  @Delete('itens/:id/esgotado')
  @HttpCode(204)
  @Exige('cardapio')
  @Registra<{ nome: string }>(({ resposta }) => `marcou ${resposta.nome} como disponível de novo`)
  marcarDisponivel(@Param('id') id: string) {
    return this.controlador.marcarDisponivel(id);
  }
}

/** RF-74: "Calabresa (R$ 45,00)" na frase do registro. */
function itemNoRegistro(corpo: Record<string, unknown>): string {
  return `${String(corpo.nome)}${typeof corpo.precoCentavos === 'number' ? ` (${emReais(corpo.precoCentavos)})` : ''}`;
}
