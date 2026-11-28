import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { diaNaLoja, mesmoTexto } from '../../../comum/dominio/data';
import { novoId } from '../../../comum/dominio/id';
import { Telefone } from '../../../comum/dominio/telefone';
import { Quantia } from '../../../comum/dominio/quantia';
import { quandoNaLoja, type HorarioDeFuncionamento, type SituacaoDaLoja } from './horario-de-funcionamento';
import { Pedido } from './pedido';
import { type DadosDaZona, ZonaDeEntrega } from './zona-de-entrega';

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
  /** Foto de capa do cabeçalho (LJ-01): caminho no site ou endereço https. */
  capa?: string;
  /** Logo para fundo escuro, sobre a capa. */
  logo?: string;
  /** Ícone quadrado (512 px) do app instalável no celular (27/11/2026). */
  icone?: string;
  /** Telefone que o cliente vê no pedido para mudar ou desistir (só dígitos, com DDI; 27/11/2026). */
  telefone?: string;
  /** Pausa dos pedidos (UC10): até quando a loja fica sem receber. Passado o momento, reabre sozinha. */
  pausadaAte?: Date;
}

/** Pausa mais longa por minutos: 12 horas. Para mais que isso, "até o próximo turno". */
const PAUSA_MAXIMA_MIN = 12 * 60;

/** Caminho no próprio site ("/fotos/capa.jpg") ou endereço https. */
const ENDERECO_DE_IMAGEM = /^(\/[^/\s]|https:\/\/)\S{1,295}$/;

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
  get capa(): string | undefined {
    return this.estado.capa;
  }
  get logo(): string | undefined {
    return this.estado.logo;
  }
  get icone(): string | undefined {
    return this.estado.icone;
  }
  get telefone(): string | undefined {
    return this.estado.telefone;
  }

  /** O cliente não cancela pelo site: liga para a loja (decisão de 27/11/2026). Vazio tira o telefone. */
  definirTelefone(texto: string): void {
    if (!texto.trim()) {
      delete this.estado.telefone;
      return;
    }
    this.estado.telefone = Telefone.de(texto).digitos;
  }
  get pedidoMinimo(): Quantia {
    return this.estado.pedidoMinimo;
  }
  get zonas(): readonly ZonaDeEntrega[] {
    return this.estado.zonas;
  }
  get pausadaAte(): Date | undefined {
    return this.estado.pausadaAte;
  }
  get ultimoNumeroDoDia(): number {
    return this.estado.ultimoNumeroDoDia;
  }
  get dataUltimoNumero(): string {
    return this.estado.dataUltimoNumero;
  }

  /** UC10: pedido mínimo (um só para a loja) e tempo de preparo, de 5 a 180 minutos. */
  definirRegrasDeEntrega(pedidoMinimo: Quantia, tempoPreparoPadraoMin: number): void {
    exigir(
      Number.isInteger(tempoPreparoPadraoMin) && tempoPreparoPadraoMin >= 5 && tempoPreparoPadraoMin <= 180,
      'TEMPO_INVALIDO',
      'O tempo de preparo vai de 5 a 180 minutos.',
    );
    this.estado.pedidoMinimo = pedidoMinimo;
    this.estado.tempoPreparoPadraoMin = tempoPreparoPadraoMin;
  }

  /** RF-29: horário por dia da semana (UC10). */
  definirHorario(horario: HorarioDeFuncionamento): void {
    this.estado.horario = horario;
  }

  /** Capa e logo do cabeçalho e o ícone do app (carga inicial; a marca da loja é o UC21). Sem valor, o item sai. */
  definirIdentidade(identidade: { capa?: string; logo?: string; icone?: string }): void {
    for (const endereco of [identidade.capa, identidade.logo, identidade.icone]) {
      exigir(
        endereco === undefined || ENDERECO_DE_IMAGEM.test(endereco),
        'IMAGEM_INVALIDA',
        'Use um caminho do site (/fotos/...) ou um endereço https para a imagem.',
      );
    }
    delete this.estado.capa;
    delete this.estado.logo;
    delete this.estado.icone;
    if (identidade.capa) this.estado.capa = identidade.capa;
    if (identidade.logo) this.estado.logo = identidade.logo;
    if (identidade.icone) this.estado.icone = identidade.icone;
  }

  /**
   * R9.1: aberta, fechada ou pausada agora, com o texto do cabeçalho da loja. Fora do horário,
   * a pausa só aparece se passar da próxima abertura. A hora da volta é o fim da pausa ou, se
   * a loja estiver fechada nesse momento, a abertura seguinte.
   */
  situacao(agora: Date): SituacaoDaLoja {
    const horario = this.estado.horario;
    const peloHorario = horario ? horario.situacao(agora) : { aberta: true, texto: '' };
    const pausa = this.estado.pausadaAte;
    if (!pausa || agora >= pausa) return peloHorario;
    if (!peloHorario.aberta) {
      const abre = horario?.proximaAbertura(agora);
      if (!abre || abre >= pausa) return peloHorario;
    }
    const volta = !horario || horario.situacao(pausa).aberta ? pausa : horario.proximaAbertura(pausa);
    return { aberta: false, texto: volta ? `Pausada · volta ${quandoNaLoja(agora, volta)}` : 'Pausada' };
  }

  /** UC10 (decisão de 26/11/2026): pausa por alguns minutos; no fim, a loja reabre sozinha. */
  pausar(minutos: number, agora: Date): void {
    exigir(
      Number.isInteger(minutos) && minutos > 0 && minutos <= PAUSA_MAXIMA_MIN,
      'PAUSA_INVALIDA',
      'A pausa vai de 1 a 720 minutos (12 horas).',
    );
    this.estado.pausadaAte = new Date(agora.getTime() + minutos * 60_000);
  }

  /** UC10: pausa até o próximo início de turno do horário. */
  pausarAteOProximoTurno(agora: Date): void {
    const volta = this.estado.horario?.proximaAbertura(agora);
    exigir(volta, 'SEM_PROXIMO_TURNO', 'A loja não tem próximo turno no horário. Cadastre o horário ou pause por minutos.');
    this.estado.pausadaAte = volta;
  }

  /** UC10: reabre antes do fim da pausa. */
  retomar(): void {
    delete this.estado.pausadaAte;
  }

  /** UC10: bairro novo, com a taxa e o tempo até lá. O nome não repete, nem com um bairro parado. */
  cadastrarZona(nome: string, taxa: Quantia, tempoMin = 0): ZonaDeEntrega {
    this.exigirNomeLivre(nome);
    const zona = ZonaDeEntrega.criar(nome, taxa, tempoMin);
    this.estado.zonas.push(zona);
    return zona;
  }

  /** UC10: muda nome, taxa ou tempo. Os pedidos já confirmados guardam a taxa que pagaram. */
  alterarZona(id: string, dados: DadosDaZona): ZonaDeEntrega {
    const i = this.indiceDaZona(id);
    this.exigirNomeLivre(dados.nome, id);
    const zona = (this.estado.zonas[i] as ZonaDeEntrega).alterada(dados);
    this.estado.zonas[i] = zona;
    return zona;
  }

  /** UC10: o bairro sai da sacola; os pedidos antigos continuam apontando para ele. */
  pararDeAtender(id: string): void {
    const i = this.indiceDaZona(id);
    this.estado.zonas[i] = (this.estado.zonas[i] as ZonaDeEntrega).comAtendimento(false);
  }

  voltarAAtender(id: string): void {
    const i = this.indiceDaZona(id);
    this.estado.zonas[i] = (this.estado.zonas[i] as ZonaDeEntrega).comAtendimento(true);
  }

  /** DC-10. */
  novoPedido(agora: Date): Pedido {
    return Pedido.criar(agora);
  }

  /**
   * "Fazer o pedido de novo" depois do Pix expirado (decisão de 26/11/2026): um carrinho novo
   * com os mesmos itens (preço congelado, como em todo carrinho), a entrega e o pagamento.
   * O que não vale mais (ex.: o bairro parou de ser atendido) fica para o cliente escolher na sacola.
   */
  refazerPedido(origem: Pedido, agora: Date): Pedido {
    exigir(
      origem.cancelamento?.motivo === 'PixExpirado',
      'NAO_DA_PARA_REFAZER',
      'Só o pedido cancelado porque o Pix expirou pode ser feito de novo.',
    );
    const novo = this.novoPedido(agora);
    novo.copiarLinhasDe(origem);
    const { tipo, cliente, endereco, forma } = origem;
    if (tipo && cliente) {
      const contato = { nome: cliente.nome, telefone: cliente.telefone.digitos };
      const zona = endereco ? this.zonaQueAtende(endereco.dados.bairro) : undefined;
      if (tipo === 'Retirada') novo.definirEntrega('Retirada', contato);
      else if (endereco && zona) novo.definirEntrega('Entrega', contato, { ...endereco.dados }, zona, endereco.ponto);
    }
    if (forma) novo.definirPagamento(forma, origem.trocoPara, origem.modalidadeDoCartao);
    return novo;
  }

  /** DC-12, 3: a zona do bairro; ausente (ou parada) = fora da área de cobertura. */
  zonaQueAtende(bairro: string): ZonaDeEntrega | undefined {
    return this.estado.zonas.find((z) => z.ativa && mesmoTexto(z.nome, bairro));
  }

  /** DC-12, 6: quanto falta para o pedido mínimo (só na entrega, RF-12). */
  faltaParaMinimo(pedido: Pedido): Quantia {
    if (pedido.tipo !== 'Entrega') return Quantia.ZERO;
    return pedido.valorDosItens().faltaPara(this.estado.pedidoMinimo);
  }

  /** RF-22 (decisão de 26/11/2026): o preparo mais o tempo até o bairro; na retirada, só o preparo. */
  tempoEstimado(pedido: Pedido): number {
    if (pedido.tipo !== 'Entrega') return this.estado.tempoPreparoPadraoMin;
    const zona = this.estado.zonas.find((z) => z.id === pedido.endereco?.zona?.id);
    return this.estado.tempoPreparoPadraoMin + (zona?.tempoMin ?? 0);
  }

  /**
   * CO-02 / DC-14, 3: valida, numera e confirma. Com a loja fechada, o site é recusado; o
   * balcão pode lançar depois de confirmar o aviso (UC06, decisão de 25/11/2026), e o
   * pedido guarda que entrou fora do horário.
   */
  confirmar(pedido: Pedido, agora: Date, autorizacao: { foraDoHorario?: boolean } = {}): void {
    const situacao = this.situacao(agora);
    if (!situacao.aberta) {
      const quando = situacao.texto.toLowerCase();
      exigir(pedido.canal !== 'Site', 'LOJA_FECHADA', `A loja não está recebendo pedidos agora (${quando}).`);
      // "Fechada · abre hoje às 18:00" vira "(abre hoje às 18:00)", "Pausada · volta às 20:30"
      // vira "(volta às 20:30)"; sem próxima abertura, nada.
      const abre = situacao.texto.replace(/^(Fechada|Pausada)( · )?/, '');
      exigir(autorizacao.foraDoHorario, 'FORA_DO_HORARIO', `A loja está fechada agora${abre ? ` (${abre})` : ''}. Lançar mesmo assim?`);
    }
    this.validar(pedido);
    const dia = diaNaLoja(agora);
    const numero = this.proximoNumero(dia);
    pedido.confirmar(numero, dia, this.tempoEstimado(pedido), agora, !situacao.aberta);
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
        zona && this.estado.zonas.some((z) => z.id === zona.id && z.ativa),
        'FORA_DA_COBERTURA',
        'A loja não entrega neste bairro.',
      );
    }
    const falta = this.faltaParaMinimo(pedido);
    exigir(falta.ehZero(), 'ABAIXO_DO_MINIMO', `Faltam ${falta.formatar()} para o pedido mínimo.`);
  }

  private indiceDaZona(id: string): number {
    const i = this.estado.zonas.findIndex((z) => z.id === id);
    exigir(i >= 0, 'ZONA_INEXISTENTE', 'Bairro não encontrado.');
    return i;
  }

  private exigirNomeLivre(nome: string, exceto?: string): void {
    const outra = this.estado.zonas.find((z) => z.id !== exceto && mesmoTexto(z.nome, nome));
    exigir(
      !outra,
      'ZONA_REPETIDA',
      `O bairro ${nome.trim()} já está cadastrado${outra && !outra.ativa ? ' (parado: use "Voltar a atender")' : ''}.`,
    );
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
