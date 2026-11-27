import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';
import { conferirCodigo, novoSegredo } from './autenticador';
import { conferirSenhaNova, hashDaSenha, senhaConfere, senhaTemporaria } from './senha';

export type ResultadoNoConsole = 'Ok' | 'Configurar' | 'Incorretos' | 'Bloqueada';

const TENTATIVAS_ATE_BLOQUEAR = 5;
const BLOQUEIO_MS = 15 * 60_000;

export interface EstadoDoProvedor {
  id: string;
  nome: string;
  email: string;
  hashDaSenha: string;
  /** Segredo do app autenticador (o repositório guarda cifrado). */
  segredo?: Buffer;
  /** Gerado na configuração, vale depois que o primeiro código confere. */
  segredoPendente?: Buffer;
  autenticadorAtivo: boolean;
  ultimoPassoUsado?: number;
  tentativasErradas: number;
  bloqueadaAte?: Date;
}

/**
 * Conta de quem opera a plataforma (rodada 6, parte 2): entra no console com e-mail, senha
 * e o código do app autenticador (decisão de 25/11/2026). Nasce pelo terminal do servidor,
 * com senha temporária; no primeiro acesso, a pessoa cria a senha e liga o app.
 */
export class ContaDoProvedor {
  private constructor(private readonly estado: EstadoDoProvedor) {}

  static criar(nome: string, email: string): { conta: ContaDoProvedor; senhaTemporaria: string } {
    const limpo = email.trim().toLowerCase();
    exigir(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo) && limpo.length <= 254, 'EMAIL_INVALIDO', 'E-mail inválido.');
    exigir(nome.trim().length > 0, 'NOME_OBRIGATORIO', 'Informe o nome.');
    const temporaria = senhaTemporaria();
    const conta = new ContaDoProvedor({
      id: novoId(),
      nome: nome.trim(),
      email: limpo,
      hashDaSenha: hashDaSenha(temporaria),
      autenticadorAtivo: false,
      tentativasErradas: 0,
    });
    return { conta, senhaTemporaria: temporaria };
  }

  static reconstituir(estado: EstadoDoProvedor): ContaDoProvedor {
    return new ContaDoProvedor({ ...estado });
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
  get autenticadorAtivo(): boolean {
    return this.estado.autenticadorAtivo;
  }
  copiaDoEstado(): EstadoDoProvedor {
    return { ...this.estado };
  }

  /**
   * Senha e código do app. Sem o app configurado (primeiro acesso ou depois de redefinir),
   * a senha certa só abre a configuração. Senha ou código errados contam igual para o bloqueio.
   */
  entrar(senha: string, codigo: string | undefined, agora: Date): ResultadoNoConsole {
    if (this.estado.bloqueadaAte && agora < this.estado.bloqueadaAte) return 'Bloqueada';
    const senhaCerta = senhaConfere(senha, this.estado.hashDaSenha);
    if (senhaCerta && !this.estado.autenticadorAtivo) {
      this.estado.tentativasErradas = 0;
      return 'Configurar';
    }
    const passo =
      senhaCerta && this.estado.segredo && codigo !== undefined
        ? conferirCodigo(this.estado.segredo, codigo, agora, this.estado.ultimoPassoUsado)
        : undefined;
    if (passo !== undefined) {
      this.estado.ultimoPassoUsado = passo;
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
    return 'Incorretos';
  }

  /** Primeiro acesso: a senha própria e um segredo novo para o app. Devolve o segredo (QR). */
  iniciarConfiguracao(novaSenha: string): Buffer {
    exigir(!this.estado.autenticadorAtivo, 'JA_CONFIGURADO', 'O app autenticador já está ligado.');
    conferirSenhaNova(novaSenha, this.estado.email);
    exigir(!senhaConfere(novaSenha, this.estado.hashDaSenha), 'SENHA_REPETIDA', 'A nova senha precisa ser diferente da temporária.');
    this.estado.hashDaSenha = hashDaSenha(novaSenha);
    this.estado.segredoPendente = novoSegredo();
    return this.estado.segredoPendente;
  }

  /** O primeiro código do app confere: o autenticador fica ligado. */
  confirmarAutenticador(codigo: string, agora: Date): void {
    const pendente = this.estado.segredoPendente;
    exigir(pendente, 'SEM_CONFIGURACAO', 'Comece a configuração de novo.');
    const passo = conferirCodigo(pendente, codigo, agora);
    exigir(passo !== undefined, 'CODIGO_ERRADO', 'Esse código não confere. Veja o código que o app mostra agora e digite de novo.');
    this.estado.segredo = pendente;
    delete this.estado.segredoPendente;
    this.estado.autenticadorAtivo = true;
    this.estado.ultimoPassoUsado = passo;
  }

  /** Perdeu o celular ou a senha: pelo terminal do servidor, senha temporária nova e app desligado. */
  redefinir(): string {
    const temporaria = senhaTemporaria();
    this.estado.hashDaSenha = hashDaSenha(temporaria);
    delete this.estado.segredo;
    delete this.estado.segredoPendente;
    delete this.estado.ultimoPassoUsado;
    delete this.estado.bloqueadaAte;
    this.estado.autenticadorAtivo = false;
    this.estado.tentativasErradas = 0;
    return temporaria;
  }
}
