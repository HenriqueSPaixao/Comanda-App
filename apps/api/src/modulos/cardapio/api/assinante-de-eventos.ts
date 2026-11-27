import type { EventoDoComanda } from '@comanda/contratos';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type AssinanteDeEventos, DistribuidorDeEventos } from '../../../comum/infra/distribuidor-de-eventos';
import { ControladorDoCardapio } from '../aplicacao/controlador-do-cardapio';

/** Eventos que o Cardápio assina: a loja nova (TenantProvisionado) ganha o cardápio vazio. */
@Injectable()
export class AssinanteDeEventosDoCardapio implements AssinanteDeEventos, OnModuleInit {
  readonly nome = 'cardapio';
  readonly tipos = ['TenantProvisionado'] as const;

  constructor(
    @Inject(DistribuidorDeEventos) private readonly distribuidor: DistribuidorDeEventos,
    @Inject(ControladorDoCardapio) private readonly controlador: ControladorDoCardapio,
  ) {}

  onModuleInit(): void {
    this.distribuidor.registrar(this);
  }

  async receber(evento: EventoDoComanda): Promise<void> {
    if (evento.tipo === 'TenantProvisionado') await this.controlador.aoReceberTenantProvisionado(evento);
  }
}
