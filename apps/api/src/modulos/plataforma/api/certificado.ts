/**
 * Certificado HTTPS sob demanda (implantação, 27/11/2026): o Caddy emite o certificado do
 * endereço na primeira visita, mas antes pergunta à API se o endereço é de uma loja cadastrada
 * ou do console. Endereço estranho não ganha certificado, senão qualquer um apontaria nomes
 * para o servidor e gastaria o limite de emissões do Let's Encrypt.
 */
export async function podeTerCertificado(
  dominio: string,
  regra: { dominioDaPlataforma: string; existeLoja: (dominio: string) => Promise<boolean> },
): Promise<boolean> {
  const limpo = dominio.trim().toLowerCase();
  if (!limpo || limpo.length > 253) return false;
  if (limpo === `console.${regra.dominioDaPlataforma}`) return true;
  return regra.existeLoja(limpo);
}
