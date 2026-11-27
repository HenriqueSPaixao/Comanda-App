import { Module } from '@nestjs/common';
import { criarBanco } from '../../comum/infra/banco';
import { CanalTempoReal } from '../../comum/infra/canal-tempo-real';
import { CONFIGURACAO, type Configuracao } from '../../comum/infra/configuracao';
import { AssinanteDeEventosDaCozinha } from './api/assinante-de-eventos';
import { RotasDaCozinha } from './api/rotas-da-cozinha';
import { ControladorDaCozinha } from './aplicacao/controlador-da-cozinha';
import { type BancoDaCozinha, RepositorioDeFilas } from './infra/repositorio-de-filas';

@Module({
  controllers: [RotasDaCozinha],
  providers: [
    {
      provide: RepositorioDeFilas,
      useFactory: (config: Configuracao) => new RepositorioDeFilas(criarBanco<BancoDaCozinha>(config, 'mod_cozinha')),
      inject: [CONFIGURACAO],
    },
    {
      provide: ControladorDaCozinha,
      useFactory: (repositorio: RepositorioDeFilas, canal: CanalTempoReal) => new ControladorDaCozinha(repositorio, canal),
      inject: [RepositorioDeFilas, CanalTempoReal],
    },
    AssinanteDeEventosDaCozinha,
  ],
})
export class ModuloCozinha {}
