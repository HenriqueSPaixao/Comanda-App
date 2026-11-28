import { Controller, Get, HttpException, Inject, Query } from '@nestjs/common';
import { CONFIGURACAO, type Configuracao } from '../../../comum/infra/configuracao';
import { RepositorioDeTenants } from '../infra/repositorio-de-tenants';
import { podeTerCertificado } from './certificado';

/**
 * Rotas que só o servidor usa (implantação, 27/11/2026). O Caddy de produção recusa
 * /api/interno/* vindo da internet; quem chama é ele mesmo, pela rede interna.
 */
@Controller('api/interno')
export class RotasInternas {
  constructor(
    @Inject(RepositorioDeTenants) private readonly tenants: RepositorioDeTenants,
    @Inject(CONFIGURACAO) private readonly config: Configuracao,
  ) {}

  /** O "ask" do certificado sob demanda do Caddy: 200 emite, qualquer outra resposta recusa. */
  @Get('dominio-permitido')
  async dominioPermitido(@Query('domain') dominio?: string): Promise<{ ok: true }> {
    const pode = await podeTerCertificado(dominio ?? '', {
      dominioDaPlataforma: this.config.dominioDaPlataforma,
      existeLoja: async (d) => (await this.tenants.porDominio(d)) !== undefined,
    });
    if (!pode) throw new HttpException({ codigo: 'DOMINIO_DESCONHECIDO', mensagem: 'Endereço sem loja.' }, 404);
    return { ok: true };
  }
}
