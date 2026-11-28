import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { FiltroDeErros } from './comum/api/filtro-de-erros';
import { criarResolvedorDeTenant } from './comum/api/resolvedor-de-tenant';
import { lerConfiguracao } from './comum/infra/configuracao';
import { DistribuidorDeEventos } from './comum/infra/distribuidor-de-eventos';
import { ModuloRaiz } from './modulo-raiz';
import { ConferenciaDosPix } from './modulos/pagamentos/api/conferencia-dos-pix';
import { RepositorioDeTenants } from './modulos/plataforma/infra/repositorio-de-tenants';

const config = lerConfiguracao();
const app = await NestFactory.create<NestExpressApplication>(ModuloRaiz);
// A API só recebe pelo Caddy: o endereço de quem chama é o que ele põe no X-Forwarded-For
// (limite de tentativas por endereço, 27/11/2026).
app.set('trust proxy', 1);
// A foto do cardápio (PN-02) chega como o próprio arquivo; o navegador já reduziu.
app.useBodyParser('raw', { type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' });
app.enableShutdownHooks();
app.use(criarResolvedorDeTenant(app.get(RepositorioDeTenants), `console.${config.dominioDaPlataforma}`));
app.useGlobalFilters(new FiltroDeErros());
await app.listen(config.porta, '0.0.0.0');
app.get(DistribuidorDeEventos).iniciar();
app.get(ConferenciaDosPix).iniciar();
console.log(`API do Comanda ouvindo na porta ${config.porta}${config.ambienteLocal ? ' (ambiente local: Pix simulado e aba Testes liberados)' : ''}`);
if (config.pix.gateway === 'simulado') {
  console.log('Pix simulado: nenhuma cobrança é real e o botão "Simular pagamento" aprova o Pix. Só para o ambiente local.');
}
