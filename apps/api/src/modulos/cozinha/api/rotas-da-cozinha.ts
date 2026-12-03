import { Body, Controller, Get, Inject, Param, Post, Put } from '@nestjs/common';
import { booleano, idDoCaminho, inteiro, objeto, texto, textoOpcional, umDe } from '../../../comum/api/entrada';
import { Exige } from '../../../comum/api/guarda-de-acesso';
import { NaoRegistra, Registra, doPedido, oPedido } from '../../../comum/api/registro-de-acoes';
import { ErroDeEntrada } from '../../../comum/infra/erros';
import { ControladorDaCozinha } from '../aplicacao/controlador-da-cozinha';
import type { AcaoEsperada } from '../dominio/comanda-de-producao';
import type { VisaoDaFila } from '../dominio/fila-de-producao';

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
  @NaoRegistra('cada toque da cozinha já fica com a hora na comanda, fase por fase')
  avancar(@Param('idPedido') idPedido: string, @Body() corpo: unknown) {
    const c = objeto(corpo ?? {});
    const idFase = textoOpcional(c, 'idFase');
    const esperada: AcaoEsperada | undefined = idFase ? { idFase, acao: umDe(c, 'acao', ['comecar', 'concluir'] as const) } : undefined;
    return this.controlador.avancar(idDoCaminho(idPedido), esperada);
  }

  /** PN-03, RF-71 (01/12/2026): o gestor ou o balcão muda a ordem do pedido na fila da cozinha. */
  @Post('comandas/:idPedido/posicao')
  @Exige('fila')
  @Registra<VisaoDaFila>(({ params, corpo, resposta }) => {
    const pedido = oPedido(resposta.naFila.find((c) => c.idPedido === params.idPedido)?.numero);
    const texto =
      corpo.para === 'primeiro'
        ? `passou ${pedido} para o primeiro da fila da cozinha`
        : `${corpo.para === 'subir' ? 'subiu' : 'desceu'} ${pedido} na fila da cozinha`;
    return { texto, ...(params.idPedido ? { alvo: doPedido(params.idPedido) } : {}) };
  })
  mover(@Param('idPedido') idPedido: string, @Body() corpo: unknown) {
    return this.controlador.mover(idDoCaminho(idPedido), umDe(objeto(corpo), 'para', ['primeiro', 'subir', 'descer'] as const));
  }

  /** Aba Testes do painel (só no ambiente local, como todo o painel sem login): esvazia as telas. */
  @Post('testes/esvaziar')
  @Exige('testes')
  @NaoRegistra('só no ambiente local (aba Testes)')
  esvaziar() {
    return this.controlador.esvaziarParaTeste();
  }

  /** Painel › Cozinha: as fases na ordem. */
  @Put('fases')
  @Exige('cozinha.configurar')
  @Registra<VisaoDaFila>(({ resposta }) => `mudou as fases da cozinha: ${resposta.fases.map((f) => f.nome).join(', ')}`)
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
