// Regras de tela das configurações da loja (UC10, PN-09) e do tempo prometido ao cliente.
// Funções puras, com teste (loja.test.ts). A validação de verdade é do servidor.

export type DiaDaSemana = 'dom' | 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab';
export interface TurnoDoDia {
  abre: string;
  fecha: string;
}
export interface DiaComTurnos {
  dia: DiaDaSemana;
  turnos: TurnoDoDia[];
}

const NOME: Record<DiaDaSemana, string> = {
  seg: 'Segunda',
  ter: 'Terça',
  qua: 'Quarta',
  qui: 'Quinta',
  sex: 'Sexta',
  sab: 'Sábado',
  dom: 'Domingo',
};
const ORDEM_DA_TELA: DiaDaSemana[] = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];

/**
 * RF-22 (decisão de 26/11/2026): com o tempo do bairro, o cliente vê o total ("Chega em cerca
 * de 55 min"); sem ele, o preparo e o aviso do caminho; na retirada, o preparo.
 */
export function textoDoTempo(tipo: 'Entrega' | 'Retirada' | undefined, minutos: number, incluiCaminho: boolean): string {
  if (tipo === 'Retirada') return `Fica pronto para retirar em cerca de ${minutos} min.`;
  if (tipo === 'Entrega') {
    return incluiCaminho ? `Chega em cerca de ${minutos} min.` : `Fica pronto em cerca de ${minutos} min, mais o caminho até você.`;
  }
  return `Fica pronto em cerca de ${minutos} min.`;
}

/** LJ-01: "50–65 min", do bairro mais perto ao mais longe; sem tempo de bairro, o preparo. */
export function faixaDoTempo(preparoMin: number, zonas: readonly { tempoMin: number }[]): string {
  if (zonas.length === 0) return `${preparoMin} min`;
  const tempos = zonas.map((z) => z.tempoMin);
  const menor = preparoMin + Math.min(...tempos);
  const maior = preparoMin + Math.max(...tempos);
  return menor === maior ? `${maior} min` : `${menor}–${maior} min`;
}

/** A semana como a loja pensa: de segunda a domingo. */
export function semanaDaTela(horario: readonly DiaComTurnos[]): (DiaComTurnos & { nome: string })[] {
  return ORDEM_DA_TELA.map((dia) => ({ dia, nome: NOME[dia], turnos: horario.find((d) => d.dia === dia)?.turnos ?? [] }));
}

/** "Repetir em todos os dias": os turnos de um dia, copiados para a semana inteira. */
export function repetirEmTodos(horario: readonly DiaComTurnos[], modelo: DiaDaSemana): DiaComTurnos[] {
  const turnos = horario.find((d) => d.dia === modelo)?.turnos ?? [];
  return horario.map((d) => ({ dia: d.dia, turnos: turnos.map((t) => ({ ...t })) }));
}

export type PedidoDePausa = { minutos: number } | { ateOProximoTurno: true };

/** UC10 (decisão de 26/11/2026): a loja reabre sozinha no fim de cada uma. */
export const OPCOES_DE_PAUSA: { rotulo: string; pedido: PedidoDePausa }[] = [
  { rotulo: '30 min', pedido: { minutos: 30 } },
  { rotulo: '1 hora', pedido: { minutos: 60 } },
  { rotulo: '2 horas', pedido: { minutos: 120 } },
  { rotulo: 'Até o próximo turno', pedido: { ateOProximoTurno: true } },
];

/**
 * O campo de hora do navegador vai de 00:00 a 23:59: o fim "24:00" do servidor aparece como
 * 00:00 (meia-noite) e volta como 24:00. Para o servidor, os dois são o mesmo fim de turno.
 */
export function horarioParaATela(horario: readonly DiaComTurnos[]): DiaComTurnos[] {
  return horario.map((d) => ({ dia: d.dia, turnos: d.turnos.map((t) => ({ abre: t.abre, fecha: t.fecha === '24:00' ? '00:00' : t.fecha })) }));
}

export function horarioParaOServidor(horario: readonly DiaComTurnos[]): DiaComTurnos[] {
  return horario.map((d) => ({ dia: d.dia, turnos: d.turnos.map((t) => ({ abre: t.abre, fecha: t.fecha === '00:00' ? '24:00' : t.fecha })) }));
}

/** Cor do selo da situação: aberta, pausada (volta sozinha) ou fechada. */
export function tomDaSituacao(situacao: { aberta: boolean; texto: string }): 'pronto' | 'conferir' | 'atrasado' {
  if (situacao.aberta) return 'pronto';
  return situacao.texto.startsWith('Pausada') ? 'conferir' : 'atrasado';
}

/** 500 → "5,00", para o campo de valor (o inverso de centavosDe). */
export function reaisNoCampo(centavos: number): string {
  return `${Math.floor(centavos / 100)},${String(centavos % 100).padStart(2, '0')}`;
}
