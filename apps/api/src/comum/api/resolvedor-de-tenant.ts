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
}

const VALIDADE_DO_CACHE_MS = 60_000;

/**
 * Middleware que descobre o restaurante pelo endereço (RF-39) e põe no contexto
 * da requisição. O Caddy repassa o endereço original em Host / X-Forwarded-Host.
 */
export function criarResolvedorDeTenant(busca: BuscaDeTenantPorDominio) {
  const cache = new Map<string, { tenant: TenantResolvido | undefined; ate: number }>();

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.path.startsWith('/api/') || req.path === '/api/saude') {
      next();
      return;
    }
    const cabecalho = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '');
    const dominio = (cabecalho.split(',')[0] ?? '').trim().split(':')[0]?.toLowerCase() ?? '';

    let tenant: TenantResolvido | undefined;
    const guardado = cache.get(dominio);
    if (guardado && guardado.ate > Date.now()) {
      tenant = guardado.tenant;
    } else {
      try {
        tenant = await busca.porDominio(dominio);
      } catch (erro) {
        next(erro);
        return;
      }
      cache.set(dominio, { tenant, ate: Date.now() + VALIDADE_DO_CACHE_MS });
    }

    if (!tenant) {
      res.status(404).json({ codigo: 'LOJA_NAO_ENCONTRADA', mensagem: `Nenhuma loja no endereço ${dominio}.` });
      return;
    }
    if (tenant.status === 'Suspenso') {
      res.status(403).json({ codigo: 'LOJA_SUSPENSA', mensagem: 'Esta loja está temporariamente fora do ar.' });
      return;
    }
    executarNoTenant({ idTenant: tenant.id, nome: tenant.nome, dominio: tenant.dominio }, () => next());
  };
}
