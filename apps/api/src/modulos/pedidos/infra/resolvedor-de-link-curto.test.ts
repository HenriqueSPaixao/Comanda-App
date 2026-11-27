import { describe, expect, it, vi } from 'vitest';
import { ResolvedorDeLinkCurto } from './resolvedor-de-link-curto';

const redireciona = (para: string) => new Response(null, { status: 302, headers: { location: para } });
const final = () => new Response('<html></html>', { status: 200 });

describe('Abrir o link curto do Google Maps (RF-78, regra 5)', () => {
  it('segue os redirecionamentos do Google até o link com as coordenadas', async () => {
    const buscar = vi
      .fn()
      .mockResolvedValueOnce(redireciona('https://www.google.com/maps/place/x/@-19.9321,-43.9378,17z'))
      .mockResolvedValueOnce(final());
    const resolvedor = new ResolvedorDeLinkCurto(buscar);
    await expect(resolvedor.resolver('https://maps.app.goo.gl/AbC')).resolves.toBe('https://www.google.com/maps/place/x/@-19.9321,-43.9378,17z');
    // Sem seguir sozinho: cada salto é conferido.
    expect(buscar.mock.calls[0]?.[1]).toMatchObject({ redirect: 'manual' });
  });

  it('não segue redirecionamento para fora do Google (o servidor não vira ponte para a rede interna)', async () => {
    const buscar = vi.fn().mockResolvedValueOnce(redireciona('http://169.254.169.254/latest/meta-data'));
    await expect(new ResolvedorDeLinkCurto(buscar).resolver('https://maps.app.goo.gl/AbC')).rejects.toThrow(/link do Google Maps/);
    expect(buscar).toHaveBeenCalledTimes(1);
  });

  it('nem começa se o link não é do Google, ou não é https', async () => {
    const buscar = vi.fn();
    await expect(new ResolvedorDeLinkCurto(buscar).resolver('https://exemplo.com/x')).rejects.toThrow(/link do Google Maps/);
    await expect(new ResolvedorDeLinkCurto(buscar).resolver('http://maps.app.goo.gl/AbC')).rejects.toThrow(/link do Google Maps/);
    expect(buscar).not.toHaveBeenCalled();
  });

  it('desiste depois de 5 saltos', async () => {
    const buscar = vi.fn().mockImplementation(async () => redireciona('https://maps.app.goo.gl/de-novo'));
    await expect(new ResolvedorDeLinkCurto(buscar).resolver('https://maps.app.goo.gl/AbC')).rejects.toThrow(/não abriu/);
    expect(buscar).toHaveBeenCalledTimes(5);
  });

  it('link que não responde a tempo vira mensagem para o cliente', async () => {
    const buscar = vi.fn().mockRejectedValue(new DOMException('tempo esgotado', 'TimeoutError'));
    await expect(new ResolvedorDeLinkCurto(buscar).resolver('https://maps.app.goo.gl/AbC')).rejects.toThrow(/não abriu/);
  });
});
