import { useState } from 'react';
import { ErroDaApi, type PontoNoMapa, api } from '../api';
import { descreverPonto, erroDaLocalizacao, linkParaVer, pontoAproximado } from '../regras/ponto';

/**
 * Ponto de entrega (RF-78): "Usar minha localização" (só no toque, regra 3) ou o link do
 * Google Maps colado (regra 5). Na sacola do cliente (LJ-03) e no lançamento manual (PN-07);
 * no balcão não há o botão do GPS, que daria a localização da loja, e não a do cliente.
 */
export function CampoDoPonto({
  ponto,
  aoMudar,
  comGps = true,
}: {
  ponto: PontoNoMapa | undefined;
  aoMudar: (ponto: PontoNoMapa | undefined) => void;
  comGps?: boolean;
}) {
  const [link, setLink] = useState('');
  const [lendo, setLendo] = useState(false);
  const [mensagem, setMensagem] = useState<string>();
  // O navegador só dá a localização em página segura (HTTPS ou localhost).
  const temGps = comGps && typeof navigator !== 'undefined' && 'geolocation' in navigator && window.isSecureContext;

  function usarLocalizacao() {
    setLendo(true);
    setMensagem(undefined);
    navigator.geolocation.getCurrentPosition(
      (posicao) => {
        setLendo(false);
        aoMudar({ latitude: posicao.coords.latitude, longitude: posicao.coords.longitude, precisaoM: Math.round(posicao.coords.accuracy) });
      },
      (erro) => {
        setLendo(false);
        setMensagem(erroDaLocalizacao(erro.code));
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  }

  async function usarLink() {
    setLendo(true);
    setMensagem(undefined);
    try {
      aoMudar(await api.lerLocalizacao(link));
      setLink('');
    } catch (e) {
      setMensagem(e instanceof ErroDaApi ? e.message : 'Não foi possível ler o link. Tente de novo.');
    } finally {
      setLendo(false);
    }
  }

  return (
    <div className="ponto" role="group" aria-label="Localização para o entregador">
      {ponto ? (
        <div className="ponto__marcado">
          <span className="corpo">✓ {descreverPonto(ponto)}</span>
          <span className="ponto__acoes">
            <a className="ponto__link legenda" href={linkParaVer(ponto)} target="_blank" rel="noreferrer">
              Ver no mapa
            </a>
            <button type="button" className="ponto__link legenda" onClick={() => aoMudar(undefined)}>
              Remover
            </button>
          </span>
          {pontoAproximado(ponto) ? (
            <p className="legenda ponto__aviso">Localização aproximada. Se puder, cole o link do Google Maps com o alfinete no lugar certo.</p>
          ) : null}
        </div>
      ) : null}
      {!ponto || pontoAproximado(ponto) ? (
        <>
          {temGps ? (
            <button type="button" className="ponto__gps" disabled={lendo} onClick={usarLocalizacao}>
              <span aria-hidden="true">📍</span> {lendo ? 'Procurando…' : 'Usar minha localização'}
            </button>
          ) : null}
          <label className="ponto__campo">
            <span className="legenda">{comGps ? 'ou cole o link do Google Maps' : 'Link do Google Maps (a localização que o cliente mandou)'}</span>
            <span className="ponto__linha">
              <input
                className="campo__entrada painel__campo corpo"
                inputMode="url"
                placeholder="https://maps.app.goo.gl/…"
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
              <button type="button" className="ponto__usar" disabled={lendo || !link.trim()} onClick={() => void usarLink()}>
                Usar link
              </button>
            </span>
          </label>
        </>
      ) : null}
      {mensagem ? (
        <p className="legenda ponto__erro" role="alert">
          {mensagem}
        </p>
      ) : null}
    </div>
  );
}
