import { Module } from '@nestjs/common';
import {
  FACHADA_DE_PAGAMENTOS,
  FACHADA_DO_CARDAPIO,
  type FachadaDePagamentos,
  type FachadaDoCardapio,
} from '../../comum/fachadas';
import { criarBanco } from '../../comum/infra/banco';
import { CONFIGURACAO, type Configuracao } from '../../comum/infra/configuracao';
import { AssinanteDeEventosDoPedidos } from './api/assinante-de-eventos';
import { RotasDePedidos } from './api/rotas-de-pedidos';
import { ControladorDePedidos } from './aplicacao/controlador-de-pedidos';
import { type BancoDePedidos, RepositorioDePedidos } from './infra/repositorio-de-pedidos';

@Module({
  controllers: [RotasDePedidos],
  providers: [
    {
      provide: RepositorioDePedidos,
      useFactory: (config: Configuracao) => new RepositorioDePedidos(criarBanco<BancoDePedidos>(config, 'mod_pedidos')),
      inject: [CONFIGURACAO],
    },
    {
      // CardapioRemoto e PagamentosRemoto: as Fachadas dos outros módulos, recebidas por token (R1).
      provide: ControladorDePedidos,
      useFactory: (repositorio: RepositorioDePedidos, cardapio: FachadaDoCardapio, pagamentos: FachadaDePagamentos) =>
        new ControladorDePedidos(repositorio, cardapio, pagamentos),
      inject: [RepositorioDePedidos, FACHADA_DO_CARDAPIO, FACHADA_DE_PAGAMENTOS],
    },
    AssinanteDeEventosDoPedidos,
  ],
})
export class ModuloPedidos {}
