import { Body, Controller, Delete, Get, Inject, Param, Post, Put } from '@nestjs/common';
import { booleano, idDoCaminho, inteiro, objeto, texto, textoOpcional } from '../../../comum/api/entrada';
import { Exige } from '../../../comum/api/guarda-de-acesso';
import { Registra, emReais, horaNaLoja } from '../../../comum/api/registro-de-acoes';
import { ErroDeEntrada } from '../../../comum/infra/erros';
import { type ConfiguracoesDaLoja, ControladorDaLoja, type PedidoDePausa } from '../aplicacao/controlador-da-loja';
import { DIAS_DA_SEMANA, type DiaComTurnos, type DiaDaSemana } from '../dominio/horario-de-funcionamento';

/** { dias: [{ dia: 'ter', turnos: [{ abre: '18:00', fecha: '23:30' }] }] }: só a forma; a regra é do domínio. */
function lerDias(corpo: Record<string, unknown>): DiaComTurnos[] {
  if (!Array.isArray(corpo.dias)) throw new ErroDeEntrada('dias', 'O campo dias deve ser uma lista.');
  return corpo.dias.map((valor) => {
    const d = objeto(valor);
    const dia = texto(d, 'dia');
    if (!DIAS_DA_SEMANA.includes(dia as DiaDaSemana)) throw new ErroDeEntrada('dia', `Dia inválido: ${dia}.`);
    if (!Array.isArray(d.turnos)) throw new ErroDeEntrada('turnos', 'O campo turnos deve ser uma lista.');
    return {
      dia: dia as DiaDaSemana,
      turnos: d.turnos.map((t) => {
        const turno = objeto(t);
        return { abre: texto(turno, 'abre'), fecha: texto(turno, 'fecha') };
      }),
    };
  });
}

function lerBairro(corpo: unknown): { nome: string; taxaCentavos: number; tempoMin: number } {
  const b = objeto(corpo);
  return { nome: texto(b, 'nome'), taxaCentavos: inteiro(b, 'taxaCentavos'), tempoMin: inteiro(b, 'tempoMin') };
}

function lerPausa(corpo: unknown): PedidoDePausa {
  const p = objeto(corpo);
  if (p.ateOProximoTurno === true) return { ateOProximoTurno: true };
  return { minutos: inteiro(p, 'minutos') };
}

/** PN-09, Configurar a Loja (UC10): só o gestor configura; o balcão também pausa e reabre. */
@Controller('api/painel/loja')
export class RotasDaLoja {
  constructor(@Inject(ControladorDaLoja) private readonly controlador: ControladorDaLoja) {}

  @Get()
  @Exige('loja.pausar')
  configuracoes() {
    return this.controlador.configuracoes();
  }

  @Put('horario')
  @Exige('loja')
  @Registra(() => 'mudou o horário da loja')
  definirHorario(@Body() corpo: unknown) {
    return this.controlador.definirHorario(lerDias(objeto(corpo)));
  }

  @Put('regras')
  @Exige('loja')
  @Registra<ConfiguracoesDaLoja>(({ resposta: r }) => `mudou o pedido mínimo para ${emReais(r.pedidoMinimoCentavos)} e o preparo para ${r.tempoPreparoMin} min`)
  definirRegras(@Body() corpo: unknown) {
    const r = objeto(corpo);
    return this.controlador.definirRegras(inteiro(r, 'pedidoMinimoCentavos'), inteiro(r, 'tempoPreparoMin'));
  }

  /** Telefone da loja para o cliente (27/11/2026). Vazio tira. */
  @Put('telefone')
  @Exige('loja')
  @Registra<ConfiguracoesDaLoja>(({ resposta }) => (resposta.telefone ? 'mudou o telefone da loja' : 'tirou o telefone da loja'))
  definirTelefone(@Body() corpo: unknown) {
    return this.controlador.definirTelefone(textoOpcional(objeto(corpo), 'telefone') ?? '');
  }

  @Post('bairros')
  @Exige('loja')
  @Registra(({ corpo }) => `passou a atender o bairro ${bairroNoRegistro(corpo)}`)
  cadastrarBairro(@Body() corpo: unknown) {
    const b = lerBairro(corpo);
    return this.controlador.cadastrarBairro(b.nome, b.taxaCentavos, b.tempoMin);
  }

  @Put('bairros/:id')
  @Exige('loja')
  @Registra(({ corpo }) => `mudou o bairro ${bairroNoRegistro(corpo)}`)
  alterarBairro(@Param('id') id: string, @Body() corpo: unknown) {
    return this.controlador.alterarBairro(idDoCaminho(id, 'Bairro'), lerBairro(corpo));
  }

  @Put('bairros/:id/atendimento')
  @Exige('loja')
  @Registra<ConfiguracoesDaLoja>(({ params, corpo, resposta }) => {
    const nome = resposta.bairros.find((b) => b.id === params.id)?.nome ?? '';
    return `${corpo.ativo === true ? 'voltou a atender' : 'parou de atender'} o bairro ${nome}`;
  })
  definirAtendimento(@Param('id') id: string, @Body() corpo: unknown) {
    return this.controlador.definirAtendimento(idDoCaminho(id, 'Bairro'), booleano(objeto(corpo), 'ativo'));
  }

  @Post('pausa')
  @Exige('loja.pausar')
  @Registra<ConfiguracoesDaLoja>(({ corpo, resposta }) =>
    corpo.ateOProximoTurno === true
      ? 'pausou os pedidos até o próximo turno'
      : `pausou os pedidos por ${String(corpo.minutos)} min${resposta.pausadaAte ? `, até ${horaNaLoja(resposta.pausadaAte)}` : ''}`,
  )
  pausar(@Body() corpo: unknown) {
    return this.controlador.pausar(lerPausa(corpo));
  }

  @Delete('pausa')
  @Exige('loja.pausar')
  @Registra(() => 'reabriu os pedidos')
  retomar() {
    return this.controlador.retomar();
  }
}

/** RF-74: "Centro (taxa R$ 6,00, 15 min)" na frase do registro. */
function bairroNoRegistro(corpo: Record<string, unknown>): string {
  return `${String(corpo.nome)} (taxa ${emReais(Number(corpo.taxaCentavos))}, ${String(corpo.tempoMin)} min)`;
}
