import { Module } from '@nestjs/common';
import { criarBanco } from '../../comum/infra/banco';
import { CONFIGURACAO, type Configuracao } from '../../comum/infra/configuracao';
import { RotasDoCardapio } from './api/rotas-do-cardapio';
import { ControladorDoCardapio } from './aplicacao/controlador-do-cardapio';
import { type BancoDoCardapio, RepositorioDeCardapios } from './infra/repositorio-de-cardapios';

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
  ],
  exports: [ControladorDoCardapio],
})
export class ModuloCardapio {}
