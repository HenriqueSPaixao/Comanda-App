import { Controller, Get, Global, Module } from '@nestjs/common';
import { LimitePorEndereco } from './api/limite-por-endereco';
import { criarBanco } from './infra/banco';
import { CanalTempoReal } from './infra/canal-tempo-real';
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
    // Avisos para as telas (RF-73); o gateway WebSocket assina.
    { provide: CanalTempoReal, useValue: new CanalTempoReal() },
    // Tentativas erradas de entrar, por endereço de rede (27/11/2026): um só para o app todo.
    { provide: LimitePorEndereco, useValue: new LimitePorEndereco() },
    {
      // Os módulos assinantes se registram nele ao subir; o main.ts liga o laço.
      provide: DistribuidorDeEventos,
      useFactory: (config: Configuracao) => new DistribuidorDeEventos(criarBanco(config, 'comanda_distribuidor')),
      inject: [CONFIGURACAO],
    },
  ],
  // A GuardaDeAcesso não entra aqui: o NestJS cria a guarda no módulo de cada rota (@Exige).
  exports: [CONFIGURACAO, DistribuidorDeEventos, CanalTempoReal, LimitePorEndereco],
})
export class ModuloComum {}
