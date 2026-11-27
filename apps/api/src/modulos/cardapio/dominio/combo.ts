import type { MomentoNaLoja } from '../../../comum/dominio/data';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import { type Vigencia, validarVigencia, valeNaVigencia } from './vigencia';

/** Grupo de escolha do combo: o cliente escolhe `quantidade` itens daqui (RF-81, regra 1). */
export interface GrupoDoCombo {
  id: string;
  /** "Pizza grande", "Refrigerante 2 L". */
  nome: string;
  quantidade: number;
  /** De onde vêm as escolhas: categorias inteiras e itens avulsos. */
  idsCategorias: string[];
  idsItens: string[];
  /** Grupo de pizza: o combo fixa o tamanho ("Grande"). */
  tamanho?: string;
  /** Item que custa a mais no combo ("+ R$ 15 se a pizza for Especial", regra 2). */
  acrescimos: { idItem: string; centavos: number }[];
}

/** O que o painel envia (PN-02). Grupo sem id é grupo novo. */
export interface DadosDoCombo {
  nome: string;
  descricao?: string;
  foto?: string;
  precoCentavos: number;
  grupos: (Omit<GrupoDoCombo, 'id'> & { id?: string })[];
  vigencia: Vigencia;
  /** A loja pode pausar sem apagar. */
  ativo: boolean;
}

export interface EstadoDoCombo extends Omit<DadosDoCombo, 'grupos'> {
  grupos: GrupoDoCombo[];
}

const GRUPOS_POR_COMBO = 6;
const ESCOLHAS_POR_GRUPO = 10;

/**
 * Combo com escolhas (RF-81): preço fechado e grupos de escolha. Quem confere
 * categorias, itens e tamanhos é o Cardápio, dono do agregado.
 */
export class Combo {
  private constructor(
    readonly id: string,
    private estado: EstadoDoCombo,
  ) {}

  static criar(dados: DadosDoCombo): Combo {
    return new Combo(novoId(), Combo.validar(dados));
  }

  static reconstituir(id: string, estado: EstadoDoCombo): Combo {
    return new Combo(id, Combo.copia(estado));
  }

  alterar(dados: DadosDoCombo): void {
    this.estado = Combo.validar(dados);
  }

  get nome(): string {
    return this.estado.nome;
  }
  get preco(): Quantia {
    return Quantia.deCentavos(this.estado.precoCentavos);
  }
  get grupos(): readonly GrupoDoCombo[] {
    return this.estado.grupos;
  }

  /** Cópia do estado, para o repositório gravar e o painel mostrar. */
  copiaDoEstado(): EstadoDoCombo {
    return Combo.copia(this.estado);
  }

  /** Vale neste momento: ativo, dentro das datas, no dia e no horário. */
  valeEm(momento: MomentoNaLoja): boolean {
    return this.estado.ativo && valeNaVigencia(this.estado.vigencia, momento);
  }

  grupo(idGrupo: string): GrupoDoCombo {
    const grupo = this.estado.grupos.find((g) => g.id === idGrupo);
    exigir(grupo, 'GRUPO_INEXISTENTE', `Escolha inválida no ${this.nome}.`);
    return grupo;
  }

  /** Acréscimo do item no grupo; zero quando a loja não marcou. */
  acrescimo(grupo: GrupoDoCombo, idItem: string): Quantia {
    return Quantia.deCentavos(grupo.acrescimos.find((a) => a.idItem === idItem)?.centavos ?? 0);
  }

  private static copia(estado: EstadoDoCombo): EstadoDoCombo {
    return {
      ...estado,
      vigencia: { ...estado.vigencia, dias: [...estado.vigencia.dias] },
      grupos: estado.grupos.map((g) => ({
        ...g,
        idsCategorias: [...g.idsCategorias],
        idsItens: [...g.idsItens],
        acrescimos: g.acrescimos.map((a) => ({ ...a })),
      })),
    };
  }

  private static validar(d: DadosDoCombo): EstadoDoCombo {
    const nome = d.nome.trim().replace(/\s+/g, ' ');
    exigir(nome.length > 0, 'NOME_OBRIGATORIO', 'Informe o nome do combo.');
    exigir(nome.length <= 60, 'NOME_LONGO', 'O nome do combo tem no máximo 60 caracteres.');
    exigir((d.descricao ?? '').length <= 400, 'DESCRICAO_LONGA', 'A descrição tem no máximo 400 caracteres.');
    exigir(
      Number.isSafeInteger(d.precoCentavos) && d.precoCentavos > 0,
      'PRECO_OBRIGATORIO',
      'Informe o preço do combo.',
    );
    exigir(d.grupos.length > 0, 'GRUPOS_OBRIGATORIOS', 'O combo precisa de pelo menos um grupo de escolha.');
    exigir(d.grupos.length <= GRUPOS_POR_COMBO, 'GRUPOS_DEMAIS', `O combo tem no máximo ${GRUPOS_POR_COMBO} grupos.`);

    const grupos = d.grupos.map((g): GrupoDoCombo => {
      const nomeDoGrupo = g.nome.trim().replace(/\s+/g, ' ');
      exigir(nomeDoGrupo.length > 0, 'NOME_OBRIGATORIO', 'Dê um nome a cada grupo ("Pizza grande", "Refrigerante").');
      exigir(nomeDoGrupo.length <= 40, 'NOME_LONGO', 'O nome do grupo tem no máximo 40 caracteres.');
      exigir(
        Number.isInteger(g.quantidade) && g.quantidade >= 1 && g.quantidade <= ESCOLHAS_POR_GRUPO,
        'QUANTIDADE_INVALIDA',
        `Em ${nomeDoGrupo}, o cliente escolhe de 1 a ${ESCOLHAS_POR_GRUPO} itens.`,
      );
      const idsCategorias = [...new Set(g.idsCategorias)];
      const idsItens = [...new Set(g.idsItens)];
      exigir(idsCategorias.length + idsItens.length > 0, 'ALVO_OBRIGATORIO', `Escolha as categorias ou os itens de ${nomeDoGrupo}.`);
      const acrescimos = new Map<string, number>();
      for (const a of g.acrescimos) {
        exigir(
          Number.isSafeInteger(a.centavos) && a.centavos >= 0,
          'ACRESCIMO_INVALIDO',
          `Acréscimo inválido em ${nomeDoGrupo}.`,
        );
        if (a.centavos > 0) acrescimos.set(a.idItem, a.centavos);
      }
      const grupo: GrupoDoCombo = {
        id: g.id ?? novoId(),
        nome: nomeDoGrupo,
        quantidade: g.quantidade,
        idsCategorias,
        idsItens,
        acrescimos: [...acrescimos].map(([idItem, centavos]) => ({ idItem, centavos })),
      };
      const tamanho = g.tamanho?.trim();
      if (tamanho) grupo.tamanho = tamanho;
      return grupo;
    });
    exigir(new Set(grupos.map((g) => g.id)).size === grupos.length, 'GRUPO_REPETIDO', 'Grupo repetido no combo.');

    const estado: EstadoDoCombo = {
      nome,
      precoCentavos: d.precoCentavos,
      grupos,
      vigencia: validarVigencia(d.vigencia),
      ativo: d.ativo,
    };
    if (d.descricao?.trim()) estado.descricao = d.descricao.trim();
    const foto = d.foto?.trim();
    if (foto) {
      exigir(foto.length <= 300, 'FOTO_LONGA', 'O endereço da foto tem no máximo 300 caracteres.');
      exigir(/^(\/|https:\/\/)/.test(foto), 'FOTO_INVALIDA', 'A foto deve ser um endereço https ou um caminho do próprio site.');
      estado.foto = foto;
    }
    return estado;
  }
}
