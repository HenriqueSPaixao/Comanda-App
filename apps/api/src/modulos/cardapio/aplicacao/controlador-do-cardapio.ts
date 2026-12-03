import type { EscolhaNoCombo, ItemCotado, PromocoesDoPedido, TenantProvisionado } from '@comanda/contratos';
import { Quantia } from '../../../comum/dominio/quantia';
import type { FachadaDoCardapio } from '../../../comum/fachadas';
import { Cardapio, type ForaDoCardapio, type VisaoDaPromocao, type VisaoDoCardapio, type VisaoDoComboNoPainel } from '../dominio/cardapio';
import type { DadosDoCombo } from '../dominio/combo';
import type { DadosDaPromocao } from '../dominio/promocao';
import type { RepositorioDeCardapios } from '../infra/repositorio-de-cardapios';

/** Dados do item como chegam da tela PN-02 (dinheiro em centavos). */
export interface EntradaDoItem {
  nome: string;
  descricao?: string;
  precoCentavos?: number;
  foto?: string;
  admiteMeioAMeio: boolean;
  idsOpcoes: string[];
}

/**
 * ControladorDoCardapio: a Fachada do módulo Cardápio (artefato 18 §3.1).
 * Cada método é uma operação do sistema, numa transação: obter, mudar, salvar
 * (diagramas de colaboração DC-04 a DC-08).
 */
export class ControladorDoCardapio implements FachadaDoCardapio {
  constructor(
    private readonly repositorio: RepositorioDeCardapios,
    private readonly relogio: () => Date = () => new Date(),
  ) {}

  /** Loja nova cadastrada no console (UC20): nasce com o cardápio vazio, para o gestor montar. */
  aoReceberTenantProvisionado(evento: TenantProvisionado): Promise<void> {
    return this.repositorio.emTransacao(async (s) => {
      if (!(await s.registrarNaInbox(evento.id, 'cardapio'))) return;
      if (await s.existe()) return;
      await s.salvar(Cardapio.criar(evento.dados.idTenant));
    });
  }

  /** DC-04, com os preços das promoções que valem agora. */
  consultarCardapio(): Promise<VisaoDoCardapio> {
    return this.repositorio.emTransacao(async (s) => (await s.obter()).visao(this.relogio()));
  }

  /** Catálogo de opções, para a tela de edição do item (PN-02). */
  consultarOpcoes(): Promise<{ id: string; nome: string; tipo: string; faixa?: string; precoCentavos: number }[]> {
    return this.repositorio.emTransacao(async (s) =>
      (await s.obter()).catalogoDeOpcoes.map((o) => ({
        id: o.id,
        nome: o.nome,
        tipo: o.tipo,
        ...(o.faixa ? { faixa: o.faixa } : {}),
        precoCentavos: o.precoAdicional.centavos,
      })),
    );
  }

  /** DC-05. */
  salvarCategoria(idCategoria: string | undefined, nome: string, ordemExibicao: number): Promise<{ id: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      const categoria = cardapio.salvarCategoria(idCategoria, nome, ordemExibicao);
      await s.salvar(cardapio);
      return { id: categoria.id };
    });
  }

  /** DC-06. */
  salvarItem(idCategoria: string, idItem: string | undefined, entrada: EntradaDoItem): Promise<{ id: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      const item = cardapio.salvarItem(idCategoria, idItem, {
        nome: entrada.nome,
        admiteMeioAMeio: entrada.admiteMeioAMeio,
        idsOpcoes: entrada.idsOpcoes,
        ...(entrada.descricao !== undefined ? { descricao: entrada.descricao } : {}),
        ...(entrada.foto !== undefined ? { foto: entrada.foto } : {}),
        ...(entrada.precoCentavos !== undefined ? { preco: Quantia.deCentavos(entrada.precoCentavos) } : {}),
      });
      await s.salvar(cardapio);
      return { id: item.id };
    });
  }

  /** DC-07 (CO-04). */
  marcarEsgotado(idItem: string): Promise<{ nome: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      const item = cardapio.item(idItem);
      item.marcarEsgotado();
      await s.salvar(cardapio);
      return { nome: item.nome };
    });
  }

  marcarDisponivel(idItem: string): Promise<{ nome: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      const item = cardapio.item(idItem);
      item.marcarDisponivel();
      await s.salvar(cardapio);
      return { nome: item.nome };
    });
  }

  /** 02/12/2026: tirar do cardápio sem apagar, e pôr de volta (PN-01 e PN-02). */
  tirarItem(idItem: string): Promise<{ nome: string }> {
    return this.mudar((c) => c.tirarItem(idItem, this.relogio()));
  }

  voltarComItem(idItem: string): Promise<{ nome: string }> {
    return this.mudar((c) => c.voltarComItem(idItem));
  }

  tirarCategoria(idCategoria: string): Promise<{ nome: string }> {
    return this.mudar((c) => c.tirarCategoria(idCategoria, this.relogio()));
  }

  voltarComCategoria(idCategoria: string): Promise<{ nome: string }> {
    return this.mudar((c) => c.voltarComCategoria(idCategoria));
  }

  consultarForaDoCardapio(): Promise<ForaDoCardapio> {
    return this.repositorio.emTransacao(async (s) => (await s.obter()).foraDoCardapio());
  }

  /** Obtém, muda, salva e devolve o nome do que mudou (para a frase do registro, RF-74). */
  private mudar(mudanca: (cardapio: Cardapio) => { nome: string }): Promise<{ nome: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      const { nome } = mudanca(cardapio);
      await s.salvar(cardapio);
      return { nome };
    });
  }

  /** RF-83: etiquetas da loja (PN-01). */
  cadastrarEtiqueta(nome: string): Promise<{ id: string; nome: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      const etiqueta = cardapio.cadastrarEtiqueta(nome);
      await s.salvar(cardapio);
      return { id: etiqueta.id, nome: etiqueta.nome };
    });
  }

  renomearEtiqueta(idEtiqueta: string, nome: string): Promise<{ id: string; nome: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      const etiqueta = cardapio.renomearEtiqueta(idEtiqueta, nome);
      await s.salvar(cardapio);
      return { id: etiqueta.id, nome: etiqueta.nome };
    });
  }

  removerEtiqueta(idEtiqueta: string): Promise<{ nome: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      const { nome } = cardapio.removerEtiqueta(idEtiqueta);
      await s.salvar(cardapio);
      return { nome };
    });
  }

  marcarEtiquetas(idItem: string, idsEtiquetas: string[]): Promise<{ nome: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      const { nome } = cardapio.marcarEtiquetas(idItem, idsEtiquetas);
      await s.salvar(cardapio);
      return { nome };
    });
  }

  /** RF-82: promoções da loja (PN-02). */
  listarPromocoes(): Promise<VisaoDaPromocao[]> {
    return this.repositorio.emTransacao(async (s) => (await s.obter()).visaoDasPromocoes(this.relogio()));
  }

  cadastrarPromocao(dados: DadosDaPromocao): Promise<VisaoDaPromocao> {
    return this.mudarPromocao((cardapio) => cardapio.cadastrarPromocao(dados).id);
  }

  alterarPromocao(idPromocao: string, dados: DadosDaPromocao): Promise<VisaoDaPromocao> {
    return this.mudarPromocao((cardapio) => cardapio.alterarPromocao(idPromocao, dados).id);
  }

  removerPromocao(idPromocao: string): Promise<{ nome: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      const { nome } = cardapio.removerPromocao(idPromocao);
      await s.salvar(cardapio);
      return { nome };
    });
  }

  /** DC-08: Fachada usada pelo módulo Pedidos (CardapioRemoto = FachadaDoCardapio injetada). */
  cotar(idItem: string, idsOpcoes: string[], idSegundoSabor?: string): Promise<ItemCotado> {
    return this.repositorio.emTransacao(async (s) =>
      (await s.obter()).cotar(idItem, idsOpcoes, idSegundoSabor, this.relogio()),
    );
  }

  /** RF-81: combos da loja (PN-02). */
  listarCombos(): Promise<VisaoDoComboNoPainel[]> {
    return this.repositorio.emTransacao(async (s) => (await s.obter()).visaoDosCombos(this.relogio()));
  }

  cadastrarCombo(dados: DadosDoCombo): Promise<VisaoDoComboNoPainel> {
    return this.mudarCombo((cardapio) => cardapio.cadastrarCombo(dados).id);
  }

  alterarCombo(idCombo: string, dados: DadosDoCombo): Promise<VisaoDoComboNoPainel> {
    return this.mudarCombo((cardapio) => cardapio.alterarCombo(idCombo, dados).id);
  }

  removerCombo(idCombo: string): Promise<{ nome: string }> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      const { nome } = cardapio.removerCombo(idCombo);
      await s.salvar(cardapio);
      return { nome };
    });
  }

  /** Fachada usada pelo Pedidos: o combo com as escolhas do cliente (RF-81). */
  cotarCombo(idCombo: string, escolhas: EscolhaNoCombo[]): Promise<ItemCotado> {
    return this.repositorio.emTransacao(async (s) => (await s.obter()).cotarCombo(idCombo, escolhas, this.relogio()));
  }

  /** Fachada usada pelo Pedidos: 2ª pizza e entrega grátis valendo agora (RF-82). */
  promocoesDoPedido(): Promise<PromocoesDoPedido> {
    return this.repositorio.emTransacao(async (s) => (await s.obter()).promocoesDoPedido(this.relogio()));
  }

  private mudarCombo(mudar: (cardapio: Cardapio) => string): Promise<VisaoDoComboNoPainel> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      const id = mudar(cardapio);
      await s.salvar(cardapio);
      const visao = cardapio.visaoDosCombos(this.relogio()).find((c) => c.id === id);
      if (!visao) throw new Error('Combo salvo sem aparecer na lista.');
      return visao;
    });
  }

  private mudarPromocao(mudar: (cardapio: Cardapio) => string): Promise<VisaoDaPromocao> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      const id = mudar(cardapio);
      await s.salvar(cardapio);
      const visao = cardapio.visaoDasPromocoes(this.relogio()).find((p) => p.id === id);
      if (!visao) throw new Error('Promoção salva sem aparecer na lista.');
      return visao;
    });
  }
}
