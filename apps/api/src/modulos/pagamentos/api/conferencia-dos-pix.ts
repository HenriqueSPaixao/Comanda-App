import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { LISTA_DE_LOJAS, type ListaDeLojas } from '../../../comum/fachadas';
import { executarNoTenant } from '../../../comum/infra/contexto-do-tenant';
import { ControladorDePagamentos, type ResumoDaConferencia } from '../aplicacao/controlador-de-pagamentos';

/** O que a conferência pede ao controlador de cada loja. */
interface ConfereOsPix {
  conferirPendentes(): Promise<ResumoDaConferencia>;
}

export interface ResultadoDaRodada {
  lojas: number;
  falhas: number;
  conferidos: number;
}

/**
 * Conferência periódica dos Pix (decisão de 26/11/2026): de minuto em minuto, passa loja por
 * loja e pergunta ao gateway pelos Pix pendentes. É a rede de segurança do webhook: pega o
 * Pix pago cujo aviso se perdeu e o Pix que venceu sem pagamento. Cada loja roda no próprio
 * contexto (o isolamento por linha do banco continua valendo), e a falha de uma não para as outras.
 */
@Injectable()
export class ConferenciaDosPix implements OnApplicationShutdown {
  private readonly registro = new Logger('ConferenciaDosPix');
  private temporizador: ReturnType<typeof setInterval> | undefined;
  private rodada: Promise<ResultadoDaRodada> | undefined;

  constructor(
    @Inject(LISTA_DE_LOJAS) private readonly lojas: ListaDeLojas,
    @Inject(ControladorDePagamentos) private readonly controlador: ConfereOsPix,
  ) {}

  iniciar(intervaloMs = 60_000): void {
    if (this.temporizador) return;
    this.temporizador = setInterval(() => void this.conferirAgora(), intervaloMs);
  }

  /** Uma rodada por vez: quem pedir durante a rodada espera a mesma. */
  conferirAgora(): Promise<ResultadoDaRodada> {
    this.rodada ??= this.rodar().finally(() => {
      this.rodada = undefined;
    });
    return this.rodada;
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.temporizador) clearInterval(this.temporizador);
    this.temporizador = undefined;
    await this.rodada;
  }

  private async rodar(): Promise<ResultadoDaRodada> {
    const resultado: ResultadoDaRodada = { lojas: 0, falhas: 0, conferidos: 0 };
    let lojas: Awaited<ReturnType<ListaDeLojas['todas']>>;
    try {
      lojas = await this.lojas.todas();
    } catch (erro) {
      this.registro.error(`Não deu para listar as lojas: ${String(erro)}`);
      return resultado;
    }
    for (const loja of lojas) {
      resultado.lojas++;
      try {
        const resumo = await executarNoTenant({ idTenant: loja.id, nome: loja.nome, dominio: loja.dominio }, () =>
          this.controlador.conferirPendentes(),
        );
        resultado.conferidos += resumo.conferidos;
        if (resumo.aprovados + resumo.expirados + resumo.divergentes > 0) {
          this.registro.log(
            `${loja.nome}: ${resumo.aprovados} aprovado(s), ${resumo.expirados} expirado(s), ${resumo.divergentes} com valor diferente.`,
          );
        }
      } catch (erro) {
        resultado.falhas++;
        this.registro.error(`Conferência dos Pix de ${loja.nome} (${loja.id}) falhou: ${String(erro)}`);
      }
    }
    return resultado;
  }
}
