// Formatos e campos que as telas de promoções e combos do painel (PN-02) compartilham.

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const emReais = (centavos: number) => moeda.format(centavos / 100);

export const TODO_DIA = [0, 1, 2, 3, 4, 5, 6];
export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export { centavosDe } from '../regras/formatos';

export const reaisNoCampo = (centavos: number | undefined) =>
  centavos === undefined ? '' : (centavos / 100).toFixed(2).replace('.', ',');

/** Liga ou desliga um valor na lista (chips de categorias, itens e dias). */
export function alternar<T>(lista: readonly T[], valor: T): T[] {
  return lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor];
}

export interface Vigencia {
  inicio?: string;
  fim?: string;
  dias: number[];
  das?: string;
  ate?: string;
}

/** A vigência como o formulário guarda: textos vazios no lugar de ausente. */
export interface VigenciaNoFormulario {
  dias: number[];
  das: string;
  ate: string;
  inicio: string;
  fim: string;
}

export const VIGENCIA_VAZIA: VigenciaNoFormulario = { dias: TODO_DIA, das: '', ate: '', inicio: '', fim: '' };

export function paraVigencia(f: VigenciaNoFormulario): Vigencia {
  return {
    dias: f.dias,
    ...(f.das ? { das: f.das } : {}),
    ...(f.ate ? { ate: f.ate } : {}),
    ...(f.inicio ? { inicio: f.inicio } : {}),
    ...(f.fim ? { fim: f.fim } : {}),
  };
}

export function vigenciaNoFormulario(v: Vigencia): VigenciaNoFormulario {
  return { dias: v.dias, das: v.das ?? '', ate: v.ate ?? '', inicio: v.inicio ?? '', fim: v.fim ?? '' };
}

const dataCurta = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');

/** "Terça · 18:00 às 23:00 · de 01/11 a 30/11". */
export function quando(v: Vigencia): string {
  const partes = [v.dias.length === 7 ? 'Todo dia' : v.dias.map((d) => DIAS[d]).join(', ')];
  if (v.das && v.ate) partes.push(`${v.das} às ${v.ate}`);
  if (v.inicio && v.fim) partes.push(`de ${dataCurta(v.inicio)} a ${dataCurta(v.fim)}`);
  else if (v.inicio) partes.push(`a partir de ${dataCurta(v.inicio)}`);
  else if (v.fim) partes.push(`até ${dataCurta(v.fim)}`);
  return partes.join(' · ');
}

/** Bloco "Quando vale": dias da semana, horário e período. */
export function CamposDaVigencia({
  valor,
  onMudar,
}: {
  valor: VigenciaNoFormulario;
  onMudar: <K extends keyof VigenciaNoFormulario>(campo: K, valor: VigenciaNoFormulario[K]) => void;
}) {
  return (
    <fieldset className="promo-form__grupo">
      <legend className="rotulo">Quando vale</legend>
      <div className="promo-form__marcas" role="group" aria-label="Dias da semana">
        {DIAS.map((nome, dia) => (
          <button
            key={nome}
            type="button"
            className="painel__marca-etiqueta legenda"
            aria-pressed={valor.dias.includes(dia)}
            onClick={() => onMudar('dias', alternar(valor.dias, dia).sort((a, b) => a - b))}
          >
            {nome.slice(0, 3)}
          </button>
        ))}
      </div>
      <div className="promo-form__linha">
        <label className="promo-form__campo promo-form__campo--curto">
          <span className="legenda">Das</span>
          <input type="time" className="painel__campo corpo" value={valor.das} onChange={(e) => onMudar('das', e.target.value)} />
        </label>
        <label className="promo-form__campo promo-form__campo--curto">
          <span className="legenda">Até</span>
          <input type="time" className="painel__campo corpo" value={valor.ate} onChange={(e) => onMudar('ate', e.target.value)} />
        </label>
        <label className="promo-form__campo promo-form__campo--curto">
          <span className="legenda">Começa em</span>
          <input type="date" className="painel__campo corpo" value={valor.inicio} onChange={(e) => onMudar('inicio', e.target.value)} />
        </label>
        <label className="promo-form__campo promo-form__campo--curto">
          <span className="legenda">Termina em</span>
          <input type="date" className="painel__campo corpo" value={valor.fim} onChange={(e) => onMudar('fim', e.target.value)} />
        </label>
      </div>
      <p className="legenda texto-suave">
        Sem horário, vale o dia todo. Sem datas, vale até a loja pausar. Horário que passa da meia-noite (22:00 às 01:00) vale até a madrugada seguinte.
      </p>
    </fieldset>
  );
}
