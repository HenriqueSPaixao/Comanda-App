import { Global, Module } from '@nestjs/common';
import { FACHADA_DE_ENTREGAS, FACHADA_DE_PEDIDOS, type FachadaDePedidos } from '../../comum/fachadas';
import { criarBanco } from '../../comum/infra/banco';
import { CanalTempoReal } from '../../comum/infra/canal-tempo-real';
import { CONFIGURACAO, type Configuracao } from '../../comum/infra/configuracao';
import { AssinanteDeEventosDeEntregas } from './api/assinante-de-eventos';
import { RotasDeEntregas } from './api/rotas-de-entregas';
import { ControladorDeEntregas } from './aplicacao/controlador-de-entregas';
import { type BancoDeEntregas, RepositorioDeEntregas } from './infra/repositorio-de-entregas';

/**
 * Entregas (UC17, rodada 5): envio ao WhatsApp do entregador e a página do link. Global desde
 * 27/11/2026: a Fachada (fechamento do dia) fica disponível pelo token, sem import entre módulos (R1).
 */
@Global()
@Module({
  controllers: [RotasDeEntregas],
  providers: [
    {
      provide: RepositorioDeEntregas,
      useFactory: (config: Configuracao) => new RepositorioDeEntregas(criarBanco<BancoDeEntregas>(config, 'mod_entregas')),
      inject: [CONFIGURACAO],
    },
    {
      // PedidosRemoto (DC-22): a Fachada do Pedidos, recebida por token (R1).
      provide: ControladorDeEntregas,
      useFactory: (repositorio: RepositorioDeEntregas, pedidos: FachadaDePedidos, canal: CanalTempoReal) =>
        new ControladorDeEntregas(repositorio, pedidos, undefined, canal),
      inject: [RepositorioDeEntregas, FACHADA_DE_PEDIDOS, CanalTempoReal],
    },
    { provide: FACHADA_DE_ENTREGAS, useExisting: ControladorDeEntregas },
    AssinanteDeEventosDeEntregas,
  ],
  exports: [FACHADA_DE_ENTREGAS],
})
export class ModuloEntregas {}
