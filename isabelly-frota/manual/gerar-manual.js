// Gera os PDFs do manual com o nome, a logo e a cor da empresa (manual/empresa.json).
// Uso:  python3 gerar-offline.py && node manual/fotos.js && node manual/gerar-manual.js
// Saída: offline/manual/*.pdf
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), url = require('url'), { execFileSync } = require('child_process');
const DIR = __dirname, RAIZ = path.resolve(DIR, '..'), OUT = path.join(RAIZ, 'offline', 'manual');
const CFG = JSON.parse(fs.readFileSync(path.join(DIR, 'empresa.json'), 'utf8'));
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const hoje = new Date(), DATA = `${MESES[hoje.getMonth()]} de ${hoje.getFullYear()}`;
const furl = p => url.pathToFileURL(p).href;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// "guiaMotorista": true  = motoristas usam o sistema (versão na nuvem): sai o Guia do Motorista.
// "guiaMotorista": false = sistema só no escritório: sai a Folha do Motorista (o que mandar pelo WhatsApp).
const GUIA = CFG.guiaMotorista !== false;
const PDF_GUIA = `Guia do Motorista - ${CFG.nomeCurto}.pdf`, PDF_FOLHA = `Folha do Motorista - ${CFG.nomeCurto}.pdf`;
const DOCS = [
  ['manual.html', `Manual do Sistema - ${CFG.nomeCurto}.pdf`, 'Manual do Sistema'],
  GUIA ? ['guia-motorista.html', PDF_GUIA, 'Guia do Motorista e Operador'] : ['folha-motorista.html', PDF_FOLHA, 'Folha do Motorista'],
  ['como-instalar.html', 'Como instalar.pdf', 'Como instalar'],
];
fs.mkdirSync(OUT, { recursive: true });
for (const velho of [GUIA ? PDF_FOLHA : PDF_GUIA]) fs.rmSync(path.join(OUT, velho), { force: true });   // não deixa o PDF da outra opção no kit

(async () => {
  const css = fs.readFileSync(path.join(DIR, 'estilo.css'), 'utf8').replace(/url\(\.\.\/assets\//g, `url(${furl(path.join(RAIZ, 'assets'))}/`);
  const vars = { EMPRESA: CFG.empresa, CURTO: CFG.nomeCurto, TELEFONE: CFG.telefone, CIDADE: CFG.cidade, COR: CFG.cor, VERSAO: CFG.versao, DATA, LOGO: furl(path.resolve(DIR, CFG.logo)) };
  const b = await chromium.launch();
  for (const [tpl, saida, titulo] of DOCS) {
    let html = fs.readFileSync(path.join(DIR, tpl), 'utf8')
      // "ativacao": false em empresa.json = licença já vem no instalador: some o passo a passo da ativação
      .replace(/<!--ATIV-->[\s\S]*?<!--\/ATIV-->/g, m => CFG.ativacao === false ? '' : m)
      .replace(/<!--GUIA-->[\s\S]*?<!--\/GUIA-->/g, m => GUIA ? m : '')
      .replace(/<!--FOLHA-->[\s\S]*?<!--\/FOLHA-->/g, m => GUIA ? '' : m)
      .replace('<link rel="stylesheet" href="estilo.css">', `<style>${css}</style>`)
      .replace(/src="img\//g, `src="${furl(path.join(OUT, 'img'))}/`)
      .replace(/\{\{(\w+)\}\}/g, (m, k) => k in vars ? (k === 'LOGO' ? vars[k] : esc(vars[k])) : m);
    const tmp = path.join(OUT, '_' + tpl); fs.writeFileSync(tmp, html);
    const p = await b.newPage(); await p.goto(furl(tmp)); await p.waitForLoadState('networkidle'); await p.evaluate(() => document.fonts.ready);
    const rodape = `<div style="width:100%;font-family:Arial,Helvetica,sans-serif;font-size:8px;color:#8a8a90;padding:0 16mm;display:flex;justify-content:space-between">
      <span>${esc(CFG.empresa)} · ${esc(titulo)}</span><span>Página <span class="pageNumber"></span> de <span class="totalPages"></span></span></div>`;
    // Capa sem rodapé; miolo com número de página. Depois junta os dois.
    const capa = await p.evaluate(() => { const c = document.querySelector('.capa'); if (!c) return ''; const h = c.outerHTML; c.remove(); return h; });
    const miolo = path.join(OUT, '_miolo.pdf'), pCapa = path.join(OUT, '_capa.pdf');
    await p.pdf({ path: miolo, format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: rodape });
    if (capa) { await p.evaluate(h => { document.body.innerHTML = h; }, capa); await p.pdf({ path: pCapa, format: 'A4', printBackground: true, preferCSSPageSize: true }); }
    await p.close(); fs.unlinkSync(tmp);
    execFileSync('python3', ['-c', `import sys; from pypdf import PdfWriter
w = PdfWriter()
for f in sys.argv[3:]: w.append(f)
w.add_metadata({'/Title': sys.argv[2]})
w.write(sys.argv[1] + '.tmp')`, path.join(OUT, saida), `${titulo} — ${CFG.empresa}`, ...(capa ? [pCapa] : []), miolo]);
    fs.renameSync(path.join(OUT, saida) + '.tmp', path.join(OUT, saida)); fs.unlinkSync(miolo); if (capa) fs.unlinkSync(pCapa);
    console.log('✅', saida, (fs.statSync(path.join(OUT, saida)).size / 1024 / 1024).toFixed(1) + ' MB');
  }
  await b.close();
})();
