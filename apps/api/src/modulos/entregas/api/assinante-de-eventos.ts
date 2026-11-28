import type { EventoDoComanda } from '@comanda/contratos';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type AssinanteDeEventos, DistribuidorDeEventos } from '../../../comum/infra/distribuidor-de-eventos';
import { ControladorDeEntregas } from '../aplicacao/controlador-de-entregas';

/** Eventos que o Entregas assina (27/11/2026): o pedido cancelado fecha a entrega aberta. */
@Injectable()
export class AssinanteDeEventosDeEntregas implements AssinanteDeEventos, OnModuleInit {
  readonly nome = 'entregas';
  readonly tipos = ['PedidoCancelado'] as const;

  constructor(
    @Inject(DistribuidorDeEventos) private readonly distribuidor: DistribuidorDeEventos,
    @Inject(ControladorDeEntregas) private readonly controlador: ControladorDeEntregas,
  ) {}

  onModuleInit(): void {
    this.distribuidor.registrar(this);
  }

  async receber(evento: EventoDoComanda): Promise<void> {
    if (evento.tipo === 'PedidoCancelado') await this.controlador.aoReceberPedidoCancelado(evento);
  }
}
