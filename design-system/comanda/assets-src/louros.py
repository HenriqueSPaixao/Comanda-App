import math, os, sys

base = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(base, 'italia.py'), encoding='utf-8').read()
src = src.split("\ncols = ''")[0].replace('out = sys.argv[1]', 'out = None')
I = {}
exec(src, I)
n, St, palavra, g_a, uid = I['n'], I['St'], I['palavra'], I['g_a'], I['uid']
out = sys.argv[1]

# cores tiradas da imagem de paletas (Pantone Classic Blue + Sherwin-Williams)
CB, TERRA, VERDE, PERI = '#0f4c83', '#c67b57', '#017244', '#6572a5'
CINZA, AREIA, CREME, ARDOSIA = '#d0cec9', '#dcbd92', '#f0eadc', '#536872'
BLUSH, ROSE, SALVIA, CAFE = '#f0e1d8', '#bf796e', '#bdc0b3', '#63523d'
AMARELO, VERDE2, AZULCINZA, NEVOA = '#f8d492', '#61826c', '#6f848c', '#cbd4d4'
BRANCO = '#ffffff'
NOMES = {CB: 'Classic Blue', TERRA: 'SW 7707', VERDE: 'SW 6927', PERI: 'SW 6817', CINZA: 'SW 7648', AREIA: 'SW 6128',
         CREME: 'SW 6358', ARDOSIA: 'SW 9141', BLUSH: 'SW 6322', ROSE: 'SW 9005', SALVIA: 'SW 6191', CAFE: 'SW 7545',
         AMARELO: 'SW 2865', VERDE2: 'SW 6459', AZULCINZA: 'SW 9140', NEVOA: 'SW 9136', BRANCO: 'Branco'}


# ---------- elmo (crista com cor propria "K") ----------
def capacete2(cx, crista):
    k = uid()
    oc, (R1, R2) = (cx - 3, 38), crista
    a0, a1 = math.radians(200), math.radians(318)

    def p(R, a):
        return n(oc[0] + R * math.cos(a)), n(oc[1] + R * math.sin(a))
    o0, o1, i0, i1 = p(R2, a0), p(R2, a1), p(R1, a0), p(R1, a1)
    d = f'M{i0[0]} {i0[1]}L{o0[0]} {o0[1]}A{R2} {R2} 0 0 1 {o1[0]} {o1[1]}L{i1[0]} {i1[1]}A{R1} {R1} 0 0 0 {i0[0]} {i0[1]}Z'
    pente = ''.join(f'<path d="M{p(R1 + 3, a)[0]} {p(R1 + 3, a)[1]}L{p(R2 + 1, a)[0]} {p(R2 + 1, a)[1]}" stroke="#000" stroke-width="1.3"/>'
                    for a in [math.radians(v) for v in range(212, 312, 12)])
    return (f'<mask id="{k}" maskUnits="userSpaceOnUse" x="{n(cx - 40)}" y="-6" width="80" height="72"><rect x="{n(cx - 40)}" y="-6" width="80" height="72" fill="#fff"/>{pente}</mask>'
            f'<path mask="url(#{k})" fill="K" d="{d}"/>'
            f'<path fill="C" d="M{n(cx - 17)} 50Q{n(cx - 22)} 57 {n(cx - 29)} 58L{n(cx - 28)} 61Q{n(cx - 18)} 61 {n(cx - 13)} 55Z"/>'
            f'<path fill="C" d="M{n(cx + 11)} 50L{n(cx + 11)} 62Q{n(cx + 6)} 63 {n(cx + 3)} 60Z"/>')


def elmo_a(crista=(24, 33)):
    def f(x, s):
        x2 = x + 12
        t, e, w = g_a(x2, s)
        return t, e + capacete2(x2 + 20, crista), w + 12
    return f


def palavra_cor(sw=9, elmo=True, crista=(24, 33)):
    s = St(sw=sw, gap=7 if sw <= 9 else 6, ra=10.5 + (sw - 9) / 2)
    corpo, W = palavra('comanda', s, {3: elmo_a(crista)} if elmo else {})
    return corpo, W


def pinta(svg, cor, crista):
    return svg.replace('"C"', f'"{cor}"').replace('"K"', f'"{crista}"')


# ---------- louros ----------
def folha(bx, by, ang, comp, larg, cor):
    ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    tx, ty = bx + comp * ca, by + comp * sa
    r = (comp ** 2 / 4 + larg ** 2) / (2 * larg)
    return f'<path d="M{n(bx)} {n(by)}A{n(r)} {n(r)} 0 0 1 {n(tx)} {n(ty)}A{n(r)} {n(r)} 0 0 1 {n(bx)} {n(by)}Z" fill="{cor}"/>'


def cubica(P, t):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = P
    u = 1 - t
    x = u ** 3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3
    y = u ** 3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3
    dx = 3 * u * u * (x1 - x0) + 6 * u * t * (x2 - x1) + 3 * t * t * (x3 - x2)
    dy = 3 * u * u * (y1 - y0) + 6 * u * t * (y2 - y1) + 3 * t * t * (y3 - y2)
    return x, y, math.degrees(math.atan2(dy, dx))


def ramo(P, nf, comp, larg, cor, cor2=None, haste=0, ang=40, encolhe=0.4, pares=False):
    s = ''
    for i in range(nf):
        t = 0.05 + 0.88 * i / max(1, nf - 1)
        x, y, a = cubica(P, t)
        f = 1 - encolhe * t
        if pares:
            c = cor2 if (cor2 and i % 2) else cor
            s += folha(x, y, a - ang, comp * f, larg * f, c) + folha(x, y, a + ang, comp * f, larg * f, c)
            continue
        lado = 1 if i % 2 else -1
        c = cor2 if (cor2 and (i // 2) % 2) else cor
        s += folha(x, y, a + lado * ang, comp * f, larg * f, c)
    x, y, a = cubica(P, 0.97)
    s += folha(x, y, a, comp * 0.62, larg * 0.62, cor)
    if haste:
        (x0, y0), (x1, y1), (x2, y2), (x3, y3) = P
        s = (f'<path d="M{n(x0)} {n(y0)}C{n(x1)} {n(y1)} {n(x2)} {n(y2)} {n(x3)} {n(y3)}" fill="none" stroke="{cor}" '
             f'stroke-width="{haste}" stroke-linecap="round"/>') + s
    return s


def espelho(P, W):
    return [(W - x, y) for x, y in P]


def par(P, W, *a, **k):
    return ramo(P, *a, **k) + ramo(espelho(P, W), *a, **k)


def ramo_arco(cx, cy, R, a0, a1, nf, comp, larg, cor, cor2=None, haste=0, ang=40):
    s = ''
    sobe = a1 > a0
    for i in range(nf):
        t = 0.04 + 0.9 * i / max(1, nf - 1)
        a = a0 + (a1 - a0) * t
        x, y = cx + R * math.cos(math.radians(a)), cy + R * math.sin(math.radians(a))
        dirr = a + (90 if sobe else -90)
        lado = 1 if i % 2 else -1
        f = 1 - 0.3 * t
        c = cor2 if (cor2 and (i // 2) % 2) else cor
        s += folha(x, y, dirr + lado * ang, comp * f, larg * f, c)
    x, y = cx + R * math.cos(math.radians(a1)), cy + R * math.sin(math.radians(a1))
    s += folha(x, y, a1 + (90 if sobe else -90), comp * 0.6, larg * 0.6, cor)
    if haste:
        x0, y0 = cx + R * math.cos(math.radians(a0)), cy + R * math.sin(math.radians(a0))
        grande = 1 if abs(a1 - a0) > 180 else 0
        s = (f'<path d="M{n(x0)} {n(y0)}A{n(R)} {n(R)} 0 {grande} {1 if sobe else 0} {n(x)} {n(y)}" fill="none" stroke="{cor}" '
             f'stroke-width="{n(haste)}" stroke-linecap="round"/>') + s
    return s


def laco(cx, y, cor, e=1.0):
    return (f'<g fill="{cor}">'
            f'<path d="M{n(cx - 2 * e)} {n(y + 1 * e)}L{n(cx - 9 * e)} {n(y + 14 * e)}L{n(cx - 5 * e)} {n(y + 12 * e)}L{n(cx - 3 * e)} {n(y + 16 * e)}L{n(cx + 1 * e)} {n(y + 2 * e)}Z"/>'
            f'<path d="M{n(cx + 2 * e)} {n(y + 1 * e)}L{n(cx + 9 * e)} {n(y + 14 * e)}L{n(cx + 5 * e)} {n(y + 12 * e)}L{n(cx + 3 * e)} {n(y + 16 * e)}L{n(cx - 1 * e)} {n(y + 2 * e)}Z"/>'
            f'<ellipse cx="{n(cx - 7 * e)}" cy="{n(y - 1 * e)}" rx="{n(7 * e)}" ry="{n(3.6 * e)}" transform="rotate(-18 {n(cx - 7 * e)} {n(y - 1 * e)})"/>'
            f'<ellipse cx="{n(cx + 7 * e)}" cy="{n(y - 1 * e)}" rx="{n(7 * e)}" ry="{n(3.6 * e)}" transform="rotate(18 {n(cx + 7 * e)} {n(y - 1 * e)})"/>'
            f'<circle cx="{n(cx)}" cy="{n(y)}" r="{n(2.8 * e)}"/></g>')


def emblema(cx, cy, R, cor, crista, louro, louro2=None, fundo=None, com_laco=None, haste=True):
    s = St()
    t, e, w = elmo_a()(0, s)
    g = f'<g fill="none" stroke="C" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">{t}</g>{e}'
    sc = R / 52
    elmo = f'<g transform="translate({n(cx - 25.5 * sc)} {n(cy - 34 * sc)}) scale({n(sc)})">{pinta(g, cor, crista)}</g>'
    disco = f'<circle cx="{n(cx)}" cy="{n(cy)}" r="{n(R)}" fill="{fundo}"/>' if fundo else ''
    Rw = R * 0.84
    hs = R * 0.028 if haste else 0
    coroa = (ramo_arco(cx, cy, Rw, 98, 262, 9, R * 0.27, R * 0.085, louro, louro2, hs) +
             ramo_arco(cx, cy, Rw, 82, -82, 9, R * 0.27, R * 0.085, louro, louro2, hs))
    l = laco(cx, cy + Rw, com_laco, R / 34) if com_laco else ''
    return disco + coroa + elmo + l


# ---------- as 10 opcoes ----------
def ponta_a_ponta(W, y_fundo=86, y_ponta=36):
    return [(W / 2 - 5, y_fundo), (W * 0.24, y_fundo + 5), (-12, y_fundo - 4), (-16, y_ponta)]


def op1():
    corpo, W = palavra_cor(crista=(25, 31))
    louro = par([(-4, 62), (-20, 56), (-27, 34), (-15, 14)], W, 5, 8, 2.3, CB, haste=1.4)
    return pinta(corpo, CB, CB) + louro, (-36, -4, W + 72, 74), BRANCO


def op2():
    corpo, W = palavra_cor()
    return pinta(corpo, CB, CB) + par(ponta_a_ponta(W), W, 16, 8.5, 2.3, ARDOSIA, haste=1.3), (-30, -4, W + 60, 100), CREME


def op3():
    corpo, W = palavra_cor()
    return pinta(corpo, CB, CB) + par(ponta_a_ponta(W), W, 17, 13, 3.2, VERDE2, haste=1.4, ang=24, pares=True), (-34, -4, W + 68, 106), BRANCO


def op4():
    corpo, W = palavra_cor()
    return pinta(corpo, CB, TERRA) + par(ponta_a_ponta(W), W, 17, 12.5, 3, CB, haste=1.5, ang=24, pares=True), (-34, -4, W + 68, 104), BRANCO


def op5():
    corpo, W = palavra_cor(elmo=False)
    em = emblema(40, 34, 38, CB, TERRA, AREIA, haste=True)
    return em + f'<g transform="translate(96 2)">{pinta(corpo, CB, CB)}</g>', (-2, -8, 96 + W + 8, 86), BRANCO


def op6():
    corpo, W = palavra_cor()
    P = [(W / 2 - 4, 104), (-92, 112), (-96, -44), (W * 0.30, -32)]
    return (pinta(corpo, CB, CB) + par(P, W, 24, 13, 3.2, VERDE, haste=1.6, ang=24, pares=True)), (-70, -48, W + 140, 172), CREME


def op7():
    corpo, W = palavra_cor()
    return (pinta(corpo, CB, ROSE) + par(ponta_a_ponta(W, 88), W, 17, 14, 3.4, VERDE, VERDE2, haste=1.6, ang=24, pares=True) +
            laco(W / 2, 89, ROSE, 1.1)), (-36, -4, W + 72, 116), CREME


def op8():
    corpo, W = palavra_cor(sw=10)
    return (pinta(corpo, CAFE, TERRA) + par(ponta_a_ponta(W, 88), W, 17, 14, 3.4, VERDE2, SALVIA, haste=1.6, ang=24, pares=True)), (-36, -4, W + 72, 108), BLUSH


def op9():
    corpo, W = palavra_cor(sw=10)
    return (pinta(corpo, CREME, TERRA) + par(ponta_a_ponta(W, 88), W, 17, 14, 3.4, AMARELO, haste=1.6, ang=24, pares=True) +
            laco(W / 2, 90, TERRA, 1.1)), (-38, -8, W + 76, 122), CB


def op10():
    corpo, W = palavra_cor(sw=10, elmo=False)
    cx = W / 2
    em = emblema(cx, 64, 62, CREME, TERRA, AMARELO, CREME, fundo=CB, com_laco=TERRA)
    return em + f'<g transform="translate(0 140)">{pinta(corpo, CB, CB)}</g>', (-12, -4, W + 24, 212), CREME


OPCOES = [
    ('Mínimo', 'Uma cor só. Os louros viram dois raminhos nas pontas e a crista fica mais fina.', op1, [CB]),
    ('Ramos finos', 'A coroa de ponta a ponta, com folhas pequenas e haste, em ardósia sobre creme.', op2, [CB, ARDOSIA, CREME]),
    ('Sálvia', 'Ramo cheio, de folhas em pares, em verde-sálvia. O azul fica só no nome.', op3, [CB, VERDE2]),
    ('Crista terracota', 'Tudo azul, com um único toque de cor: a crista do elmo em terracota.', op4, [CB, TERRA]),
    ('Emblema', 'O elmo dentro de uma coroa redonda vira um símbolo próprio, ao lado do nome.', op5, [CB, AREIA, TERRA]),
    ('Coroa completa', 'Os louros contornam o nome inteiro, como uma coroa de verdade.', op6, [CB, VERDE, CREME]),
    ('Itália', 'Verde nos louros, rosé na crista e no laço, creme no fundo: lembra a bandeira sem desenhá-la.', op7, [CB, VERDE, VERDE2, ROSE, CREME]),
    ('Terra (sem azul)', 'Café, terracota e verdes sobre rosado: quente, de cantina.', op8, [CAFE, TERRA, VERDE2, SALVIA, BLUSH]),
    ('Selo invertido', 'Fundo Classic Blue, nome em creme, louros amarelos e laço terracota.', op9, [CB, CREME, AMARELO, TERRA]),
    ('Brasão', 'O mais expressivo: medalhão azul com coroa em dois tons, elmo, laço e o nome embaixo.', op10, [CB, CREME, AMARELO, TERRA]),
]

ICONES = [  # fundo, elmo, crista, louro, louro2, laco
    (CB, BRANCO, BRANCO, BRANCO, None, None), (CB, CREME, CREME, AREIA, None, None), (CB, BRANCO, BRANCO, VERDE2, None, None),
    (CB, BRANCO, TERRA, BRANCO, None, None), (CB, BRANCO, TERRA, AREIA, None, None), (CREME, CB, CB, VERDE, None, None),
    (CREME, CB, ROSE, VERDE, VERDE2, ROSE), (CAFE, BLUSH, TERRA, VERDE2, SALVIA, None), (CB, CREME, TERRA, AMARELO, None, TERRA),
    (CB, CREME, TERRA, AMARELO, CREME, TERRA),
]


def icone(i, px):
    f, c, k, l1, l2, la = ICONES[i]
    corpo = emblema(32, 31, 27, c, k, l1, l2, com_laco=la)
    return f'<svg width="{px}" height="{px}" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="{f}"/>{corpo}</svg>'


def svg_op(fn, altura=None, xmlns=False, fundo=False):
    corpo, (x, y, w, h), bg = fn()
    attrs = f'viewBox="{n(x)} {n(y)} {n(w)} {n(h)}"' + (f' height="{altura}"' if altura else '')
    attrs += ' xmlns="http://www.w3.org/2000/svg"' if xmlns else ' role="img" aria-label="Comanda"'
    fundo_svg = f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}" rx="12" fill="{bg}"/>' if fundo else ''
    return f'<svg {attrs}>{fundo_svg}{corpo}</svg>', bg


def tom_texto(bg):
    return '#ffffff' if bg in (CB, CAFE, VERDE) else '#1c1c1e'


cards = ''
for i, (nome, ideia, fn, pal) in enumerate(OPCOES):
    svg, bg = svg_op(fn, 120 if i != 9 else 200)
    chips = ''.join(f'<span class="op-chip"><i style="background:{c}"></i>{NOMES[c]}</span>' for c in pal)
    cards += f'''
<section class="op">
  <div class="op-cab"><h2 class="titulo-secao">{i + 1}. {nome}</h2><p class="corpo">{ideia}</p></div>
  <div class="op-logo" style="background:{bg}">{svg}</div>
  <div class="op-pe"><div class="op-chips">{chips}</div><div class="op-icones">{icone(i, 56)}{icone(i, 28)}</div></div>
</section>'''

card = f'''<!-- @dsCard group="Marca" height=1980 subtitle="10 versões do Elmo + louros, do mínimo ao mais expressivo" -->
<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Elmo + louros — 10 versões</title>
<style>
  .op-grade {{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--espaco-4); padding: var(--espaco-4); }}
  .op {{ display: flex; flex-direction: column; gap: var(--espaco-2); min-width: 0; }}
  .op-cab h2 {{ margin: 0; color: var(--texto); }}
  .op-cab p {{ margin: 0; color: var(--texto-suave); min-height: 44px; }}
  .op-logo {{ display: flex; align-items: center; justify-content: center; min-height: 236px; padding: var(--espaco-4); border-radius: var(--raio-md); border: 1px solid var(--linha); box-sizing: border-box; }}
  .op-logo svg {{ display: block; max-width: 100%; height: auto; max-height: 200px; }}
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
open(os.path.join(out, 'card-louros.html'), 'w', encoding='utf-8').write(card)
vars_papel = ('--fundo:#f5f1e8;--fundo-elevado:#fffdf8;--linha:#d6cebd;--texto:#1c1c1e;--texto-suave:#5b574f;'
              '--espaco-1:4px;--espaco-2:8px;--espaco-3:12px;--espaco-4:16px;--raio-md:8px')
teste = card.split('\n', 1)[1].replace('<style>', '<style>:root{' + vars_papel + '}body{margin:0;background:var(--fundo);font-family:Segoe UI,sans-serif}'
                                       '.titulo-secao{font-size:18px;font-weight:600}.corpo{font-size:14px;line-height:20px}')
open(os.path.join(out, 'teste-louros.html'), 'w', encoding='utf-8').write(teste)
os.makedirs(os.path.join(out, 'svg-louros'), exist_ok=True)
for i, (nome, ideia, fn, pal) in enumerate(OPCOES, 1):
    svg, bg = svg_op(fn, xmlns=True, fundo=True)
    open(os.path.join(out, 'svg-louros', f'louros-{i:02d}.svg'), 'w', encoding='utf-8').write(svg)
print('ok')
