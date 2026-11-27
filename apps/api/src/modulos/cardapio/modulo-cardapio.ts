import { Global, Module } from '@nestjs/common';
import { FACHADA_DO_CARDAPIO } from '../../comum/fachadas';
import { criarBanco } from '../../comum/infra/banco';
import { CONFIGURACAO, type Configuracao } from '../../comum/infra/configuracao';
import { AssinanteDeEventosDoCardapio } from './api/assinante-de-eventos';
import { RotasDoCardapio } from './api/rotas-do-cardapio';
import { ControladorDoCardapio } from './aplicacao/controlador-do-cardapio';
import { type BancoDoCardapio, RepositorioDeCardapios } from './infra/repositorio-de-cardapios';

/** Global: a Fachada fica disponível aos outros módulos pelo token, sem import entre módulos (R1). */
@Global()
@Module({
  controllers: [RotasDoCardapio],
  providers: [
    {
      provide: RepositorioDeCardapios,
      useFactory: (config: Configuracao) =>
        new RepositorioDeCardapios(criarBanco<BancoDoCardapio>(config, 'mod_cardapio')),
      inject: [CONFIGURACAO],
    },
    {
      provide: ControladorDoCardapio,
      useFactory: (repositorio: RepositorioDeCardapios) => new ControladorDoCardapio(repositorio),
      inject: [RepositorioDeCardapios],
    },
    { provide: FACHADA_DO_CARDAPIO, useExisting: ControladorDoCardapio },
    AssinanteDeEventosDoCardapio,
  ],
  exports: [ControladorDoCardapio, FACHADA_DO_CARDAPIO],
})
export class ModuloCardapio {}
