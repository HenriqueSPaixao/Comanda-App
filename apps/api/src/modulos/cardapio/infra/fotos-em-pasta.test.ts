import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { FotosEmPasta, tipoDaImagem } from './fotos-em-pasta';

const pasta = mkdtempSync(join(tmpdir(), 'comanda-fotos-'));
afterAll(() => rmSync(pasta, { recursive: true, force: true }));

const TENANT = '01a21af8-5911-7000-82dc-fd62fa0e798a';
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);
const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);

describe('Fotos do cardápio numa pasta do servidor (PN-02, 27/11/2026)', () => {
  it('reconhece a imagem pelo conteúdo, não pelo nome nem pelo tipo que o navegador diz', () => {
    expect(tipoDaImagem(jpeg)).toBe('jpg');
    expect(tipoDaImagem(png)).toBe('png');
    expect(tipoDaImagem(webp)).toBe('webp');
    expect(tipoDaImagem(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeUndefined();
    expect(tipoDaImagem(Buffer.from('GIF89a'))).toBeUndefined();
  });

  it('guarda na pasta da loja com nome novo e devolve o caminho público', async () => {
    const fotos = new FotosEmPasta(pasta);
    const caminho = await fotos.guardar(TENANT, webp);
    expect(caminho).toMatch(new RegExp(`^/fotos-da-loja/${TENANT}/[0-9a-f-]{36}\\.webp$`));
    const arquivo = join(pasta, caminho.slice('/fotos-da-loja/'.length));
    expect(readFileSync(arquivo).equals(webp)).toBe(true);
    expect(await fotos.guardar(TENANT, webp)).not.toBe(caminho);
  });

  it('recusa o que não é imagem, a imagem grande demais e a loja de nome estranho', async () => {
    const fotos = new FotosEmPasta(pasta, 1024);
    await expect(fotos.guardar(TENANT, Buffer.from('não é imagem'))).rejects.toThrow(/JPEG, PNG ou WebP/);
    await expect(fotos.guardar(TENANT, Buffer.concat([jpeg, Buffer.alloc(2000)]))).rejects.toThrow(/grande demais/);
    await expect(fotos.guardar(TENANT, Buffer.alloc(0))).rejects.toThrow(/JPEG, PNG ou WebP/);
    await expect(fotos.guardar('../outra-loja', jpeg)).rejects.toThrow(/loja/);
  });
});
