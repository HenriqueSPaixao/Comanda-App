import type {
  ComponenteDoCombo,
  DevolucaoDoPagamento,
  EventoDoComanda,
  FormaDePagamento,
  PromocaoAplicada,
  PromocoesDoPedido,
  TipoDePedido,
} from '@comanda/contratos';
import type { PontoNoMapa } from '@comanda/contratos';
import type { ColumnType, Generated, Kysely, Transaction } from 'kysely';
import { PontoDeEntrega } from '../../../comum/dominio/ponto-de-entrega';
import { Quantia } from '../../../comum/dominio/quantia';
import { emTransacaoDoTenant, tenantAtual } from '../../../comum/infra/contexto-do-tenant';
import { ConflitoDeVersao, NaoEncontrado } from '../../../comum/infra/erros';
import { quantiaDoBanco, quantiaParaBanco } from '../../../comum/infra/numeric';
import { Cliente } from '../dominio/cliente';
import { EnderecoDeEntrega } from '../dominio/endereco-de-entrega';
import { HorarioDeFuncionamento } from '../dominio/horario-de-funcionamento';
import { LinhaDeItem } from '../dominio/linha-de-item';
import { Loja } from '../dominio/loja';
import { type CanalDoPedido, type ModalidadeDoCartao, type MotivoDoCancelamento, Pedido, type StatusDoPedido } from '../dominio/pedido';
import type { DadosDoEndereco } from '../dominio/endereco-de-entrega';
import { ZonaDeEntrega } from '../dominio/zona-de-entrega';

interface TabelaLoja {
  id: string;
  tenant_id: string;
  nome: string;
  telefone: string | null;
  pedido_minimo: string;
  tempo_preparo_padrao_min: number;
  horario_funcionamento: string | null;
  capa: string | null;
  logo: string | null;
  icone: string | null;
  ultimo_numero_dia: number;
  data_ultimo_numero: string;
  /** UC10: até quando os pedidos ficam pausados. */
  pausada_ate: Date | null;
  versao: number;
}
interface TabelaZona {
  id: string;
  tenant_id: string;
  loja_id: string;
  nome: string;
  taxa: string;
  tempo_deslocamento_min: number;
  ativa: boolean;
}
interface TabelaCliente {
  id: string;
  tenant_id: string;
  nome: string;
  telefone: string;
}
interface TabelaEndereco {
  id: string;
  tenant_id: string;
  cliente_id: string | null;
  zona_id: string;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  referencia: string | null;
  latitude: string | null;
  longitude: string | null;
  precisao_m: number | null;
}
/** `numeric(9,6)` chega do banco como texto. */
function pontoDoBanco(latitude: string, longitude: string, precisaoM: number | null): PontoDeEntrega {
  return PontoDeEntrega.de({ latitude: Number(latitude), longitude: Number(longitude), ...(precisaoM !== null ? { precisaoM } : {}) });
}

/** UC06: o cliente que o balcão achou pelo telefone, com o último endereço e o último ponto. */
export interface ClienteConhecido {
  nome: string;
  telefone: string;
  endereco?: DadosDoEndereco;
  ponto?: PontoNoMapa;
}

interface TabelaPedido {
  id: string;
  tenant_id: string;
  loja_id: string;
  cliente_id: string | null;
  endereco_id: string | null;
  status: StatusDoPedido;
  tipo: TipoDePedido | null;
  numero: number | null;
  data_numero: string | null;
  criado_em: Date;
  confirmado_em: Date | null;
  tempo_estimado_min: number | null;
  taxa_entrega: string | null;
  observacao: string | null;
  forma_pagamento: FormaDePagamento | null;
  troco_para: string | null;
  pagamento_id: string | null;
  promocoes: ColumnType<PromocoesDoPedido | null, string | null, string | null>;
  canal: CanalDoPedido;
  modalidade_cartao: ModalidadeDoCartao | null;
  fora_do_horario: Generated<boolean>;
  entrega_nao_feita_id: string | null;
  entrega_nao_feita_motivo: string | null;
  entrega_nao_feita_em: Date | null;
  cancelado_motivo: MotivoDoCancelamento | null;
  cancelado_em: Date | null;
  cancelado_texto: string | null;
  cancelado_por_conta: string | null;
  cancelado_por_nome: string | null;
  cancelado_devolucao: DevolucaoDoPagamento | null;
  cancelado_compensacao: string | null;
  pix_divergente_valor: string | null;
  pix_divergente_em: Date | null;
  tempo_alterado_em: Date | null;
  versao: number;
}
interface TabelaLinha {
  id: string;
  tenant_id: string;
  pedido_id: string;
  item_id: string;
  nome_item: string;
  segundo_sabor_id: string | null;
  nome_segundo_sabor: string | null;
  quantidade: number;
  preco_unitario: string;
  preco_base: string | null;
  preco_sem_promocao: string | null;
  promocoes: ColumnType<PromocaoAplicada[], string, string>;
  componentes: ColumnType<ComponenteDoCombo[] | null, string | null, string | null>;
  observacao: string | null;
}
interface TabelaLinhaOpcao {
  linha_id: string;
  opcao_id: string;
  tenant_id: string;
  nome: string;
  preco_cobrado: string;
}
interface TabelaOutbox {
  id: string;
  tenant_id: string;
  tipo: string;
  agregado_id: string;
  payload: string;
  criado_em: Generated<Date>;
  publicado_em: Date | null;
  tentativas: Generated<number>;
  /** Gravado pelo distribuidor quando um assinante falha (migração 0016). */
  ultimo_erro: Generated<string | null>;
}

interface TabelaInbox {
  evento_id: string;
  consumidor: string;
  processado_em: Generated<Date>;
}

export interface BancoDePedidos {
  'pedidos.loja': TabelaLoja;
  'pedidos.zona_entrega': TabelaZona;
  'pedidos.cliente': TabelaCliente;
  'pedidos.endereco_entrega': TabelaEndereco;
  'pedidos.pedido': TabelaPedido;
  'pedidos.linha_item': TabelaLinha;
  'pedidos.linha_opcao': TabelaLinhaOpcao;
  'pedidos.outbox': TabelaOutbox;
  'pedidos.inbox': TabelaInbox;
}

/** Operações numa transação já ligada ao restaurante. Loja e Pedido gravam juntos na confirmação. */
export interface SessaoDePedidos {
  existeLoja(): Promise<boolean>;
  loja(): Promise<Loja>;
  salvarLoja(loja: Loja): Promise<void>;
  pedido(idPedido: string): Promise<Pedido>;
  salvarPedido(pedido: Pedido, idLoja: string): Promise<void>;
  /** UC06: o cliente do telefone e o endereço do último pedido de entrega dele. */
  clientePorTelefone(digitos: string): Promise<ClienteConhecido | undefined>;
  /** PN-03: pedidos em andamento e os do dia, do mais novo para o mais antigo. */
  pedidosDoPainel(dia: string): Promise<Pedido[]>;
  /** Fechamento do dia: os confirmados no dia e, à parte, os de outros dias entregues hoje (acerto). */
  pedidosDoFechamento(dia: string, idsExtras: readonly string[]): Promise<Pedido[]>;
  /** Outbox na mesma transação da mudança (artefato 19, DF-08). */
  publicar(evento: EventoDoComanda, idAgregado: string): Promise<void>;
  /**
   * Inbox (artefato 19, regra 5): marca o evento como recebido por este consumidor.
   * Devolve falso se ele já tinha sido processado, e aí nada deve mudar.
   */
  registrarNaInbox(idEvento: string, consumidor: string): Promise<boolean>;
}

/**
 * RepositorioDePedidos (CLS-03): o Database Broker do cap. 38 para os agregados
 * Loja e Pedido. Grava conferindo a versão (bloqueio otimista): duas confirmações
 * ao mesmo tempo não pegam o mesmo número do dia.
 */
export class RepositorioDePedidos {
  private readonly versoesDeLoja = new WeakMap<Loja, number>();
  private readonly versoesDePedido = new WeakMap<Pedido, number>();

  constructor(private readonly db: Kysely<BancoDePedidos>) {}

  emTransacao<T>(fn: (sessao: SessaoDePedidos) => Promise<T>): Promise<T> {
    return emTransacaoDoTenant(this.db, (trx) =>
      fn({
        existeLoja: async () => (await trx.selectFrom('pedidos.loja').select('id').executeTakeFirst()) !== undefined,
        loja: () => this.obterLoja(trx),
        salvarLoja: (loja) => this.salvarLoja(trx, loja),
        pedido: (id) => this.obterPedido(trx, id),
        salvarPedido: (pedido, idLoja) => this.salvarPedido(trx, pedido, idLoja),
        clientePorTelefone: async (digitos) => {
          const cliente = await trx.selectFrom('pedidos.cliente').selectAll().where('telefone', '=', digitos).executeTakeFirst();
          if (!cliente) return undefined;
          const ultimo = await trx
            .selectFrom('pedidos.pedido as p')
            .innerJoin('pedidos.endereco_entrega as e', 'e.id', 'p.endereco_id')
            .select(['e.logradouro', 'e.numero', 'e.complemento', 'e.bairro', 'e.referencia', 'e.latitude', 'e.longitude', 'e.precisao_m'])
            .where('p.cliente_id', '=', cliente.id)
            .where('p.status', '!=', 'EmMontagem')
            .orderBy('p.confirmado_em', 'desc')
            .limit(1)
            .executeTakeFirst();
          return {
            nome: cliente.nome,
            telefone: cliente.telefone,
            ...(ultimo
              ? {
                  endereco: {
                    logradouro: ultimo.logradouro,
                    numero: ultimo.numero,
                    bairro: ultimo.bairro,
                    ...(ultimo.complemento ? { complemento: ultimo.complemento } : {}),
                    ...(ultimo.referencia ? { referencia: ultimo.referencia } : {}),
                  },
                  ...(ultimo.latitude !== null && ultimo.longitude !== null
                    ? { ponto: pontoDoBanco(ultimo.latitude, ultimo.longitude, ultimo.precisao_m).dados() }
                    : {}),
                }
              : {}),
          };
        },
        pedidosDoPainel: async (dia) => {
          const linhas = await trx
            .selectFrom('pedidos.pedido')
            .select('id')
            .where('status', '!=', 'EmMontagem')
            .where((eb) =>
              eb.or([eb('status', 'in', ['AguardandoPagamento', 'EmProducao', 'Pronto', 'SaiuParaEntrega']), eb('data_numero', '=', dia)]),
            )
            .orderBy('confirmado_em', 'desc')
            .limit(100)
            .execute();
          const lista: Pedido[] = [];
          for (const { id } of linhas) lista.push(await this.obterPedido(trx, id));
          return lista;
        },
        pedidosDoFechamento: async (dia, idsExtras) => {
          const linhas = await trx
            .selectFrom('pedidos.pedido')
            .select('id')
            .where('status', '!=', 'EmMontagem')
            .where((eb) => (idsExtras.length > 0 ? eb.or([eb('data_numero', '=', dia), eb('id', 'in', [...idsExtras])]) : eb('data_numero', '=', dia)))
            .orderBy('confirmado_em')
            .execute();
          const lista: Pedido[] = [];
          for (const { id } of linhas) lista.push(await this.obterPedido(trx, id));
          return lista;
        },
        publicar: (evento, idAgregado) => this.publicar(trx, evento, idAgregado),
        registrarNaInbox: async (idEvento, consumidor) => {
          const r = await trx
            .insertInto('pedidos.inbox')
            .values({ evento_id: idEvento, consumidor })
            .onConflict((oc) => oc.doNothing())
            .executeTakeFirst();
          return (r.numInsertedOrUpdatedRows ?? 0n) > 0n;
        },
      }),
    );
  }

  private async obterLoja(trx: Transaction<BancoDePedidos>): Promise<Loja> {
    const l = await trx.selectFrom('pedidos.loja').selectAll().executeTakeFirst();
    if (!l) throw new NaoEncontrado('LOJA_INEXISTENTE', 'Esta loja ainda não está pronta para receber pedidos.');
    const zonas = await trx.selectFrom('pedidos.zona_entrega').selectAll().where('loja_id', '=', l.id).orderBy('id').execute();
    const loja = Loja.reconstituir({
      id: l.id,
      idTenant: l.tenant_id,
      nome: l.nome,
      pedidoMinimo: quantiaDoBanco(l.pedido_minimo),
      tempoPreparoPadraoMin: l.tempo_preparo_padrao_min,
      ultimoNumeroDoDia: l.ultimo_numero_dia,
      dataUltimoNumero: l.data_ultimo_numero,
      zonas: zonas.map((z) =>
        ZonaDeEntrega.reconstituir({ id: z.id, nome: z.nome, taxa: quantiaDoBanco(z.taxa), tempoMin: z.tempo_deslocamento_min, ativa: z.ativa }),
      ),
      ...(l.horario_funcionamento ? { horario: HorarioDeFuncionamento.deTexto(l.horario_funcionamento) } : {}),
      ...(l.capa ? { capa: l.capa } : {}),
      ...(l.logo ? { logo: l.logo } : {}),
      ...(l.icone ? { icone: l.icone } : {}),
      ...(l.telefone ? { telefone: l.telefone } : {}),
      ...(l.pausada_ate ? { pausadaAte: l.pausada_ate } : {}),
    });
    this.versoesDeLoja.set(loja, l.versao);
    return loja;
  }

  private async salvarLoja(trx: Transaction<BancoDePedidos>, loja: Loja): Promise<void> {
    const { idTenant } = tenantAtual();
    const e = loja.copiaDoEstado();
    const colunas = {
      nome: e.nome,
      pedido_minimo: quantiaParaBanco(e.pedidoMinimo),
      tempo_preparo_padrao_min: e.tempoPreparoPadraoMin,
      horario_funcionamento: e.horario?.emTexto() ?? null,
      capa: e.capa ?? null,
      logo: e.logo ?? null,
      icone: e.icone ?? null,
      telefone: e.telefone ?? null,
      ultimo_numero_dia: e.ultimoNumeroDoDia,
      data_ultimo_numero: e.dataUltimoNumero,
      pausada_ate: e.pausadaAte ?? null,
    };
    const versao = this.versoesDeLoja.get(loja);
    if (versao === undefined) {
      await trx
        .insertInto('pedidos.loja')
        .values({ id: e.id, tenant_id: idTenant, versao: 1, ...colunas })
        .execute();
      this.versoesDeLoja.set(loja, 1);
    } else {
      const r = await trx
        .updateTable('pedidos.loja')
        .set({ ...colunas, versao: versao + 1 })
        .where('id', '=', e.id)
        .where('versao', '=', versao)
        .executeTakeFirst();
      if (r.numUpdatedRows === 0n) throw new ConflitoDeVersao();
      this.versoesDeLoja.set(loja, versao + 1);
    }
    if (e.zonas.length > 0) {
      await trx
        .insertInto('pedidos.zona_entrega')
        .values(
          e.zonas.map((z) => ({
            id: z.id,
            tenant_id: idTenant,
            loja_id: e.id,
            nome: z.nome,
            taxa: quantiaParaBanco(z.taxa),
            tempo_deslocamento_min: z.tempoMin,
            ativa: z.ativa,
          })),
        )
        .onConflict((oc) =>
          oc.column('id').doUpdateSet((eb) => ({
            nome: eb.ref('excluded.nome'),
            taxa: eb.ref('excluded.taxa'),
            tempo_deslocamento_min: eb.ref('excluded.tempo_deslocamento_min'),
            ativa: eb.ref('excluded.ativa'),
          })),
        )
        .execute();
    }
  }

  private async obterPedido(trx: Transaction<BancoDePedidos>, idPedido: string): Promise<Pedido> {
    const p = await trx.selectFrom('pedidos.pedido').selectAll().where('id', '=', idPedido).executeTakeFirst();
    if (!p) throw new NaoEncontrado('PEDIDO_INEXISTENTE', 'Pedido não encontrado.');

    const cliente = p.cliente_id
      ? await trx.selectFrom('pedidos.cliente').selectAll().where('id', '=', p.cliente_id).executeTakeFirst()
      : undefined;
    const endereco = p.endereco_id
      ? await trx
          .selectFrom('pedidos.endereco_entrega as e')
          .innerJoin('pedidos.zona_entrega as z', 'z.id', 'e.zona_id')
          .select([
            'e.id',
            'e.logradouro',
            'e.numero',
            'e.complemento',
            'e.bairro',
            'e.referencia',
            'e.latitude',
            'e.longitude',
            'e.precisao_m',
            'z.id as zona_id',
            'z.nome as zona_nome',
            'z.taxa as zona_taxa',
            'z.tempo_deslocamento_min as zona_tempo_min',
            'z.ativa as zona_ativa',
          ])
          .where('e.id', '=', p.endereco_id)
          .executeTakeFirst()
      : undefined;
    const linhas = await trx.selectFrom('pedidos.linha_item').selectAll().where('pedido_id', '=', p.id).orderBy('id').execute();
    const opcoes = await trx
      .selectFrom('pedidos.linha_opcao as o')
      .innerJoin('pedidos.linha_item as l', 'l.id', 'o.linha_id')
      .selectAll('o')
      .where('l.pedido_id', '=', p.id)
      .orderBy('o.opcao_id')
      .execute();

    const pedido = Pedido.reconstituir({
      id: p.id,
      status: p.status,
      criadoEm: p.criado_em,
      ...(p.tipo ? { tipo: p.tipo } : {}),
      ...(p.numero !== null ? { numero: p.numero } : {}),
      ...(p.data_numero ? { dataNumero: p.data_numero } : {}),
      ...(p.confirmado_em ? { confirmadoEm: p.confirmado_em } : {}),
      ...(p.tempo_estimado_min !== null ? { tempoEstimadoMin: p.tempo_estimado_min } : {}),
      ...(p.taxa_entrega !== null ? { taxaEntrega: quantiaDoBanco(p.taxa_entrega) } : {}),
      ...(p.observacao ? { observacao: p.observacao } : {}),
      ...(p.forma_pagamento ? { forma: p.forma_pagamento } : {}),
      ...(p.troco_para !== null ? { trocoPara: quantiaDoBanco(p.troco_para) } : {}),
      ...(p.pagamento_id ? { idPagamento: p.pagamento_id } : {}),
      ...(p.promocoes ? { promocoes: p.promocoes } : {}),
      ...(p.canal !== 'Site' ? { canal: p.canal } : {}),
      ...(p.modalidade_cartao ? { modalidadeDoCartao: p.modalidade_cartao } : {}),
      ...(p.fora_do_horario ? { foraDoHorario: true } : {}),
      ...(p.entrega_nao_feita_id && p.entrega_nao_feita_motivo && p.entrega_nao_feita_em
        ? { entregaNaoFeita: { idEntrega: p.entrega_nao_feita_id, motivo: p.entrega_nao_feita_motivo, em: p.entrega_nao_feita_em } }
        : {}),
      ...(p.cancelado_motivo && p.cancelado_em
        ? {
            cancelamento: {
              motivo: p.cancelado_motivo,
              em: p.cancelado_em,
              ...(p.cancelado_texto ? { texto: p.cancelado_texto } : {}),
              ...(p.cancelado_por_conta && p.cancelado_por_nome ? { quem: { id: p.cancelado_por_conta, nome: p.cancelado_por_nome } } : {}),
              ...(p.cancelado_devolucao ? { devolucao: p.cancelado_devolucao } : {}),
              ...(p.cancelado_compensacao ? { compensacao: p.cancelado_compensacao } : {}),
            },
          }
        : {}),
      ...(p.tempo_alterado_em ? { tempoAlteradoEm: p.tempo_alterado_em } : {}),
      ...(p.pix_divergente_valor !== null && p.pix_divergente_em
        ? { pixDivergente: { valorPago: quantiaDoBanco(p.pix_divergente_valor), em: p.pix_divergente_em } }
        : {}),
      linhas: linhas.map((l) =>
        LinhaDeItem.reconstituir({
          id: l.id,
          idItem: l.item_id,
          nomeItem: l.nome_item,
          ...(l.segundo_sabor_id && l.nome_segundo_sabor
            ? { idSegundoSabor: l.segundo_sabor_id, nomeSegundoSabor: l.nome_segundo_sabor }
            : {}),
          quantidade: l.quantidade,
          precoUnitario: quantiaDoBanco(l.preco_unitario),
          // Linhas de antes das promoções: a base é o próprio preço.
          precoBase: quantiaDoBanco(l.preco_base ?? l.preco_unitario),
          ...(l.preco_sem_promocao !== null ? { precoSemPromocao: quantiaDoBanco(l.preco_sem_promocao) } : {}),
          promocoes: l.promocoes,
          ...(l.componentes ? { componentes: l.componentes } : {}),
          ...(l.observacao ? { observacao: l.observacao } : {}),
          opcoes: opcoes
            .filter((o) => o.linha_id === l.id)
            .map((o) => ({ idOpcao: o.opcao_id, nome: o.nome, precoCobradoCentavos: quantiaDoBanco(o.preco_cobrado).centavos })),
        }),
      ),
      ...(cliente ? { cliente: Cliente.reconstituir({ id: cliente.id, nome: cliente.nome, telefone: cliente.telefone }) } : {}),
      ...(endereco
        ? {
            endereco: EnderecoDeEntrega.reconstituir(
              endereco.id,
              {
                logradouro: endereco.logradouro,
                numero: endereco.numero,
                bairro: endereco.bairro,
                ...(endereco.complemento ? { complemento: endereco.complemento } : {}),
                ...(endereco.referencia ? { referencia: endereco.referencia } : {}),
              },
              ZonaDeEntrega.reconstituir({
                id: endereco.zona_id,
                nome: endereco.zona_nome,
                taxa: quantiaDoBanco(endereco.zona_taxa),
                tempoMin: endereco.zona_tempo_min,
                ativa: endereco.zona_ativa,
              }),
              endereco.latitude !== null && endereco.longitude !== null
                ? pontoDoBanco(endereco.latitude, endereco.longitude, endereco.precisao_m)
                : undefined,
            ),
          }
        : {}),
    });
    this.versoesDePedido.set(pedido, p.versao);
    return pedido;
  }

  private async salvarPedido(trx: Transaction<BancoDePedidos>, pedido: Pedido, idLoja: string): Promise<void> {
    const { idTenant } = tenantAtual();
    const e = pedido.copiaDoEstado();

    // Cliente reconhecido pelo telefone (UNIQUE tenant_id, telefone): reaproveita o cadastro.
    let idCliente: string | null = null;
    if (e.cliente) {
      const c = await trx
        .insertInto('pedidos.cliente')
        .values({ id: e.cliente.id, tenant_id: idTenant, nome: e.cliente.nome, telefone: e.cliente.telefone.digitos })
        .onConflict((oc) => oc.columns(['tenant_id', 'telefone']).doUpdateSet((eb) => ({ nome: eb.ref('excluded.nome') })))
        .returning('id')
        .executeTakeFirstOrThrow();
      idCliente = c.id;
    }

    let idEndereco: string | null = null;
    if (e.endereco) {
      const d = e.endereco.dados;
      await trx
        .insertInto('pedidos.endereco_entrega')
        .values({
          id: e.endereco.id,
          tenant_id: idTenant,
          cliente_id: idCliente,
          zona_id: e.endereco.zona.id,
          logradouro: d.logradouro,
          numero: d.numero,
          complemento: d.complemento ?? null,
          bairro: d.bairro,
          referencia: d.referencia ?? null,
          latitude: e.endereco.ponto ? String(e.endereco.ponto.dados().latitude) : null,
          longitude: e.endereco.ponto ? String(e.endereco.ponto.dados().longitude) : null,
          precisao_m: e.endereco.ponto?.dados().precisaoM ?? null,
        })
        .onConflict((oc) => oc.column('id').doNothing())
        .execute();
      idEndereco = e.endereco.id;
    }

    const colunas = {
      cliente_id: idCliente,
      endereco_id: idEndereco,
      status: e.status,
      tipo: e.tipo ?? null,
      numero: e.numero ?? null,
      data_numero: e.dataNumero ?? null,
      confirmado_em: e.confirmadoEm ?? null,
      tempo_estimado_min: e.tempoEstimadoMin ?? null,
      taxa_entrega: e.taxaEntrega ? quantiaParaBanco(e.taxaEntrega) : null,
      observacao: e.observacao ?? null,
      forma_pagamento: e.forma ?? null,
      troco_para: e.trocoPara ? quantiaParaBanco(e.trocoPara) : null,
      pagamento_id: e.idPagamento ?? null,
      promocoes: e.promocoes ? JSON.stringify(e.promocoes) : null,
      canal: e.canal ?? 'Site',
      modalidade_cartao: e.modalidadeDoCartao ?? null,
      fora_do_horario: e.foraDoHorario ?? false,
      entrega_nao_feita_id: e.entregaNaoFeita?.idEntrega ?? null,
      entrega_nao_feita_motivo: e.entregaNaoFeita?.motivo ?? null,
      entrega_nao_feita_em: e.entregaNaoFeita?.em ?? null,
      cancelado_motivo: e.cancelamento?.motivo ?? null,
      cancelado_em: e.cancelamento?.em ?? null,
      cancelado_texto: e.cancelamento?.texto ?? null,
      cancelado_por_conta: e.cancelamento?.quem?.id ?? null,
      cancelado_por_nome: e.cancelamento?.quem?.nome ?? null,
      cancelado_devolucao: e.cancelamento?.devolucao ?? null,
      cancelado_compensacao: e.cancelamento?.compensacao ?? null,
      pix_divergente_valor: e.pixDivergente ? quantiaParaBanco(e.pixDivergente.valorPago) : null,
      pix_divergente_em: e.pixDivergente?.em ?? null,
      tempo_alterado_em: e.tempoAlteradoEm ?? null,
    };

    const versao = this.versoesDePedido.get(pedido);
    let idsDeLinhasGravadas: string[] = [];
    if (versao === undefined) {
      await trx
        .insertInto('pedidos.pedido')
        .values({ id: e.id, tenant_id: idTenant, loja_id: idLoja, criado_em: e.criadoEm, versao: 1, ...colunas })
        .execute();
      this.versoesDePedido.set(pedido, 1);
    } else {
      const anterior = await trx.selectFrom('pedidos.pedido').select('endereco_id').where('id', '=', e.id).executeTakeFirst();
      const r = await trx
        .updateTable('pedidos.pedido')
        .set({ ...colunas, versao: versao + 1 })
        .where('id', '=', e.id)
        .where('versao', '=', versao)
        .executeTakeFirst();
      if (r.numUpdatedRows === 0n) throw new ConflitoDeVersao();
      this.versoesDePedido.set(pedido, versao + 1);
      // O endereço trocado durante a montagem só pertencia a este pedido.
      if (anterior?.endereco_id && anterior.endereco_id !== idEndereco) {
        await trx.deleteFrom('pedidos.endereco_entrega').where('id', '=', anterior.endereco_id).execute();
      }
      idsDeLinhasGravadas = (await trx.selectFrom('pedidos.linha_item').select('id').where('pedido_id', '=', e.id).execute()).map(
        (l) => l.id,
      );
    }

    // Linhas são imutáveis: só entram as novas e saem as removidas (opções saem em cascata).
    const linhas = e.linhas.map((l) => l.copiaDoEstado());
    const atuais = new Set(linhas.map((l) => l.id));
    const removidas = idsDeLinhasGravadas.filter((id) => !atuais.has(id));
    if (removidas.length > 0) await trx.deleteFrom('pedidos.linha_item').where('id', 'in', removidas).execute();
    const gravadas = new Set(idsDeLinhasGravadas);
    const novas = linhas.filter((l) => !gravadas.has(l.id));
    if (novas.length > 0) {
      await trx
        .insertInto('pedidos.linha_item')
        .values(
          novas.map((l) => ({
            id: l.id,
            tenant_id: idTenant,
            pedido_id: e.id,
            item_id: l.idItem,
            nome_item: l.nomeItem,
            segundo_sabor_id: l.idSegundoSabor ?? null,
            nome_segundo_sabor: l.nomeSegundoSabor ?? null,
            quantidade: l.quantidade,
            preco_unitario: quantiaParaBanco(l.precoUnitario),
            preco_base: quantiaParaBanco(l.precoBase),
            preco_sem_promocao: l.precoSemPromocao ? quantiaParaBanco(l.precoSemPromocao) : null,
            promocoes: JSON.stringify(l.promocoes),
            componentes: l.componentes ? JSON.stringify(l.componentes) : null,
            observacao: l.observacao ?? null,
          })),
        )
        .execute();
      const opcoes = novas.flatMap((l) =>
        l.opcoes.map((o) => ({
          linha_id: l.id,
          opcao_id: o.idOpcao,
          tenant_id: idTenant,
          nome: o.nome,
          preco_cobrado: quantiaParaBanco(Quantia.deCentavos(o.precoCobradoCentavos)),
        })),
      );
      if (opcoes.length > 0) await trx.insertInto('pedidos.linha_opcao').values(opcoes).execute();
    }
  }

  private async publicar(trx: Transaction<BancoDePedidos>, evento: EventoDoComanda, idAgregado: string): Promise<void> {
    await trx
      .insertInto('pedidos.outbox')
      .values({
        id: evento.id,
        tenant_id: evento.idTenant,
        tipo: evento.tipo,
        agregado_id: idAgregado,
        payload: JSON.stringify(evento),
        publicado_em: null,
      })
      .execute();
  }

  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}
