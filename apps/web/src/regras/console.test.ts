import { describe, expect, it } from 'vitest';
import { chaveEmBlocos, destinoNoConsole, enderecoDoPainel, subdominioSugerido } from './console';

describe('Console do provedor nas telas (rodada 6, parte 2)', () => {
  it('sugere o endereço pelo nome da loja: sem acento, minúsculo, com hífen', () => {
    expect(subdominioSugerido('Pizzaria Bella')).toBe('pizzaria-bella');
    expect(subdominioSugerido('  Forneria São João & Cia.  ')).toBe('forneria-sao-joao-cia');
    expect(subdominioSugerido('---')).toBe('');
    expect(subdominioSugerido('A'.repeat(60))).toHaveLength(40);
  });

  it('a chave do app em blocos de 4, para digitar sem errar', () => {
    expect(chaveEmBlocos('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')).toBe('GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ');
  });

  it('sem sessão, vai para /entrar; na entrada e na configuração, fica', () => {
    expect(destinoNoConsole(401, '/')).toBe('/entrar');
    expect(destinoNoConsole(401, '/lojas/abc')).toBe('/entrar');
    expect(destinoNoConsole(401, '/entrar')).toBeUndefined();
    expect(destinoNoConsole(401, '/configurar')).toBeUndefined();
    expect(destinoNoConsole(422, '/')).toBeUndefined();
  });

  it('o endereço do painel da loja nova, com o mesmo protocolo e porta do console', () => {
    expect(enderecoDoPainel('bella.localhost', 'http://console.localhost:8080')).toBe('http://bella.localhost:8080/painel');
    expect(enderecoDoPainel('bella.comanda.app', 'https://console.comanda.app')).toBe('https://bella.comanda.app/painel');
  });
});
