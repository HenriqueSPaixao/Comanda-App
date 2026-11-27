import { Inject, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { pode } from '../dominio/permissoes';
import { CanalTempoReal, salaDaFila, salaDoPedido } from '../infra/canal-tempo-real';
import { executarNoTenant } from '../infra/contexto-do-tenant';
import { COOKIE_DA_SESSAO, VERIFICADOR_DE_SESSAO, type VerificadorDeSessao, lerCookie } from './acesso';
import type { BuscaDeTenantPorDominio, TenantResolvido } from './resolvedor-de-tenant';

/** Token da busca de restaurante pelo domínio; quem fornece é a Plataforma (R1). */
export const BUSCA_DE_TENANT = 'BuscaDeTenantPorDominio';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface DadosDoCliente {
  tenant: Promise<TenantResolvido | undefined>;
}

/**
 * Gateway WebSocket (Socket.IO, DA-01) das telas em tempo real (RF-73). Fica embaixo
 * de /api, como o resto, para o Caddy repassar sem regra nova. O restaurante sai do
 * endereço da página, como no HTTP; as salas separam a fila de cada loja e cada pedido.
 */
@WebSocketGateway({ path: '/api/tempo-real' })
export class GatewayTempoReal implements OnGatewayConnection, OnModuleInit, OnModuleDestroy {
  @WebSocketServer() private readonly servidor?: Server;
  private readonly registro = new Logger('GatewayTempoReal');
  private cancelar?: () => void;

  constructor(
    @Inject(CanalTempoReal) private readonly canal: CanalTempoReal,
    @Inject(BUSCA_DE_TENANT) private readonly busca: BuscaDeTenantPorDominio,
    @Inject(VERIFICADOR_DE_SESSAO) private readonly verificador: VerificadorDeSessao,
  ) {}

  onModuleInit(): void {
    this.cancelar = this.canal.assinar((aviso) => this.servidor?.to(aviso.sala).emit(aviso.evento, aviso.dados));
  }

  onModuleDestroy(): void {
    this.cancelar?.();
  }

  handleConnection(cliente: Socket): void {
    const cabecalho = String(cliente.handshake.headers['x-forwarded-host'] ?? cliente.handshake.headers.host ?? '');
    const dominio = (cabecalho.split(',')[0] ?? '').trim().split(':')[0]?.toLowerCase() ?? '';
    const dados: DadosDoCliente = {
      tenant: this.busca.porDominio(dominio).catch((erro: unknown) => {
        this.registro.warn(`Falha ao achar a loja de ${dominio}: ${String(erro)}`);
        return undefined;
      }),
    };
    cliente.data = dados;
  }

  /**
   * KDS e painel: entram na sala da fila da loja com a sessão do cookie (rodada 6), a mesma
   * do HTTP. O aviso só diz que a fila mudou; os dados vêm pela API, que confere de novo.
   */
  @SubscribeMessage('acompanharFila')
  async acompanharFila(@ConnectedSocket() cliente: Socket): Promise<{ ok: boolean }> {
    const tenant = await this.tenantDe(cliente);
    if (!tenant) return { ok: false };
    const token = lerCookie(cliente.handshake.headers.cookie, COOKIE_DA_SESSAO);
    const sessao = token
      ? await executarNoTenant({ idTenant: tenant.id, nome: tenant.nome, dominio: tenant.dominio }, () => this.verificador.verificar(token))
      : undefined;
    const papel = sessao?.quem.papel;
    if (!papel || sessao.trocarSenha || !(pode(papel, 'fila') || pode(papel, 'cozinha.operar'))) return { ok: false };
    await cliente.join(salaDaFila(tenant.id));
    return { ok: true };
  }

  /** LJ-04: o cliente acompanha o próprio pedido. O aviso só diz o novo status. */
  @SubscribeMessage('acompanharPedido')
  async acompanharPedido(@ConnectedSocket() cliente: Socket, @MessageBody() idPedido: unknown): Promise<{ ok: boolean }> {
    const tenant = await this.tenantDe(cliente);
    if (!tenant || typeof idPedido !== 'string' || !UUID.test(idPedido)) return { ok: false };
    await cliente.join(salaDoPedido(idPedido.toLowerCase()));
    return { ok: true };
  }

  private async tenantDe(cliente: Socket): Promise<TenantResolvido | undefined> {
    const tenant = await (cliente.data as DadosDoCliente | undefined)?.tenant;
    return tenant?.status === 'Ativo' ? tenant : undefined;
  }
}
