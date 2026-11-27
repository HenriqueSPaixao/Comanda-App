import { type MomentoNaLoja, mesmoTexto } from '../../../comum/dominio/data';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import { type Vigencia, validarVigencia, valeNaVigencia } from './vigencia';

export type { Vigencia } from './vigencia';

/**
 * - Preco: preço promocional num item, numa categoria ou num tamanho. Serve ao "de/por"
 *   com período e à promoção de dia da semana ("Terça da pizza").
 * - SegundaPizza: desconto na mais barata de cada par de pizzas.
 * - EntregaGratis: zera a taxa a partir de um valor.
 */
export type TipoDePromocao = 'Preco' | 'SegundaPizza' | 'EntregaGratis';

/** Preco: PrecoFixo ("por R$ 39") ou Percentual. SegundaPizza: Percentual ou ValorFixo (R$ a menos). */
export type FormaDoDesconto = 'PrecoFixo' | 'Percentual' | 'ValorFixo';

export interface DadosDaPromocao {
  nome: string;
  tipo: TipoDePromocao;
  forma?: FormaDoDesconto;
  /** Centavos (PrecoFixo, ValorFixo) ou percentual inteiro (Percentual). */
  valor?: number;
  /** Entrega grátis: pedido a partir deste valor, em centavos. */
  aPartirDeCentavos?: number;
  idsCategorias: string[];
  idsItens: string[];
  /** Combos com preço promocional (só no tipo Preco). */
  idsCombos?: string[];
  /** Preço promocional só neste tamanho ("Grande"). */
  tamanho?: string;
  vigencia: Vigencia;
  /** Opções avançadas: soma com as outras promoções em vez de valer a menor. */
  acumula: boolean;
  /** A loja pode pausar sem apagar. */
  ativa: boolean;
}

const TAMANHO_DO_NOME = 40;
/** "R$ 10,00" sem o espaço quebrável no meio. */
const moeda = (centavos: number) => Quantia.deCentavos(centavos).formatar();

/**
 * Promoção cadastrada pela loja (RF-82). Entra e sai sozinha pelo relógio da loja.
 * Quem confere categorias, itens e tamanhos é o Cardápio, dono do agregado.
 */
export class Promocao {
  private constructor(
    readonly id: string,
    private dados: DadosDaPromocao,
  ) {}

  static criar(dados: DadosDaPromocao): Promocao {
    return new Promocao(novoId(), Promocao.validar(dados));
  }

  static reconstituir(id: string, dados: DadosDaPromocao): Promocao {
    return new Promocao(id, Promocao.copia(dados));
  }

  alterar(dados: DadosDaPromocao): void {
    this.dados = Promocao.validar(dados);
  }

  get nome(): string {
    return this.dados.nome;
  }
  get tipo(): TipoDePromocao {
    return this.dados.tipo;
  }
  get acumula(): boolean {
    return this.dados.acumula;
  }
  get tamanho(): string | undefined {
    return this.dados.tamanho;
  }
  get forma(): FormaDoDesconto | undefined {
    return this.dados.forma;
  }
  get valor(): number {
    return this.dados.valor ?? 0;
  }
  get aPartirDe(): Quantia {
    return Quantia.deCentavos(this.dados.aPartirDeCentavos ?? 0);
  }
  get idsCategorias(): readonly string[] {
    return this.dados.idsCategorias;
  }
  get idsItens(): readonly string[] {
    return this.dados.idsItens;
  }
  get idsCombos(): readonly string[] {
    return this.dados.idsCombos ?? [];
  }

  /** Cópia dos dados, para o repositório gravar e o painel mostrar. */
  estado(): DadosDaPromocao {
    return Promocao.copia(this.dados);
  }

  /** Vale neste momento? Ativa, dentro das datas, no dia da semana e no horário. */
  valeEm(momento: MomentoNaLoja): boolean {
    return this.dados.ativa && valeNaVigencia(this.dados.vigencia, momento);
  }

  /** O item entra na promoção pela lista de itens ou pela categoria inteira. */
  alcanca(idItem: string, idCategoria: string): boolean {
    return this.dados.idsItens.includes(idItem) || this.dados.idsCategorias.includes(idCategoria);
  }

  /** O combo apagado sai da promoção. */
  tirarCombo(idCombo: string): void {
    this.dados.idsCombos = (this.dados.idsCombos ?? []).filter((id) => id !== idCombo);
  }

  /** De/por num combo (RF-82): só promoções de preço sem tamanho. */
  alcancaCombo(idCombo: string): boolean {
    return this.dados.tipo === 'Preco' && !this.dados.tamanho && (this.dados.idsCombos ?? []).includes(idCombo);
  }

  /** Preço com esta promoção (tipo Preco). Indefinido quando ela não baixa o preço. */
  precoCom(preco: Quantia, nomeDoTamanho: string | undefined): Quantia | undefined {
    if (this.dados.tipo !== 'Preco') return undefined;
    if (this.dados.tamanho && !(nomeDoTamanho && mesmoTexto(this.dados.tamanho, nomeDoTamanho))) return undefined;
    const novo =
      this.dados.forma === 'PrecoFixo'
        ? Quantia.deCentavos(this.valor)
        : Quantia.deCentavos(Math.round((preco.centavos * (100 - this.valor)) / 100));
    return novo.menorQue(preco) ? novo : undefined;
  }

  /** Rótulo curto do selo do card: "Promoção", "2ª pizza −50%", "2ª pizza grátis". */
  rotulo(): string {
    if (this.dados.tipo === 'EntregaGratis') return 'Entrega grátis';
    if (this.dados.tipo === 'Preco') return 'Promoção';
    if (this.dados.forma === 'Percentual') return this.valor === 100 ? '2ª pizza grátis' : `2ª pizza −${this.valor}%`;
    return `2ª pizza −${moeda(this.valor)}`;
  }

  private static copia(dados: DadosDaPromocao): DadosDaPromocao {
    return {
      ...dados,
      idsCategorias: [...dados.idsCategorias],
      idsItens: [...dados.idsItens],
      idsCombos: [...(dados.idsCombos ?? [])],
      vigencia: { ...dados.vigencia, dias: [...dados.vigencia.dias] },
    };
  }

  private static validar(d: DadosDaPromocao): DadosDaPromocao {
    const nome = d.nome.trim().replace(/\s+/g, ' ');
    exigir(nome.length > 0, 'NOME_OBRIGATORIO', 'Informe o nome da promoção.');
    exigir(nome.length <= TAMANHO_DO_NOME, 'NOME_LONGO', `O nome da promoção tem no máximo ${TAMANHO_DO_NOME} caracteres.`);
    const limpo: DadosDaPromocao = {
      nome,
      tipo: d.tipo,
      idsCategorias: [...new Set(d.idsCategorias)],
      idsItens: [...new Set(d.idsItens)],
      idsCombos: d.tipo === 'Preco' ? [...new Set(d.idsCombos ?? [])] : [],
      vigencia: validarVigencia(d.vigencia),
      acumula: d.acumula,
      ativa: d.ativa,
    };
    const inteiro = (v: number | undefined): v is number => v !== undefined && Number.isSafeInteger(v);
    const temAlvo = limpo.idsCategorias.length + limpo.idsItens.length + (limpo.idsCombos ?? []).length > 0;

    if (d.tipo === 'Preco') {
      exigir(d.forma === 'PrecoFixo' || d.forma === 'Percentual', 'FORMA_INVALIDA', 'Escolha preço fixo ou percentual de desconto.');
      if (d.forma === 'PrecoFixo') {
        exigir(inteiro(d.valor) && d.valor > 0, 'VALOR_INVALIDO', 'Informe o preço promocional.');
      } else {
        exigir(inteiro(d.valor) && d.valor >= 1 && d.valor <= 99, 'PERCENTUAL_INVALIDO', 'O desconto vai de 1% a 99%.');
      }
      exigir(temAlvo, 'ALVO_OBRIGATORIO', 'Escolha as categorias, os itens ou os combos da promoção.');
      limpo.forma = d.forma;
      limpo.valor = d.valor;
      const tamanho = d.tamanho?.trim();
      if (tamanho) {
        exigir(tamanho.length <= TAMANHO_DO_NOME, 'TAMANHO_INVALIDO', 'Tamanho inválido.');
        limpo.tamanho = tamanho;
      }
    } else if (d.tipo === 'SegundaPizza') {
      exigir(d.forma === 'Percentual' || d.forma === 'ValorFixo', 'FORMA_INVALIDA', 'Escolha percentual ou valor fixo de desconto.');
      if (d.forma === 'Percentual') {
        exigir(inteiro(d.valor) && d.valor >= 1 && d.valor <= 100, 'PERCENTUAL_INVALIDO', 'O desconto vai de 1% a 100%.');
      } else {
        exigir(inteiro(d.valor) && d.valor > 0, 'VALOR_INVALIDO', 'Informe o valor do desconto.');
      }
      exigir(temAlvo, 'ALVO_OBRIGATORIO', 'Escolha as pizzas que entram na promoção.');
      limpo.forma = d.forma;
      limpo.valor = d.valor;
    } else {
      exigir(d.tipo === 'EntregaGratis', 'TIPO_INVALIDO', 'Tipo de promoção inválido.');
      exigir(
        inteiro(d.aPartirDeCentavos) && d.aPartirDeCentavos >= 0,
        'VALOR_INVALIDO',
        'Informe o valor do pedido a partir do qual a entrega é grátis.',
      );
      limpo.aPartirDeCentavos = d.aPartirDeCentavos;
      limpo.idsCategorias = [];
      limpo.idsItens = [];
    }
    return limpo;
  }
}
