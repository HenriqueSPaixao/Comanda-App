import { Controller, Get, Inject, Query } from '@nestjs/common';
import { Exige } from '../../../comum/api/guarda-de-acesso';
import { ErroDeEntrada } from '../../../comum/infra/erros';
import { ControladorDoRegistro } from '../aplicacao/controlador-do-registro';

/** PN-11 · Registro do dia (RF-74, 01/12/2026). Só o gestor, como a tela Equipe. */
@Controller('api/painel')
export class RotasDoRegistro {
  constructor(@Inject(ControladorDoRegistro) private readonly controlador: ControladorDoRegistro) {}

  /** `?dia=AAAA-MM-DD` (padrão: hoje, no fuso da loja). */
  @Get('registro')
  @Exige('equipe')
  doDia(@Query('dia') dia?: string) {
    if (dia !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new ErroDeEntrada('dia', 'Informe o dia como AAAA-MM-DD.');
    return this.controlador.doDia(dia);
  }
}
