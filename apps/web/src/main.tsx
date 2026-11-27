import './ds';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Console } from './console/Console';
import { Cozinha } from './telas/Cozinha';
import { Entrar } from './telas/Entrar';
import { Entrega } from './telas/Entrega';
import { Loja } from './telas/Loja';
import { PainelCardapio } from './telas/PainelCardapio';
import { PainelCombos } from './telas/PainelCombos';
import { PainelCozinha } from './telas/PainelCozinha';
import { PainelEquipe } from './telas/PainelEquipe';
import { PainelLoja } from './telas/PainelLoja';
import { PainelFila } from './telas/PainelFila';
import { PainelLancamento } from './telas/PainelLancamento';
import { PainelPromocoes } from './telas/PainelPromocoes';
import { PainelTestes } from './telas/PainelTestes';

// Telas internas (/painel, /cozinha e a página do entregador) usam a marca Comanda; as do
// cliente, o tema do restaurante. A cozinha usa o tema escuro (grafite), que cansa menos a vista.
const naCozinha = window.location.pathname.startsWith('/cozinha');
const noPainel = window.location.pathname.startsWith('/painel');
const naEntrega = window.location.pathname.startsWith('/entrega/');
const noLogin = window.location.pathname === '/entrar';
// Console do provedor (rodada 6, parte 2): o endereço todo é dele (console.<domínio da plataforma>).
const noConsole = window.location.hostname.startsWith('console.');
document.documentElement.dataset.ds = noConsole || noPainel || naCozinha || naEntrega || noLogin ? 'comanda' : 'forneria';
document.documentElement.dataset.tema = naCozinha && !noConsole ? 'grafite' : noConsole || noPainel || naEntrega || noLogin ? 'papel' : 'brasa';

const raiz = document.getElementById('raiz');
if (raiz) {
  const caminho = window.location.pathname;
  const tela = noConsole ? (
    <Console />
  ) : naCozinha ? (
    <Cozinha />
  ) : noLogin ? (
    <Entrar />
  ) : naEntrega ? (
    // EN-01: o link do WhatsApp do entregador (/entrega/<token>).
    <Entrega token={decodeURIComponent(caminho.slice('/entrega/'.length).split('/')[0] ?? '')} />
  ) : !noPainel ? (
    <Loja />
  ) : caminho.startsWith('/painel/fila') ? (
    <PainelFila />
  ) : caminho.startsWith('/painel/equipe') ? (
    <PainelEquipe />
  ) : caminho.startsWith('/painel/loja') ? (
    <PainelLoja />
  ) : caminho.startsWith('/painel/novo') ? (
    <PainelLancamento />
  ) : caminho.startsWith('/painel/cozinha') ? (
    <PainelCozinha />
  ) : caminho.startsWith('/painel/testes') ? (
    <PainelTestes />
  ) : caminho.startsWith('/painel/promocoes') ? (
    <PainelPromocoes />
  ) : caminho.startsWith('/painel/combos') ? (
    <PainelCombos />
  ) : (
    <PainelCardapio />
  );
  createRoot(raiz).render(<StrictMode>{tela}</StrictMode>);
}
