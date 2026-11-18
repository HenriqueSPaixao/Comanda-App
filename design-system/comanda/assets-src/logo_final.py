import math, os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

base = os.path.dirname(os.path.abspath(__file__))
C = {'__file__': os.path.join(base, 'coroa.py'), '__name__': 'coroa'}
salvo = sys.argv[:]
exec(open(os.path.join(base, 'coroa.py'), encoding='utf-8').read().split("\ncards = ''")[0], C)
sys.argv = salvo
n, coroa = C['n'], C['coroa']
fonte_ttf, pasta, pagina_in, pagina_out, folha_png = sys.argv[1:6]

MARINHO, OURO_C, OURO_E, MARFIM, BRANCO, PRETO = '#13213b', '#d9b95c', '#9a7522', '#f7f3ea', '#ffffff', '#1c1c1e'

fonte = instancer.instantiateVariableFont(TTFont(fonte_ttf), {'wght': 900})
GS, CMAP, UPM, HMTX = fonte.getGlyphSet(), fonte.getBestCmap(), fonte['head'].unitsPerEm, fonte['hmtx']
CAP = fonte['OS/2'].sCapHeight

IDS = [0]


def novo_id(p):
    IDS[0] += 1
    return f'{p}{IDS[0]}'


def curvas(txt, tam, esp, cx=None, x0=0.0, base=0.0):
    s = tam / UPM
    avancos = [HMTX[CMAP[ord(ch)]][0] * s for ch in txt]
    total = sum(avancos) + esp * (len(txt) - 1)
    x = cx - total / 2 if cx is not None else x0
    d = ''
    for ch, av in zip(txt, avancos):
        pen = SVGPathPen(GS, ntos=n)
        GS[CMAP[ord(ch)]].draw(TransformPen(pen, (s, 0, 0, -s, x, base)))
        d += pen.getCommands()
        x += av + esp
    return d, total


# ---------- logo empilhado (o oficial) ----------
CX = 230
TAM, ESP, BASE = 62, 62 * 0.12, 112
D_NOME, W_NOME = curvas('COMANDA', TAM, ESP, cx=CX, base=BASE)
CAP_PX = CAP * TAM / UPM
VB = (0, 52, 460, 240)


def logo(cor_txt, cor_coroa, fundo=None, px=None):
    m = novo_id('m')
    x, y, w, h = VB
    coroa_branca = coroa(CX, 168, 104, '#fff', '#000', abertura=64)
    filete = (f'<path d="M{CX - 58} 134H{CX - 14}M{CX + 14} 134H{CX + 58}" stroke="#fff" stroke-width="1.6"/>'
              f'<path d="M{CX} 128l6 6-6 6-6-6Z" fill="#fff"/>')
    mascara = (f'<mask id="{m}" maskUnits="userSpaceOnUse" x="{x}" y="{y}" width="{w}" height="{h}">'
               f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#000"/>{coroa_branca}{filete}'
               f'<path d="{D_NOME}" fill="#000" stroke="#000" stroke-width="7" stroke-linejoin="round"/></mask>')
    tam = f' width="{px}" height="{round(px * h / w)}"' if px else ''
    bg = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fundo}"/>' if fundo else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}"{tam} role="img" aria-label="Comanda">'
            f'<defs>{mascara}</defs>{bg}<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{cor_coroa}" mask="url(#{m})"/>'
            f'<path d="{D_NOME}" fill="{cor_txt}"/></svg>')


# ---------- logo horizontal (cabecalho de app e painel) ----------
H_TAM, H_ESP = 40, 40 * 0.12
D_HC, _ = curvas('C', H_TAM, 0, cx=44, base=58)
D_HN, W_HN = curvas('COMANDA', H_TAM, H_ESP, x0=100, base=58)
H_W, H_H = round(100 + W_HN + 10), 88


def horizontal(cor_txt, cor_coroa, fundo=None, px=None):
    m = novo_id('h')
    em = coroa(44, 44, 34, '#fff', None, pares=8, abertura=44, haste=1.6)
    mascara = (f'<mask id="{m}" maskUnits="userSpaceOnUse" x="0" y="0" width="{H_W}" height="{H_H}">'
               f'<rect width="{H_W}" height="{H_H}" fill="#000"/>{em}</mask>')
    tam = f' width="{px}" height="{round(px * H_H / H_W)}"' if px else ''
    bg = f'<rect width="{H_W}" height="{H_H}" fill="{fundo}"/>' if fundo else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {H_W} {H_H}"{tam} role="img" aria-label="Comanda">'
            f'<defs>{mascara}</defs>{bg}<rect width="{H_W}" height="{H_H}" fill="{cor_coroa}" mask="url(#{m})"/>'
            f'<path d="{D_HC}{D_HN}" fill="{cor_txt}"/></svg>')


# ---------- icone ----------
D_IC, _ = curvas('C', 27, 0, cx=32, base=42)
D_FAV, _ = curvas('C', 44, 0, cx=32, base=48)


def icone(px=None, cor=OURO_C, fundo=MARINHO, raio=14, escala=1.0, simples=False):
    m = novo_id('i')
    t = f'translate({n(32 - 32 * escala)} {n(32 - 32 * escala)}) scale({n(escala)})'
    if simples:
        miolo = f'<path d="{D_FAV}" fill="{cor}"/>'
    else:
        em = coroa(32, 33, 23, '#fff', None, pares=7, abertura=46, haste=1.4)
        miolo = (f'<defs><mask id="{m}" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><rect width="64" height="64" fill="#000"/>{em}</mask></defs>'
                 f'<rect width="64" height="64" fill="{cor}" mask="url(#{m})"/><path d="{D_IC}" fill="{cor}"/>')
    tam = f' width="{px}" height="{px}"' if px else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"{tam} role="img" aria-label="Comanda">'
            f'<rect width="64" height="64" rx="{raio}" fill="{fundo}"/><g transform="{t}">{miolo}</g></svg>')


# ---------- arquivos SVG ----------
os.makedirs(os.path.join(pasta, 'svg'), exist_ok=True)
os.makedirs(os.path.join(pasta, 'png'), exist_ok=True)
SVGS = {
    'logo-principal-com-fundo.svg': logo(OURO_C, OURO_C, MARINHO),
    'logo-principal.svg': logo(OURO_C, OURO_C),
    'logo-fundo-claro.svg': logo(MARINHO, OURO_E),
    'logo-uma-cor-marinho.svg': logo(MARINHO, MARINHO),
    'logo-uma-cor-branco.svg': logo(BRANCO, BRANCO),
    'logo-uma-cor-preto.svg': logo('#000000', '#000000'),
    'logo-horizontal.svg': horizontal(OURO_C, OURO_C),
    'logo-horizontal-fundo-claro.svg': horizontal(MARINHO, OURO_E),
    'logo-horizontal-uma-cor-preto.svg': horizontal('#000000', '#000000'),
    'icone.svg': icone(),
    'icone-quadrado.svg': icone(raio=0),
    'favicon.svg': icone(simples=True, raio=12),
}
for nome, svg in SVGS.items():
    open(os.path.join(pasta, 'svg', nome), 'w', encoding='utf-8').write(svg)

# ---------- folha para gerar os PNG (uma renderizacao so, depois recorte) ----------
LW = 1200
LH = round(LW * VB[3] / VB[2])
HWp = 1200
HHp = round(HWp * H_H / H_W)
PNGS = [  # nome, svg, largura, altura
    ('logo-principal-com-fundo.png', logo(OURO_C, OURO_C, MARINHO, LW), LW, LH),
    ('logo-principal.png', logo(OURO_C, OURO_C, None, LW), LW, LH),
    ('logo-fundo-claro.png', logo(MARINHO, OURO_E, None, LW), LW, LH),
    ('logo-uma-cor-marinho.png', logo(MARINHO, MARINHO, None, LW), LW, LH),
    ('logo-uma-cor-branco.png', logo(BRANCO, BRANCO, None, LW), LW, LH),
    ('logo-horizontal.png', horizontal(OURO_C, OURO_C, None, HWp), HWp, HHp),
    ('logo-horizontal-fundo-claro.png', horizontal(MARINHO, OURO_E, None, HWp), HWp, HHp),
    ('icone-1024-ios.png', icone(1024, raio=0), 1024, 1024),
    ('icone-512-maskable.png', icone(512, raio=0, escala=0.8), 512, 512),
    ('icone-512.png', icone(512), 512, 512),
    ('icone-192.png', icone(192), 192, 192),
    ('apple-touch-icon-180.png', icone(180, raio=0), 180, 180),
    ('favicon-48.png', icone(48, raio=10), 48, 48),
    ('favicon-32.png', icone(32, raio=8), 32, 32),
    ('favicon-16.png', icone(16, simples=True, raio=3), 16, 16),
]
y = 0
blocos = ''
POS = []
for nome, svg, w, h in PNGS:
    blocos += f'<div style="position:absolute;left:0;top:{y}px;width:{w}px;height:{h}px">{svg}</div>'
    POS.append((nome, 0, y, w, h))
    y += h + 8
open(folha_png, 'w', encoding='utf-8').write(
    f'<!doctype html><html><head><meta charset="utf-8"><style>html,body{{margin:0;background:transparent}}svg{{display:block}}</style></head>'
    f'<body><div style="position:relative;width:1200px;height:{y}px">{blocos}</div></body></html>')
open(folha_png + '.pos', 'w', encoding='utf-8').write('\n'.join('%s %d %d %d %d' % p for p in POS) + f'\nALTURA 0 0 0 {y}')

# ---------- secoes do manual na pagina ----------
def placa(titulo, texto, svg, fundo, chips=''):
    return (f'<article class="op"><header><h3>{titulo}</h3><p>{texto}</p></header>'
            f'<div class="placa" style="background:{fundo}">{svg}</div>{chips}</article>')


def chip(cor, nome):
    return f'<span class="op-chip"><i style="background:{cor}"></i>{nome} {cor.upper()}</span>'


versoes = (
    placa('Principal', 'Fundo marinho, nome e coroa em ouro. É o logo oficial.', logo(OURO_C, OURO_C, MARINHO), MARINHO,
          f'<footer><div class="chips">{chip(MARINHO, "Marinho")}{chip(OURO_C, "Ouro claro")}</div></footer>') +
    placa('Fundo claro', 'Papel, site e embalagem. Coroa em ouro antigo, que aparece no claro.', logo(MARINHO, OURO_E), MARFIM,
          f'<footer><div class="chips">{chip(MARINHO, "Marinho")}{chip(OURO_E, "Ouro antigo")}</div></footer>') +
    placa('Uma cor, marinho', 'Carimbo e impressão sem dourado.', logo(MARINHO, MARINHO), BRANCO) +
    placa('Uma cor, branco', 'Sobre foto ou fundo escuro.', logo(BRANCO, BRANCO), PRETO) +
    placa('Horizontal', 'Para barra de app, cabeçalho do painel e assinatura de e-mail.', horizontal(OURO_C, OURO_C), MARINHO) +
    placa('Horizontal, fundo claro', 'A mesma, para fundos claros.', horizontal(MARINHO, OURO_E), MARFIM)
)

icones = (f'<div class="icones-linha"><div><h3>Ícone do app</h3><p>O "C" dentro da coroa. Abaixo de 32 px a coroa some; '
          f'no favicon de 16 px fica só o "C".</p></div><div class="icones">'
          + ''.join(icone(p) for p in (120, 72, 48)) + icone(32, raio=8) + icone(16, simples=True, raio=3) +
          '</div></div>')

# area de protecao: x = altura das maiusculas do nome
x_prot = CAP_PX
caixa = (CX - W_NOME / 2, BASE - CAP_PX, CX + W_NOME / 2, 292)
pad = x_prot
vbx, vby = caixa[0] - pad - 14, caixa[1] - pad - 14
vbw, vbh = (caixa[2] - caixa[0]) + 2 * pad + 28, (caixa[3] - caixa[1]) + 2 * pad + 28
interno = logo(MARINHO, OURO_E).split('>', 1)[1].rsplit('</svg>', 1)[0]
protecao = (f'<svg viewBox="{n(vbx)} {n(vby)} {n(vbw)} {n(vbh)}" role="img" aria-label="Área de proteção do logo">'
            f'<rect x="{n(caixa[0] - pad)}" y="{n(caixa[1] - pad)}" width="{n(caixa[2] - caixa[0] + 2 * pad)}" height="{n(caixa[3] - caixa[1] + 2 * pad)}" '
            f'fill="none" stroke="#c0392b" stroke-width="1.2" stroke-dasharray="5 4"/>'
            f'<rect x="{n(caixa[0])}" y="{n(caixa[1])}" width="{n(caixa[2] - caixa[0])}" height="{n(caixa[3] - caixa[1])}" fill="none" stroke="#c0392b" stroke-width=".6" opacity=".5"/>'
            f'{interno}'
            f'<g fill="#c0392b" font-family="IBM Plex Sans, sans-serif" font-size="14" font-weight="600" text-anchor="middle">'
            f'<text x="{n(caixa[0] - pad / 2)}" y="{n((caixa[1] + caixa[3]) / 2 + 5)}">x</text>'
            f'<text x="{n(caixa[2] + pad / 2)}" y="{n((caixa[1] + caixa[3]) / 2 + 5)}">x</text>'
            f'<text x="{n(CX)}" y="{n(caixa[1] - pad / 2 + 5)}">x</text>'
            f'<text x="{n(CX)}" y="{n(caixa[3] + pad / 2 + 5)}">x</text></g></svg>')


def cmyk(h):
    r, g, b = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    k = 1 - max(r, g, b)
    if k >= 1:
        return '0 · 0 · 0 · 100'
    c, m, yy = [(1 - v - k) / (1 - k) for v in (r, g, b)]
    return ' · '.join(str(round(v * 100)) for v in (c, m, yy, k))


def rgb(h):
    return ' · '.join(str(int(h[i:i + 2], 16)) for i in (1, 3, 5))


cores = ''.join(
    f'<div class="cor"><div class="amostra" style="background:{c}"></div><div><strong>{nome}</strong><span>{uso}</span>'
    f'<dl><dt>HEX</dt><dd>{c.upper()}</dd><dt>RGB</dt><dd>{rgb(c)}</dd><dt>CMYK*</dt><dd>{cmyk(c)}</dd></dl></div></div>'
    for c, nome, uso in ((MARINHO, 'Marinho', 'Fundo principal, nome no fundo claro'), (OURO_C, 'Ouro claro', 'Nome e coroa sobre marinho'),
                         (OURO_E, 'Ouro antigo', 'Coroa sobre fundo claro'), (MARFIM, 'Marfim', 'Fundo claro')))


def nao(svg, fundo, motivo, estilo=''):
    return (f'<figure class="nao"><div class="placa mini" style="background:{fundo}"><div style="{estilo}">{svg}</div></div>'
            f'<figcaption><b>Não</b> {motivo}</figcaption></figure>')


naos = (nao(logo(OURO_C, OURO_C), MARINHO, 'esticar ou achatar.', 'transform:scale(1.35,.72)') +
        nao(logo('#c0392b', '#2e7d32'), MARFIM, 'trocar as cores.') +
        nao(logo(OURO_C, OURO_C), MARFIM, 'usar o ouro claro em fundo claro.') +
        nao(logo(OURO_C, OURO_C), MARINHO, 'girar o logo.', 'transform:rotate(-12deg)') +
        nao(logo(OURO_C, OURO_C), MARINHO, 'aplicar sombra, brilho ou contorno.', 'filter:drop-shadow(4px 6px 2px #000)') +
        nao(logo(OURO_C, OURO_C), 'linear-gradient(120deg,#e9cf7a,#13213b 45%,#c0392b,#f7f3ea)', 'pôr sobre fundo que brigue com ele.'))

minimo = (f'<div class="minimo"><div><div class="placa mini" style="background:{MARFIM}">{logo(MARINHO, OURO_E, None, 140)}</div>'
          f'<p><b>140 px</b> de largura na tela · <b>35 mm</b> impresso</p></div>'
          f'<div><div class="placa mini" style="background:{MARFIM}">{horizontal(MARINHO, OURO_E, None, 120)}</div>'
          f'<p><b>120 px</b> · <b>30 mm</b> na horizontal</p></div>'
          f'<div><div class="placa mini" style="background:{MARFIM}">{icone(32, raio=8)}</div>'
          f'<p>Abaixo disso, use só o ícone</p></div></div>')

comanda_impressa = f'''<div class="ticket">
  <div class="t-loja">FORNERIA GUADALUPE</div>
  <div class="t-linha">PEDIDO #1043 · ENTREGA · 19:42</div>
  <div class="t-sep"></div>
  <div class="t-item"><span>1x Guadalupe (G)</span><span>69,00</span></div>
  <div class="t-sub">Borda Catupiry</div>
  <div class="t-item"><span>1x Borda Catupiry</span><span>10,00</span></div>
  <div class="t-item"><span>1x Coca-Cola 2 L</span><span>12,00</span></div>
  <div class="t-sep"></div>
  <div class="t-item t-total"><span>TOTAL</span><span>R$ 91,00</span></div>
  <div class="t-linha">PIX MANUAL · CONFERIDO</div>
  <div class="t-sep"></div>
  <div class="t-marca">{horizontal('#111111', '#111111', None, 132)}</div>
</div>'''

celular = (f'<div class="celular"><div class="tela">' +
           ''.join(f'<div class="app"><span class="vazio"></span><i>App</i></div>' for _ in range(5)) +
           f'<div class="app">{icone(56)}<i>Comanda</i></div>' +
           ''.join(f'<div class="app"><span class="vazio"></span><i>App</i></div>' for _ in range(6)) +
           '</div></div>')

painel = (f'<div class="painel"><div class="p-barra" style="background:{MARINHO}">{horizontal(OURO_C, OURO_C, None, 170)}'
          f'<nav><span class="ativo">Pedidos</span><span>Cardápio</span><span>Entregas</span><span>Relatórios</span></nav>'
          f'<span class="p-loja">Forneria Guadalupe</span></div>'
          f'<div class="p-corpo"><div></div><div></div><div></div></div></div>')

arquivos = ''.join(f'<li><code>{nome}</code></li>' for nome in list(SVGS) + [p[0] for p in PNGS] + ['favicon.ico'])

manual = f'''
  <section class="rodada escolhido"><h2>Logo oficial · versões</h2><div class="grade">{versoes}</div>{icones}</section>
  <section class="rodada"><h2>Área de proteção e tamanho mínimo</h2>
    <div class="dupla"><div class="placa claro" style="background:{MARFIM}">{protecao}</div>
      <div class="explica"><p>Deixe sempre um espaço livre em volta do logo. A medida <b>x</b> é a altura das letras do nome. Nenhum texto, borda ou imagem entra nessa área.</p>{minimo}</div></div>
  </section>
  <section class="rodada"><h2>Cores</h2><div class="cores">{cores}</div>
    <p class="nota">* CMYK aproximado, calculado a partir do RGB. Na gráfica, peça prova de cor e o Pantone mais próximo, principalmente do ouro.</p></section>
  <section class="rodada"><h2>Tipografia</h2><div class="tipos">
    <div><span class="rotulo">Logo e títulos de campanha</span><p class="am-cinzel">COMANDA</p><p class="am-cinzel menor">ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789</p><span class="rotulo">Cinzel Black · licença OFL (livre para uso comercial)</span></div>
    <div><span class="rotulo">Texto, app e materiais</span><p class="am-plex">O pedido certo, na hora certa.</p><p class="am-plex menor">Pedido #1043 · Entrega · 19:42 · R$ 91,00</p><span class="rotulo">IBM Plex Sans · a mesma das telas do Comanda</span></div>
  </div><p class="nota">No logo, o nome já está convertido em curvas. Quem for usar não precisa ter a fonte instalada.</p></section>
  <section class="rodada"><h2>Não faça</h2><div class="naos">{naos}</div></section>
  <section class="rodada"><h2>Aplicações</h2><div class="aplicacoes">
    <figure>{comanda_impressa}<figcaption>Comanda impressa (térmica de 80 mm). Só preto: o logo vai em uma cor, como assinatura no rodapé.</figcaption></figure>
    <figure>{celular}<figcaption>Ícone na tela do celular (PWA).</figcaption></figure>
    <figure class="largo">{painel}<figcaption>Cabeçalho do painel da loja, com o logo horizontal.</figcaption></figure>
  </div></section>
  <section class="rodada"><h2>Arquivos</h2><p class="nota">Ficam no projeto, em <code>design-system/comanda/logo-final/</code> (pastas <code>svg/</code> e <code>png/</code>). Os PNG têm fundo transparente, exceto o da versão com fundo e os ícones.</p><ul class="arquivos">{arquivos}</ul></section>
'''

css = '''
  .dupla { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 24px; align-items: start; }
  @media (max-width: 760px) { .dupla { grid-template-columns: 1fr; } }
  .placa.claro svg { max-height: 300px; }
  .explica p { margin: 0 0 16px; color: var(--suave); max-width: 52ch; }
  .minimo { display: flex; flex-wrap: wrap; gap: 16px; }
  .minimo > div { display: flex; flex-direction: column; gap: 6px; }
  .minimo p { margin: 0; font-size: 13px; }
  .placa.mini { min-height: 0; padding: 14px; }
  .cores { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
  @media (max-width: 860px) { .cores { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .cor { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .amostra { height: 88px; border-radius: 6px; border: 1px solid var(--linha); }
  .cor strong { display: block; font-size: 15px; }
  .cor span { display: block; color: var(--suave); font-size: 13px; }
  .cor dl { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; margin: 8px 0 0; font-size: 13px; font-variant-numeric: tabular-nums; }
  .cor dt { color: var(--suave); } .cor dd { margin: 0; }
  .nota { margin: 0; color: var(--suave); font-size: 13px; max-width: 80ch; }
  .tipos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
  @media (max-width: 760px) { .tipos { grid-template-columns: 1fr; } }
  .tipos > div { padding: 20px; border: 1px solid var(--linha); border-radius: 6px; background: var(--superficie); min-width: 0; }
  .rotulo { display: block; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: var(--suave); }
  .am-cinzel { font-family: "Cinzel", Georgia, serif; font-weight: 900; font-size: 44px; letter-spacing: .12em; margin: 8px 0; overflow-wrap: anywhere; }
  .am-plex { font-family: "IBM Plex Sans", sans-serif; font-size: 26px; margin: 8px 0; }
  .menor { font-size: 15px !important; letter-spacing: .04em; }
  .naos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
  @media (max-width: 760px) { .naos { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .nao { margin: 0; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .nao .placa { height: 150px; overflow: hidden; }
  .nao .placa > div { width: 78%; display: flex; justify-content: center; }
  .nao .placa svg { width: 100%; height: auto; max-height: 120px; }
  .nao figcaption { font-size: 13px; color: var(--suave); }
  .nao b { color: #c0392b; }
  .aplicacoes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; align-items: start; }
  @media (max-width: 760px) { .aplicacoes { grid-template-columns: 1fr; } }
  .aplicacoes figure { margin: 0; display: flex; flex-direction: column; gap: 8px; align-items: center; min-width: 0; }
  .aplicacoes figure.largo { grid-column: 1 / -1; align-items: stretch; }
  .aplicacoes figcaption { font-size: 13px; color: var(--suave); text-align: center; }
  .ticket { width: 260px; max-width: 100%; background: #fdfdfb; color: #111; padding: 18px 16px 14px; font-family: "IBM Plex Mono", Consolas, monospace; font-size: 12px; line-height: 1.5; box-shadow: 0 2px 10px #0003; display: flex; flex-direction: column; gap: 2px; }
  .t-loja { font-weight: 700; text-align: center; font-size: 14px; }
  .t-linha { text-align: center; }
  .t-sep { border-top: 1px dashed #111; margin: 6px 0; }
  .t-item { display: flex; justify-content: space-between; gap: 8px; }
  .t-sub { padding-left: 12px; }
  .t-total { font-weight: 700; }
  .t-marca { display: flex; justify-content: center; padding-top: 4px; }
  .celular { width: 230px; max-width: 100%; aspect-ratio: 9 / 17; border-radius: 34px; padding: 12px; background: #0b0d12; box-shadow: 0 2px 12px #0004; box-sizing: border-box; }
  .tela { height: 100%; border-radius: 24px; background: linear-gradient(160deg, #2c3e66, #13213b 60%, #0f172a); display: grid; grid-template-columns: repeat(4, 1fr); align-content: start; gap: 16px 6px; padding: 30px 10px; box-sizing: border-box; }
  .app { display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .app .vazio { width: 40px; height: 40px; border-radius: 10px; background: #ffffff2e; }
  .app svg { width: 40px; height: 40px; }
  .app i { font-style: normal; font-size: 9px; color: #fff; }
  .painel { border-radius: 8px; overflow: hidden; border: 1px solid var(--linha); background: #f5f1e8; }
  .p-barra { display: flex; align-items: center; gap: 24px; padding: 12px 20px; flex-wrap: wrap; }
  .p-barra nav { display: flex; gap: 18px; flex-wrap: wrap; flex: 1; }
  .p-barra nav span { color: #f7f3ea; font-size: 14px; opacity: .78; }
  .p-barra nav .ativo { opacity: 1; font-weight: 600; box-shadow: inset 0 -2px #d9b95c; padding-bottom: 4px; }
  .p-loja { color: #d9b95c; font-size: 13px; }
  .p-corpo { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; padding: 16px; }
  .p-corpo div { height: 70px; border-radius: 6px; background: #fffdf8; border: 1px solid #d6cebd; }
  .arquivos { columns: 3 220px; margin: 0; padding-left: 18px; font-size: 13px; }
  .arquivos code { font-size: 12px; }
'''

pg = open(pagina_in, encoding='utf-8').read()
ini = pg.index('<section class="rodada escolhido">')
fim = pg.index('<section class="rodada"><h2>Rodada 3')
pg = pg[:ini] + manual.strip() + '\n  ' + pg[fim:]
pg = pg.replace('</style>', css + '</style>', 1)
pg = pg.replace('Escolhido: a versão 08 (nome e coroa em ouro, filete com losango) sobre marinho. Abaixo, o logo nas quatro versões de uso e o ícone do app. Mais para baixo ficam as 20 propostas, para consulta.',
                'Logo oficial: a versão 08 (nome e coroa em ouro, filete com losango) sobre marinho. Esta página é o manual da marca: versões, ícone, área de proteção, cores, tipografia, usos incorretos, aplicações e arquivos. No fim ficam as 20 propostas, para consulta.')
pg = pg.replace('family=IBM+Plex+Sans:wght@400;500;600', 'family=IBM+Plex+Mono:wght@400;700&amp;family=IBM+Plex+Sans:wght@400;500;600')
open(pagina_out, 'w', encoding='utf-8').write(pg)
print('ok', len(SVGS), 'svg,', len(PNGS), 'png; altura folha', y)
