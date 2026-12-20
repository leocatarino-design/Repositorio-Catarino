"""Monta o kit de instalação para Windows: offline/kit/Isabelly Frota - Instalador.zip

Antes rode:  python3 gerar-offline.py && node manual/fotos.js && node manual/gerar-manual.js
"""
import shutil, zipfile
from pathlib import Path
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
OFF = RAIZ / 'offline'
NOME = 'Isabelly Frota - Instalador'
KIT = OFF / 'kit' / NOME
ARQ = KIT / 'arquivos'

shutil.rmtree(KIT.parent, ignore_errors=True)
ARQ.mkdir(parents=True)

# Ícone do Windows a partir da logo (quadrado, fundo transparente, vários tamanhos)
logo = Image.open(RAIZ / 'assets' / 'logo-hd.png').convert('RGBA')
logo = logo.crop(logo.getbbox())
lado = max(logo.size)
quad = Image.new('RGBA', (lado, lado), (0, 0, 0, 0))
quad.paste(logo, ((lado - logo.width) // 2, (lado - logo.height) // 2))
quad.save(ARQ / 'isabelly-frota.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])

shutil.copy(OFF / 'Isabelly-Frota.html', ARQ)
for pdf in (OFF / 'manual').glob('*.pdf'):
    shutil.copy(pdf, KIT if pdf.name == 'Como instalar.pdf' else ARQ)

# Windows PowerShell 5.1 precisa de UTF-8 com BOM para os acentos; o .bat precisa de CRLF
ps1 = (RAIZ / 'instalador' / 'instalar.ps1').read_text(encoding='utf-8')
if (RAIZ / 'offline' / 'licenca' / 'licenca-embutida.txt').exists():
    # Kit com a licença já dentro: não há ativação, então não mostra o código do computador.
    ps1 = ps1.replace('if ($codFmt) {', 'if ($false) {', 1)
    print('Kit com licença embutida (sem ativação).')
(ARQ / 'instalar.ps1').write_bytes(b'\xef\xbb\xbf' + ps1.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))
bat = (RAIZ / 'instalador' / 'INSTALAR.bat').read_text(encoding='utf-8')
(KIT / 'INSTALAR.bat').write_bytes(bat.replace('\r\n', '\n').replace('\n', '\r\n').encode('ascii'))

zipf = OFF / 'kit' / f'{NOME}.zip'
with zipfile.ZipFile(zipf, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(KIT.rglob('*')):
        if f.is_file():
            z.write(f, f.relative_to(KIT.parent))
print(f'Kit pronto: {zipf} ({zipf.stat().st_size / 1024 / 1024:.1f} MB)')
