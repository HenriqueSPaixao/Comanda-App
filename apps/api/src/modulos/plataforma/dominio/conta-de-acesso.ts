import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { conferirSenhaNova, hashDaSenha, senhaConfere, senhaTemporaria } from './senha';

/** Pessoas da equipe (decisão de 25/11/2026). O tablet da cozinha não tem conta: conecta por código. */
export type Papel = 'Gestor' | 'Balcao';
export type ResultadoDaEntrada = 'Ok' | 'SenhaErrada' | 'Bloqueada' | 'Desativada';

const TENTATIVAS_ATE_BLOQUEAR = 5;
const BLOQUEIO_MS = 15 * 60_000;

interface EstadoDaConta {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  hashDaSenha: string;
  trocarNoProximoAcesso: boolean;
  ativa: boolean;
  tentativasErradas: number;
  bloqueadaAte?: Date;
}

/**
 * Acesso de uma pessoa ao painel da loja (rodada 6). Guarda só o hash da senha (scrypt).
 * Primeiro acesso com senha temporária, trocada na hora; 5 erradas seguidas bloqueiam por
 * 15 minutos; quem esquece pede ao gestor uma temporária nova.
 */
export class ContaDeAcesso {
  private constructor(private readonly estado: EstadoDaConta) {}

  /** DC-02, 2.1–2.2: cria a conta e devolve a senha temporária uma única vez. */
  static criar(nome: string, email: string, papel: Papel): { conta: ContaDeAcesso; senhaTemporaria: string } {
    const limpo = email.trim().toLowerCase();
    exigir(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo) && limpo.length <= 254, 'EMAIL_INVALIDO', 'E-mail inválido.');
    const temporaria = senhaTemporaria();
    const conta = new ContaDeAcesso({
      id: novoId(),
      nome: ContaDeAcesso.nomeValido(nome),
      email: limpo,
      papel,
      hashDaSenha: hashDaSenha(temporaria),
      trocarNoProximoAcesso: true,
      ativa: true,
      tentativasErradas: 0,
    });
    return { conta, senhaTemporaria: temporaria };
  }

  static reconstituir(dados: EstadoDaConta): ContaDeAcesso {
    return new ContaDeAcesso({ ...dados });
  }

  private static nomeValido(nome: string): string {
    const limpo = nome.trim();
    exigir(limpo.length > 0, 'NOME_OBRIGATORIO', 'Informe o nome da pessoa.');
    exigir(limpo.length <= 120, 'NOME_LONGO', 'O nome tem no máximo 120 caracteres.');
    return limpo;
  }

  get id(): string {
    return this.estado.id;
  }
  get nome(): string {
    return this.estado.nome;
  }
  get email(): string {
    return this.estado.email;
  }
  get papel(): Papel {
    return this.estado.papel;
  }
  get ativa(): boolean {
    return this.estado.ativa;
  }
  get trocarNoProximoAcesso(): boolean {
    return this.estado.trocarNoProximoAcesso;
  }
  get hashGuardado(): string {
    return this.estado.hashDaSenha;
  }
  /** Para o repositório gravar (desmaterialização, cap. 38). */
  copiaDoEstado(): EstadoDaConta {
    return { ...this.estado };
  }

  /** O login: confere a senha e conta as tentativas erradas. */
  entrar(senha: string, agora: Date): ResultadoDaEntrada {
    if (!this.estado.ativa) return 'Desativada';
    if (this.estado.bloqueadaAte && agora < this.estado.bloqueadaAte) return 'Bloqueada';
    if (this.verificarSenha(senha)) {
      this.estado.tentativasErradas = 0;
      delete this.estado.bloqueadaAte;
      return 'Ok';
    }
    this.estado.tentativasErradas += 1;
    if (this.estado.tentativasErradas >= TENTATIVAS_ATE_BLOQUEAR) {
      this.estado.tentativasErradas = 0;
      this.estado.bloqueadaAte = new Date(agora.getTime() + BLOQUEIO_MS);
      return 'Bloqueada';
    }
    return 'SenhaErrada';
  }

  verificarSenha(senha: string): boolean {
    return senhaConfere(senha, this.estado.hashDaSenha);
  }

  /**
   * No primeiro acesso, troca a temporária sem pedir a atual (quem chega aqui acabou de
   * entrar com ela). Depois, só com a senha atual.
   */
  trocarSenha(nova: string, atual?: string): void {
    if (!this.estado.trocarNoProximoAcesso) {
      exigir(atual !== undefined && this.verificarSenha(atual), 'SENHA_ATUAL', 'Confira a senha atual.');
    }
    conferirSenhaNova(nova, this.estado.email);
    exigir(!this.verificarSenha(nova), 'SENHA_REPETIDA', 'A nova senha precisa ser diferente da temporária ou da atual.');
    this.estado.hashDaSenha = hashDaSenha(nova);
    this.estado.trocarNoProximoAcesso = false;
  }

  /** Esqueceu a senha: o gestor gera uma temporária nova. Desbloqueia e pede troca no próximo acesso. */
  gerarSenhaTemporaria(): string {
    const temporaria = senhaTemporaria();
    this.estado.hashDaSenha = hashDaSenha(temporaria);
    this.estado.trocarNoProximoAcesso = true;
    this.estado.tentativasErradas = 0;
    delete this.estado.bloqueadaAte;
    return temporaria;
  }

  desativar(): void {
    this.estado.ativa = false;
  }

  /** scrypt com sal de 16 bytes (senha.ts). */
  static hash(senha: string): string {
    return hashDaSenha(senha);
  }
}
