import { Global, Module } from '@nestjs/common';
import {
  FACHADA_DE_PAGAMENTOS,
  FACHADA_DE_PEDIDOS,
  FACHADA_DO_CARDAPIO,
  type FachadaDePagamentos,
  type FachadaDoCardapio,
} from '../../comum/fachadas';
import { criarBanco } from '../../comum/infra/banco';
import { CanalTempoReal } from '../../comum/infra/canal-tempo-real';
import { CONFIGURACAO, type Configuracao } from '../../comum/infra/configuracao';
import { AssinanteDeEventosDoPedidos } from './api/assinante-de-eventos';
import { RotasDaLoja } from './api/rotas-da-loja';
import { RotasDePedidos } from './api/rotas-de-pedidos';
import { ControladorDaLoja } from './aplicacao/controlador-da-loja';
import { ControladorDePedidos } from './aplicacao/controlador-de-pedidos';
import { type BancoDePedidos, RepositorioDePedidos } from './infra/repositorio-de-pedidos';
import { ResolvedorDeLinkCurto } from './infra/resolvedor-de-link-curto';

/** Global: a FachadaDePedidos fica disponível às Entregas pelo token, sem import entre módulos (R1). */
@Global()
@Module({
  controllers: [RotasDePedidos, RotasDaLoja],
  providers: [
    {
      provide: RepositorioDePedidos,
      useFactory: (config: Configuracao) => new RepositorioDePedidos(criarBanco<BancoDePedidos>(config, 'mod_pedidos')),
      inject: [CONFIGURACAO],
    },
    {
      // CardapioRemoto e PagamentosRemoto: as Fachadas dos outros módulos, recebidas por token (R1).
      provide: ControladorDePedidos,
      useFactory: (
        repositorio: RepositorioDePedidos,
        cardapio: FachadaDoCardapio,
        pagamentos: FachadaDePagamentos,
        canal: CanalTempoReal,
      ) => new ControladorDePedidos(repositorio, cardapio, pagamentos, undefined, canal, new ResolvedorDeLinkCurto()),
      inject: [RepositorioDePedidos, FACHADA_DO_CARDAPIO, FACHADA_DE_PAGAMENTOS, CanalTempoReal],
    },
    { provide: FACHADA_DE_PEDIDOS, useExisting: ControladorDePedidos },
    // UC10: as configurações da loja, no mesmo repositório (a Loja é agregado do Pedidos).
    { provide: ControladorDaLoja, useFactory: (repositorio: RepositorioDePedidos) => new ControladorDaLoja(repositorio), inject: [RepositorioDePedidos] },
    AssinanteDeEventosDoPedidos,
  ],
  exports: [FACHADA_DE_PEDIDOS],
})
export class ModuloPedidos {}
