import type { EventoDoComanda } from '@comanda/contratos';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type AssinanteDeEventos, DistribuidorDeEventos } from '../../../comum/infra/distribuidor-de-eventos';
import { ControladorDePagamentos } from '../aplicacao/controlador-de-pagamentos';

/**
 * Eventos que Pagamentos assina (artefato 16 §3.4): a retirada no balcão e a baixa do
 * entregador (EntregaConcluida, DC-18) fecham o dinheiro ou o cartão recebido.
 */
@Injectable()
export class AssinanteDeEventosDePagamentos implements AssinanteDeEventos, OnModuleInit {
  readonly nome = 'pagamentos';
  readonly tipos = ['PedidoRetirado', 'EntregaConcluida', 'PedidoCancelado'] as const;

  constructor(
    @Inject(DistribuidorDeEventos) private readonly distribuidor: DistribuidorDeEventos,
    @Inject(ControladorDePagamentos) private readonly controlador: ControladorDePagamentos,
  ) {}

  onModuleInit(): void {
    this.distribuidor.registrar(this);
  }

  async receber(evento: EventoDoComanda): Promise<void> {
    if (evento.tipo === 'PedidoRetirado') await this.controlador.aoReceberPedidoRetirado(evento);
    else if (evento.tipo === 'EntregaConcluida') await this.controlador.aoReceberEntregaConcluida(evento);
    else if (evento.tipo === 'PedidoCancelado') await this.controlador.aoReceberPedidoCancelado(evento);
  }
}
