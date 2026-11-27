import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FiltroDeErros } from './comum/api/filtro-de-erros';
import { criarResolvedorDeTenant } from './comum/api/resolvedor-de-tenant';
import { lerConfiguracao } from './comum/infra/configuracao';
import { DistribuidorDeEventos } from './comum/infra/distribuidor-de-eventos';
import { ModuloRaiz } from './modulo-raiz';
import { RepositorioDeTenants } from './modulos/plataforma/infra/repositorio-de-tenants';

const config = lerConfiguracao();
const app = await NestFactory.create(ModuloRaiz);
app.enableShutdownHooks();
app.use(criarResolvedorDeTenant(app.get(RepositorioDeTenants), `console.${config.dominioDaPlataforma}`));
app.useGlobalFilters(new FiltroDeErros());
await app.listen(config.porta, '0.0.0.0');
app.get(DistribuidorDeEventos).iniciar();
console.log(`API do Comanda ouvindo na porta ${config.porta}${config.ambienteLocal ? ' (ambiente local: Pix simulado e aba Testes liberados)' : ''}`);
if (config.pix.gateway === 'simulado') {
  console.log('Pix simulado: nenhuma cobrança é real e o botão "Simular pagamento" aprova o Pix. Só para o ambiente local.');
}
