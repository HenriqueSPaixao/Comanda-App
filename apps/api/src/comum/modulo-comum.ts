import { Controller, Get, Global, Module } from '@nestjs/common';
import { GuardaDoPainel } from './api/guarda-do-painel';
import { CONFIGURACAO, lerConfiguracao } from './infra/configuracao';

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
  providers: [{ provide: CONFIGURACAO, useFactory: () => lerConfiguracao() }, GuardaDoPainel],
  exports: [CONFIGURACAO, GuardaDoPainel],
})
export class ModuloComum {}
