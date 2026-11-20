import type { EventoDoComanda } from '@comanda/contratos';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type AssinanteDeEventos, DistribuidorDeEventos } from '../../../comum/infra/distribuidor-de-eventos';
import { ControladorDePedidos } from '../aplicacao/controlador-de-pedidos';

/**
 * Eventos que o Pedidos assina (artefato 16 §3.4). Traduz o evento em operação do
 * controlador, como as rotas fazem com o HTTP. Os próximos (PedidoPronto, entrega)
 * entram com a Cozinha e as Entregas.
 */
@Injectable()
export class AssinanteDeEventosDoPedidos implements AssinanteDeEventos, OnModuleInit {
  readonly nome = 'pedidos';
  readonly tipos = ['PagamentoAprovado'] as const;

  constructor(
    @Inject(DistribuidorDeEventos) private readonly distribuidor: DistribuidorDeEventos,
    @Inject(ControladorDePedidos) private readonly controlador: ControladorDePedidos,
  ) {}

  onModuleInit(): void {
    this.distribuidor.registrar(this);
  }

  async receber(evento: EventoDoComanda): Promise<void> {
    if (evento.tipo === 'PagamentoAprovado') await this.controlador.aoReceberPagamentoAprovado(evento);
  }
}
