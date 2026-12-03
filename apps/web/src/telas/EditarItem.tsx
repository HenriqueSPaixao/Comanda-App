import { type FormEvent, useEffect, useRef, useState } from 'react';
import { type CategoriaDoCardapio, ErroDaApi, type ItemDoCardapio, api } from '../api';
import { type FormDoItem, type OpcaoDoCatalogo, faixasDeTamanhos, formDoItem, paraOServidor } from '../regras/item-do-cardapio';
import { alternar, emReais } from './PainelComum';

/** Lado maior da foto depois de reduzida no aparelho: nítida no celular e na tela grande, leve no envio. */
const LADO_MAXIMO = 1600;

/** Reduz a foto no navegador (WebP; JPEG onde o navegador não gera WebP) antes de enviar. */
async function reduzirFoto(arquivo: File): Promise<Blob> {
  const imagem = await createImageBitmap(arquivo);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
  const tela = document.createElement('canvas');
  tela.width = Math.round(imagem.width * escala);
  tela.height = Math.round(imagem.height * escala);
  tela.getContext('2d')?.drawImage(imagem, 0, 0, tela.width, tela.height);
  imagem.close();
  const gerar = (tipo: string) => new Promise<Blob | null>((ok) => tela.toBlob(ok, tipo, 0.82));
  const webp = await gerar('image/webp');
  if (webp?.type === 'image/webp') return webp;
  const jpeg = await gerar('image/jpeg');
  if (!jpeg) throw new Error('O navegador não conseguiu preparar a foto.');
  return jpeg;
}

interface Props {
  item?: ItemDoCardapio;
  idCategoria: string;
  categorias: readonly CategoriaDoCardapio[];
  catalogo: readonly OpcaoDoCatalogo[];
  aoSalvar: (mensagem: string) => void;
  aoCancelar: () => void;
}

/**
 * PN-02 · Item do cardápio (UC09, linhas 5–8; antes do piloto, 27/11/2026): nome, descrição,
 * categoria, faixa de tamanhos ou preço, foto e as opções admitidas (meio a meio, bordas e extras).
 */
export function EditarItem({ item, idCategoria, categorias, catalogo, aoSalvar, aoCancelar }: Props) {
  const P = window.ComandaPainel;
  const [f, setF] = useState<FormDoItem>(() => formDoItem(item, idCategoria, catalogo));
  const [erro, setErro] = useState<{ campo?: 'nome' | 'preco'; texto: string }>();
  const [salvando, setSalvando] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const campoNome = useRef<HTMLInputElement>(null);
  const campoPreco = useRef<HTMLInputElement>(null);
  const formulario = useRef<HTMLFormElement>(null);
  // No celular, o formulário abre lá embaixo, depois das categorias e etiquetas: leva até ele.
  useEffect(() => {
    formulario.current?.scrollIntoView({ block: 'start' });
  }, []);
  const faixas = faixasDeTamanhos(catalogo);
  const adicionais = catalogo.filter((o) => o.tipo !== 'Tamanho');
  const mudar = <K extends keyof FormDoItem>(campo: K, valor: FormDoItem[K]) => setF((atual) => ({ ...atual, [campo]: valor }));

  async function escolherFoto(arquivo: File | undefined) {
    if (!arquivo) return;
    setEnviandoFoto(true);
    setErro(undefined);
    try {
      const { foto } = await api.enviarFoto(await reduzirFoto(arquivo));
      mudar('foto', foto);
    } catch (e) {
      setErro({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível enviar a foto. Tente outra imagem.' });
    } finally {
      setEnviandoFoto(false);
    }
  }

  /** 02/12/2026: sai da loja sem ser apagado; os pedidos feitos guardam a cópia, e dá para pôr de volta. */
  async function tirarDoCardapio() {
    if (!item) return;
    const aviso = `Tirar ${item.nome} do cardápio? Ele some da loja, das promoções e dos combos. Os pedidos feitos não mudam, e dá para pôr de volta em "Fora do cardápio".`;
    if (!window.confirm(aviso)) return;
    setSalvando(true);
    try {
      await api.tirarItem(item.id);
      aoSalvar(`${item.nome} saiu do cardápio. Os pedidos feitos não mudam.`);
    } catch (e) {
      setErro({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível tirar o item do cardápio.' });
      setSalvando(false);
    }
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    const r = paraOServidor(f, catalogo);
    if (!r.ok) {
      setErro({ campo: r.campo, texto: r.erro });
      (r.campo === 'nome' ? campoNome : campoPreco).current?.focus();
      return;
    }
    setSalvando(true);
    try {
      await api.salvarItem(r.idCategoria, item?.id, r.dados);
      aoSalvar(item ? `${r.dados.nome} salvo.` : `${r.dados.nome} entrou no cardápio.`);
    } catch (e) {
      setErro({ texto: e instanceof ErroDaApi ? e.message : 'Não foi possível salvar o item.' });
      setSalvando(false);
    }
  }

  return (
    <form ref={formulario} className="promo-form item-form" onSubmit={(e) => void salvar(e)} aria-labelledby="item-form-titulo" noValidate>
      <h2 id="item-form-titulo" className="titulo-3">
        {item ? `Editar ${item.nome}` : 'Novo item'}
      </h2>

      <label className="promo-form__campo">
        <span className="rotulo">Nome</span>
        <input
          ref={campoNome}
          className="painel__campo corpo"
          maxLength={80}
          value={f.nome}
          aria-invalid={erro?.campo === 'nome' || undefined}
          onChange={(e) => mudar('nome', e.target.value)}
        />
      </label>

      <label className="promo-form__campo">
        <span className="rotulo">Descrição</span>
        <textarea className="painel__campo corpo item-form__descricao" maxLength={400} rows={3} value={f.descricao} onChange={(e) => mudar('descricao', e.target.value)} />
      </label>

      <div className="promo-form__linha">
        <label className="promo-form__campo">
          <span className="rotulo">Categoria</span>
          <select className="painel__campo corpo" value={f.idCategoria} onChange={(e) => mudar('idCategoria', e.target.value)}>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="promo-form__campo">
          <span className="rotulo">Faixa de tamanhos</span>
          <select className="painel__campo corpo" value={f.faixa} onChange={(e) => mudar('faixa', e.target.value)}>
            <option value="">Sem tamanho (preço único)</option>
            {faixas.map((x) => (
              <option key={x.faixa} value={x.faixa}>
                {x.rotulo}
              </option>
            ))}
          </select>
        </label>
        {f.faixa ? null : (
          <label className="promo-form__campo promo-form__campo--curto">
            <span className="rotulo">Preço (R$)</span>
            <input
              ref={campoPreco}
              className="painel__campo corpo"
              inputMode="decimal"
              placeholder="0,00"
              value={f.preco}
              aria-invalid={erro?.campo === 'preco' || undefined}
              onChange={(e) => mudar('preco', e.target.value)}
            />
          </label>
        )}
      </div>

      <fieldset className="promo-form__grupo">
        <legend className="rotulo">Foto</legend>
        <div className="item-form__foto">
          {f.foto ? <img src={f.foto} alt={`Foto de ${f.nome || 'item'}`} width={120} height={120} /> : <span className="legenda texto-suave">Sem foto</span>}
          <label className="item-form__enviar">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={enviandoFoto}
              onChange={(e) => {
                void escolherFoto(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <span className="painel__link corpo">{enviandoFoto ? 'Enviando a foto…' : f.foto ? 'Trocar foto' : 'Enviar foto'}</span>
          </label>
          {f.foto ? (
            <button type="button" className="painel__link legenda" onClick={() => setF(({ foto: _sem, ...resto }) => resto)}>
              Tirar foto
            </button>
          ) : null}
        </div>
      </fieldset>

      <fieldset className="promo-form__grupo">
        <legend className="rotulo">Opções admitidas</legend>
        <label className="promo-form__opcao corpo">
          <input type="checkbox" checked={f.meioAMeio} onChange={(e) => mudar('meioAMeio', e.target.checked)} />
          Pode ser um dos sabores do meio a meio
        </label>
        {adicionais.map((o) => (
          <label key={o.id} className="promo-form__opcao corpo">
            <input type="checkbox" checked={f.idsAdicionais.includes(o.id)} onChange={() => mudar('idsAdicionais', alternar(f.idsAdicionais, o.id))} />
            {o.tipo} {o.nome} · + {emReais(o.precoCentavos)}
          </label>
        ))}
      </fieldset>

      <p className="corpo fila__nao-entregue" role="alert">
        {erro?.texto ?? ''}
      </p>

      <div className="promo-form__acoes">
        <P.Botao type="submit" disabled={salvando || enviandoFoto}>
          {salvando ? 'Salvando…' : 'Salvar'}
        </P.Botao>
        <P.Botao type="button" variante="fantasma" onClick={aoCancelar}>
          Cancelar
        </P.Botao>
        {item ? (
          <span className="item-form__tirar">
            <P.Botao type="button" variante="fantasma" disabled={salvando} onClick={() => void tirarDoCardapio()}>
              Tirar do cardápio
            </P.Botao>
          </span>
        ) : null}
      </div>
    </form>
  );
}
