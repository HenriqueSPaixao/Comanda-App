import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';

export type Papel = 'Gestor';

/** Sem letras e números que se confundem (O/0, I/1/L). */
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Acesso de uma pessoa ao painel da loja. Guarda só o hash da senha. */
export class ContaDeAcesso {
  private constructor(
    readonly id: string,
    readonly email: string,
    readonly papel: Papel,
    private hashDaSenha: string,
    private _trocarNoProximoAcesso: boolean,
  ) {}

  /** DC-02, 2.1–2.2: cria a conta e devolve a senha temporária uma única vez. */
  static criar(email: string, papel: Papel): { conta: ContaDeAcesso; senhaTemporaria: string } {
    const limpo = email.trim().toLowerCase();
    exigir(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo) && limpo.length <= 254, 'EMAIL_INVALIDO', 'E-mail inválido.');
    const senhaTemporaria = ContaDeAcesso.gerarSenhaTemporaria();
    const conta = new ContaDeAcesso(novoId(), limpo, papel, ContaDeAcesso.hash(senhaTemporaria), true);
    return { conta, senhaTemporaria };
  }

  static reconstituir(dados: {
    id: string;
    email: string;
    papel: Papel;
    hashDaSenha: string;
    trocarNoProximoAcesso: boolean;
  }): ContaDeAcesso {
    return new ContaDeAcesso(dados.id, dados.email, dados.papel, dados.hashDaSenha, dados.trocarNoProximoAcesso);
  }

  get trocarNoProximoAcesso(): boolean {
    return this._trocarNoProximoAcesso;
  }

  get hashGuardado(): string {
    return this.hashDaSenha;
  }

  verificarSenha(senha: string): boolean {
    const [algoritmo, sal, esperado] = this.hashDaSenha.split('$');
    if (algoritmo !== 'scrypt' || !sal || !esperado) return false;
    const calculado = scryptSync(senha, Buffer.from(sal, 'base64'), 64);
    const guardado = Buffer.from(esperado, 'base64');
    return guardado.length === calculado.length && timingSafeEqual(guardado, calculado);
  }

  /** "K7Q2-M9XA": 8 caracteres sorteados, fáceis de ditar. */
  private static gerarSenhaTemporaria(): string {
    let s = '';
    for (let i = 0; i < 8; i++) s += ALFABETO[randomInt(ALFABETO.length)];
    return `${s.slice(0, 4)}-${s.slice(4)}`;
  }

  private static hash(senha: string): string {
    const sal = randomBytes(16);
    return `scrypt$${sal.toString('base64')}$${scryptSync(senha, sal, 64).toString('base64')}`;
  }
}
