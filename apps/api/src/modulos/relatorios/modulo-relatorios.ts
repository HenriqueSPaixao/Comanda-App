import { Module } from '@nestjs/common';
import {
  FACHADA_DE_ENTREGAS,
  FACHADA_DE_PAGAMENTOS,
  FACHADA_DE_PEDIDOS,
  type FachadaDeEntregas,
  type FachadaDePagamentos,
  type FachadaDePedidos,
} from '../../comum/fachadas';
import { RotasDeRelatorios } from './api/rotas-de-relatorios';
import { ControladorDeRelatorios } from './aplicacao/controlador-de-relatorios';

/**
 * Relatórios (27/11/2026): sem tabela própria, leem Pedidos, Entregas e Pagamentos pelas
 * Fachadas. Ficam num módulo à parte porque Entregas já depende de Pedidos (sem ciclo).
 */
@Module({
  controllers: [RotasDeRelatorios],
  providers: [
    {
      provide: ControladorDeRelatorios,
      useFactory: (pedidos: FachadaDePedidos, entregas: FachadaDeEntregas, pagamentos: FachadaDePagamentos) =>
        new ControladorDeRelatorios(pedidos, entregas, pagamentos),
      inject: [FACHADA_DE_PEDIDOS, FACHADA_DE_ENTREGAS, FACHADA_DE_PAGAMENTOS],
    },
  ],
})
export class ModuloRelatorios {}
