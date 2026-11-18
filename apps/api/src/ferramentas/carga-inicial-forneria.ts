import { executarNoTenant } from '../comum/infra/contexto-do-tenant';
import { Quantia } from '../comum/dominio/quantia';
import { Cardapio } from '../modulos/cardapio/dominio/cardapio';
import type { RepositorioDeCardapios } from '../modulos/cardapio/infra/repositorio-de-cardapios';
import { Tenant } from '../modulos/plataforma/dominio/tenant';
import type { RepositorioDeTenants } from '../modulos/plataforma/infra/repositorio-de-tenants';

const reais = Quantia.deReais;

/**
 * Fotos de demonstração: recortes do Instagram da loja, em baixa resolução, guardados
 * em design-system/forneria-guadalupe/project/assets/Fotos (copiados para
 * apps/web/public/fotos/forneria). Só existem estas quatro.
 * - Guadalupe, Sertaneja e Nutella com M&M seguem o README do design system (a confirmar).
 * - A foto de milho, cebola e azeitona é de sabor não identificado; vai na Portuguesa,
 *   a mais parecida, até a loja dizer qual é.
 * - Provisórias (decisão de 18/11/2026): as pizzas sem foto própria repetem a mais
 *   parecida até chegarem as fotos certas. Bebidas ficam sem foto.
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
  dominio: string,
): Promise<{ resultado: 'carregado' | 'ja-existia'; fotosNovas: number }> {
  const existente = await tenants.porDominio(dominio);
  if (existente) {
    const fotosNovas = await aplicarFotosDeDemonstracao(cardapios, {
      idTenant: existente.id,
      nome: existente.nome,
      dominio,
    });
    return { resultado: 'ja-existia', fotosNovas };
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
  const fotosNovas = await aplicarFotosDeDemonstracao(cardapios, { idTenant: tenant.id, nome: tenant.nome, dominio });
  return { resultado: 'carregado', fotosNovas };
}
