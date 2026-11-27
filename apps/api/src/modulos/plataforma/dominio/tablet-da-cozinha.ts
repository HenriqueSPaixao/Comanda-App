import { exigir } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';

export interface EstadoDoTablet {
  id: string;
  nome: string;
  conectadoEm: Date;
  desconectadoEm?: Date;
}

/** Tablet da cozinha conectado por código (rodada 6). O nome ajuda o gestor a achar na lista. */
export class TabletDaCozinha {
  private constructor(private readonly estado: EstadoDoTablet) {}

  static conectar(nome: string | undefined, agora: Date): TabletDaCozinha {
    const limpo = (nome ?? '').trim() || 'Tablet da cozinha';
    exigir(limpo.length <= 60, 'NOME_LONGO', 'O nome do tablet tem no máximo 60 caracteres.');
    return new TabletDaCozinha({ id: novoId(), nome: limpo, conectadoEm: agora });
  }

  static reconstituir(estado: EstadoDoTablet): TabletDaCozinha {
    return new TabletDaCozinha({ ...estado });
  }

  get id(): string {
    return this.estado.id;
  }
  get nome(): string {
    return this.estado.nome;
  }
  get conectado(): boolean {
    return this.estado.desconectadoEm === undefined;
  }
  copiaDoEstado(): EstadoDoTablet {
    return { ...this.estado };
  }

  desconectar(agora: Date): void {
    if (this.estado.desconectadoEm === undefined) this.estado.desconectadoEm = agora;
  }
}
