import type { EventoDoComanda } from '@comanda/contratos';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type AssinanteDeEventos, DistribuidorDeEventos } from '../../../comum/infra/distribuidor-de-eventos';
import { ControladorDaCozinha } from '../aplicacao/controlador-da-cozinha';

/**
 * Eventos que a Cozinha assina (artefato 16 §3.4): o pedido apto entra na fila; a
 * saída para entrega ou a retirada no balcão tiram o pedido da faixa de prontos.
 */
@Injectable()
export class AssinanteDeEventosDaCozinha implements AssinanteDeEventos, OnModuleInit {
  readonly nome = 'cozinha';
  readonly tipos = ['PedidoAptoParaProducao', 'EntregaIniciada', 'PedidoRetirado', 'PedidoCancelado'] as const;

  constructor(
    @Inject(DistribuidorDeEventos) private readonly distribuidor: DistribuidorDeEventos,
    @Inject(ControladorDaCozinha) private readonly controlador: ControladorDaCozinha,
  ) {}

  onModuleInit(): void {
    this.distribuidor.registrar(this);
  }

  async receber(evento: EventoDoComanda): Promise<void> {
    if (evento.tipo === 'PedidoAptoParaProducao') await this.controlador.aoReceberPedidoApto(evento);
    else if (evento.tipo === 'EntregaIniciada' || evento.tipo === 'PedidoRetirado') await this.controlador.aoReceberSaida(evento);
    else if (evento.tipo === 'PedidoCancelado') await this.controlador.aoReceberPedidoCancelado(evento);
  }
}
