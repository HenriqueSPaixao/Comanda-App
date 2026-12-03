import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { describe, expect, it } from 'vitest';
import { CHAVE_DA_ACAO } from './guarda-de-acesso';
import { registroDaRota } from './registro-de-acoes';

const MUDAM = new Set<unknown>([RequestMethod.POST, RequestMethod.PUT, RequestMethod.PATCH, RequestMethod.DELETE]);
const MODULOS = join(import.meta.dirname, '..', '..', 'modulos');

/** Toda rota que muda algo e exige uma sessão da equipe, com o arquivo, a classe e o método. */
async function rotasDaEquipeQueMudam(): Promise<{ rota: string; registro: boolean | undefined }[]> {
  const rotas: { rota: string; registro: boolean | undefined }[] = [];
  for (const modulo of readdirSync(MODULOS)) {
    const pasta = join(MODULOS, modulo, 'api');
    let arquivos: string[] = [];
    try {
      arquivos = readdirSync(pasta).filter((a) => a.startsWith('rotas') && a.endsWith('.ts') && !a.endsWith('.test.ts'));
    } catch {
      continue;
    }
    for (const arquivo of arquivos) {
      const exportados = (await import(pathToFileURL(join(pasta, arquivo)).href)) as Record<string, unknown>;
      for (const [nome, classe] of Object.entries(exportados)) {
        if (typeof classe !== 'function' || !classe.prototype) continue;
        const prototipo = classe.prototype as Record<string, unknown>;
        for (const metodo of Object.getOwnPropertyNames(prototipo)) {
          const handler = prototipo[metodo];
          if (metodo === 'constructor' || typeof handler !== 'function') continue;
          if (!MUDAM.has(Reflect.getMetadata(METHOD_METADATA, handler))) continue;
          if (Reflect.getMetadata(CHAVE_DA_ACAO, handler) === undefined) continue;
          rotas.push({ rota: `${modulo}/${arquivo} ${nome}.${metodo}`, registro: registroDaRota(handler) });
        }
      }
    }
  }
  return rotas;
}

describe('Cobertura do registro de quem fez o quê (RF-74, 01/12/2026)', () => {
  it('toda rota da equipe que muda algo diz se registra (@Registra) ou por que não (@NaoRegistra)', async () => {
    const rotas = await rotasDaEquipeQueMudam();
    expect(rotas.length).toBeGreaterThan(30);
    expect(rotas.filter((r) => r.registro === undefined).map((r) => r.rota)).toEqual([]);
  });

  it('as ações que mexem no dinheiro, no pedido e na equipe registram', async () => {
    const registram = new Set((await rotasDaEquipeQueMudam()).filter((r) => r.registro).map((r) => r.rota.split(' ')[1]));
    for (const rota of [
      'RotasDePedidos.cancelar',
      'RotasDePedidos.alterarTempo',
      'RotasDePedidos.liberarPix',
      'RotasDePedidos.registrarRetirada',
      'RotasDaCozinha.mover',
      'RotasDaLoja.pausar',
      'RotasDaLoja.retomar',
      'RotasDeAcesso.adicionar',
      'RotasDeAcesso.gerarSenha',
      'RotasDeAcesso.desativar',
      'RotasDoCardapio.marcarEsgotado',
      'RotasDoCardapio.editarItem',
      'RotasDeEntregas.enviar',
    ]) {
      expect(registram, rota).toContain(rota);
    }
  });
});
