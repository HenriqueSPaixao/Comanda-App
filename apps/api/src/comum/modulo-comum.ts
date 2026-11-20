import { Controller, Get, Global, Module } from '@nestjs/common';
import { GuardaDoPainel } from './api/guarda-do-painel';
import { criarBanco } from './infra/banco';
import { CONFIGURACAO, type Configuracao, lerConfiguracao } from './infra/configuracao';
import { DistribuidorDeEventos } from './infra/distribuidor-de-eventos';

@Controller('api/saude')
class RotasDeSaude {
  @Get()
  saude(): { ok: true } {
    return { ok: true };
  }
}

@Global()
@Module({
  controllers: [RotasDeSaude],
  providers: [
    { provide: CONFIGURACAO, useFactory: () => lerConfiguracao() },
    GuardaDoPainel,
    {
      // Os módulos assinantes se registram nele ao subir; o main.ts liga o laço.
      provide: DistribuidorDeEventos,
      useFactory: (config: Configuracao) => new DistribuidorDeEventos(criarBanco(config, 'comanda_distribuidor')),
      inject: [CONFIGURACAO],
    },
  ],
  exports: [CONFIGURACAO, GuardaDoPainel, DistribuidorDeEventos],
})
export class ModuloComum {}
