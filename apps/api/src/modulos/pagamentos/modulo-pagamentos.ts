import { Global, Module } from '@nestjs/common';
import { FACHADA_DE_PAGAMENTOS } from '../../comum/fachadas';
import { criarBanco } from '../../comum/infra/banco';
import { CONFIGURACAO, type Configuracao } from '../../comum/infra/configuracao';
import { ControladorDePagamentos } from './aplicacao/controlador-de-pagamentos';
import { GatewaySimulado } from './infra/gateway-pix';
import { type BancoDePagamentos, RepositorioDePagamentos } from './infra/repositorio-de-pagamentos';

/** Global: a Fachada fica disponível aos outros módulos pelo token, sem import entre módulos (R1). */
@Global()
@Module({
  providers: [
    {
      provide: RepositorioDePagamentos,
      useFactory: (config: Configuracao) =>
        new RepositorioDePagamentos(criarBanco<BancoDePagamentos>(config, 'mod_pagamentos')),
      inject: [CONFIGURACAO],
    },
    {
      provide: ControladorDePagamentos,
      useFactory: (repositorio: RepositorioDePagamentos) => new ControladorDePagamentos(repositorio, new GatewaySimulado()),
      inject: [RepositorioDePagamentos],
    },
    { provide: FACHADA_DE_PAGAMENTOS, useExisting: ControladorDePagamentos },
  ],
  exports: [FACHADA_DE_PAGAMENTOS],
})
export class ModuloPagamentos {}
