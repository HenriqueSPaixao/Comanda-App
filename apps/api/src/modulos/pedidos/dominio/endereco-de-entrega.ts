import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import type { PontoDeEntrega } from '../../../comum/dominio/ponto-de-entrega';
import type { Quantia } from '../../../comum/dominio/quantia';
import type { ZonaDeEntrega } from './zona-de-entrega';

export interface DadosDoEndereco {
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  referencia?: string;
}

/**
 * Endereço em texto estruturado, sem geocodificação (14 §5.1). A zona define a taxa. O ponto
 * de entrega, quando o cliente marca, completa o endereço para o entregador (RF-78, regra 2).
 */
export class EnderecoDeEntrega {
  private constructor(
    readonly id: string,
    readonly dados: Readonly<DadosDoEndereco>,
    readonly zona: ZonaDeEntrega,
    readonly ponto?: PontoDeEntrega,
  ) {}

  static criar(dados: DadosDoEndereco, zona: ZonaDeEntrega, ponto?: PontoDeEntrega): EnderecoDeEntrega {
    exigir(dados.logradouro.trim().length > 0, 'ENDERECO_INCOMPLETO', 'Informe a rua.');
    exigir(dados.numero.trim().length > 0, 'ENDERECO_INCOMPLETO', 'Informe o número.');
    exigir(dados.bairro.trim().length > 0, 'ENDERECO_INCOMPLETO', 'Informe o bairro.');
    const limpo: DadosDoEndereco = {
      logradouro: dados.logradouro.trim(),
      numero: dados.numero.trim(),
      bairro: dados.bairro.trim(),
    };
    if (dados.complemento?.trim()) limpo.complemento = dados.complemento.trim();
    if (dados.referencia?.trim()) limpo.referencia = dados.referencia.trim();
    return new EnderecoDeEntrega(novoId(), limpo, zona, ponto);
  }

  static reconstituir(id: string, dados: DadosDoEndereco, zona: ZonaDeEntrega, ponto?: PontoDeEntrega): EnderecoDeEntrega {
    return new EnderecoDeEntrega(id, { ...dados }, zona, ponto);
  }

  taxaDaZona(): Quantia {
    return this.zona.taxa;
  }

  /** "Rua das Flores, 120, ap. 2 · Centro (portão azul)" */
  emTexto(): string {
    const { logradouro, numero, complemento, bairro, referencia } = this.dados;
    let texto = `${logradouro}, ${numero}`;
    if (complemento) texto += `, ${complemento}`;
    texto += ` · ${bairro}`;
    if (referencia) texto += ` (${referencia})`;
    return texto;
  }
}
