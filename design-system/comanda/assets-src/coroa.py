import math, os, sys

base = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(base, 'italia.py'), encoding='utf-8').read()
src = src.split("\ncols = ''")[0].replace('out = sys.argv[1]', 'out = None')
I = {}
exec(src, I)
n, St, palavra = I['n'], I['St'], I['palavra']
out = sys.argv[1]

UIDS = [0]


def uid(p='g'):
    UIDS[0] += 1
    return '%s%d' % (p, UIDS[0])


# ---------- folha e ramo classico ----------
def folha(bx, by, ang, L, w, cor, veio=None):
    d = (f'M0 0C{n(0.28 * L)} {n(-w)} {n(0.72 * L)} {n(-0.82 * w)} {n(L)} 0'
         f'C{n(0.72 * L)} {n(0.82 * w)} {n(0.28 * L)} {n(w)} 0 0Z')
    v = (f'<path d="M{n(0.1 * L)} 0L{n(0.78 * L)} 0" stroke="{veio}" stroke-width="{n(max(0.6, w * 0.16))}" stroke-linecap="round"/>'
         if veio else '')
    return f'<g transform="translate({n(bx)} {n(by)}) rotate({n(ang)})"><path d="{d}" fill="{cor}"/>{v}</g>'


def ramo(cx, cy, R, a0, a1, pares, L0, w0, cor, veio=None, haste=2.4, a_haste=None):
    s = 1 if a1 > a0 else -1
    folhas = ''
    for i in range(pares):
        for lado, off in ((1, 0.0), (-1, 0.5)):
            t = (i + off) / pares * 0.9 + 0.03
            a = a0 + (a1 - a0) * t
            x, y = cx + R * math.cos(math.radians(a)), cy + R * math.sin(math.radians(a))
            tg = a + s * 90
            k = 1 - 0.42 * t
            if lado == 1:   # folha de fora, um pouco maior
                folhas += folha(x, y, tg - s * 34, L0 * k * 1.06, w0 * k * 1.06, cor, veio)
            else:
                folhas += folha(x, y, tg + s * 30, L0 * k * 0.92, w0 * k * 0.92, cor, veio)
    # folha da ponta
    x, y = cx + R * math.cos(math.radians(a1)), cy + R * math.sin(math.radians(a1))
    folhas += folha(x, y, a1 + s * 90 - s * 8, L0 * 0.55, w0 * 0.55, cor, veio)
    # haste: comeca alem do centro (os dois cabos se cruzam embaixo) e termina na ponta
    ah = a_haste if a_haste is not None else a0 - s * 16
    x0, y0 = cx + R * math.cos(math.radians(ah)), cy + R * math.sin(math.radians(ah))
    grande = 1 if abs(a1 - ah) > 180 else 0
    hs = (f'<path d="M{n(x0)} {n(y0)}A{n(R)} {n(R)} 0 {grande} {1 if s > 0 else 0} {n(x)} {n(y)}" fill="none" '
          f'stroke="{cor}" stroke-width="{n(haste)}" stroke-linecap="round"/>')
    return hs + folhas


def coroa(cx, cy, R, cor, veio=None, pares=11, abertura=58, L=None, w=None, haste=None):
    L = L or R * 0.36
    w = w or R * 0.105
    haste = haste or max(1.6, R * 0.024)
    topo_e = 270 - abertura   # ponta esquerda
    topo_d = -90 + abertura   # ponta direita
    return (ramo(cx, cy, R, 102, topo_e, pares, L, w, cor, veio, haste) +
            ramo(cx, cy, R, 78, topo_d, pares, L, w, cor, veio, haste))


def ouro_grad(gid):
    return (f'<linearGradient id="{gid}" x1="0" y1="0" x2="1" y2="1">'
            f'<stop offset="0" stop-color="#8a6516"/><stop offset=".28" stop-color="#e9cf7a"/>'
            f'<stop offset=".5" stop-color="#b8902f"/><stop offset=".72" stop-color="#f3dd94"/>'
            f'<stop offset="1" stop-color="#94701f"/></linearGradient>')


# ---------- cores ----------
MARINHO, MARINHO_F, PRETO, VINHO = '#1b2a4a', '#13213b', '#1c1c1e', '#6e1f2a'
MARFIM, CREME, BRANCO, FLORESTA, CB = '#f7f3ea', '#f0eadc', '#ffffff', '#1f3d2b', '#0f4c83'
OURO, OURO_E, OURO_C = '#b8912f', '#9a7522', '#d9b95c'
NOMES = {MARINHO: 'Marinho', MARINHO_F: 'Marinho', PRETO: 'Preto', VINHO: 'Vinho', MARFIM: 'Marfim', CREME: 'Creme',
         BRANCO: 'Branco', FLORESTA: 'Verde floresta', CB: 'Classic Blue', OURO: 'Ouro', OURO_E: 'Ouro antigo',
         OURO_C: 'Ouro claro', 'grad': 'Ouro metálico'}

FONTES = {
    'cinzel': ('Cinzel', 700, 0.14),
    'cinzel9': ('Cinzel', 900, 0.12),
    'marcellus': ('Marcellus', 400, 0.16),
    'cormorant': ('Cormorant Garamond', 700, 0.12),
}


def texto(palavra_txt, x, y, tam, fonte, cor, fundo, contorno=7):
    fam, peso, esp = FONTES[fonte]
    return (f'<text x="{n(x)}" y="{n(y)}" text-anchor="middle" font-family="\'{fam}\', serif" font-weight="{peso}" '
            f'font-size="{tam}" letter-spacing="{n(tam * esp)}" fill="{cor}" stroke="{fundo}" stroke-width="{contorno}" '
            f'stroke-linejoin="round" paint-order="stroke">{palavra_txt}</text>')


def monoline(cor, fundo):
    s = St(sw=11, gap=6, ra=11.5)
    corpo, W = palavra('comanda', s)
    halo = corpo.replace('"C"', f'"{fundo}"').replace(f'stroke-width="{n(11)}"', 'stroke-width="19"')
    return halo + corpo.replace('"C"', f'"{cor}"'), W


# ---------- montagem: coroa embaixo, nome por cima encostando nas pontas ----------
VB_W = 460


def lockup(fundo, cor_txt, cor_coroa, fonte='cinzel', veio=None, tam=62, grad=False, filete=False, mono=False):
    defs = ''
    cc = cor_coroa
    if grad:
        gid = uid('ouro')
        defs = f'<defs>{ouro_grad(gid)}</defs>'
        cc = f'url(#{gid})'
        if cor_txt == 'grad':
            cor_txt = cc
    cx = VB_W / 2
    c = coroa(cx, 168, 104, cc, veio, abertura=64)
    if mono:
        corpo, W = monoline(cor_txt, fundo)
        sc = 1.05
        palavra_svg = f'<g transform="translate({n(cx - W * sc / 2)} {n(112 - 60 * sc)}) scale({sc})">{corpo}</g>'
    else:
        palavra_svg = texto('COMANDA', cx + tam * FONTES[fonte][2] / 2, 112, tam, fonte, cor_txt, fundo)
    extra = ''
    if filete:
        extra = (f'<path d="M{n(cx - 58)} 134H{n(cx - 14)}M{n(cx + 14)} 134H{n(cx + 58)}" stroke="{OURO_C if grad else cc}" stroke-width="1.6"/>'
                 f'<path d="M{n(cx)} 128l6 6-6 6-6-6Z" fill="{OURO_C if grad else cc}"/>')
    return defs + c + extra + palavra_svg, (0, 52, VB_W, 240)


def selo(fundo, cor_txt, cor_coroa, fonte='cinzel', veio=None, grad=False):
    # monograma C dentro da coroa e o nome embaixo, espacado
    defs = ''
    cc = cor_coroa
    if grad:
        gid = uid('ouro')
        defs = f'<defs>{ouro_grad(gid)}</defs>'
        cc = f'url(#{gid})'
    cx = VB_W / 2
    c = coroa(cx, 118, 82, cc, veio, pares=10, abertura=46)
    fam, peso, esp = FONTES[fonte]
    mono = (f'<text x="{n(cx)}" y="148" text-anchor="middle" font-family="\'{fam}\', serif" font-weight="{peso}" '
            f'font-size="92" fill="{cor_txt}">C</text>')
    nome = texto('COMANDA', cx + 34 * 0.32 / 2, 246, 34, fonte, cor_txt, fundo, 0).replace(f'letter-spacing="{n(34 * esp)}"', f'letter-spacing="{n(34 * 0.32)}"')
    return defs + c + mono + nome, (0, 20, VB_W, 248)


def icone(fundo, cor_txt, cor_coroa, fonte='cinzel', veio=None, px=56, grad=False):
    defs = ''
    cc = cor_coroa
    if grad:
        gid = uid('ouro')
        defs = f'<defs>{ouro_grad(gid)}</defs>'
        cc = f'url(#{gid})'
    fam, peso, esp = FONTES[fonte]
    corpo = coroa(32, 33, 23, cc, None, pares=7, abertura=46, haste=1.4)
    return (f'<svg width="{px}" height="{px}" viewBox="0 0 64 64" aria-hidden="true">{defs}<rect width="64" height="64" rx="14" fill="{fundo}"/>{corpo}'
            f'<text x="32" y="42" text-anchor="middle" font-family="\'{fam}\', serif" font-weight="{peso}" font-size="27" fill="{cor_txt}">C</text></svg>')


OPCOES = [
    ('Marinho clássico', 'Maiúsculas romanas (Cinzel) em marinho sobre marfim; coroa em ouro antigo, sem brilho.',
     lambda: lockup(MARFIM, MARINHO, OURO_E), MARFIM, [MARINHO, OURO_E, MARFIM], (MARINHO, MARFIM, OURO_C, 'cinzel')),
    ('Preto e ouro', 'O mais sóbrio: preto sobre branco, coroa dourada com nervura nas folhas.',
     lambda: lockup(BRANCO, PRETO, OURO, veio=BRANCO), BRANCO, [PRETO, OURO, BRANCO], (PRETO, BRANCO, OURO_C, 'cinzel')),
    ('Classic Blue', 'Mantém o azul que você gostou, agora com letra clássica (Marcellus) e coroa dourada.',
     lambda: lockup(MARFIM, CB, OURO_E, fonte='marcellus'), MARFIM, [CB, OURO_E, MARFIM], (CB, MARFIM, OURO_C, 'marcellus')),
    ('Vinho', 'Vinho e ouro sobre creme: italiano, tradicional, de casa de família.',
     lambda: lockup(CREME, VINHO, OURO_E, fonte='cormorant', tam=70), CREME, [VINHO, OURO_E, CREME], (VINHO, CREME, OURO_C, 'cormorant')),
    ('Verde floresta', 'Verde-escuro e ouro: lembra a Itália sem bandeira e passa estabilidade.',
     lambda: lockup(MARFIM, FLORESTA, OURO_E), MARFIM, [FLORESTA, OURO_E, MARFIM], (FLORESTA, MARFIM, OURO_C, 'cinzel')),
    ('Letra própria', 'A letra desenhada à caneta, mais grossa, em marinho, com a coroa nova. Liga com o que já existe.',
     lambda: lockup(MARFIM, MARINHO, OURO_E, mono=True), MARFIM, [MARINHO, OURO_E, MARFIM], (MARINHO, MARFIM, OURO_C, 'cinzel')),
    ('Marinho invertido', 'Fundo marinho, nome em marfim e coroa em ouro claro: autoridade de instituição.',
     lambda: lockup(MARINHO_F, MARFIM, OURO_C, veio=MARINHO_F), MARINHO_F, [MARINHO_F, MARFIM, OURO_C], (MARINHO_F, MARFIM, OURO_C, 'cinzel')),
    ('Vinho e ouro', 'Fundo vinho, nome e coroa em ouro: o mais luxuoso de uma cor só.',
     lambda: lockup(VINHO, OURO_C, OURO_C, fonte='cinzel9', veio=VINHO, filete=True), VINHO, [VINHO, OURO_C], (VINHO, OURO_C, OURO_C, 'cinzel9')),
    ('Selo com monograma', 'Um "C" romano dentro da coroa e o nome espaçado embaixo. O "C" na coroa vira o ícone do app.',
     lambda: selo(MARFIM, MARINHO, OURO_E), MARFIM, [MARINHO, OURO_E, MARFIM], (MARINHO, MARFIM, OURO_C, 'cinzel')),
    ('Ouro metálico', 'O mais expressivo: fundo grafite, coroa e nome em ouro com brilho metálico e filete.',
     lambda: lockup(PRETO, 'grad', OURO, fonte='cinzel9', grad=True, filete=True), PRETO, [PRETO, 'grad'], (PRETO, 'grad', OURO, 'cinzel9')),
]


def svg_op(fn, altura=None, fundo_cor=None):
    corpo, (x, y, w, h) = fn()
    attrs = f'viewBox="{n(x)} {n(y)} {n(w)} {n(h)}"' + (f' height="{altura}"' if altura else '')
    bg = f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}" fill="{fundo_cor}"/>' if fundo_cor else ''
    return f'<svg {attrs} role="img" aria-label="Comanda">{bg}{corpo}</svg>'


def chip(c):
    if c == 'grad':
        return '<span class="op-chip"><i style="background:linear-gradient(135deg,#8a6516,#e9cf7a,#b8902f,#f3dd94,#94701f)"></i>Ouro metálico</span>'
    return f'<span class="op-chip"><i style="background:{c}"></i>{NOMES[c]} {c.upper()}</span>'


cards = ''
for i, (nome, ideia, fn, bg, pal, ic) in enumerate(OPCOES):
    f_ic, c_ic, k_ic, fonte_ic = ic
    grad = c_ic == 'grad'
    cor_letra = 'url(#x)' if grad else c_ic
    ic1 = icone(f_ic, OURO_C if grad else c_ic, k_ic, fonte_ic, px=56, grad=grad)
    ic2 = icone(f_ic, OURO_C if grad else c_ic, k_ic, fonte_ic, px=28, grad=grad)
    cards += f'''
<section class="op">
  <div class="op-cab"><h2 class="titulo-secao">{i + 1}. {nome}</h2><p class="corpo">{ideia}</p></div>
  <div class="op-logo" style="background:{bg}">{svg_op(fn, 230)}</div>
  <div class="op-pe"><div class="op-chips">{''.join(chip(c) for c in pal)}</div><div class="op-icones">{ic1}{ic2}</div></div>
</section>'''

card = f'''<!-- @dsCard group="Marca" height=2060 subtitle="coroa de louros dourada, sem elmo: 10 versões de autoridade" -->
<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Coroa de louros — 10 versões</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&amp;family=Cormorant+Garamond:wght@700&amp;family=Marcellus&amp;display=block">
<style>
  .op-grade {{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--espaco-4); padding: var(--espaco-4); }}
  .op {{ display: flex; flex-direction: column; gap: var(--espaco-2); min-width: 0; }}
  .op-cab h2 {{ margin: 0; color: var(--texto); }}
  .op-cab p {{ margin: 0; color: var(--texto-suave); min-height: 44px; }}
  .op-logo {{ display: flex; align-items: center; justify-content: center; min-height: 270px; padding: var(--espaco-3); border-radius: var(--raio-md); border: 1px solid var(--linha); box-sizing: border-box; }}
  .op-logo svg {{ display: block; max-width: 100%; height: auto; max-height: 240px; }}
  .op-pe {{ display: flex; align-items: center; justify-content: space-between; gap: var(--espaco-3); }}
  .op-chips {{ display: flex; flex-wrap: wrap; gap: var(--espaco-1) var(--espaco-3); }}
  .op-chip {{ display: inline-flex; align-items: center; gap: var(--espaco-1); font-size: 12px; line-height: 16px; color: var(--texto-suave); }}
  .op-chip i {{ width: 14px; height: 14px; border-radius: 50%; border: 1px solid var(--linha); }}
  .op-icones {{ display: flex; align-items: center; gap: var(--espaco-2); flex: none; }}
</style>
</head>
<body>
<div class="op-grade">{cards}
</div>
</body>
</html>
'''
open(os.path.join(out, 'card-coroa.html'), 'w', encoding='utf-8').write(card)
vars_papel = ('--fundo:#f5f1e8;--fundo-elevado:#fffdf8;--linha:#d6cebd;--texto:#1c1c1e;--texto-suave:#5b574f;'
              '--espaco-1:4px;--espaco-2:8px;--espaco-3:12px;--espaco-4:16px;--raio-md:8px')
teste = card.split('\n', 1)[1].replace('<style>', '<style>:root{' + vars_papel + '}body{margin:0;background:var(--fundo);font-family:Segoe UI,sans-serif}'
                                       '.titulo-secao{font-size:18px;font-weight:600}.corpo{font-size:14px;line-height:20px}')
open(os.path.join(out, 'teste-coroa.html'), 'w', encoding='utf-8').write(teste)
print('ok')
