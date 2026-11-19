import { Module } from '@nestjs/common';
import { ModuloComum } from './comum/modulo-comum';
import { ModuloCardapio } from './modulos/cardapio/modulo-cardapio';
import { ModuloPagamentos } from './modulos/pagamentos/modulo-pagamentos';
import { ModuloPedidos } from './modulos/pedidos/modulo-pedidos';
import { ModuloPlataforma } from './modulos/plataforma/modulo-plataforma';

/** Monólito modular (DA-02): os módulos do Ciclo 1 entram aqui conforme as rodadas avançam. */
@Module({ imports: [ModuloComum, ModuloPlataforma, ModuloCardapio, ModuloPagamentos, ModuloPedidos] })
export class ModuloRaiz {}
