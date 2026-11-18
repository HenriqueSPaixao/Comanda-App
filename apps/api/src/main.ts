import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FiltroDeErros } from './comum/api/filtro-de-erros';
import { criarResolvedorDeTenant } from './comum/api/resolvedor-de-tenant';
import { lerConfiguracao } from './comum/infra/configuracao';
import { ModuloRaiz } from './modulo-raiz';
import { RepositorioDeTenants } from './modulos/plataforma/infra/repositorio-de-tenants';

const config = lerConfiguracao();
const app = await NestFactory.create(ModuloRaiz);
app.enableShutdownHooks();
app.use(criarResolvedorDeTenant(app.get(RepositorioDeTenants)));
app.useGlobalFilters(new FiltroDeErros());
await app.listen(config.porta, '0.0.0.0');
console.log(`API do Comanda ouvindo na porta ${config.porta}${config.painelSemLogin ? ' (painel sem login: só ambiente local)' : ''}`);
