import { exigir } from '../../../comum/dominio/erro-de-dominio';

/**
 * CPF (11 dígitos) ou CNPJ (14 caracteres), sem máscara, com dígitos verificadores.
 * Aceita o CNPJ alfanumérico da Receita Federal (em vigor desde julho de 2026):
 * 12 caracteres [0-9A-Z] + 2 dígitos verificadores numéricos. Cada caractere vale
 * o seu código ASCII − 48, então números puros dão o mesmo resultado de antes.
 */
export class Documento {
  private constructor(readonly valor: string) {}

  static de(texto: string): Documento {
    const valor = texto.toUpperCase().replace(/[^0-9A-Z]/g, '');
    const valido =
      (/^[0-9]{11}$/.test(valor) && Documento.cpfValido(valor)) ||
      (/^[0-9A-Z]{12}[0-9]{2}$/.test(valor) && Documento.cnpjValido(valor));
    exigir(valido, 'DOCUMENTO_INVALIDO', 'CPF ou CNPJ inválido.');
    return new Documento(valor);
  }

  get tipo(): 'CPF' | 'CNPJ' {
    return this.valor.length === 11 ? 'CPF' : 'CNPJ';
  }

  private static cpfValido(cpf: string): boolean {
    if (/^(\d)\1{10}$/.test(cpf)) return false;
    const digito = (base: string, pesoInicial: number) => {
      let soma = 0;
      for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (pesoInicial - i);
      const resto = soma % 11;
      return resto < 2 ? 0 : 11 - resto;
    };
    const d1 = digito(cpf.slice(0, 9), 10);
    const d2 = digito(cpf.slice(0, 9) + d1, 11);
    return cpf.endsWith(`${d1}${d2}`);
  }

  private static cnpjValido(cnpj: string): boolean {
    if (/^(\d)\1{13}$/.test(cnpj)) return false;
    const valor = (c: string) => c.charCodeAt(0) - 48;
    const digito = (base: string) => {
      const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
      let soma = 0;
      for (let i = 0; i < base.length; i++) soma += valor(base[i] ?? '0') * (pesos[i] ?? 0);
      const resto = soma % 11;
      return resto < 2 ? 0 : 11 - resto;
    };
    const d1 = digito(cnpj.slice(0, 12));
    const d2 = digito(cnpj.slice(0, 12) + d1);
    return cnpj.endsWith(`${d1}${d2}`);
  }
}
