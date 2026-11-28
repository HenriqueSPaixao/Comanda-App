import type { EventoDoComanda } from '@comanda/contratos';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type AssinanteDeEventos, DistribuidorDeEventos } from '../../../comum/infra/distribuidor-de-eventos';
import { ControladorDePedidos } from '../aplicacao/controlador-de-pedidos';

/**
 * Eventos que o Pedidos assina (artefato 16 §3.4). Traduz o evento em operação do
 * controlador, como as rotas fazem com o HTTP. Os da entrega vêm do módulo Entregas (UC17);
 * o Pix expirado e o divergente, do Pagamentos (26/11/2026).
 */
@Injectable()
export class AssinanteDeEventosDoPedidos implements AssinanteDeEventos, OnModuleInit {
  readonly nome = 'pedidos';
  readonly tipos = ['PagamentoAprovado', 'PagamentoExpirado', 'PagamentoDivergente', 'PedidoPronto', 'EntregaIniciada', 'EntregaConcluida', 'EntregaMalSucedida', 'TenantProvisionado'] as const;

  constructor(
    @Inject(DistribuidorDeEventos) private readonly distribuidor: DistribuidorDeEventos,
    @Inject(ControladorDePedidos) private readonly controlador: ControladorDePedidos,
  ) {}

  onModuleInit(): void {
    this.distribuidor.registrar(this);
  }

  async receber(evento: EventoDoComanda): Promise<void> {
    if (evento.tipo === 'PagamentoAprovado') await this.controlador.aoReceberPagamentoAprovado(evento);
    else if (evento.tipo === 'PagamentoExpirado') await this.controlador.aoReceberPagamentoExpirado(evento);
    else if (evento.tipo === 'PagamentoDivergente') await this.controlador.aoReceberPagamentoDivergente(evento);
    else if (evento.tipo === 'PedidoPronto') await this.controlador.aoReceberPedidoPronto(evento);
    else if (evento.tipo === 'EntregaIniciada') await this.controlador.aoReceberEntregaIniciada(evento);
    else if (evento.tipo === 'EntregaConcluida') await this.controlador.aoReceberEntregaConcluida(evento);
    else if (evento.tipo === 'EntregaMalSucedida') await this.controlador.aoReceberEntregaMalSucedida(evento);
    else if (evento.tipo === 'TenantProvisionado') await this.controlador.aoReceberTenantProvisionado(evento);
  }
}
