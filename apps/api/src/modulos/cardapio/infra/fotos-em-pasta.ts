import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ErroDeDominio } from '../../../comum/dominio/erro-de-dominio';
import { novoId } from '../../../comum/dominio/id';

/** Onde as fotos do cardápio ficam guardadas (porta). Trocar pela nuvem é outro adaptador. */
export interface ArmazemDeFotos {
  /** Guarda a imagem da loja e devolve o caminho público dela. */
  guardar(idTenant: string, bytes: Buffer): Promise<string>;
}

export const ARMAZEM_DE_FOTOS = 'ArmazemDeFotos';
export const PREFIXO_PUBLICO = '/fotos-da-loja';

/** A foto já chega reduzida pelo navegador (no máximo 1600 px); 5 MB sobra. */
const TAMANHO_MAXIMO = 5 * 1024 * 1024;

/** O tipo pelo começo do arquivo; SVG fica de fora (pode levar script). */
export function tipoDaImagem(bytes: Buffer): 'jpg' | 'png' | 'webp' | undefined {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return undefined;
}

/**
 * Fotos numa pasta do próprio servidor (decisão de 26/11/2026): custo zero, e a pasta entra no
 * backup junto com o banco. Cada loja tem a sua subpasta; o nome do arquivo é novo a cada envio,
 * então a foto trocada nunca aparece velha no cache do celular. O Caddy serve a pasta em
 * /fotos-da-loja.
 */
export class FotosEmPasta implements ArmazemDeFotos {
  constructor(
    private readonly pasta: string,
    private readonly tamanhoMaximo = TAMANHO_MAXIMO,
  ) {}

  async guardar(idTenant: string, bytes: Buffer): Promise<string> {
    if (!/^[0-9a-f-]{36}$/i.test(idTenant)) throw new ErroDeDominio('LOJA_INVALIDA', 'A foto precisa de uma loja.');
    const tipo = tipoDaImagem(bytes);
    if (!tipo) throw new ErroDeDominio('FOTO_INVALIDA', 'Envie uma foto em JPEG, PNG ou WebP.');
    if (bytes.length > this.tamanhoMaximo) throw new ErroDeDominio('FOTO_GRANDE', 'A foto é grande demais: o limite é 5 MB.');
    const nome = `${novoId()}.${tipo}`;
    await mkdir(join(this.pasta, idTenant), { recursive: true });
    await writeFile(join(this.pasta, idTenant, nome), bytes, { flag: 'wx' });
    return `${PREFIXO_PUBLICO}/${idTenant}/${nome}`;
  }
}
