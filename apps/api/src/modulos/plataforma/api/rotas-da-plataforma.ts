import { Controller, Get } from '@nestjs/common';
import { tenantAtual } from '../../../comum/infra/contexto-do-tenant';

@Controller('api/loja')
export class RotasDaPlataforma {
  /** Nome do restaurante do endereço acessado (cabeçalho da LJ-01 e da barra do painel). */
  @Get()
  atual(): { nome: string; dominio: string } {
    const { nome, dominio } = tenantAtual();
    return { nome, dominio };
  }
}
