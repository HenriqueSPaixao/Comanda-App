// Impressão da comanda (RF-46, 01/12/2026). A página da comanda vai num quadro (iframe) fora
// da tela, e o navegador imprime só ele: a tela do painel não muda. No Chrome do balcão aberto
// com --kiosk-printing, sai direto na impressora padrão, sem a janela de impressão.
import { CHAVE_DA_IMPRESSORA, CHAVE_DOS_IMPRESSOS, type Impressora, gravarImpressos, lerImpressora, lerImpressos } from './regras/impressora';

function imprimirHtml(html: string): Promise<void> {
  return new Promise((resolve) => {
    const quadro = document.createElement('iframe');
    quadro.title = 'Comanda para imprimir';
    quadro.setAttribute('aria-hidden', 'true');
    quadro.tabIndex = -1;
    quadro.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
    quadro.addEventListener(
      'load',
      () => {
        try {
          quadro.contentWindow?.focus();
          quadro.contentWindow?.print();
        } finally {
          // O Chrome ainda usa o quadro enquanto manda o trabalho para a impressora.
          window.setTimeout(() => {
            quadro.remove();
            resolve();
          }, 1500);
        }
      },
      { once: true },
    );
    quadro.srcdoc = html;
    document.body.append(quadro);
  });
}

let fila: Promise<void> = Promise.resolve();

/** Uma comanda de cada vez, na ordem em que foram pedidas. */
export function imprimir(html: string): Promise<void> {
  fila = fila.then(() => imprimirHtml(html)).catch(() => undefined);
  return fila;
}

// O navegador pode recusar o armazenamento (janela anônima, dados bloqueados): a impressão
// continua funcionando, só não lembra a configuração nem os impressos depois de recarregar.
function ler(chave: string): string | null {
  try {
    return window.localStorage.getItem(chave);
  } catch {
    return null;
  }
}
function gravar(chave: string, valor: string): void {
  try {
    window.localStorage.setItem(chave, valor);
  } catch {
    // sem armazenamento: fica só na memória desta tela
  }
}

export function impressoraDesteComputador(): Impressora {
  return lerImpressora(ler(CHAVE_DA_IMPRESSORA));
}
export function guardarImpressora(impressora: Impressora): void {
  gravar(CHAVE_DA_IMPRESSORA, JSON.stringify(impressora));
}
/** Cópia na memória desta tela: vale mesmo se o navegador recusar o armazenamento. */
const naMemoria = new Map<string, string>();

/** Os pedidos que já saíram neste computador, lidos na hora: outra aba pode ter imprimido um agora. */
export function impressosDesteComputador(agora: Date = new Date()): Map<string, string> {
  const impressos = lerImpressos(ler(CHAVE_DOS_IMPRESSOS), agora);
  for (const [id, quando] of lerImpressos(gravarImpressos(naMemoria), agora)) impressos.set(id, quando);
  return impressos;
}

/** Anota que os pedidos saíram, somando ao que está guardado (sem apagar o que outra aba anotou). */
export function anotarImpressos(ids: readonly string[], agora: Date = new Date()): void {
  if (ids.length === 0) return;
  const impressos = impressosDesteComputador(agora);
  for (const id of ids) {
    impressos.set(id, agora.toISOString());
    naMemoria.set(id, agora.toISOString());
  }
  gravar(CHAVE_DOS_IMPRESSOS, gravarImpressos(impressos));
}

/**
 * Com mais de uma aba da Fila aberta no mesmo computador, só uma imprime sozinha: a que tem a
 * vez (uma trava do navegador). Fechada essa aba, a vez passa para a seguinte. Erro de
 * 02/12/2026: o pedido saía uma vez em cada aba. Devolve a função que solta a vez.
 */
export function esperarAVezDeImprimir(aoReceber: () => void): () => void {
  if (!('locks' in navigator)) {
    // Navegador sem a trava (ou endereço sem HTTPS): cada aba imprime, como antes.
    aoReceber();
    return () => undefined;
  }
  const soltar = new AbortController();
  navigator.locks
    .request('comanda:impressao-automatica', { signal: soltar.signal }, () => {
      if (soltar.signal.aborted) return undefined;
      aoReceber();
      return new Promise<void>((solta) => soltar.signal.addEventListener('abort', () => solta(), { once: true }));
    })
    .catch(() => undefined); // a tela fechou enquanto esperava a vez
  return () => soltar.abort();
}
