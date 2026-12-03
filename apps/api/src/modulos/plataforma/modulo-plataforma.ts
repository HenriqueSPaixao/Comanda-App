import { Global, Module } from '@nestjs/common';
import { VERIFICADOR_DE_SESSAO } from '../../comum/api/acesso';
import { REGISTRO_DE_ACOES } from '../../comum/api/registro-de-acoes';
import { LISTA_DE_LOJAS } from '../../comum/fachadas';
import { criarBanco } from '../../comum/infra/banco';
import { CONFIGURACAO, type Configuracao } from '../../comum/infra/configuracao';
import { RotasDaPlataforma } from './api/rotas-da-plataforma';
import { RotasDeAcesso } from './api/rotas-de-acesso';
import { RotasInternas } from './api/rotas-internas';
import { RotasDoRegistro } from './api/rotas-do-registro';
import { ControladorDoRegistro } from './aplicacao/controlador-do-registro';
import { type BancoDoRegistro, RepositorioDoRegistro } from './infra/repositorio-do-registro';
import { CONSOLE, GuardaDoConsole, RotasDoConsole } from './api/rotas-do-console';
import { ControladorDeAcesso } from './aplicacao/controlador-de-acesso';
import { ControladorDoConsole } from './aplicacao/controlador-do-console';
import { Cifra } from './infra/cifra';
import { type BancoDoConsole, RepositorioDoConsole } from './infra/repositorio-do-console';
import { type BancoDeAcesso, RepositorioDeAcesso } from './infra/repositorio-de-acesso';
import { type BancoDaPlataforma, RepositorioDeTenants } from './infra/repositorio-de-tenants';

/**
 * Global: o VerificadorDeSessao e o RegistroDeAcoes ficam disponíveis às rotas de todos os módulos pelo token,
 * sem import entre módulos (R1), como as Fachadas.
 */
@Global()
@Module({
  controllers: [RotasDaPlataforma, RotasDeAcesso, RotasDoConsole, RotasInternas, RotasDoRegistro],
  providers: [
    {
      provide: RepositorioDeTenants,
      useFactory: (config: Configuracao) => new RepositorioDeTenants(criarBanco<BancoDaPlataforma>(config, 'mod_plataforma')),
      inject: [CONFIGURACAO],
    },
    {
      provide: RepositorioDeAcesso,
      useFactory: (config: Configuracao) => new RepositorioDeAcesso(criarBanco<BancoDeAcesso>(config, 'mod_plataforma')),
      inject: [CONFIGURACAO],
    },
    {
      provide: ControladorDeAcesso,
      useFactory: (repositorio: RepositorioDeAcesso) => new ControladorDeAcesso(repositorio),
      inject: [RepositorioDeAcesso],
    },
    { provide: VERIFICADOR_DE_SESSAO, useExisting: ControladorDeAcesso },
    // RF-74 (01/12/2026): o registro de quem fez o quê, pela porta RegistroDeAcoes (R1).
    {
      provide: RepositorioDoRegistro,
      useFactory: (config: Configuracao) => new RepositorioDoRegistro(criarBanco<BancoDoRegistro>(config, 'mod_plataforma')),
      inject: [CONFIGURACAO],
    },
    {
      provide: ControladorDoRegistro,
      useFactory: (repositorio: RepositorioDoRegistro) => new ControladorDoRegistro(repositorio),
      inject: [RepositorioDoRegistro],
    },
    { provide: REGISTRO_DE_ACOES, useExisting: ControladorDoRegistro },
    { provide: LISTA_DE_LOJAS, useExisting: RepositorioDeTenants },
    {
      // Console do provedor: sem a CHAVE_DO_CONSOLE no ambiente, fica desligado (as rotas respondem 503).
      provide: CONSOLE,
      useFactory: (config: Configuracao, acesso: RepositorioDeAcesso) =>
        config.chaveDoConsole
          ? new ControladorDoConsole(
              new RepositorioDoConsole(criarBanco<BancoDoConsole>(config, 'mod_plataforma'), new Cifra(config.chaveDoConsole)),
              acesso,
              { dominioDaPlataforma: config.dominioDaPlataforma },
            )
          : null,
      inject: [CONFIGURACAO, RepositorioDeAcesso],
    },
    GuardaDoConsole,
  ],
  exports: [RepositorioDeTenants, VERIFICADOR_DE_SESSAO, LISTA_DE_LOJAS, REGISTRO_DE_ACOES],
})
export class ModuloPlataforma {}
