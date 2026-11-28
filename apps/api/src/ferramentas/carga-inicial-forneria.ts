import { executarNoTenant } from '../comum/infra/contexto-do-tenant';
import { Quantia } from '../comum/dominio/quantia';
import { Cardapio } from '../modulos/cardapio/dominio/cardapio';
import type { RepositorioDeCardapios } from '../modulos/cardapio/infra/repositorio-de-cardapios';
import { HorarioDeFuncionamento } from '../modulos/pedidos/dominio/horario-de-funcionamento';
import { Loja } from '../modulos/pedidos/dominio/loja';
import type { RepositorioDePedidos } from '../modulos/pedidos/infra/repositorio-de-pedidos';
import { Tenant } from '../modulos/plataforma/dominio/tenant';
import type { RepositorioDeTenants } from '../modulos/plataforma/infra/repositorio-de-tenants';

const reais = Quantia.deReais;

/**
 * Fotos de demonstração: recortes do Instagram da loja, em baixa resolução, guardados
 * em design-system/forneria-guadalupe/project/assets/Fotos (copiados para
 * apps/web/public/fotos/forneria). Das pizzas, só existem estas quatro.
 * - Guadalupe, Sertaneja e Nutella com M&M seguem o README do design system (a confirmar).
 * - A foto de milho, cebola e azeitona é de sabor não identificado; vai na Portuguesa,
 *   a mais parecida, até a loja dizer qual é.
 * - Provisórias (decisão de 18/11/2026): as pizzas sem foto própria repetem a mais
 *   parecida até chegarem as fotos certas.
 * - Refrigerantes 2 L: fotos de produto enviadas pelo dono do produto em 19/11/2026,
 *   só em apps/web/public/fotos/forneria.
 */
const FOTOS_DE_DEMONSTRACAO: Record<string, string> = {
  Guadalupe: '/fotos/forneria/guadalupe.jpg',
  Sertaneja: '/fotos/forneria/sertaneja.jpg',
  Portuguesa: '/fotos/forneria/milho-cebola-azeitona.jpg',
  'Nutella com M&M': '/fotos/forneria/nutella-mm.jpg',
  // Repetidas, provisórias:
  Calabresa: '/fotos/forneria/guadalupe.jpg',
  Camarão: '/fotos/forneria/milho-cebola-azeitona.jpg',
  Marguerita: '/fotos/forneria/milho-cebola-azeitona.jpg',
  KitKat: '/fotos/forneria/nutella-mm.jpg',
  'Coca-Cola 2 L': '/fotos/forneria/coca-cola-2l.jpg',
  'Guaraná Antarctica 2 L': '/fotos/forneria/guarana-antarctica-2l.jpg',
};

/** Põe as fotos nos itens que ainda não têm foto. Não troca foto já definida. */
async function aplicarFotosDeDemonstracao(
  cardapios: RepositorioDeCardapios,
  contexto: { idTenant: string; nome: string; dominio: string },
): Promise<number> {
  return executarNoTenant(contexto, () =>
    cardapios.emTransacao(async (sessao) => {
      const cardapio = await sessao.obter();
      let alterados = 0;
      for (const categoria of cardapio.todasAsCategorias) {
        for (const item of categoria.todosOsItens) {
          const foto = FOTOS_DE_DEMONSTRACAO[item.nome];
          if (foto && !item.foto) {
            item.definirFoto(foto);
            alterados += 1;
          }
        }
      }
      if (alterados > 0) await sessao.salvar(cardapio);
      return alterados;
    }),
  );
}

/**
 * Regras de entrega PROVISÓRIAS (decisão de 18/11/2026: seguir a rodada 2 sem os dados
 * reais). Bairros, taxas, pedido mínimo, tempo e horário são exemplos até a Forneria
 * passar os dela. O horário largo (todo dia, 10h à meia-noite) deixa testar a loja de
 * dia; o real de uma pizzaria costuma ser só à noite.
 */
const LOJA_PROVISORIA = {
  pedidoMinimo: reais(0), // sem pedido mínimo (decisão de 18/11); a regra continua disponível (R4.2)
  tempoPreparoMin: 40,
  horario: 'dom=10:00-24:00;seg=10:00-24:00;ter=10:00-24:00;qua=10:00-24:00;qui=10:00-24:00;sex=10:00-24:00;sab=10:00-24:00',
  zonas: [
    ['Centro', 5],
    ['Setor Norte', 7],
    ['Setor Sul', 7],
    ['Jardim das Flores', 10],
  ] as const,
};

/**
 * Capa e logo do cabeçalho (design system: foto do forno e logo branco).
 * A foto é um recorte do Instagram em ~350 px; trocar pela original quando a loja enviar.
 */
const IDENTIDADE_DA_FORNERIA = {
  capa: '/fotos/forneria/capa-forno.jpg',
  logo: '/fotos/forneria/logo-branco.png',
  // Ícone do app instalável (27/11/2026): o logo branco sobre o vermelho da marca.
  icone: '/fotos/forneria/icone-512.png',
};

/**
 * Cria a loja do módulo Pedidos se ela ainda não existe. Não troca loja já
 * configurada; só põe capa e logo numa loja que ainda não tem nenhum dos dois.
 */
async function garantirLoja(
  pedidos: RepositorioDePedidos,
  contexto: { idTenant: string; nome: string; dominio: string },
): Promise<{ lojaCriada: boolean; identidadeAplicada: boolean }> {
  return executarNoTenant(contexto, () =>
    pedidos.emTransacao(async (sessao) => {
      if (await sessao.existeLoja()) {
        const loja = await sessao.loja();
        if (loja.capa || loja.logo) {
          if (loja.icone) return { lojaCriada: false, identidadeAplicada: false };
          // O ícone chegou depois da capa e do logo (27/11/2026): entra sem mexer neles.
          loja.definirIdentidade({ ...(loja.capa ? { capa: loja.capa } : {}), ...(loja.logo ? { logo: loja.logo } : {}), icone: IDENTIDADE_DA_FORNERIA.icone });
          await sessao.salvarLoja(loja);
          return { lojaCriada: false, identidadeAplicada: true };
        }
        loja.definirIdentidade(IDENTIDADE_DA_FORNERIA);
        await sessao.salvarLoja(loja);
        return { lojaCriada: false, identidadeAplicada: true };
      }
      const loja = Loja.criar(contexto.idTenant, contexto.nome, new Date());
      loja.definirRegrasDeEntrega(LOJA_PROVISORIA.pedidoMinimo, LOJA_PROVISORIA.tempoPreparoMin);
      loja.definirHorario(HorarioDeFuncionamento.deTexto(LOJA_PROVISORIA.horario));
      loja.definirIdentidade(IDENTIDADE_DA_FORNERIA);
      for (const [bairro, taxa] of LOJA_PROVISORIA.zonas) loja.cadastrarZona(bairro, reais(taxa));
      await sessao.salvarLoja(loja);
      return { lojaCriada: true, identidadeAplicada: true };
    }),
  );
}

/**
 * Carga inicial do Ciclo 1 (configurar a loja, UC10, é do Ciclo 2): o tenant
 * piloto e o cardápio real da Forneria Guadalupe, do cardápio impresso e do
 * design system. Só roda se o domínio ainda não existe.
 *
 * Dados fictícios: o CNPJ (válido, de teste) e o domínio local.
 * Fica de fora a nota das seções de pizza ("Todas com mussarela, molho e orégano,
 * salvo indicação"): o modelo ainda não tem nota por categoria.
 * A confirmar com a Forneria: tamanhos e preços das pizzas doces (entram com preço único).
 */
export async function carregarForneria(
  tenants: RepositorioDeTenants,
  cardapios: RepositorioDeCardapios,
  pedidos: RepositorioDePedidos,
  dominio: string,
): Promise<{ resultado: 'carregado' | 'ja-existia'; fotosNovas: number; lojaCriada: boolean; identidadeAplicada: boolean }> {
  const existente = await tenants.porDominio(dominio);
  if (existente) {
    const contexto = { idTenant: existente.id, nome: existente.nome, dominio };
    const fotosNovas = await aplicarFotosDeDemonstracao(cardapios, contexto);
    return { resultado: 'ja-existia', fotosNovas, ...(await garantirLoja(pedidos, contexto)) };
  }

  const tenant = Tenant.criar({ nome: 'Forneria Guadalupe', documento: '11.222.333/0001-81' }, dominio, new Date());
  await tenants.salvar(tenant);

  await executarNoTenant({ idTenant: tenant.id, nome: tenant.nome, dominio }, () =>
    cardapios.emTransacao(async (sessao) => {
      const c = Cardapio.criar(tenant.id);

      const tradicionais = ['Pequena', 'Média', 'Grande'].map((nome, i) =>
        c.cadastrarOpcao(nome, 'Tamanho', reais([43, 46, 49][i] ?? 0), 'Tradicionais'),
      );
      const especiais = ['Pequena', 'Média', 'Grande'].map((nome, i) =>
        c.cadastrarOpcao(nome, 'Tamanho', reais([60, 64, 69][i] ?? 0), 'Especiais'),
      );
      const bordasSalgadas = (
        [
          ['Catupiry', 10],
          ['Catupiry com pimenta biquinho', 10],
          ['Catupiry com alho-poró', 10],
          ['Mussarela', 12],
          ['4 Queijos', 10],
          ['Cheddar', 10],
          ['Cream Cheese', 15],
        ] as const
      ).map(([nome, preco]) => c.cadastrarOpcao(nome, 'Borda', reais(preco)));
      const bordaChocolate = c.cadastrarOpcao('Chocolate', 'Borda', reais(10));

      const idsTradicional = [...tradicionais, ...bordasSalgadas].map((o) => o.id);
      const idsEspecial = [...especiais, ...bordasSalgadas].map((o) => o.id);

      const chef = c.salvarCategoria(undefined, 'Especiais do chef', 1);
      const trad = c.salvarCategoria(undefined, 'Pizzas tradicionais', 2);
      const doces = c.salvarCategoria(undefined, 'Pizzas doces', 3);
      const bebidas = c.salvarCategoria(undefined, 'Bebidas', 4);

      const pizza = (categoria: string, nome: string, descricao: string, idsOpcoes: string[]) =>
        c.salvarItem(categoria, undefined, { nome, descricao, admiteMeioAMeio: true, idsOpcoes });

      pizza(chef.id, 'Guadalupe', 'Calabresa, catupiry, bacon, milho, pimenta seca e azeitona.', idsEspecial);
      pizza(chef.id, 'Sertaneja', 'Carne seca, pimenta biquinho, cebola e azeitona.', idsEspecial);
      pizza(chef.id, 'Camarão', 'Camarão e catupiry.', idsEspecial);
      pizza(trad.id, 'Calabresa', 'Calabresa, azeitona e cebola.', idsTradicional);
      pizza(trad.id, 'Portuguesa', 'Presunto, ovo, cebola e azeitona.', idsTradicional);
      pizza(trad.id, 'Marguerita', 'Catupiry, tomate-cereja, manjericão e azeitona.', idsTradicional);

      c.salvarItem(doces.id, undefined, {
        nome: 'Nutella com M&M',
        descricao: 'Base com creme de leite, mussarela, Nutella e M&M.',
        preco: reais(49),
        admiteMeioAMeio: false,
        idsOpcoes: [bordaChocolate.id],
      });
      c.salvarItem(doces.id, undefined, {
        nome: 'KitKat',
        descricao: 'Creme de leite, chocolate ao leite e KitKat.',
        preco: reais(43),
        admiteMeioAMeio: false,
        idsOpcoes: [bordaChocolate.id],
      });
      c.salvarItem(bebidas.id, undefined, { nome: 'Coca-Cola 2 L', preco: reais(12), admiteMeioAMeio: false, idsOpcoes: [] });
      c.salvarItem(bebidas.id, undefined, {
        nome: 'Guaraná Antarctica 2 L',
        preco: reais(10),
        admiteMeioAMeio: false,
        idsOpcoes: [],
      });

      await sessao.salvar(c);
    }),
  );
  const contexto = { idTenant: tenant.id, nome: tenant.nome, dominio };
  const fotosNovas = await aplicarFotosDeDemonstracao(cardapios, contexto);
  return { resultado: 'carregado', fotosNovas, ...(await garantirLoja(pedidos, contexto)) };
}
