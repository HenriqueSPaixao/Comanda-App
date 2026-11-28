import { useEffect, useRef, useState } from 'react';
import logoComanda from '../../../../design-system/comanda/logo-final/svg/logo-horizontal.svg';
import { type Sessao, api } from '../api';
import { type SecaoDoPainel, secoesDoPapel } from '../regras/acesso';

export type { SecaoDoPainel } from '../regras/acesso';

const SECOES: { id: SecaoDoPainel; rotulo: string; caminho: string }[] = [
  { id: 'fila', rotulo: 'Fila', caminho: '/painel/fila' },
  { id: 'novo', rotulo: 'Novo pedido', caminho: '/painel/novo' },
  { id: 'cardapio', rotulo: 'Cardápio', caminho: '/painel' },
  { id: 'promocoes', rotulo: 'Promoções', caminho: '/painel/promocoes' },
  { id: 'combos', rotulo: 'Combos', caminho: '/painel/combos' },
  { id: 'cozinha', rotulo: 'Cozinha', caminho: '/painel/cozinha' },
  { id: 'loja', rotulo: 'Loja', caminho: '/painel/loja' },
  { id: 'fechamento', rotulo: 'Fechamento', caminho: '/painel/fechamento' },
  { id: 'equipe', rotulo: 'Equipe', caminho: '/painel/equipe' },
  // Só existe no ambiente local (a API responde 404 fora dele).
  { id: 'testes', rotulo: 'Testes', caminho: '/painel/testes' },
];

/**
 * Barra do painel da loja: logo do Comanda, nome da loja, as seções do papel de quem entrou
 * e "Sair" (rodada 6). O balcão que abre uma página do gestor vai para a fila.
 */
export function BarraDoPainel({ ativa, nomeDaLoja }: { ativa: SecaoDoPainel; nomeDaLoja: string | undefined }) {
  const [sessao, setSessao] = useState<Sessao>();
  const abaAtiva = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    // Sem sessão, o próprio pedido à API leva para /entrar.
    void api
      .sessao()
      .then((s) => {
        if (!secoesDoPapel(s.quem.papel, s.ambienteLocal === true).includes(ativa)) window.location.replace('/painel/fila');
        else setSessao(s);
      })
      .catch(() => undefined);
  }, [ativa]);

  // No celular a faixa de abas rola de lado: a aba atual começa à vista. De novo quando as
  // fontes da marca chegam, porque elas alargam as abas (regressão de 25/11/2026).
  useEffect(() => {
    if (!sessao) return;
    const mostrar = () => abaAtiva.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    mostrar();
    void document.fonts?.ready.then(mostrar);
  }, [sessao]);

  async function sair() {
    await api.sair().catch(() => undefined);
    window.location.assign('/entrar');
  }

  const permitidas = sessao ? secoesDoPapel(sessao.quem.papel, sessao.ambienteLocal === true) : [];
  return (
    <header className="painel__barra">
      <img className="painel__logo" src={logoComanda} alt="Comanda" width={152} height={36} />
      <span className="painel__loja">{nomeDaLoja ?? '…'}</span>
      <nav className="painel__nav" aria-label="Seções do painel">
        {SECOES.filter((s) => permitidas.includes(s.id)).map((s) =>
          s.id === ativa ? (
            <span key={s.id} ref={abaAtiva} className="painel__nav-item painel__nav-item--ativo" aria-current="page">
              {s.rotulo}
            </span>
          ) : (
            <a key={s.id} className="painel__nav-item" href={s.caminho}>
              {s.rotulo}
            </a>
          ),
        )}
      </nav>
      {sessao ? (
        <span className="painel__quem">
          <span className="legenda">{sessao.quem.nome}</span>
          <button type="button" className="painel__sair legenda" onClick={() => void sair()}>
            Sair
          </button>
        </span>
      ) : null}
    </header>
  );
}
