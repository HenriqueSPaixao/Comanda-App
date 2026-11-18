import math, os, sys
out = sys.argv[1]


def n(v):
    return ('%.2f' % v).rstrip('0').rstrip('.')


UID = [0]


def uid():
    UID[0] += 1
    return 'k%d' % UID[0]


class St:
    def __init__(s, sw=9, cap='round', gap=7, ra=None):
        s.sw, s.cap, s.gap = sw, cap, gap
        s.r = 20 - sw / 2
        s.ra = ra if ra else 10.5 + (sw - 9) / 2
        rc = sw / 2 if cap == 'round' else 0
        s.top, s.bot, s.asc = 20 + rc, 60 - rc, rc


# ---------- glifos padrao (traco) ----------
def g_c(x, s):
    cx = x + 20
    a = math.radians(50)
    x1 = cx + s.r * math.cos(a)
    y1 = 40 - s.r * math.sin(a)
    y2 = 40 + s.r * math.sin(a)
    return f'<path d="M{n(x1)} {n(y1)}A{n(s.r)} {n(s.r)} 0 1 0 {n(x1)} {n(y2)}"/>', '', 20 + s.r * math.cos(a) + s.sw / 2


def g_o(x, s):
    return f'<circle cx="{n(x + 20)}" cy="40" r="{n(s.r)}"/>', '', 40


def g_a(x, s, asc=False):
    cx = x + 20
    sx = cx + s.r
    return (f'<circle cx="{n(cx)}" cy="40" r="{n(s.r)}"/><path d="M{n(sx)} {n(s.asc if asc else s.top)}V{n(s.bot)}"/>',
            '', 20 + s.r + s.sw / 2)


def g_d(x, s):
    return g_a(x, s, True)


def g_n(x, s, k=1):
    x0 = x + s.sw / 2
    yc = 20 + s.sw / 2 + s.ra
    d = f'M{n(x0)} {n(s.bot)}V{n(s.top)}'
    for i in range(k):
        d += f'M{n(x0 + 2 * s.ra * i)} {n(yc)}A{n(s.ra)} {n(s.ra)} 0 0 1 {n(x0 + 2 * s.ra * (i + 1))} {n(yc)}V{n(s.bot)}'
    return f'<path d="{d}"/>', '', 2 * s.ra * k + s.sw


def g_m(x, s):
    return g_n(x, s, 2)


def g_i(x, s):
    dr = s.sw * 0.6
    cx = x + dr
    return (f'<path d="M{n(cx)} {n(s.top)}V{n(s.bot)}"/>',
            f'<circle cx="{n(cx)}" cy="{n(20 - 0.6 * s.sw - dr)}" r="{n(dr)}" fill="C" stroke="none"/>', 2 * dr)


BASE = {'c': g_c, 'o': g_o, 'a': g_a, 'd': g_d, 'n': g_n, 'm': g_m, 'i': g_i}


def palavra(texto, s, esp=None):
    esp = esp or {}
    x = 0
    traco = ''
    extra = ''
    for i, ch in enumerate(texto):
        t, e, w = (esp.get(i) or BASE[ch])(x, s)
        traco += t
        extra += e
        x += w + s.gap
    W = x - s.gap
    join = 'round' if s.cap == 'round' else 'miter'
    corpo = (f'<g fill="none" stroke="C" stroke-width="{n(s.sw)}" stroke-linecap="{s.cap}" stroke-linejoin="{join}">{traco}</g>{extra}')
    return corpo, W


# ---------- glifos especiais ----------
def g_torre(x, s):
    # Torre de Pisa: 6 andares com arcadas, sino menor em cima (o pingo do i), inclinada 12 graus
    k = uid()
    cx = x + 8
    w = 16
    corte = ''
    for i, y in enumerate((24, 30, 36, 42, 48, 54)):
        corte += f'<rect x="{n(cx - 12)}" y="{y - 1}" width="24" height="1.6" fill="#000"/>'
        for dx in (-4.5, 0, 4.5):
            corte += f'<path d="M{n(cx + dx - 1.3)} {y + 4}V{y + 2.2}A1.3 1.3 0 0 1 {n(cx + dx + 1.3)} {y + 2.2}V{y + 4}Z" fill="#000"/>'
    corte += ''.join(f'<path d="M{n(cx + dx - 1.2)} 15V12.4A1.2 1.2 0 0 1 {n(cx + dx + 1.2)} 12.4V15Z" fill="#000"/>' for dx in (-2.4, 2.4))
    g = (f'<g transform="rotate(12 {n(cx)} 60)"><mask id="{k}" maskUnits="userSpaceOnUse" x="{n(cx - 14)}" y="0" width="28" height="64">'
         f'<rect x="{n(cx - 14)}" y="0" width="28" height="64" fill="#fff"/>{corte}</mask>'
         f'<g mask="url(#{k})" fill="C"><rect x="{n(cx - w / 2)}" y="20" width="{w}" height="40" rx="1.5"/>'
         f'<rect x="{n(cx - 5.5)}" y="8" width="11" height="9" rx="1.5"/><path d="M{n(cx - 5.5)} 9A5.5 4 0 0 1 {n(cx + 5.5)} 9Z"/></g></g>')
    return '', g, 26


def g_coluna(x, s):
    k = uid()
    cx = x + 11
    flautas = ''.join(f'<rect x="{n(cx + dx)}" y="19" width="1.4" height="34" fill="#000"/>' for dx in (-3.2, 1.8))
    g = (f'<mask id="{k}" maskUnits="userSpaceOnUse" x="{n(x - 4)}" y="0" width="30" height="64"><rect x="{n(x - 4)}" y="0" width="30" height="64" fill="#fff"/>{flautas}</mask>'
         f'<g mask="url(#{k})" fill="C"><rect x="{n(cx - 11)}" y="5" width="22" height="4.5" rx="1"/>'
         f'<rect x="{n(cx - 8)}" y="9.5" width="16" height="4.5"/>'
         f'<circle cx="{n(cx - 9)}" cy="12" r="3"/><circle cx="{n(cx + 9)}" cy="12" r="3"/>'
         f'<rect x="{n(cx - 6)}" y="14" width="12" height="40"/>'
         f'<rect x="{n(cx - 8)}" y="54" width="16" height="2.5"/><rect x="{n(cx - 11)}" y="56.5" width="22" height="3.5" rx="1"/></g>')
    return '', g, 22


ITALIA = [(7.0, 45.9), (8.6, 46.4), (10.5, 46.8), (12.3, 47.0), (13.8, 46.4), (13.8, 45.6), (12.3, 45.3), (12.5, 44.8),
          (12.6, 44.1), (13.6, 43.5), (14.3, 42.4), (15.2, 41.95), (16.2, 41.95), (15.9, 41.6), (16.9, 41.1), (17.9, 40.6),
          (18.5, 40.1), (18.35, 39.8), (17.9, 40.3), (17.2, 40.45), (16.6, 40.1), (16.6, 39.6), (17.15, 39.2), (16.5, 38.6),
          (16.0, 38.0), (15.65, 38.2), (15.9, 38.9), (15.8, 39.5), (15.6, 40.0), (15.0, 40.2), (14.8, 40.6), (14.3, 40.8),
          (13.6, 41.2), (12.6, 41.5), (12.2, 41.8), (11.1, 42.4), (10.5, 43.0), (10.3, 43.6), (9.8, 44.1), (8.9, 44.4),
          (8.2, 43.9), (7.5, 43.8), (7.0, 44.2), (6.8, 45.0)]
SICILIA = [(12.4, 38.1), (15.6, 38.3), (15.1, 36.7)]
SARDENHA = [(8.4, 41.0), (9.6, 41.25), (9.75, 40.2), (9.6, 39.2), (8.5, 38.95), (8.35, 40.0)]


def g_bota(x, s):
    # a propria bota da Italia (contorno simplificado do mapa), com Sicilia e Sardenha; vai da base ate a altura do d
    k = 4.35
    def pt(lon, lat):
        return n(x + (lon - 6.7) * k * 0.743), n(13.5 + (47.0 - lat) * k)
    def poli(lista):
        return 'M' + 'L'.join('%s %s' % pt(lo, la) for lo, la in lista) + 'Z'
    estilo = 'fill="C" stroke="C" stroke-width="1.2" stroke-linejoin="round"'
    g = f'<path d="{poli(ITALIA)}" {estilo}/><path d="{poli(SICILIA)}" {estilo}/><path d="{poli(SARDENHA)}" {estilo}/>'
    return '', g, (18.6 - 6.7) * k * 0.743


def capacete(cx, k):
    # elmo de perfil olhando para a direita: crista grande em arco (da testa ate a nuca),
    # protetor de nuca saindo embaixo a esquerda e protetor de bochecha descendo na frente
    oc, R1, R2 = (cx - 3, 38), 24, 33
    a0, a1 = math.radians(200), math.radians(318)
    def p(R, a):
        return n(oc[0] + R * math.cos(a)), n(oc[1] + R * math.sin(a))
    o0, o1, i0, i1 = p(R2, a0), p(R2, a1), p(R1, a0), p(R1, a1)
    crista = f'M{i0[0]} {i0[1]}L{o0[0]} {o0[1]}A{R2} {R2} 0 0 1 {o1[0]} {o1[1]}L{i1[0]} {i1[1]}A{R1} {R1} 0 0 0 {i0[0]} {i0[1]}Z'
    pente = ''.join(f'<path d="M{p(R1 + 3, a)[0]} {p(R1 + 3, a)[1]}L{p(R2 + 1, a)[0]} {p(R2 + 1, a)[1]}" stroke="#000" stroke-width="1.3"/>'
                    for a in [math.radians(v) for v in range(212, 312, 12)])
    return (f'<mask id="{k}" maskUnits="userSpaceOnUse" x="{n(cx - 40)}" y="-6" width="80" height="72"><rect x="{n(cx - 40)}" y="-6" width="80" height="72" fill="#fff"/>{pente}</mask>'
            f'<g mask="url(#{k})"><path fill="C" d="{crista}"/></g>'
            f'<path fill="C" d="M{n(cx - 17)} 50Q{n(cx - 22)} 57 {n(cx - 29)} 58L{n(cx - 28)} 61Q{n(cx - 18)} 61 {n(cx - 13)} 55Z"/>'
            f'<path fill="C" d="M{n(cx + 11)} 50L{n(cx + 11)} 62Q{n(cx + 6)} 63 {n(cx + 3)} 60Z"/>')


def g_a_elmo(x, s):
    # espaco extra antes do a para a crista e a nuca nao encostarem no m
    x2 = x + 12
    t, e, w = g_a(x2, s)
    return t, e + capacete(x2 + 20, uid()), w + 12


def g_pizza(x, s):
    k = uid()
    cx = x + 20
    R = 20
    a = math.radians(42)
    px, py1, py2 = cx + R * math.cos(a), 40 - R * math.sin(a), 40 + R * math.sin(a)
    calab = ''.join(f'<circle cx="{n(cx + dx)}" cy="{n(40 + dy)}" r="2.7" fill="#000"/>' for dx, dy in ((-9, -5), (-4, 8), (2, -10), (-12, 6)))
    g = (f'<mask id="{k}" maskUnits="userSpaceOnUse" x="{n(x - 2)}" y="16" width="46" height="48"><rect x="{n(x - 2)}" y="16" width="46" height="48" fill="#fff"/>'
         f'<circle cx="{n(cx)}" cy="40" r="15.2" fill="none" stroke="#000" stroke-width="1.6"/>{calab}</mask>'
         f'<path mask="url(#{k})" fill="C" d="M{n(cx)} 40L{n(px)} {n(py1)}A{R} {R} 0 1 0 {n(px)} {n(py2)}Z"/>')
    return '', g, 20 + R * math.cos(a)


def g_m_arcos(x, s):
    k = uid()
    W = 46
    vaos = ''.join(f'<path d="M{n(x + ox)} 60V33A7 7 0 0 1 {n(x + ox + 14)} 33V60Z" fill="#000"/>'
                   f'<rect x="{n(x + ox + 6)}" y="20" width="2" height="5" fill="#000"/>' for ox in (6, 26))
    g = (f'<mask id="{k}" maskUnits="userSpaceOnUse" x="{n(x)}" y="18" width="{W}" height="44"><rect x="{n(x)}" y="18" width="{W}" height="44" fill="#fff"/>{vaos}</mask>'
         f'<rect mask="url(#{k})" x="{n(x)}" y="20" width="{W}" height="40" rx="2" fill="C"/>')
    return '', g, W


# ---------- louros ----------
def folha(bx, by, ang, comp, larg):
    # folha de louro: base no ramo, ponta para fora, desenhada como lente (dois arcos)
    ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    tx, ty = bx + comp * ca, by + comp * sa
    r = (comp ** 2 / 4 + larg ** 2) / (2 * larg)
    return f'<path d="M{n(bx)} {n(by)}A{n(r)} {n(r)} 0 0 1 {n(tx)} {n(ty)}A{n(r)} {n(r)} 0 0 1 {n(bx)} {n(by)}Z" fill="C"/>'


def folhas_arco(cx, cy, R, a0, a1, passo, comp=9, larg=2.6):
    out = ''
    stem = []
    sobe = a1 > a0
    a = a0
    i = 0
    while (a <= a1) if sobe else (a >= a1):
        ar = math.radians(a)
        px, py = cx + R * math.cos(ar), cy + R * math.sin(ar)
        stem.append((px, py))
        ida = a + (90 if sobe else -90)          # direcao de quem anda do centro para a ponta
        lado = 1 if i % 2 else -1                # folhas alternadas
        f = 1 - 0.35 * (i / max(1, (abs(a1 - a0) / passo)))  # folhas diminuem na ponta
        out += folha(px, py, ida + lado * 42, comp * f, larg * f)
        a += passo if sobe else -passo
        i += 1
    # folha final na ponta do ramo
    ida = (a - (passo if sobe else -passo)) + (90 if sobe else -90)
    out += folha(stem[-1][0], stem[-1][1], ida, comp * 0.7, larg * 0.7)
    d = 'M' + 'L'.join(f'{n(p[0])} {n(p[1])}' for p in stem)
    return f'<path d="{d}" fill="none" stroke="C" stroke-width="1.8" stroke-linecap="round"/>' + out


def louros_horizontal(W, yfundo):
    # dois ramos nascem no centro, embaixo, e sobem ate as pontas do logo (metade da altura das letras)
    cx = W / 2
    meia = W / 2 + 12
    sag = yfundo - 38
    R = (meia ** 2 + sag ** 2) / (2 * sag)
    cy = yfundo - R
    amax = math.degrees(math.asin(meia / R))
    passo = 7 * 180 / (math.pi * R) * 1.05
    return (folhas_arco(cx, cy, R, 90 - 2, 90 - amax, passo) +
            folhas_arco(cx, cy, R, 90 + 2, 90 + amax, passo))


def louros_circulo(cx, cy, R):
    return (folhas_arco(cx, cy, R, 98, 250, 19, 8, 2.4) +
            folhas_arco(cx, cy, R, 82, -70, 19, 8, 2.4))


# ---------- montagem ----------
S9 = St()


def lock(texto, esp=None, s=S9):
    corpo, W = palavra(texto, s, esp)
    return corpo, W, 64


def caps_coliseu():
    # COMANDA em maiusculas grossas (topo reto, como a muralha); o canto superior direito
    # se quebra em degraus, como a ruina do Coliseu. Furos em arco lembram as arcadas.
    sw = 12
    H0, H1 = 14, 60          # topo e base das maiusculas
    h = sw / 2
    x = 0
    tr = ''
    gap = 6
    def C(x):
        r = (H1 - H0) / 2 - h; cx = x + r + h; cy = (H0 + H1) / 2; a = math.radians(42)
        return (f'<path d="M{n(cx + r * math.cos(a))} {n(cy - r * math.sin(a))}A{n(r)} {n(r)} 0 1 0 {n(cx + r * math.cos(a))} {n(cy + r * math.sin(a))}"/>',
                r + h + r * math.cos(a) + h)
    def O(x):
        r = (H1 - H0) / 2 - h; return f'<circle cx="{n(x + r + h)}" cy="{n((H0 + H1) / 2)}" r="{n(r)}"/>', 2 * (r + h)
    def M(x):
        W = 44; return f'<path d="M{n(x + h)} {H1}V{n(H0 + h)}L{n(x + W / 2)} {n(H0 + 26)}L{n(x + W - h)} {n(H0 + h)}V{H1}"/>', W
    def A(x):
        W = 40; return (f'<path d="M{n(x + h * 0.9)} {H1}L{n(x + W / 2)} {n(H0 + h * 0.6)}L{n(x + W - h * 0.9)} {H1}M{n(x + 10)} 47H{n(x + W - 10)}"/>', W)
    def N(x):
        W = 36; return f'<path d="M{n(x + h)} {H1}V{n(H0 + h)}L{n(x + W - h)} {n(H1 - h)}V{H0}"/>', W
    def D(x):
        r = (H1 - H0) / 2 - h; W = 40
        return f'<path d="M{n(x + h)} {n(H0 + h)}H{n(x + W - h - r)}A{n(r)} {n(r)} 0 0 1 {n(x + W - h - r)} {n(H1 - h)}H{n(x + h)}Z"/>', W
    xs = []
    for f in (C, O, M, A, N, D, A):
        p, w = f(x)
        xs.append((x, w))
        tr += p
        x += w + gap
    Wt = x - gap
    k = uid()
    xa = xs[4][0] + 6       # comeca a quebrar no N
    deg = (f'M{n(xa)} -2H{n(Wt + 4)}V40H{n(Wt - 10)}V33H{n(xs[6][0] + 8)}V27H{n(xs[5][0] + 10)}V21H{n(xs[4][0] + 22)}V18H{n(xa)}Z')
    arcos = ''.join(f'<path d="M{n(cx - 2.6)} 58V52.6A2.6 2.6 0 0 1 {n(cx + 2.6)} 52.6V58Z" fill="#000"/>'
                    for cx in (xs[2][0] + h, xs[2][0] + 44 - h, xs[4][0] + h))
    corpo = (f'<mask id="{k}" maskUnits="userSpaceOnUse" x="-4" y="-4" width="{n(Wt + 10)}" height="70"><rect x="-4" y="-4" width="{n(Wt + 10)}" height="70" fill="#fff"/>'
             f'<path fill="#000" d="{deg}"/>{arcos}</mask>'
             f'<g mask="url(#{k})" fill="none" stroke="C" stroke-width="{sw}" stroke-linecap="butt" stroke-linejoin="miter">{tr}</g>')
    return corpo, Wt, 64


def coliseu():
    return caps_coliseu()


def elmo_louros():
    corpo, W = palavra('comanda', S9, {3: g_a_elmo})
    return corpo + louros_horizontal(W, 82), W, 92


PROPOSTAS = [
    ('torre', 'Torre', 'comandi: o "i" é a Torre de Pisa, inclinada, com o sino no lugar do pingo.', lambda: lock('comandi', {6: g_torre})),
    ('coliseu', 'Coliseu', 'COMANDA em maiúsculas grossas: o alto da direita se quebra em degraus, como a ruína do Coliseu, e pequenos arcos lembram as arcadas.', coliseu),
    ('pilastra', 'Pilastra', 'comandi: o "i" é uma coluna romana, com capitel, fuste canelado e base.', lambda: lock('comandi', {6: g_coluna})),
    ('bota', 'Bota', 'comandi: o "i" vira o mapa da Itália (a bota), com Sicília e Sardenha.', lambda: lock('comandi', {6: g_bota})),
    ('elmo', 'Elmo', 'O primeiro "a" vira um elmo romano de perfil: o bojo é o capacete e ganha a crista em cima.', lambda: lock('comanda', {3: g_a_elmo})),
    ('louros', 'Elmo + louros', 'O elmo com uma coroa de louros que vai de uma ponta à outra do logo.', elmo_louros),
    ('fatia', 'Fatia', 'Ideia extra: o "c" é uma pizza sem uma fatia, e é a falta da fatia que forma a letra.', lambda: lock('comanda', {0: g_pizza})),
    ('arcos', 'Arcos', 'Ideia extra: o "m" vira dois arcos romanos (aqueduto); o resto continua escrito à caneta.', lambda: lock('comanda', {2: g_m_arcos})),
]


def svg_logo(fn, cor, altura=None, xmlns=False):
    UID[0] += 100
    corpo, W, H = fn()
    vb = f'-10 -4 {n(W + 20)} {n(H + 8)}'
    attrs = f'viewBox="{vb}"' + (f' height="{altura}"' if altura else '') + (' xmlns="http://www.w3.org/2000/svg"' if xmlns else ' role="img" aria-label="Comanda"')
    return f'<svg {attrs}>' + corpo.replace('"C"', f'"{cor}"') + '</svg>'


def icone_glifo(chave, cor):
    UID[0] += 100
    s = S9
    t = ''
    if chave == 'torre':
        t, e, w = g_torre(0, s); vb = '-20 0 64 64'
    elif chave == 'pilastra':
        t, e, w = g_coluna(0, s); vb = '-21 0 64 64'
    elif chave == 'bota':
        t, e, w = g_bota(0, s); vb = '-13 0 64 64'
    elif chave == 'elmo':
        t, e, w = g_a_elmo(-2, s); vb = '-4 -2 68 68'
    elif chave == 'louros':
        t, e, w = g_a_elmo(-2, s); e += louros_circulo(30, 34, 40); vb = '-16 -12 92 92'
    elif chave == 'fatia':
        t, e, w = g_pizza(0, s); vb = '-12 8 64 64'
    elif chave == 'arcos':
        t, e, w = g_m_arcos(0, s); vb = '-9 8 64 64'
    elif chave == 'coliseu':
        # C maiusculo grosso com o canto superior direito quebrado em degraus
        k = uid()
        r, cx, cy = 18, 32, 34
        a = math.radians(42)
        c = (f'<path d="M{n(cx + r * math.cos(a))} {n(cy - r * math.sin(a))}A{r} {r} 0 1 0 {n(cx + r * math.cos(a))} {n(cy + r * math.sin(a))}"/>')
        e = (f'<mask id="{k}" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><rect width="64" height="64" fill="#fff"/>'
             f'<path fill="#000" d="M30 0H64V30H52V22H44V15H36V10H30Z"/>'
             f'<path fill="#000" d="M{n(cx - r - 3)} 48V44.5A3 3 0 0 1 {n(cx - r + 3)} 44.5V48Z"/></mask>'
             f'<g mask="url(#{k})" fill="none" stroke="C" stroke-width="13" stroke-linecap="butt">{c}</g>')
        vb = '0 2 64 64'
    corpo = (f'<g fill="none" stroke="C" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">{t}</g>' if t else '') + e
    return vb, corpo.replace('"C"', f'"{cor}"')


def app(chave, px):
    vb, corpo = icone_glifo(chave, 'currentColor')
    return (f'<svg width="{px}" height="{px}" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" style="fill:var(--marca-acao)"/>'
            f'<svg x="11" y="11" width="42" height="42" viewBox="{vb}" style="color:var(--sobre-marca)">{corpo}</svg></svg>')


def fav(chave, px):
    vb, corpo = icone_glifo(chave, 'currentColor')
    return f'<svg width="{px}" height="{px}" viewBox="{vb}" aria-hidden="true">{corpo}</svg>'


cols = ''
for i, (k, nome, ideia, fn) in enumerate(PROPOSTAS, 4):
    cols += f'''
<section class="lg-col">
  <h2 class="titulo-secao">{i}. {nome}</h2>
  <p class="lg-ideia corpo">{ideia}</p>
  <div class="lg-caixa" data-theme="papel"><div class="lg-cor">{svg_logo(fn, "currentColor", 56)}</div></div>
  <div class="lg-caixa" data-theme="grafite"><div class="lg-cor">{svg_logo(fn, "currentColor", 56)}</div></div>
  <div class="lg-caixa lg-icones" data-theme="papel">{app(k, 72)}{app(k, 40)}<span class="lg-cor">{fav(k, 32)}{fav(k, 16)}</span></div>
</section>'''

card = f'''<!-- @dsCard group="Marca" height=1360 subtitle="propostas 4 a 11: Itália e Roma, mais duas ideias extras" -->
<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Propostas de logo — Itália</title>
<style>
  .lg-grade {{ display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--espaco-4); padding: var(--espaco-4); }}
  .lg-col {{ display: flex; flex-direction: column; gap: var(--espaco-2); min-width: 0; }}
  .lg-col h2 {{ margin: 0; color: var(--texto); }}
  .lg-ideia {{ margin: 0 0 var(--espaco-1); color: var(--texto-suave); min-height: 66px; }}
  .lg-caixa {{ display: flex; align-items: center; padding: var(--espaco-4); border-radius: var(--raio-md); background: var(--fundo-elevado); border: 1px solid var(--linha); }}
  .lg-caixa svg {{ display: block; max-width: 100%; }}
  .lg-cor {{ color: var(--marca-texto); display: flex; align-items: center; gap: var(--espaco-3); }}
  .lg-icones {{ gap: var(--espaco-3); }}
</style>
</head>
<body>
<div class="lg-grade">{cols}
</div>
</body>
</html>
'''
open(os.path.join(out, 'card-italia.html'), 'w', encoding='utf-8').write(card)

vars_papel = '--fundo:#f5f1e8;--fundo-elevado:#fffdf8;--linha:#d6cebd;--texto:#1c1c1e;--texto-suave:#5b574f;--marca-texto:#1f3b8f;--marca-acao:#1f3b8f;--sobre-marca:#fff;'
vars_graf = '--fundo:#141416;--fundo-elevado:#1e1e21;--linha:#3a3a3f;--texto:#f2efe8;--texto-suave:#aaa69d;--marca-texto:#9fb1f5;--marca-acao:#4a66d6;--sobre-marca:#fff;'
teste = card.split('\n', 1)[1].replace(
    '<style>',
    '<style>:root,[data-theme="papel"]{' + vars_papel + '--espaco-1:4px;--espaco-2:8px;--espaco-3:12px;--espaco-4:16px;--raio-md:8px}'
    '[data-theme="grafite"]{' + vars_graf + '}body{margin:0;background:var(--fundo);font-family:Segoe UI,sans-serif}'
    '.titulo-secao{font-size:18px;font-weight:600}.corpo{font-size:15px;line-height:22px}')
open(os.path.join(out, 'teste-italia.html'), 'w', encoding='utf-8').write(teste)

os.makedirs(os.path.join(out, 'svg'), exist_ok=True)
for k, nome, ideia, fn in PROPOSTAS:
    open(os.path.join(out, 'svg', f'logo-{k}.svg'), 'w', encoding='utf-8').write(svg_logo(fn, '#1f3b8f', xmlns=True))
print('ok')
