// Tempo real (RF-73): Socket.IO em /api/tempo-real, uma conexão por página.
// O aviso só diz que algo mudou; a tela busca os dados de novo pela API.
import { useEffect, useState } from 'react';
import { type Socket, io } from 'socket.io-client';

let conexao: Socket | undefined;

function socket(): Socket {
  conexao ??= io({ path: '/api/tempo-real', transports: ['websocket', 'polling'] });
  return conexao;
}

type Sala = { fila: true } | { pedido: string };

/**
 * Entra na sala (fila da loja ou um pedido) e chama `aoMudar` a cada aviso. Ao
 * reconectar, entra de novo. Devolve a função que para de acompanhar.
 */
export function acompanhar(sala: Sala, aoMudar: (dados: Record<string, unknown>) => void): () => void {
  const s = socket();
  const evento = 'fila' in sala ? 'fila' : 'pedido';
  const entrar = () => {
    if ('fila' in sala) s.emit('acompanharFila');
    else s.emit('acompanharPedido', sala.pedido);
  };
  s.on('connect', entrar);
  s.on(evento, aoMudar);
  if (s.connected) entrar();
  return () => {
    s.off('connect', entrar);
    s.off(evento, aoMudar);
  };
}

/** Se a conexão de tempo real está de pé (a cozinha mostra um aviso quando cai). */
export function useConectado(): boolean {
  const [conectado, setConectado] = useState(() => socket().connected);
  useEffect(() => {
    const s = socket();
    const ligou = () => setConectado(true);
    const caiu = () => setConectado(false);
    s.on('connect', ligou);
    s.on('disconnect', caiu);
    setConectado(s.connected);
    return () => {
      s.off('connect', ligou);
      s.off('disconnect', caiu);
    };
  }, []);
  return conectado;
}
