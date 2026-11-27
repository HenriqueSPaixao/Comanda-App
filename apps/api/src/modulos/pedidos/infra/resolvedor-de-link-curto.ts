import { ErroDeDominio } from '../../../comum/dominio/erro-de-dominio';
import { ehDoGoogle } from '../dominio/leitura-do-ponto';

export type Buscar = (url: string, init: RequestInit) => Promise<Response>;

const NAO_ACEITO = 'Cole um link do Google Maps (ou do Waze) com o lugar da entrega.';
const NAO_ABRIU = 'O link do Google Maps não abriu. Tente de novo, ou use "Usar minha localização".';

/**
 * Abre o link curto do app do Google Maps (maps.app.goo.gl) até o link longo, que traz as
 * coordenadas (RF-78, regra 5). Segue cada redirecionamento à mão e só para endereços https
 * do Google: o servidor não vira ponte para a rede interna. Tempo limite e no máximo 5 saltos.
 */
export class ResolvedorDeLinkCurto {
  constructor(
    private readonly buscar: Buscar = (url, init) => fetch(url, init),
    private readonly tempoLimiteMs = 4000,
    private readonly maximoDeSaltos = 5,
  ) {}

  async resolver(link: string): Promise<string> {
    let atual = this.conferir(link);
    const sinal = AbortSignal.timeout(this.tempoLimiteMs);
    for (let salto = 0; salto < this.maximoDeSaltos; salto++) {
      let resposta: Response;
      try {
        resposta = await this.buscar(atual.href, {
          redirect: 'manual',
          signal: sinal,
          headers: { 'user-agent': 'Mozilla/5.0 (compatible; Comanda)', accept: 'text/html' },
        });
      } catch {
        throw new ErroDeDominio('LINK_SEM_RESPOSTA', NAO_ABRIU);
      }
      const destino = resposta.headers.get('location');
      await resposta.body?.cancel().catch(() => undefined);
      if (resposta.status >= 300 && resposta.status < 400 && destino) {
        atual = this.conferir(new URL(destino, atual).href);
        continue;
      }
      return atual.href;
    }
    throw new ErroDeDominio('LINK_SEM_RESPOSTA', NAO_ABRIU);
  }

  private conferir(link: string): URL {
    let url: URL;
    try {
      url = new URL(link);
    } catch {
      throw new ErroDeDominio('LINK_NAO_ACEITO', NAO_ACEITO);
    }
    if (url.protocol !== 'https:' || !ehDoGoogle(url.hostname)) throw new ErroDeDominio('LINK_NAO_ACEITO', NAO_ACEITO);
    return url;
  }
}
