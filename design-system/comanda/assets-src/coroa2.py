import math, os, sys

base = os.path.dirname(os.path.abspath(__file__))
caminho = os.path.join(base, 'coroa.py')
src = open(caminho, encoding='utf-8').read().split("\ncards = ''")[0]
C = {'__file__': caminho, '__name__': 'coroa'}
argv_salvo = sys.argv[:]
exec(src, C)
sys.argv = argv_salvo
out = sys.argv[1]

n, coroa, texto, FONTES, uid, ouro_grad = C['n'], C['coroa'], C['texto'], C['FONTES'], C['uid'], C['ouro_grad']
icone, chip, NOMES, VB_W = C['icone'], C['chip'], C['NOMES'], C['VB_W']
MARINHO, MARINHO_F, PRETO, VINHO = C['MARINHO'], C['MARINHO_F'], C['PRETO'], C['VINHO']
MARFIM, CREME, BRANCO, FLORESTA, CB = C['MARFIM'], C['CREME'], C['BRANCO'], C['FLORESTA'], C['CB']
OURO, OURO_E, OURO_C = C['OURO'], C['OURO_E'], C['OURO_C']

CHAMPANHE, BRONZE, CAFE_E, ESMERALDA = '#b39662', '#8f5f33', '#3b2a1f', '#0e3b2e'
NOMES.update({CHAMPANHE: 'Champanhe', BRONZE: 'Bronze', CAFE_E: 'Café', ESMERALDA: 'Esmeralda'})
FONTES.update({
    'playfair': ('Playfair Display', 700, 0.02),
    'cormsc': ('Cormorant SC', 600, 0.24),
    'bodoni': ('Bodoni Moda', 700, 0.06),
})


def atras(fundo, cor_txt, cor_coroa, fonte='cinzel', tam=58):
    cx = VB_W / 2
    c = coroa(cx, 140, 106, cor_coroa, None, pares=13, abertura=24)
    t = texto('COMANDA', cx + tam * FONTES[fonte][2] / 2, 161, tam, fonte, cor_txt, fundo, 12)
    return c + t, (0, 18, VB_W, 250)


def lateral(fundo, cor_txt, cor_coroa, fonte='cinzel'):
    fam, peso, esp = FONTES[fonte]
    c = coroa(62, 72, 50, cor_coroa, None, pares=9, abertura=44)
    mono = f'<text x="62" y="92" text-anchor="middle" font-family="\'{fam}\', serif" font-weight="{peso}" font-size="56" fill="{cor_txt}">C</text>'
    nome = (f'<text x="136" y="92" font-family="\'{fam}\', serif" font-weight="{peso}" font-size="54" letter-spacing="{n(54 * esp)}" '
            f'fill="{cor_txt}">COMANDA</text>')
    regua = f'<path d="M138 108H470" stroke="{cor_coroa}" stroke-width="1.6"/>'
    return c + mono + nome + regua, (0, 10, 490, 128)


def faixa(fundo, cor_fita, cor_txt, cor_coroa, fonte='cinzel'):
    cx = VB_W / 2
    fam, peso, esp = FONTES[fonte]
    c = coroa(cx, 118, 100, cor_coroa, None, pares=12, abertura=52)
    sombra = '#00000040'
    pontas = (f'<path d="M{n(cx - 176)} 172L{n(cx - 222)} 168L{n(cx - 204)} 192L{n(cx - 222)} 216L{n(cx - 176)} 214Z" fill="{cor_fita}"/>'
              f'<path d="M{n(cx + 176)} 172L{n(cx + 222)} 168L{n(cx + 204)} 192L{n(cx + 222)} 216L{n(cx + 176)} 214Z" fill="{cor_fita}"/>'
              f'<path d="M{n(cx - 176)} 172L{n(cx - 160)} 166L{n(cx - 160)} 206L{n(cx - 176)} 214Z" fill="{sombra}"/>'
              f'<path d="M{n(cx + 176)} 172L{n(cx + 160)} 166L{n(cx + 160)} 206L{n(cx + 176)} 214Z" fill="{sombra}"/>')
    fita = (f'<path d="M{n(cx - 165)} 160Q{n(cx)} 140 {n(cx + 165)} 160V206Q{n(cx)} 186 {n(cx - 165)} 206Z" fill="{cor_fita}"/>'
            f'<path d="M{n(cx - 165)} 165Q{n(cx)} 145 {n(cx + 165)} 165M{n(cx - 165)} 201Q{n(cx)} 181 {n(cx + 165)} 201" fill="none" stroke="{cor_coroa}" stroke-width="1.4"/>')
    gid = uid('arco')
    txt = (f'<path id="{gid}" d="M{n(cx - 160)} 195Q{n(cx)} 175 {n(cx + 160)} 195" fill="none"/>'
           f'<text font-family="\'{fam}\', serif" font-weight="{peso}" font-size="34" letter-spacing="{n(34 * 0.2)}" fill="{cor_txt}">'
           f'<textPath href="#{gid}" startOffset="50%" text-anchor="middle">COMANDA</textPath></text>')
    return pontas + c + fita + txt, (0, 4, VB_W, 226)


def simples(fundo, cor_txt, cor_coroa, fonte, palavra_txt='COMANDA', tam=62, veio=None):
    cx = VB_W / 2
    c = coroa(cx, 168, 104, cor_coroa, veio, abertura=64)
    t = texto(palavra_txt, cx + tam * FONTES[fonte][2] / 2, 112, tam, fonte, cor_txt, fundo)
    return c + t, (0, 52, VB_W, 240)


def larga(fundo, cor_txt, cor_coroa, fonte='marcellus', tam=58):
    cx = VB_W / 2
    c = coroa(cx, 70, 180, cor_coroa, None, pares=15, abertura=78, L=40, w=11.5, haste=2.2)
    t = texto('COMANDA', cx + tam * FONTES[fonte][2] / 2, 96, tam, fonte, cor_txt, fundo, 10)
    return c + t, (0, 30, VB_W, 248)


def escudo(fundo, cor_escudo, cor_txt, cor_coroa, fonte='cinzel9'):
    cx = VB_W / 2
    fam, peso, esp = FONTES[fonte]
    forma = f'M{n(cx - 78)} 14H{n(cx + 78)}V106C{n(cx + 78)} 152 {n(cx + 40)} 180 {n(cx)} 200C{n(cx - 40)} 180 {n(cx - 78)} 152 {n(cx - 78)} 106Z'
    borda = f'M{n(cx - 70)} 22H{n(cx + 70)}V106C{n(cx + 70)} 147 {n(cx + 36)} 172 {n(cx)} 190C{n(cx - 36)} 172 {n(cx - 70)} 147 {n(cx - 70)} 106Z'
    c = coroa(cx, 100, 54, cor_coroa, None, pares=10, abertura=40)
    mono = f'<text x="{n(cx)}" y="120" text-anchor="middle" font-family="\'{fam}\', serif" font-weight="{peso}" font-size="58" fill="{cor_coroa}">C</text>'
    nome = texto('COMANDA', cx + 46 * 0.14 / 2, 262, 46, fonte, cor_txt, fundo, 0)
    return (f'<path d="{forma}" fill="{cor_escudo}"/><path d="{borda}" fill="none" stroke="{cor_coroa}" stroke-width="2"/>' + c + mono + nome,
            (0, 0, VB_W, 282))


NOVAS = [
    ('Coroa por trás', 'A coroa quase fechada fica atrás do nome, que a atravessa pelo meio. Brasão de clube, de instituição.',
     lambda: atras(MARFIM, MARINHO, OURO_E), MARFIM, [MARINHO, OURO_E, MARFIM], (MARINHO, MARFIM, OURO_C, 'cinzel')),
    ('Emblema ao lado', 'Coroa com o "C" à esquerda e o nome ao lado, com um filete. Funciona bem em cabeçalho de app e nota fiscal.',
     lambda: lateral(BRANCO, PRETO, OURO), BRANCO, [PRETO, OURO, BRANCO], (PRETO, BRANCO, OURO_C, 'cinzel')),
    ('Fita', 'A coroa em cima e uma fita vinho com o nome em arco, como num brasão antigo.',
     lambda: faixa(CREME, VINHO, MARFIM, OURO_E), CREME, [VINHO, OURO_E, MARFIM, CREME], (VINHO, MARFIM, OURO_C, 'cinzel')),
    ('Playfair', 'Nome em Playfair Display, só a inicial maiúscula: sério, mas mais próximo e menos formal.',
     lambda: simples(MARFIM, MARINHO, OURO_E, 'playfair', 'Comanda', 74), MARFIM, [MARINHO, OURO_E, MARFIM], (MARINHO, MARFIM, OURO_C, 'playfair')),
    ('Champanhe', 'Versaletes bem espaçados (Cormorant SC) em preto e coroa em ouro champanhe: elegante e leve.',
     lambda: simples(MARFIM, PRETO, CHAMPANHE, 'cormsc', 'COMANDA', 60), MARFIM, [PRETO, CHAMPANHE, MARFIM], (PRETO, MARFIM, CHAMPANHE, 'cormsc')),
    ('Bodoni', 'Bodoni Moda, de alto contraste, preto sobre branco com ouro: tom de grife.',
     lambda: simples(BRANCO, PRETO, OURO, 'bodoni', 'COMANDA', 60, veio=BRANCO), BRANCO, [PRETO, OURO, BRANCO], (PRETO, BRANCO, OURO_C, 'bodoni')),
    ('Bronze', 'Café e bronze sobre creme: quente, artesanal, de forno e madeira.',
     lambda: simples(CREME, CAFE_E, BRONZE, 'cinzel'), CREME, [CAFE_E, BRONZE, CREME], (CAFE_E, CREME, '#c9935f', 'cinzel')),
    ('Esmeralda', 'Fundo verde-esmeralda, nome em marfim e coroa em ouro claro: italiano e sério.',
     lambda: simples(ESMERALDA, MARFIM, OURO_C, 'cinzel', veio=ESMERALDA), ESMERALDA, [ESMERALDA, MARFIM, OURO_C], (ESMERALDA, MARFIM, OURO_C, 'cinzel')),
    ('Coroa larga', 'Uma coroa bem aberta, da largura do nome, segurando as letras por baixo.',
     lambda: larga(BRANCO, MARINHO, OURO_E), BRANCO, [MARINHO, OURO_E, BRANCO], (MARINHO, BRANCO, OURO_C, 'marcellus')),
    ('Escudo', 'Escudo marinho com borda, coroa e "C" dourados, e o nome embaixo. O máximo de autoridade.',
     lambda: escudo(MARFIM, MARINHO_F, MARINHO_F, OURO_C), MARFIM, [MARINHO_F, OURO_C, MARFIM], (MARINHO_F, MARFIM, OURO_C, 'cinzel9')),
]

TODAS = C['OPCOES'] + NOVAS


def svg_op(fn, altura):
    corpo, (x, y, w, h) = fn()
    return f'<svg viewBox="{n(x)} {n(y)} {n(w)} {n(h)}" height="{altura}" role="img" aria-label="Comanda">{corpo}</svg>'


def tile(i, item, classe):
    nome, ideia, fn, bg, pal, ic = item
    f_ic, c_ic, k_ic, fonte_ic = ic
    grad = c_ic == 'grad'
    ic1 = icone(f_ic, OURO_C if grad else c_ic, k_ic, fonte_ic, px=56, grad=grad)
    ic2 = icone(f_ic, OURO_C if grad else c_ic, k_ic, fonte_ic, px=28, grad=grad)
    novo = ' <span class="novo">nova</span>' if i > 10 else ''
    return f'''
<article class="{classe}" id="op{i}">
  <header><h3><span class="num">{i:02d}</span> {nome}{novo}</h3><p>{ideia}</p></header>
  <div class="placa" style="background:{bg}">{svg_op(fn, 230)}</div>
  <footer><div class="chips">{''.join(chip(c) for c in pal)}</div><div class="icones">{ic1}{ic2}</div></footer>
</article>'''


FONTES_LINK = ('https://fonts.googleapis.com/css2?family=Bodoni+Moda:wght@700&amp;family=Cinzel:wght@700;900&amp;'
               'family=Cormorant+Garamond:wght@700&amp;family=Cormorant+SC:wght@600&amp;family=IBM+Plex+Sans:wght@400;500;600&amp;'
               'family=Marcellus&amp;family=Playfair+Display:wght@700&amp;display=swap')

# ---------- versao escolhida: a 08 (Vinho e ouro) no marinho ----------
lockup = C['lockup']
ESCOLHIDO = [
    ('Principal', 'Fundo marinho, nome e coroa em ouro, filete com losango. É o logo oficial.',
     lambda: lockup(MARINHO_F, OURO_C, OURO_C, fonte='cinzel9', veio=MARINHO_F, filete=True), MARINHO_F, [MARINHO_F, OURO_C]),
    ('Fundo claro', 'Para papel, site e embalagem: nome em marinho e coroa em ouro antigo, que aparece melhor no claro.',
     lambda: lockup(MARFIM, MARINHO_F, OURO_E, fonte='cinzel9', veio=MARFIM, filete=True), MARFIM, [MARINHO_F, OURO_E, MARFIM]),
    ('Uma cor (marinho)', 'Para carimbo, nota fiscal e impressora térmica, onde não há dourado.',
     lambda: lockup(BRANCO, MARINHO_F, MARINHO_F, fonte='cinzel9', veio=BRANCO, filete=True), BRANCO, [MARINHO_F]),
    ('Uma cor (branco)', 'Sobre foto ou qualquer fundo escuro.',
     lambda: lockup(PRETO, BRANCO, BRANCO, fonte='cinzel9', veio=PRETO, filete=True), PRETO, [BRANCO]),
]


def placa_escolhida(item):
    nome, ideia, fn, bg, pal = item
    return f'''
<article class="op">
  <header><h3>{nome}</h3><p>{ideia}</p></header>
  <div class="placa" style="background:{bg}">{svg_op(fn, 230)}</div>
  <footer><div class="chips">{''.join(chip(c) for c in pal)}</div></footer>
</article>'''


icones_escolhidos = ''.join(icone(MARINHO_F, OURO_C, OURO_C, 'cinzel9', px=p) for p in (120, 72, 48, 32))
icones_claros = ''.join(icone(MARFIM, MARINHO_F, OURO_E, 'cinzel9', px=p) for p in (72, 32))
escolhido_html = ''.join(placa_escolhida(it) for it in ESCOLHIDO)

# ---------- pagina avulsa ----------
r3 = ''.join(tile(i, it, 'op') for i, it in enumerate(C['OPCOES'], 1))
r4 = ''.join(tile(i, it, 'op') for i, it in enumerate(NOVAS, 11))
pagina = f'''<title>Logo Comanda</title>
<link rel="stylesheet" href="{FONTES_LINK}">
<style>
  /* Layout: catalogo de provas de logo, duas colunas de placas; cada placa tem o fundo da propria proposta */
  :root {{
    --fundo: #f3f1ec; --superficie: #fbfaf7; --texto: #1d1f24; --suave: #5d5f66; --linha: #d9d5cb; --acento: #1b2a4a;
    --f-ui: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif; --f-display: "Cinzel", Georgia, serif;
  }}
  @media (prefers-color-scheme: dark) {{ :root:not([data-theme="light"]) {{
    --fundo: #15171c; --superficie: #1d2027; --texto: #eceae4; --suave: #a7a9b0; --linha: #333743; --acento: #d9b95c; color-scheme: dark; }} }}
  :root[data-theme="dark"] {{ --fundo: #15171c; --superficie: #1d2027; --texto: #eceae4; --suave: #a7a9b0; --linha: #333743; --acento: #d9b95c; color-scheme: dark; }}
  body {{ background: var(--fundo); color: var(--texto); font-family: var(--f-ui); font-size: 15px; line-height: 1.5; }}
  .pagina {{ max-width: 1180px; margin: 0 auto; padding-block: 40px 64px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: flex; flex-direction: column; gap: 40px; }}
  .topo h1 {{ font-family: var(--f-display); font-weight: 700; font-size: clamp(28px, 5vw, 44px); letter-spacing: .08em; margin: 0; color: var(--acento); }}
  .topo p {{ margin: 8px 0 0; color: var(--suave); max-width: 64ch; }}
  .rodada {{ display: flex; flex-direction: column; gap: 16px; }}
  .rodada > h2 {{ margin: 0; font-size: 13px; font-weight: 600; letter-spacing: .12em; text-transform: uppercase; color: var(--suave); padding-bottom: 8px; border-bottom: 1px solid var(--linha); }}
  .grade {{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px 24px; }}
  @media (max-width: 760px) {{ .grade {{ grid-template-columns: 1fr; }} }}
  .op {{ display: flex; flex-direction: column; gap: 10px; min-width: 0; }}
  .op h3 {{ margin: 0; font-size: 17px; font-weight: 600; display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }}
  .num {{ font-variant-numeric: tabular-nums; color: var(--suave); font-weight: 500; }}
  .novo {{ font-size: 11px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--acento); border: 1px solid var(--acento); border-radius: 4px; padding: 0 6px; }}
  .op p {{ margin: 2px 0 0; color: var(--suave); font-size: 14px; }}
  .placa {{ display: flex; align-items: center; justify-content: center; min-height: 260px; padding: 12px; border-radius: 6px; border: 1px solid var(--linha); }}
  .placa svg {{ display: block; max-width: 100%; height: auto; max-height: 240px; }}
  .op footer {{ display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }}
  .chips {{ display: flex; flex-wrap: wrap; gap: 4px 12px; min-width: 0; }}
  .op-chip {{ display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--suave); font-variant-numeric: tabular-nums; }}
  .op-chip i {{ width: 14px; height: 14px; border-radius: 50%; border: 1px solid var(--linha); flex: none; }}
  .icones {{ display: flex; align-items: center; gap: 8px; }}
  .icones-linha {{ display: flex; flex-wrap: wrap; align-items: center; gap: 16px 32px; padding: 16px; border: 1px solid var(--linha); border-radius: 6px; background: var(--superficie); }}
  .icones-linha h3 {{ margin: 0; font-size: 17px; font-weight: 600; }}
  .icones-linha p {{ margin: 2px 0 0; color: var(--suave); font-size: 14px; max-width: 34ch; }}
  .icones-linha > div:first-child {{ flex: 1 1 220px; min-width: 0; }}
  .icones svg {{ flex: none; }}
</style>
<main class="pagina">
  <section class="topo">
    <h1>COMANDA</h1>
    <p>Escolhido: a versão 08 (nome e coroa em ouro, filete com losango) sobre marinho. Abaixo, o logo nas quatro versões de uso e o ícone do app. Mais para baixo ficam as 20 propostas, para consulta.</p>
  </section>
  <section class="rodada escolhido"><h2>Escolhido · 08 no marinho</h2>
    <div class="grade">{escolhido_html}</div>
    <div class="icones-linha"><div><h3>Ícone do app</h3><p>120, 72, 48 e 32 px. Em 16 px (favicon), só o "C" com a coroa simplificada.</p></div>
      <div class="icones">{icones_escolhidos}</div><div class="icones">{icones_claros}</div></div>
  </section>
  <section class="rodada"><h2>Rodada 3 · coroa embaixo do nome</h2><div class="grade">{r3}</div></section>
  <section class="rodada"><h2>Rodada 4 · outros formatos, letras e cores</h2><div class="grade">{r4}</div></section>
</main>
'''
open(os.path.join(out, 'logo-comanda.html'), 'w', encoding='utf-8').write(pagina)

# ---------- card do design system (as 20) ----------
tiles_ds = ''.join(tile(i, it, 'op') for i, it in enumerate(TODAS, 1))
card = f'''<!-- @dsCard group="Marca" height=4060 subtitle="ATUAL: coroa de louros dourada, sem elmo, 20 versões" -->
<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Coroa de louros — 20 versões</title>
<link rel="stylesheet" href="{FONTES_LINK}">
<style>
  .grade {{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--espaco-4); padding: var(--espaco-4); }}
  .op {{ display: flex; flex-direction: column; gap: var(--espaco-2); min-width: 0; }}
  .op h3 {{ margin: 0; font-size: 17px; font-weight: 600; color: var(--texto); display: flex; gap: 8px; align-items: baseline; }}
  .num {{ color: var(--texto-suave); font-weight: 500; }}
  .novo {{ font-size: 11px; font-weight: 600; text-transform: uppercase; color: var(--marca-texto); border: 1px solid var(--marca-texto); border-radius: 4px; padding: 0 6px; }}
  .op p {{ margin: 0; color: var(--texto-suave); font-size: 14px; min-height: 40px; }}
  .placa {{ display: flex; align-items: center; justify-content: center; min-height: 260px; padding: var(--espaco-3); border-radius: var(--raio-md); border: 1px solid var(--linha); box-sizing: border-box; }}
  .placa svg {{ display: block; max-width: 100%; height: auto; max-height: 240px; }}
  .op footer {{ display: flex; align-items: center; justify-content: space-between; gap: var(--espaco-3); }}
  .chips {{ display: flex; flex-wrap: wrap; gap: var(--espaco-1) var(--espaco-3); }}
  .op-chip {{ display: inline-flex; align-items: center; gap: var(--espaco-1); font-size: 12px; line-height: 16px; color: var(--texto-suave); }}
  .op-chip i {{ width: 14px; height: 14px; border-radius: 50%; border: 1px solid var(--linha); }}
  .icones {{ display: flex; align-items: center; gap: var(--espaco-2); flex: none; }}
</style>
</head>
<body>
<div class="grade">{tiles_ds}
</div>
</body>
</html>
'''
open(os.path.join(out, 'card-coroa20.html'), 'w', encoding='utf-8').write(card)
teste = ('<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0">' + pagina + '</body></html>')
open(os.path.join(out, 'teste-pagina.html'), 'w', encoding='utf-8').write(teste)
print('ok')
