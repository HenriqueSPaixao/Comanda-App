import type { ItemCotado } from '@comanda/contratos';
import { Quantia } from '../../../comum/dominio/quantia';
import type { FachadaDoCardapio } from '../../../comum/fachadas';
import type { VisaoDoCardapio } from '../dominio/cardapio';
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
  constructor(private readonly repositorio: RepositorioDeCardapios) {}

  /** DC-04. */
  consultarCardapio(): Promise<VisaoDoCardapio> {
    return this.repositorio.emTransacao(async (s) => (await s.obter()).visao());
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
  marcarEsgotado(idItem: string): Promise<void> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      cardapio.item(idItem).marcarEsgotado();
      await s.salvar(cardapio);
    });
  }

  marcarDisponivel(idItem: string): Promise<void> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      cardapio.item(idItem).marcarDisponivel();
      await s.salvar(cardapio);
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

  removerEtiqueta(idEtiqueta: string): Promise<void> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      cardapio.removerEtiqueta(idEtiqueta);
      await s.salvar(cardapio);
    });
  }

  marcarEtiquetas(idItem: string, idsEtiquetas: string[]): Promise<void> {
    return this.repositorio.emTransacao(async (s) => {
      const cardapio = await s.obter();
      cardapio.marcarEtiquetas(idItem, idsEtiquetas);
      await s.salvar(cardapio);
    });
  }

  /** DC-08: Fachada usada pelo módulo Pedidos (CardapioRemoto = FachadaDoCardapio injetada). */
  cotar(idItem: string, idsOpcoes: string[], idSegundoSabor?: string): Promise<ItemCotado> {
    return this.repositorio.emTransacao(async (s) => (await s.obter()).cotar(idItem, idsOpcoes, idSegundoSabor));
  }
}
