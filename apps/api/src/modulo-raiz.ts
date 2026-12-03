import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { BUSCA_DE_TENANT, GatewayTempoReal } from './comum/api/gateway-tempo-real';
import { InterceptadorDoRegistro } from './comum/api/registro-de-acoes';
import { ModuloComum } from './comum/modulo-comum';
import { ModuloCardapio } from './modulos/cardapio/modulo-cardapio';
import { ModuloCozinha } from './modulos/cozinha/modulo-cozinha';
import { ModuloEntregas } from './modulos/entregas/modulo-entregas';
import { ModuloPagamentos } from './modulos/pagamentos/modulo-pagamentos';
import { ModuloPedidos } from './modulos/pedidos/modulo-pedidos';
import { RepositorioDeTenants } from './modulos/plataforma/infra/repositorio-de-tenants';
import { ModuloPlataforma } from './modulos/plataforma/modulo-plataforma';
import { ModuloRelatorios } from './modulos/relatorios/modulo-relatorios';

/**
 * Monólito modular (DA-02): os módulos do Ciclo 1 entram aqui conforme as rodadas avançam.
 * O gateway de tempo real acha o restaurante pela Plataforma, como o resolvedor do HTTP.
 */
@Module({
  imports: [ModuloComum, ModuloPlataforma, ModuloCardapio, ModuloPagamentos, ModuloPedidos, ModuloCozinha, ModuloEntregas, ModuloRelatorios],
  providers: [
    { provide: BUSCA_DE_TENANT, useExisting: RepositorioDeTenants },
    GatewayTempoReal,
    // RF-74 (01/12/2026): toda rota com @Registra grava quem fez o quê depois de dar certo.
    { provide: APP_INTERCEPTOR, useClass: InterceptadorDoRegistro },
  ],
})
export class ModuloRaiz {}
