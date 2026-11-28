import { Controller, Get, Inject, Query } from '@nestjs/common';
import { Exige } from '../../../comum/api/guarda-de-acesso';
import { ErroDeEntrada } from '../../../comum/infra/erros';
import { ControladorDeRelatorios } from '../aplicacao/controlador-de-relatorios';

/** Rotas dos relatórios do painel (27/11/2026). */
@Controller('api/painel')
export class RotasDeRelatorios {
  constructor(@Inject(ControladorDeRelatorios) private readonly controlador: ControladorDeRelatorios) {}

  /** PN-10 · Fechamento do dia: `?dia=AAAA-MM-DD` (padrão: hoje, no fuso da loja). Só o gestor. */
  @Get('fechamento')
  @Exige('fechamento')
  fechamento(@Query('dia') dia?: string) {
    if (dia !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new ErroDeEntrada('dia', 'Informe o dia como AAAA-MM-DD.');
    return this.controlador.fechamentoDoDia(dia);
  }
}
