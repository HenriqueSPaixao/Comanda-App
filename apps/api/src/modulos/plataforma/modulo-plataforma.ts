import { Module } from '@nestjs/common';
import { criarBanco } from '../../comum/infra/banco';
import { CONFIGURACAO, type Configuracao } from '../../comum/infra/configuracao';
import { RotasDaPlataforma } from './api/rotas-da-plataforma';
import { type BancoDaPlataforma, RepositorioDeTenants } from './infra/repositorio-de-tenants';

@Module({
  controllers: [RotasDaPlataforma],
  providers: [
    {
      provide: RepositorioDeTenants,
      useFactory: (config: Configuracao) =>
        new RepositorioDeTenants(criarBanco<BancoDaPlataforma>(config, 'mod_plataforma')),
      inject: [CONFIGURACAO],
    },
  ],
  exports: [RepositorioDeTenants],
})
export class ModuloPlataforma {}
