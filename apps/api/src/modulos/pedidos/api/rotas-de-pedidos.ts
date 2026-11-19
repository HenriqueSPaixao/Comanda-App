import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import {
  idDoCaminho,
  inteiro,
  inteiroOpcional,
  listaDeTextos,
  objeto,
  texto,
  textoOpcional,
  umDe,
} from '../../../comum/api/entrada';
import type { DadosDoEndereco } from '../dominio/endereco-de-entrega';
import { ControladorDePedidos } from '../aplicacao/controlador-de-pedidos';

function lerEndereco(corpo: Record<string, unknown>): DadosDoEndereco | undefined {
  if (corpo.endereco === undefined || corpo.endereco === null) return undefined;
  const e = objeto(corpo.endereco);
  const complemento = textoOpcional(e, 'complemento');
  const referencia = textoOpcional(e, 'referencia');
  return {
    logradouro: texto(e, 'logradouro'),
    numero: texto(e, 'numero'),
    bairro: texto(e, 'bairro'),
    ...(complemento !== undefined ? { complemento } : {}),
    ...(referencia !== undefined ? { referencia } : {}),
  };
}

/**
 * Rotas HTTP do Pedidos (camada api): as telas LJ-01 a LJ-04 do cliente.
 * Sem login no Ciclo 1 (captura mínima): quem tem o id do pedido acompanha o pedido.
 */
@Controller('api')
export class RotasDePedidos {
  constructor(@Inject(ControladorDePedidos) private readonly controlador: ControladorDePedidos) {}

  /** LJ-01: aberta ou fechada; LJ-03: bairros, taxas e pedido mínimo. */
  @Get('loja/funcionamento')
  funcionamento() {
    return this.controlador.consultarLoja();
  }

  @Post('pedidos')
  iniciar() {
    return this.controlador.iniciarPedido();
  }

  @Get('pedidos/:id')
  consultar(@Param('id') id: string) {
    return this.controlador.consultarPedido(idDoCaminho(id));
  }

  /** LJ-02, botão G (CO-01). */
  @Post('pedidos/:id/itens')
  adicionarItem(@Param('id') id: string, @Body() corpo: unknown) {
    const c = objeto(corpo);
    const idSegundoSabor = textoOpcional(c, 'idSegundoSabor');
    const observacao = textoOpcional(c, 'observacao');
    return this.controlador.adicionarItem(idDoCaminho(id), {
      idItem: texto(c, 'idItem'),
      idsOpcoes: listaDeTextos(c, 'idsOpcoes'),
      quantidade: inteiro(c, 'quantidade'),
      ...(idSegundoSabor ? { idSegundoSabor } : {}),
      ...(observacao !== undefined ? { observacao } : {}),
    });
  }

  /** LJ-03, botão K. */
  @Delete('pedidos/:id/itens/:idLinha')
  removerItem(@Param('id') id: string, @Param('idLinha') idLinha: string) {
    return this.controlador.removerItem(idDoCaminho(id), idDoCaminho(idLinha, 'Item'));
  }

  /** LJ-03, campos A a E. */
  @Put('pedidos/:id/entrega')
  definirEntrega(@Param('id') id: string, @Body() corpo: unknown) {
    const c = objeto(corpo);
    const endereco = lerEndereco(c);
    return this.controlador.definirEntrega(
      idDoCaminho(id),
      umDe(c, 'tipo', ['Entrega', 'Retirada'] as const),
      { nome: texto(c, 'nome'), telefone: texto(c, 'telefone') },
      endereco,
    );
  }

  /** LJ-03, campos F e G. */
  @Put('pedidos/:id/pagamento')
  definirPagamento(@Param('id') id: string, @Body() corpo: unknown) {
    const c = objeto(corpo);
    return this.controlador.definirPagamento(
      idDoCaminho(id),
      umDe(c, 'forma', ['Pix', 'Dinheiro'] as const),
      inteiroOpcional(c, 'trocoParaCentavos'),
    );
  }

  /** LJ-03, botão I (CO-02). */
  @Post('pedidos/:id/confirmacao')
  @HttpCode(200)
  confirmar(@Param('id') id: string) {
    return this.controlador.confirmarPedido(idDoCaminho(id));
  }
}
