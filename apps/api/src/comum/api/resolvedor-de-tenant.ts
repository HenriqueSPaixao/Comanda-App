import type { NextFunction, Request, Response } from 'express';
import { executarNoTenant } from '../infra/contexto-do-tenant';

export interface TenantResolvido {
  id: string;
  nome: string;
  dominio: string;
  status: 'Ativo' | 'Suspenso';
}

/** O que o resolvedor precisa da Plataforma (a Fachada fica do lado de lá, R1). */
export interface BuscaDeTenantPorDominio {
  porDominio(dominio: string): Promise<TenantResolvido | undefined>;
  porId(idTenant: string): Promise<TenantResolvido | undefined>;
}

/**
 * O webhook do Pix chega sem o domínio do restaurante: o id dele vai no caminho
 * da URL cadastrada no gateway (artefato 19, regra 4).
 */
const CAMINHO_DO_WEBHOOK = /^\/api\/webhooks\/pix\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

const VALIDADE_DO_CACHE_MS = 60_000;

/**
 * Middleware que descobre o restaurante pelo endereço (RF-39) e põe no contexto
 * da requisição. O Caddy repassa o endereço original em Host / X-Forwarded-Host.
 */
export function criarResolvedorDeTenant(busca: BuscaDeTenantPorDominio, hostDoConsole?: string) {
  const cache = new Map<string, { tenant: TenantResolvido | undefined; ate: number }>();

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    // A saúde e as rotas internas (o Caddy pergunta pelo certificado) não são de nenhuma loja.
    if (!req.path.startsWith('/api/') || req.path === '/api/saude' || req.path.startsWith('/api/interno/')) {
      next();
      return;
    }
    const idDoWebhook = CAMINHO_DO_WEBHOOK.exec(req.path)?.[1]?.toLowerCase();
    const cabecalho = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '');
    const dominio = (cabecalho.split(',')[0] ?? '').trim().split(':')[0]?.toLowerCase() ?? '';
    // Console do provedor (rodada 6, parte 2): não é de nenhuma loja, e só no endereço dele.
    if (req.path.startsWith('/api/console/')) {
      if (hostDoConsole && dominio === hostDoConsole) next();
      else res.status(404).json({ codigo: 'NAO_ENCONTRADO', mensagem: 'Não encontrado.' });
      return;
    }
    const chave = idDoWebhook ? `id:${idDoWebhook}` : dominio;

    let tenant: TenantResolvido | undefined;
    const guardado = cache.get(chave);
    if (guardado && guardado.ate > Date.now()) {
      tenant = guardado.tenant;
    } else {
      try {
        tenant = idDoWebhook ? await busca.porId(idDoWebhook) : await busca.porDominio(dominio);
      } catch (erro) {
        next(erro);
        return;
      }
      cache.set(chave, { tenant, ate: Date.now() + VALIDADE_DO_CACHE_MS });
    }

    if (!tenant) {
      const onde = idDoWebhook ? 'para este webhook' : `no endereço ${dominio}`;
      res.status(404).json({ codigo: 'LOJA_NAO_ENCONTRADA', mensagem: `Nenhuma loja ${onde}.` });
      return;
    }
    if (tenant.status === 'Suspenso') {
      res.status(403).json({ codigo: 'LOJA_SUSPENSA', mensagem: 'Esta loja está temporariamente fora do ar.' });
      return;
    }
    executarNoTenant({ idTenant: tenant.id, nome: tenant.nome, dominio: tenant.dominio }, () => next());
  };
}
