import { Body, Controller, HttpCode, Inject, Param, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { idDoCaminho, inteiroOpcional, objeto } from '../../../comum/api/entrada';
import { ControladorDePagamentos, type ResultadoDoWebhook } from '../aplicacao/controlador-de-pagamentos';

function cabecalho(req: Request, nome: string): string | undefined {
  const valor = req.headers[nome];
  return Array.isArray(valor) ? valor[0] : valor;
}

/** Rotas HTTP do Pagamentos (camada api). */
@Controller('api')
export class RotasDePagamentos {
  constructor(@Inject(ControladorDePagamentos) private readonly controlador: ControladorDePagamentos) {}

  /**
   * Webhook do Pix (UC04, DC-17). A URL cadastrada no gateway leva o id do restaurante,
   * que o resolvedor de tenant põe no contexto. O gateway espera 200 ou 201; outra
   * resposta faz ele tentar de novo mais tarde.
   */
  @Post('webhooks/pix/:idTenant')
  async webhook(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<{ resultado: ResultadoDoWebhook }> {
    const consulta = Object.fromEntries(new URL(req.originalUrl, 'http://webhook').searchParams);
    const resultado = await this.controlador.confirmarPagamento({
      consulta,
      cabecalhos: { 'x-signature': cabecalho(req, 'x-signature'), 'x-request-id': cabecalho(req, 'x-request-id') },
      corpo: req.body as unknown,
    });
    res.status(resultado === 'AssinaturaInvalida' ? 401 : 200);
    return { resultado };
  }

  /**
   * LJ-04 no ambiente local: "Simular pagamento" (só com o gateway simulado). O teste do Pix
   * divergente manda outro valor em `valorCentavos`.
   */
  @Post('pagamentos/:id/pix-simulado')
  @HttpCode(204)
  async simular(@Param('id') id: string, @Body() corpo: unknown): Promise<void> {
    const valor = corpo === undefined || corpo === null ? undefined : inteiroOpcional(objeto(corpo), 'valorCentavos');
    await this.controlador.simularPagamentoPix(idDoCaminho(id, 'Pagamento'), valor);
  }

  /** Ambiente local: vence o Pix na hora, sem esperar os 30 min (testes do Pix expirado). */
  @Post('pagamentos/:id/pix-simulado/expiracao')
  @HttpCode(204)
  async simularExpiracao(@Param('id') id: string): Promise<void> {
    await this.controlador.simularExpiracaoPix(idDoCaminho(id, 'Pagamento'));
  }
}
