import sys, os
assets, comp, teste = sys.argv[1], sys.argv[2], sys.argv[3]

WORD = ('<path d="M29.96 28.13A15.5 15.5 0 1 0 29.96 51.87"/>'
        '<circle cx="61.5" cy="40" r="15.5"/>'
        '<path d="M93 55.5V24.5M93 35.5A10.5 10.5 0 0 1 114 35.5V55.5M114 35.5A10.5 10.5 0 0 1 135 35.5V55.5"/>'
        '<circle cx="166.5" cy="40" r="15.5"/><path d="M182 24.5V55.5"/>'
        '<path d="M198 55.5V24.5M198 35.5A10.5 10.5 0 0 1 219 35.5V55.5"/>'
        '<circle cx="250.5" cy="40" r="15.5"/><path d="M266 4.5V55.5"/>'
        '<circle cx="297.5" cy="40" r="15.5"/><path d="M313 24.5V55.5"/>')
def wordmark(cor):
    return f'<g fill="none" stroke="{cor}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">{WORD}</g>'

def picote(cor, uid):
    dots = ''.join(f'<circle cx="{x}" cy="44" r="2.2" fill="#000"/>' for x in (21, 28.5, 36, 43.5))
    return (f'<defs><mask id="pc{uid}"><rect width="64" height="64" fill="#fff"/>'
            f'<circle cx="10" cy="44" r="6" fill="#000"/><circle cx="54" cy="44" r="6" fill="#000"/>{dots}'
            f'<path d="M39.78 16.22A11 11 0 1 0 39.78 31.78" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round"/></mask></defs>'
            f'<g transform="rotate(-8 32 32)"><rect x="10" y="3" width="44" height="58" rx="8" fill="{cor}" mask="url(#pc{uid})"/></g>')
def visto(cor, uid):
    return (f'<path d="M41.47 15.62A20 20 0 1 0 30 52L58 24" fill="none" stroke="{cor}" stroke-width="9" '
            f'stroke-linecap="round" stroke-linejoin="round"/>')
def destaque(cor, uid):
    return (f'<path fill="{cor}" d="M52.81 13.26A28 28 0 0 0 4 32L19 32A13 13 0 0 1 41.66 23.30Z"/>'
            f'<path fill="{cor}" transform="translate(2 5)" d="M4 32A28 28 0 0 0 52.81 50.74L41.66 40.70A13 13 0 0 1 19 32Z"/>')

PROP = [
    ('picote', 'Picote', 'A comanda de papel com o canhoto destacável. É a mais literal: diz "pedido" antes de qualquer palavra.', picote),
    ('visto', 'Visto', 'O "c" escrito à caneta que termina num visto: o pedido conferido, certo. A mais leve e mais fácil de lembrar.', visto),
    ('destaque', 'Destaque', 'Um "C" sólido destacado em dois, como a comanda arrancada do bloco. A mais forte e moderna.', destaque),
]

def lockup(f, cor, uid, h):
    return (f'<svg height="{h}" viewBox="0 0 400 64" role="img" aria-label="Comanda">{f(cor, uid)}'
            f'<g transform="translate(82 4)">{wordmark(cor)}</g></svg>')
def app(f, uid, px):
    return (f'<svg width="{px}" height="{px}" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" style="fill:var(--marca-acao)"/>'
            f'<g transform="translate(12 12) scale(.625)" style="color:var(--sobre-marca)">{f("currentColor", uid)}</g></svg>')
def simb(f, cor, uid, px):
    return f'<svg width="{px}" height="{px}" viewBox="0 0 64 64" aria-hidden="true">{f(cor, uid)}</svg>'

# 1) arquivos de asset (cor fixa azul-tinta)
for k, nome, _, f in PROP:
    open(os.path.join(assets, f'simbolo-{k}.svg'), 'w', encoding='utf-8').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{f("#1f3b8f", "s")}</svg>')
    open(os.path.join(assets, f'logo-{k}.svg'), 'w', encoding='utf-8').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 64">{f("#1f3b8f", "l")}<g transform="translate(82 4)">{wordmark("#1f3b8f")}</g></svg>')

# 2) preview do design system (cores pelos tokens)
cols = ''
for i, (k, nome, ideia, f) in enumerate(PROP, 1):
    cols += f'''
<section class="lg-col">
  <h2 class="titulo-secao">{i}. {nome}</h2>
  <p class="lg-ideia corpo">{ideia}</p>
  <div class="lg-caixa" data-theme="papel"><div class="lg-cor">{lockup(f, "currentColor", k + "p", 40)}</div></div>
  <div class="lg-caixa" data-theme="grafite"><div class="lg-cor">{lockup(f, "currentColor", k + "g", 40)}</div></div>
  <div class="lg-caixa lg-icones" data-theme="papel">{app(f, k + "a", 72)}{app(f, k + "b", 40)}<span class="lg-cor">{simb(f, "currentColor", k + "c", 32)}{simb(f, "currentColor", k + "d", 16)}</span></div>
</section>'''
preview = f'''<!-- @dsCard group="Marca" height=470 subtitle="três propostas de logo: escolha uma" -->
<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Propostas de logo</title>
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
open(os.path.join(comp, 'preview.html'), 'w', encoding='utf-8').write(preview)

# 3) pagina de teste local com valores dos tokens
vars_papel = '--fundo:#f5f1e8;--fundo-elevado:#fffdf8;--linha:#d6cebd;--texto:#1c1c1e;--texto-suave:#5b574f;--marca-texto:#1f3b8f;--marca-acao:#1f3b8f;--sobre-marca:#fff;'
vars_graf = '--fundo:#141416;--fundo-elevado:#1e1e21;--linha:#3a3a3f;--texto:#f2efe8;--texto-suave:#aaa69d;--marca-texto:#9fb1f5;--marca-acao:#4a66d6;--sobre-marca:#fff;'
t = preview.split('\n', 1)[1].replace('<style>', '<style>:root,[data-theme="papel"]{' + vars_papel + '--espaco-1:4px;--espaco-2:8px;--espaco-3:12px;--espaco-4:16px;--raio-md:8px}[data-theme="grafite"]{' + vars_graf + '}body{margin:0;background:var(--fundo);font-family:"IBM Plex Sans",Segoe UI,sans-serif}.titulo-secao{font-size:18px;font-weight:600}.corpo{font-size:15px;line-height:22px}')
open(teste, 'w', encoding='utf-8').write(t)
print('ok')
