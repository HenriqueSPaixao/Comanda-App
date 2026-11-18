import './ds';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LojaCardapio } from './telas/LojaCardapio';
import { PainelCardapio } from './telas/PainelCardapio';

// Telas internas (/painel) usam a marca Comanda; as do cliente, o tema do restaurante.
const noPainel = window.location.pathname.startsWith('/painel');
document.documentElement.dataset.ds = noPainel ? 'comanda' : 'forneria';
document.documentElement.dataset.tema = noPainel ? 'papel' : 'brasa';

const raiz = document.getElementById('raiz');
if (raiz) {
  createRoot(raiz).render(<StrictMode>{noPainel ? <PainelCardapio /> : <LojaCardapio />}</StrictMode>);
}
