import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { diaNaLoja, mesmoTexto } from '../../../comum/dominio/data';
import { novoId } from '../../../comum/dominio/id';
import { Quantia } from '../../../comum/dominio/quantia';
import type { HorarioDeFuncionamento, SituacaoDaLoja } from './horario-de-funcionamento';
import { Pedido } from './pedido';
import { ZonaDeEntrega } from './zona-de-entrega';

export interface EstadoDaLoja {
  id: string;
  idTenant: string;
  nome: string;
  pedidoMinimo: Quantia;
  tempoPreparoPadraoMin: number;
  ultimoNumeroDoDia: number;
  dataUltimoNumero: string;
  zonas: ZonaDeEntrega[];
  /** Sem horário cadastrado, a loja não bloqueia pedidos por horário. */
  horario?: HorarioDeFuncionamento;
}

/** A loja do tenant: regras de entrega, zonas e numeração diária dos pedidos. */
export class Loja {
  private constructor(private readonly estado: EstadoDaLoja) {}

  /** DC-09: nasce quando o tenant é provisionado. */
  static criar(idTenant: string, nome: string, agora: Date): Loja {
    exigir(nome.trim().length > 0, 'NOME_OBRIGATORIO', 'Informe o nome da loja.');
    return new Loja({
      id: novoId(),
      idTenant,
      nome: nome.trim(),
      pedidoMinimo: Quantia.ZERO,
      tempoPreparoPadraoMin: 40,
      ultimoNumeroDoDia: 0,
      dataUltimoNumero: diaNaLoja(agora),
      zonas: [],
    });
  }

  static reconstituir(estado: EstadoDaLoja): Loja {
    return new Loja({ ...estado, zonas: [...estado.zonas] });
  }

  get id(): string {
    return this.estado.id;
  }
  get idTenant(): string {
    return this.estado.idTenant;
  }
  get nome(): string {
    return this.estado.nome;
  }
  get tempoPreparoPadraoMin(): number {
    return this.estado.tempoPreparoPadraoMin;
  }
  get horario(): HorarioDeFuncionamento | undefined {
    return this.estado.horario;
  }
  get pedidoMinimo(): Quantia {
    return this.estado.pedidoMinimo;
  }
  get zonas(): readonly ZonaDeEntrega[] {
    return this.estado.zonas;
  }
  get ultimoNumeroDoDia(): number {
    return this.estado.ultimoNumeroDoDia;
  }
  get dataUltimoNumero(): string {
    return this.estado.dataUltimoNumero;
  }

  /** Carga inicial do Ciclo 1 (configurar a loja, UC10, é do Ciclo 2). */
  definirRegrasDeEntrega(pedidoMinimo: Quantia, tempoPreparoPadraoMin: number): void {
    exigir(
      Number.isInteger(tempoPreparoPadraoMin) && tempoPreparoPadraoMin > 0,
      'TEMPO_INVALIDO',
      'O tempo de preparo deve ser um número inteiro de minutos.',
    );
    this.estado.pedidoMinimo = pedidoMinimo;
    this.estado.tempoPreparoPadraoMin = tempoPreparoPadraoMin;
  }

  /** RF-29: horário por dia da semana (carga inicial no Ciclo 1; UC10 no Ciclo 2). */
  definirHorario(horario: HorarioDeFuncionamento): void {
    this.estado.horario = horario;
  }

  /** R9.1: aberta ou fechada agora, com o texto do cabeçalho da loja. */
  situacao(agora: Date): SituacaoDaLoja {
    return this.estado.horario ? this.estado.horario.situacao(agora) : { aberta: true, texto: '' };
  }

  cadastrarZona(nome: string, taxa: Quantia): ZonaDeEntrega {
    exigir(!this.zonaQueAtende(nome), 'ZONA_REPETIDA', `O bairro ${nome.trim()} já está cadastrado.`);
    const zona = ZonaDeEntrega.criar(nome, taxa);
    this.estado.zonas.push(zona);
    return zona;
  }

  /** DC-10. */
  novoPedido(agora: Date): Pedido {
    return Pedido.criar(agora);
  }

  /** DC-12, 3: a zona do bairro; ausente = fora da área de cobertura. */
  zonaQueAtende(bairro: string): ZonaDeEntrega | undefined {
    return this.estado.zonas.find((z) => mesmoTexto(z.nome, bairro));
  }

  /** DC-12, 6: quanto falta para o pedido mínimo (só na entrega, RF-12). */
  faltaParaMinimo(pedido: Pedido): Quantia {
    if (pedido.tipo !== 'Entrega') return Quantia.ZERO;
    return pedido.subtotal().faltaPara(this.estado.pedidoMinimo);
  }

  /** Estimativa simples do Ciclo 1 (RF-22 parcial): o tempo de preparo padrão. */
  tempoEstimado(_pedido: Pedido): number {
    return this.estado.tempoPreparoPadraoMin;
  }

  /** CO-02 / DC-14, 3: valida, numera e confirma. */
  confirmar(pedido: Pedido, agora: Date): void {
    const situacao = this.situacao(agora);
    exigir(situacao.aberta, 'LOJA_FECHADA', `A loja não está recebendo pedidos agora (${situacao.texto.toLowerCase()}).`);
    this.validar(pedido);
    const dia = diaNaLoja(agora);
    const numero = this.proximoNumero(dia);
    pedido.confirmar(numero, dia, this.tempoEstimado(pedido), agora);
  }

  /** Para o repositório gravar (desmaterialização, cap. 38). */
  copiaDoEstado(): EstadoDaLoja {
    return { ...this.estado, zonas: [...this.estado.zonas] };
  }

  private validar(pedido: Pedido): void {
    exigir(pedido.linhas.length > 0, 'PEDIDO_VAZIO', 'O carrinho está vazio.');
    if (pedido.tipo === 'Entrega') {
      const zona = pedido.endereco?.zona;
      exigir(
        zona && this.estado.zonas.some((z) => z.id === zona.id),
        'FORA_DA_COBERTURA',
        'A loja não entrega neste bairro.',
      );
    }
    const falta = this.faltaParaMinimo(pedido);
    exigir(falta.ehZero(), 'ABAIXO_DO_MINIMO', `Faltam ${falta.formatar()} para o pedido mínimo.`);
  }

  /** Número sequencial do dia, recomeçando em 1 a cada dia no fuso da loja. */
  private proximoNumero(dia: string): number {
    if (dia !== this.estado.dataUltimoNumero) {
      this.estado.dataUltimoNumero = dia;
      this.estado.ultimoNumeroDoDia = 0;
    }
    this.estado.ultimoNumeroDoDia += 1;
    return this.estado.ultimoNumeroDoDia;
  }
}
