import { Global, Module } from '@nestjs/common';
import { FACHADA_DE_PAGAMENTOS } from '../../comum/fachadas';
import { criarBanco } from '../../comum/infra/banco';
import { CONFIGURACAO, type Configuracao } from '../../comum/infra/configuracao';
import { AssinanteDeEventosDePagamentos } from './api/assinante-de-eventos';
import { ConferenciaDosPix } from './api/conferencia-dos-pix';
import { RotasDePagamentos } from './api/rotas-de-pagamentos';
import { ControladorDePagamentos } from './aplicacao/controlador-de-pagamentos';
import { GatewayMercadoPago } from './infra/gateway-mercado-pago';
import { type AdaptadorDoGateway, GatewaySimulado } from './infra/gateway-pix';
import { type BancoDePagamentos, RepositorioDePagamentos } from './infra/repositorio-de-pagamentos';

function criarGateway(config: Configuracao): AdaptadorDoGateway {
  const pix = config.pix;
  if (pix.gateway === 'simulado') return new GatewaySimulado();
  return new GatewayMercadoPago({
    tokenDeAcesso: pix.tokenDeAcesso,
    segredoDoWebhook: pix.segredoDoWebhook,
    emailDoPagador: pix.emailDoPagador,
    ...(pix.nomeDoPagador ? { nomeDoPagador: pix.nomeDoPagador } : {}),
  });
}

/** Global: a Fachada fica disponível aos outros módulos pelo token, sem import entre módulos (R1). */
@Global()
@Module({
  controllers: [RotasDePagamentos],
  providers: [
    {
      provide: RepositorioDePagamentos,
      useFactory: (config: Configuracao) =>
        new RepositorioDePagamentos(criarBanco<BancoDePagamentos>(config, 'mod_pagamentos')),
      inject: [CONFIGURACAO],
    },
    {
      provide: ControladorDePagamentos,
      useFactory: (repositorio: RepositorioDePagamentos, config: Configuracao) =>
        new ControladorDePagamentos(repositorio, criarGateway(config)),
      inject: [RepositorioDePagamentos, CONFIGURACAO],
    },
    { provide: FACHADA_DE_PAGAMENTOS, useExisting: ControladorDePagamentos },
    AssinanteDeEventosDePagamentos,
    // Rede de segurança do webhook (26/11/2026); o main.ts liga o laço.
    ConferenciaDosPix,
  ],
  exports: [FACHADA_DE_PAGAMENTOS],
})
export class ModuloPagamentos {}
