import { Body, Controller, Get, Inject, Param, Post, Put } from '@nestjs/common';
import { booleano, idDoCaminho, inteiro, objeto, texto, textoOpcional, umDe } from '../../../comum/api/entrada';
import { Exige } from '../../../comum/api/guarda-de-acesso';
import { ErroDeEntrada } from '../../../comum/infra/erros';
import { ControladorDaCozinha } from '../aplicacao/controlador-da-cozinha';
import type { AcaoEsperada } from '../dominio/comanda-de-producao';

/**
 * Rotas HTTP da Cozinha: as telas de estação (KD-01) e a fila do painel. Rodada 6: com a
 * sessão do tablet conectado (papel Cozinha) ou de uma pessoa da equipe.
 */
@Controller('api/cozinha')
export class RotasDaCozinha {
  constructor(@Inject(ControladorDaCozinha) private readonly controlador: ControladorDaCozinha) {}

  @Get('fila')
  @Exige('cozinha.operar')
  fila() {
    return this.controlador.consultarFila();
  }

  /** KD-01, botão D. O corpo diz o que o tablet mostrava (fase e ação), para a fila única. */
  @Post('comandas/:idPedido/avanco')
  @Exige('cozinha.operar')
  avancar(@Param('idPedido') idPedido: string, @Body() corpo: unknown) {
    const c = objeto(corpo ?? {});
    const idFase = textoOpcional(c, 'idFase');
    const esperada: AcaoEsperada | undefined = idFase ? { idFase, acao: umDe(c, 'acao', ['comecar', 'concluir'] as const) } : undefined;
    return this.controlador.avancar(idDoCaminho(idPedido), esperada);
  }

  /** Aba Testes do painel (só no ambiente local, como todo o painel sem login): esvazia as telas. */
  @Post('testes/esvaziar')
  @Exige('testes')
  esvaziar() {
    return this.controlador.esvaziarParaTeste();
  }

  /** Painel › Cozinha: as fases na ordem. */
  @Put('fases')
  @Exige('cozinha.configurar')
  configurarFases(@Body() corpo: unknown) {
    const lista = objeto(corpo).fases;
    if (!Array.isArray(lista)) throw new ErroDeEntrada('fases', 'O campo fases deve ser uma lista.');
    return this.controlador.configurarFases(
      lista.map((valor) => {
        const f = objeto(valor);
        const id = textoOpcional(f, 'id');
        return {
          nome: texto(f, 'nome'),
          tempoPrevistoMin: inteiro(f, 'tempoPrevistoMin'),
          enviaAoEntregador: booleano(f, 'enviaAoEntregador'),
          ...(id ? { id } : {}),
        };
      }),
    );
  }
}
