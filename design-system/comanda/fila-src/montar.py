"""Monta os previews das três opções de fila (FilaQuadro, FilaTrilho, FilaLista) a partir do núcleo comum.

Uso: python montar.py  — grava em ../project/components/<Card>/preview.html
"""
import pathlib
import sys

SRC = pathlib.Path(__file__).parent
DEST = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else SRC.parent / "project" / "components"

CARDS = [
    ("FilaQuadro", "quadro", "grafite", "Fila — opção A, quadro por status",
     "Opção A · quadro por status (KDS, tema grafite). Clicável: arraste, setas, ±5 min, Ver como, Simular pedido novo"),
    ("FilaTrilho", "trilho", "grafite", "Fila — opção B, trilho de comandas",
     "Opção B · trilho de comandas na ordem da fila (KDS, tema grafite). Clicável"),
    ("FilaLista", "lista", "papel", "Fila — opção C, lista com detalhe",
     "Opção C · lista com detalhe para o painel do balcão (tema papel). Clicável, com envio ao entregador pelo WhatsApp"),
]

nucleo_js = (SRC / "nucleo.js").read_text(encoding="utf-8")
nucleo_css = (SRC / "nucleo.css").read_text(encoding="utf-8")

for nome, base, tema, titulo, subtitulo in CARDS:
    js = nucleo_js + "\n" + (SRC / f"{base}.js").read_text(encoding="utf-8")
    css = nucleo_css + "\n" + (SRC / f"{base}.css").read_text(encoding="utf-8")
    for proibido in ("</script", "<!--"):
        assert proibido not in js, (nome, proibido)
    html = (
        f'<!-- @dsCard group="Opções da fila" height=800 width=1280 page subtitle="{subtitulo}" -->\n'
        "<!doctype html>\n"
        '<html lang="pt-BR">\n'
        f"<head><meta charset=\"utf-8\"><title>{titulo}</title>\n"
        "<style>\n" + css + "</style>\n"
        "</head>\n<body>\n"
        f'<div id="root" data-theme="{tema}"></div>\n'
        "<script>\n(function () {\n  'use strict';\n" + js +
        "\n  ReactDOM.createRoot(document.getElementById('root')).render(h(Tela));\n})();\n</script>\n"
        "</body>\n</html>\n"
    )
    destino = DEST / nome / "preview.html"
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(html, encoding="utf-8", newline="\n")
    print(destino, len(html.encode("utf-8")), "bytes")
