#!/usr/bin/env python3
"""Gera a versão do sistema para usar no computador, sem internet.

Junta tudo num único arquivo (telas, estilos, componentes de PDF e Excel, fonte e logo):
    offline/Isabelly-Frota.html

Basta copiar esse arquivo para o computador e abrir com dois cliques (Chrome ou Edge).
Os dados ficam guardados no navegador daquele computador; faça backup pelo botão do menu.

Uso:  python3 gerar-offline.py
"""
import base64
import pathlib
import re

RAIZ = pathlib.Path(__file__).resolve().parent
SAIDA = RAIZ / 'offline' / 'Isabelly-Frota.html'
FONTES = ['Poppins-Regular.ttf', 'Poppins-Medium.ttf', 'Poppins-SemiBold.ttf', 'Poppins-Bold.ttf']
# Componentes que o sistema carregaria na hora: entram já embutidos no arquivo.
VENDOR = ['js/vendor/jspdf.umd.min.js', 'js/vendor/xlsx.full.min.js', 'js/vendor/qrcode.js']


def b64(caminho):
    return base64.b64encode((RAIZ / caminho).read_bytes()).decode('ascii')


def script_inline(codigo):
    # Um "</script" dentro do código fecharia a tag antes da hora.
    return '<script>\n' + codigo.replace('</script', '<\\/script') + '\n</script>'


def main():
    html = (RAIZ / 'index.html').read_text(encoding='utf-8')
    logo = 'data:image/png;base64,' + b64('assets/logo.png')
    icone = 'data:image/png;base64,' + b64('assets/icon-192.png')

    # Estilos embutidos
    css = (RAIZ / 'css/style.css').read_text(encoding='utf-8')
    html = html.replace('<link rel="stylesheet" href="css/style.css">', '<style>\n' + css + '\n</style>')

    # Sem manifesto/instalação (não se aplica a arquivo local); ícone embutido
    html = re.sub(r'\s*<link rel="manifest"[^>]*>', '', html)
    html = html.replace('href="assets/icon-192.png"', 'href="' + icone + '"')
    html = html.replace('src="assets/logo.png"', 'src="' + logo + '"')

    # Fonte e logo para os PDFs + componentes de PDF/Excel/QR Code
    assets = ('window.OFFLINE_ASSETS = { logo: "' + logo + '", fonts: {'
              + ', '.join('"%s": "%s"' % (f, b64('assets/fonts/' + f)) for f in FONTES) + '} };')
    antes = [script_inline(assets)] + [script_inline((RAIZ / v).read_text(encoding='utf-8')) for v in VENDOR]

    # Scripts do sistema embutidos, na mesma ordem do index.html
    def troca(m):
        return script_inline((RAIZ / m.group(1)).read_text(encoding='utf-8'))
    primeiro = html.index('<script src="js/')
    html = html[:primeiro] + '\n'.join(antes) + '\n  ' + html[primeiro:]
    html = re.sub(r'<script src="(js/[^"]+)"></script>', troca, html)

    # Logo do menu: o sistema troca para "assets/logo.png" quando não há logo própria; usa a embutida.
    # Licença da empresa já embutida (opcional): offline/licenca/licenca-embutida.txt
    # Use só no kit de um cliente específico; apague o arquivo antes de gerar para outra empresa.
    emb = RAIZ / 'offline' / 'licenca' / 'licenca-embutida.txt'
    if emb.exists():
        chave = re.sub(r'\s+', '', emb.read_text(encoding='utf-8'))
        html = html.replace('</head>', '<script>window.LIC_EMBUTIDA = "' + chave + '";</script>\n</head>', 1)
        print('Licença embutida no arquivo.')
    html = html.replace('</head>', '<script>window.DEFAULT_LOGO_SRC = "' + logo + '";</script>\n</head>', 1)

    SAIDA.parent.mkdir(exist_ok=True)
    SAIDA.write_text(html, encoding='utf-8')
    print('Gerado:', SAIDA, '(%.1f MB)' % (SAIDA.stat().st_size / 1e6))


if __name__ == '__main__':
    main()
