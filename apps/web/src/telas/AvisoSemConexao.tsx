import { useEffect, useState } from 'react';

/**
 * Aviso de sem internet (antes do piloto, 27/11/2026): a tela abre do cache do aparelho, mas
 * nada novo chega até a conexão voltar. Some sozinho quando ela volta.
 */
export function AvisoSemConexao({ texto }: { texto: string }) {
  const [conectado, setConectado] = useState(() => navigator.onLine);
  useEffect(() => {
    const voltou = () => setConectado(true);
    const caiu = () => setConectado(false);
    window.addEventListener('online', voltou);
    window.addEventListener('offline', caiu);
    return () => {
      window.removeEventListener('online', voltou);
      window.removeEventListener('offline', caiu);
    };
  }, []);
  if (conectado) return null;
  return (
    <p className="sem-conexao corpo" role="alert">
      {texto}
    </p>
  );
}
