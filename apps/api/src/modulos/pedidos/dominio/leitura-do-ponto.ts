import { ErroDeDominio, exigir } from '../../../comum/dominio/erro-de-dominio';
import { PontoDeEntrega } from '../../../comum/dominio/ponto-de-entrega';

const NUMERO = '(-?\\d{1,3}(?:\\.\\d+)?)';
/** "-19.93, -43.94", "-19.93,-43.94" ou "-19.93 -43.94". */
const PAR = new RegExp(`^${NUMERO}\\s*(?:,|\\s)\\s*${NUMERO}$`);
/** Alfinete de um lugar no link do Google Maps: vale mais que o centro do mapa. */
const ALFINETE = /!3d(-?\d{1,3}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/;
/** Centro do mapa no caminho do link (".../@-19.93,-43.94,17z"). */
const CENTRO = /@(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/;
/** Parâmetros onde Google Maps, Waze e Apple Mapas põem a localização. */
const PARAMETROS = ['q', 'query', 'destination', 'daddr', 'll', 'center', 'to'];

const SEM_COORDENADAS =
  'Esse link não traz a localização exata, só o nome do lugar. No Google Maps, toque e segure no lugar da entrega até aparecer o alfinete e compartilhe esse link.';

/** Domínios do Google (google.com, google.com.br, maps.app.goo.gl...). Usado também contra redirecionamento para fora. */
export function ehDoGoogle(host: string): boolean {
  const h = host.toLowerCase();
  return h === 'goo.gl' || h.endsWith('.goo.gl') || /^(?:[a-z0-9-]+\.)*google\.(?:com|com\.[a-z]{2}|[a-z]{2})$/.test(h);
}

const aceito = (url: URL) => {
  const h = url.hostname.toLowerCase();
  return url.protocol === 'https:' && (ehDoGoogle(h) || h === 'waze.com' || h === 'www.waze.com' || h === 'maps.apple.com');
};

const ponto = (lat: string | undefined, lng: string | undefined) => PontoDeEntrega.de({ latitude: Number(lat), longitude: Number(lng) });

function decodificado(texto: string): string {
  try {
    return decodeURIComponent(texto);
  } catch {
    return texto;
  }
}

/**
 * O que o cliente colou no campo do ponto (RF-78, regra 5): coordenadas digitadas ou link
 * do Google Maps (também Waze e Apple Mapas). O link curto do app (maps.app.goo.gl) não traz
 * as coordenadas: volta para o servidor abrir. Link só com o nome do lugar é recusado.
 */
export function lerPontoDoTexto(texto: string): { ponto: PontoDeEntrega } | { linkCurto: string } {
  const limpo = texto.trim();
  const par = PAR.exec(limpo);
  if (par) return { ponto: ponto(par[1], par[2]) };

  let url: URL;
  try {
    url = new URL(limpo);
  } catch {
    throw new ErroDeDominio('PONTO_ILEGIVEL', 'Cole o link do Google Maps com o alfinete no lugar da entrega.');
  }
  exigir(aceito(url), 'LINK_NAO_ACEITO', 'Cole um link do Google Maps (ou do Waze) com o lugar da entrega.');
  const host = url.hostname.toLowerCase();
  if (host === 'maps.app.goo.gl' || (host === 'goo.gl' && url.pathname.startsWith('/maps'))) return { linkCurto: url.href };

  const caminho = decodificado(url.pathname + url.hash);
  const alfinete = ALFINETE.exec(caminho);
  if (alfinete) return { ponto: ponto(alfinete[1], alfinete[2]) };
  for (const nome of PARAMETROS) {
    const valor = url.searchParams.get(nome)?.replace(/^ll\./, '').trim();
    const achado = valor ? PAR.exec(valor) : null;
    if (achado) return { ponto: ponto(achado[1], achado[2]) };
  }
  const centro = CENTRO.exec(caminho);
  if (centro) return { ponto: ponto(centro[1], centro[2]) };
  throw new ErroDeDominio('LINK_SEM_COORDENADAS', SEM_COORDENADAS);
}
