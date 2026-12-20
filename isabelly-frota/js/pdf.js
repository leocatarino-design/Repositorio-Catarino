/* PDFs com a marca da empresa: orçamento, recibo/cobrança (com QR Code Pix) e relatório do mês.
   Usa jsPDF (carregado só quando precisa) e a fonte Poppins embutida. Carregado antes de app.js. */
'use strict';

const JSPDF_URL = 'js/vendor/jspdf.umd.min.js';   // jsPDF 2.5.1 (MIT), guardado junto com o sistema
const scriptPromises = {};
function loadScript(src, ok) {
  if (ok()) return Promise.resolve();
  if (!scriptPromises[src]) scriptPromises[src] = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = src;
    sc.onload = () => ok() ? res() : rej(new Error('componente não carregou'));
    sc.onerror = () => { delete scriptPromises[src]; rej(new Error('componente de PDF não encontrado')); };
    document.head.appendChild(sc);
  });
  return scriptPromises[src];
}
const loadJsPDF = () => loadScript(JSPDF_URL, () => !!window.jspdf?.jsPDF).then(() => window.jspdf.jsPDF);
const loadQR = () => loadScript('js/vendor/qrcode.js', () => typeof window.qrcode === 'function').then(() => window.qrcode);

const blobToDataURL = b => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
let DEFAULT_LOGO_DATA = null;
async function logoData() {
  if (DB.settings.logo) return DB.settings.logo;
  if (window.OFFLINE_ASSETS?.logo) return window.OFFLINE_ASSETS.logo;
  if (!DEFAULT_LOGO_DATA) DEFAULT_LOGO_DATA = await fetch('assets/logo.png').then(r => r.blob()).then(blobToDataURL);
  return DEFAULT_LOGO_DATA;
}

/* ---------- Fonte ---------- */
const FONT_FILES = [['normal', 'Poppins-Regular.ttf'], ['medium', 'Poppins-Medium.ttf'], ['semibold', 'Poppins-SemiBold.ttf'], ['bold', 'Poppins-Bold.ttf']];
let FONT_DATA = null;
function abToB64(buf) {
  const u = new Uint8Array(buf); let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
function fontData() {
  const OF = window.OFFLINE_ASSETS?.fonts;
  if (!FONT_DATA && OF) FONT_DATA = Promise.resolve(FONT_FILES.map(([st, f]) => [st, f, OF[f]]));
  if (!FONT_DATA) FONT_DATA = Promise.all(FONT_FILES.map(async ([st, f]) => {
    const r = await fetch('assets/fonts/' + f); if (!r.ok) throw new Error('fonte');
    return [st, f, abToB64(await r.arrayBuffer())];
  })).catch(() => { FONT_DATA = null; return null; });
  return FONT_DATA;
}

/* ---------- Cores ---------- */
const hexRGB = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '').trim()); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const brandRGB = () => hexRGB(DB.settings.cor) || [200, 16, 26];
const mix = (c, w, t) => c.map(v => Math.round(v + (w - v) * t));
const INK = [24, 24, 27], MUTED = [113, 113, 122], LINE = [226, 226, 230], SOFT = [246, 246, 248];
const pdfTxt = v => String(v ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff–—•€]/g, '').trim();

/* Página A4: margens 16 mm. */
const PX0 = 16, PX1 = 194, PW = PX1 - PX0, PBOTTOM = 270;
function F(P, w = 'normal', size = 9.5, color = INK) {
  const d = P.doc;
  if (P.pop) d.setFont('Poppins', w); else d.setFont('helvetica', w === 'semibold' || w === 'bold' ? 'bold' : 'normal');
  d.setFontSize(size); d.setTextColor(...color);
}
const LH = size => size * 0.47; // altura de linha em mm
function pdfNeed(P, h) { if (P.y + h > PBOTTOM) { P.doc.addPage(); P.y = 20; return true; } return false; }
function capsLabel(P, txt, x, y, color, align) { F(P, 'semibold', 7.2, color || P.brand); P.doc.text(pdfTxt(txt).toUpperCase(), x, y, { charSpace: 0.35, align }); }

/* ---------- Cabeçalho ---------- */
async function pdfStart(titulo, numero, meta = []) {
  const JsPDF = await loadJsPDF();
  const doc = new JsPDF({ unit: 'mm', format: 'a4', compress: true });
  const fonts = await fontData();
  let pop = false;
  if (fonts) { try { fonts.forEach(([st, f, b64]) => { doc.addFileToVFS(f, b64); doc.addFont(f, 'Poppins', st); }); doc.setFont('Poppins', 'normal'); pop = true; } catch (e) { pop = false; } }
  const S = DB.settings, brand = brandRGB(), P = { doc, y: 0, pop, brand };
  doc.setProperties({ title: `${titulo} ${numero || ''} — ${S.empresa}`.trim(), creator: S.empresa, author: S.empresa });
  doc.setFillColor(...brand); doc.rect(0, 0, 210, 2.6, 'F');
  let logo = null;
  try { logo = await logoData(); } catch (e) { }
  if (logo) {
    try {
      const pr = doc.getImageProperties(logo), k = Math.min(34 / pr.width, 31 / pr.height), w = pr.width * k, h = pr.height * k;
      doc.addImage(logo, /image\/jpe?g/.test(logo) ? 'JPEG' : 'PNG', PX0 + (34 - w) / 2, 9 + (31 - h) / 2, w, h, 'logo', 'SLOW');
    } catch (e) { logo = null; }
  }
  const x0 = logo ? PX0 + 39 : PX0;
  F(P, 'semibold', 13, INK);
  const nome = doc.splitTextToSize(pdfTxt(S.empresa), 84);
  doc.text(nome, x0, 16.5);
  let y = 16.5 + nome.length * LH(13) + 0.8;
  F(P, 'normal', 8, MUTED);
  [S.cnpj ? 'CNPJ ' + S.cnpj : '', S.endereco || S.cidade, [S.telefone, S.email].filter(Boolean).join('  ·  ')]
    .filter(Boolean).forEach(l => { const ls = doc.splitTextToSize(pdfTxt(l), 84); doc.text(ls, x0, y); y += ls.length * 3.9; });
  // título do documento à direita
  F(P, 'bold', 21, brand); doc.text(pdfTxt(titulo), PX1, 18.5, { align: 'right' });
  let ry = 25.5;
  if (numero) { F(P, 'semibold', 10.5, INK); doc.text(pdfTxt(numero), PX1, ry, { align: 'right' }); ry += 5.4; }
  meta.filter(m => m && m[1]).forEach(([k, v]) => {
    F(P, 'semibold', 8, INK); const vw = doc.getTextWidth(pdfTxt(v)); doc.text(pdfTxt(v), PX1, ry, { align: 'right' });
    F(P, 'normal', 8, MUTED); doc.text(pdfTxt(k), PX1 - vw - 1.8, ry, { align: 'right' }); ry += 4.4;
  });
  P.y = Math.max(y, ry, 42) + 3;
  doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.line(PX0, P.y, PX1, P.y);
  P.y += 7;
  return P;
}

/* ---------- Blocos ---------- */
/* Dois cartões lado a lado (ex.: Cliente | Serviço). rows = [[rótulo, valor]] */
function pdfCards(P, cards) {
  const d = P.doc, gap = 6, w = (PW - gap * (cards.length - 1)) / cards.length, pad = 4.5, lw = 21;
  const lay = cards.map(c => {
    const rows = c.rows.filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '').map(([k, v, strong]) => {
      F(P, strong ? 'semibold' : 'normal', strong ? 10 : 8.8);
      const lines = d.splitTextToSize(pdfTxt(v), w - pad * 2 - lw);
      return { k, lines, strong, h: lines.length * LH(strong ? 10 : 8.8) + 1.7 };
    });
    return { c, rows, h: pad + 5 + rows.reduce((a, r) => a + r.h, 0) + pad - 1.5 };
  });
  const h = Math.max(...lay.map(l => l.h));
  pdfNeed(P, h + 4);
  lay.forEach((l, i) => {
    const x = PX0 + i * (w + gap), y0 = P.y;
    d.setFillColor(...SOFT); d.roundedRect(x, y0, w, h, 2.2, 2.2, 'F');
    d.setFillColor(...P.brand); d.rect(x, y0 + 3.5, 0.9, 5, 'F');
    capsLabel(P, l.c.title, x + pad, y0 + pad + 2.6);
    let y = y0 + pad + 9;
    l.rows.forEach(r => {
      F(P, 'normal', 7.8, MUTED); d.text(pdfTxt(r.k), x + pad, y);
      F(P, r.strong ? 'semibold' : 'normal', r.strong ? 10 : 8.8, INK); d.text(r.lines, x + pad + lw, y);
      y += r.h;
    });
  });
  P.y += h + 7;
}
function pdfHead(P, title, need) { pdfNeed(P, need || 30); capsLabel(P, title, PX0, P.y); P.y += 6; }
function pdfBlock(P, title, text, size = 9) {
  if (!String(text || '').trim()) return;
  const d = P.doc;
  pdfNeed(P, 14);
  capsLabel(P, title, PX0, P.y); P.y += 5;
  F(P, 'normal', size, [55, 55, 60]);
  String(text).split('\n').forEach(par => {
    if (!par.trim()) { P.y += 1.5; return; }
    d.splitTextToSize(pdfTxt(par), PW).forEach(l => { pdfNeed(P, 5); d.text(l, PX0, P.y); P.y += LH(size) + 0.9; });
  });
  P.y += 4;
}
/* Tabela genérica. cols: [{l, w, align:'right', wrap, bold}] ; rows: arrays de texto ; foot: array (linha de total) */
function pdfTable(P, cols, rows, opts = {}) {
  const d = P.doc, xs = []; let x = PX0;
  const fixed = cols.reduce((a, c) => a + (c.w || 0), 0), flex = cols.filter(c => !c.w).length;
  cols.forEach(c => { c._w = c.w || (PW - fixed) / flex; xs.push(x); x += c._w; });
  const cellX = (i, c) => c.align === 'right' ? xs[i] + c._w - 2 : xs[i] + 2;
  const head = () => {
    pdfNeed(P, 16);
    if (opts.dark) { d.setFillColor(...INK); d.roundedRect(PX0, P.y - 4.6, PW, 7.4, 1.2, 1.2, 'F'); }
    cols.forEach((c, i) => { F(P, 'semibold', 7.2, opts.dark ? [255, 255, 255] : MUTED); d.text(pdfTxt(c.l).toUpperCase(), cellX(i, c), P.y, { align: c.align === 'right' ? 'right' : undefined, charSpace: 0.3 }); });
    if (!opts.dark) { d.setDrawColor(...INK); d.setLineWidth(0.35); d.line(PX0, P.y + 2.4, PX1, P.y + 2.4); }
    P.y += opts.dark ? 7.6 : 7.8;
  };
  head();
  const size = opts.size || 9;
  rows.forEach((r, ri) => {
    F(P, 'normal', size);
    const cells = r.map((v, i) => cols[i].wrap ? d.splitTextToSize(pdfTxt(v), cols[i]._w - 4) : [pdfTxt(v)]);
    const sub = opts.sub ? opts.sub(ri) : '';
    const h = Math.max(...cells.map(c => c.length)) * (LH(size) + 0.6) + (sub ? 4 : 0) + 3.6;
    if (pdfNeed(P, h)) head();
    if (opts.zebra && ri % 2 === 1) { d.setFillColor(...SOFT); d.rect(PX0, P.y - 4.4, PW, h, 'F'); }
    cells.forEach((c, i) => { const col = cols[i]; F(P, col.bold ? 'semibold' : (col.medium ? 'medium' : 'normal'), size, col.color ? col.color(r, ri) : INK); d.text(c, cellX(i, col), P.y, { align: col.align === 'right' ? 'right' : undefined }); });
    if (sub) { F(P, 'normal', 7.6, MUTED); d.text(pdfTxt(sub), cellX(cols.findIndex(c => c.wrap), cols.find(c => c.wrap) || cols[0]), P.y + cells[cols.findIndex(c => c.wrap)].length * (LH(size) + 0.6) + 0.4); }
    P.y += h;
    d.setDrawColor(...LINE); d.setLineWidth(0.2); d.line(PX0, P.y - 4.4, PX1, P.y - 4.4);
  });
  if (opts.foot) {
    pdfNeed(P, 9); P.y += 0.6;
    opts.foot.forEach((v, i) => { if (v === '' || v === undefined) return; F(P, 'semibold', size); d.text(pdfTxt(v), cellX(i, cols[i]), P.y, { align: cols[i].align === 'right' ? 'right' : undefined }); });
    P.y += 6;
  }
  P.y += 3;
}
/* Quadro de totais à direita; à esquerda, informações curtas (validade, NF…). */
function pdfTotals(P, lines, total, totalLabel, info = []) {
  const d = P.doc, bx = 108, bw = PX1 - bx;
  const infoRows = info.filter(r => r && r[1]);
  const h = Math.max(lines.length * 6 + 16, infoRows.length * 9.5 + 4);
  pdfNeed(P, h + 4);
  const y0 = P.y;
  // informações à esquerda
  let iy = y0 + 1;
  infoRows.forEach(([k, v]) => { F(P, 'normal', 7.6, MUTED); d.text(pdfTxt(k), PX0, iy); F(P, 'medium', 9, INK); d.text(d.splitTextToSize(pdfTxt(v), bx - PX0 - 8), PX0, iy + 4.2); iy += 9.5; });
  // linhas de subtotal
  let y = y0 + 1;
  lines.forEach(([k, v, neg]) => {
    F(P, 'normal', 8.8, MUTED); d.text(pdfTxt(k), bx + 3, y);
    F(P, 'medium', 9, neg ? [190, 30, 40] : INK); d.text(pdfTxt(v), PX1 - 3, y, { align: 'right' });
    y += 6;
  });
  // total em destaque
  d.setFillColor(...P.brand); d.roundedRect(bx, y - 2.5, bw, 12.5, 2, 2, 'F');
  F(P, 'semibold', 8.2, [255, 255, 255]); d.text(pdfTxt(totalLabel).toUpperCase(), bx + 4, y + 5.2, { charSpace: 0.3 });
  F(P, 'bold', 14.5, [255, 255, 255]); d.text(pdfTxt(money(total)), PX1 - 4, y + 5.6, { align: 'right' });
  P.y = Math.max(y + 12.5, iy) + 8;
}
function pdfStatus(P, ok, txt, sub) {
  const d = P.doc, col = ok ? [22, 128, 70] : P.brand, bg = ok ? [229, 245, 236] : mix(P.brand, 255, 0.9);
  pdfNeed(P, 16);
  d.setFillColor(...bg); d.roundedRect(PX0, P.y - 1, PW, sub ? 14 : 10, 2, 2, 'F');
  F(P, 'bold', 10.5, col); d.text(pdfTxt(txt), PX0 + 5, P.y + 5.3);
  if (sub) { F(P, 'normal', 8.4, [70, 70, 75]); d.text(pdfTxt(sub), PX0 + 5, P.y + 10); }
  P.y += (sub ? 14 : 10) + 7;
}
function pdfSignatures(P, sigs, title, text) {
  const d = P.doc;
  pdfNeed(P, title ? 44 : 30);
  if (title) { capsLabel(P, title, PX0, P.y); P.y += 4.8; F(P, 'normal', 8.6, [70, 70, 75]); d.text(pdfTxt(text), PX0, P.y); P.y += 4; }
  P.y += 15;
  const w = (PW - 14) / sigs.length;
  sigs.forEach(([a, b], i) => {
    const x = PX0 + i * (w + 14);
    d.setDrawColor(150); d.setLineWidth(0.25); d.line(x, P.y, x + w, P.y);
    F(P, 'medium', 8.6, INK); d.text(pdfTxt(a), x + w / 2, P.y + 4.4, { align: 'center', maxWidth: w });
    if (b) { F(P, 'normal', 7.6, MUTED); d.text(pdfTxt(b), x + w / 2, P.y + 8.2, { align: 'center', maxWidth: w }); }
  });
  P.y += 14;
}
function pdfFinish(P) {
  const d = P.doc, S = DB.settings, n = d.internal.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    d.setPage(i);
    d.setDrawColor(...LINE); d.setLineWidth(0.3); d.line(PX0, 281, PX1, 281);
    if (S.slogan) { F(P, 'medium', 7.8, P.brand); d.text(pdfTxt(S.slogan), PX0, 286); }
    F(P, 'normal', 7.4, MUTED);
    d.text(pdfTxt([S.empresa, S.telefone, S.email].filter(Boolean).join('  ·  ')), PX0, S.slogan ? 290.2 : 286);
    d.text(`Página ${i} de ${n}`, PX1, 286, { align: 'right' });
  }
  return d.output('arraybuffer');
}

/* ---------- Pix (QR Code "copia e cola", padrão do Banco Central) ---------- */
const asciiUp = (s, n) => {
  const t = String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 .\-]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
  if (t.length <= n) return t;
  const cut = t.slice(0, n + 1).replace(/\s+\S*$/, '').replace(/\s+(E|DE|DA|DO|DOS|DAS)$/, '');
  return (cut || t.slice(0, n)).slice(0, n);
};
function pixKey() {
  const S = DB.settings, raw = String(S.pix || '').trim(); if (!raw) return '';
  const dg = raw.replace(/\D/g, ''), t = S.pixTipo || '';
  if (t === 'email' || (!t && raw.includes('@'))) return raw.toLowerCase();
  if (t === 'aleatoria' || (!t && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(raw))) return raw.toLowerCase();
  if (t === 'celular' || (!t && (/^\+|\(/.test(raw) || (dg.length === 11 && dg[2] === '9' && !/[.]/.test(raw))) )) return '+' + (dg.length <= 11 ? '55' + dg : dg);
  return dg; // CPF ou CNPJ
}
function crc16(s) {
  let c = 0xFFFF;
  for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; }
  return c.toString(16).toUpperCase().padStart(4, '0');
}
/* Retorna o código Pix "copia e cola" (ou '' se não houver chave). */
function pixPayload(valor, txid) {
  const key = pixKey(); if (!key) return '';
  const S = DB.settings, f = (id, v) => id + String(v.length).padStart(2, '0') + v;
  const nome = asciiUp(S.pixNome || S.empresa, 25) || 'RECEBEDOR';
  const cidade = asciiUp(S.pixCidade || String(S.cidade || '').split(/\s+-\s+|,/)[0], 15) || 'BRASIL';
  const tx = String(txid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
  let p = f('00', '01') + f('26', f('00', 'br.gov.bcb.pix') + f('01', key)) + f('52', '0000') + f('53', '986') +
    (num(valor) > 0 ? f('54', num(valor).toFixed(2)) : '') + f('58', 'BR') + f('59', nome) + f('60', cidade) + f('62', f('05', tx)) + '6304';
  return p + crc16(p);
}
async function pdfPix(P, valor, txid, venc) {
  const code = pixPayload(valor, txid); if (!code) return;
  let qr = null;
  try { const Q = await loadQR(); qr = Q(0, 'M'); qr.addData(code); qr.make(); } catch (e) { qr = null; }
  const d = P.doc, h = 46;
  pdfNeed(P, h + 6);
  const y0 = P.y;
  d.setDrawColor(...LINE); d.setLineWidth(0.4); d.roundedRect(PX0, y0, PW, h, 2.5, 2.5, 'S');
  if (qr) {
    const n = qr.getModuleCount(), size = 38, cell = size / n, qx = PX0 + 4, qy = y0 + 4;
    d.setFillColor(0, 0, 0);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d.rect(qx + c * cell, qy + r * cell, cell + 0.02, cell + 0.02, 'F');
  }
  const tx = PX0 + (qr ? 48 : 6);
  capsLabel(P, 'Pague com Pix', tx, y0 + 8);
  F(P, 'bold', 15, INK); d.text(pdfTxt(money(valor)), tx, y0 + 15.5);
  F(P, 'normal', 8.4, MUTED);
  d.text(pdfTxt(`${venc ? 'Vencimento ' + fmtDate(venc) + '  ·  ' : ''}Chave: ${DB.settings.pix}`), tx, y0 + 21);
  const ins = d.splitTextToSize('No app do banco, escolha Pix > Ler QR Code, ou cole o código abaixo (Pix copia e cola):', PX1 - tx - 5);
  d.text(ins, tx, y0 + 26);
  F(P, 'normal', 6.6, [60, 60, 65]);
  d.text(d.splitTextToSize(code, PX1 - tx - 5), tx, y0 + 26 + ins.length * 3.9 + 1.2);
  P.y = y0 + h + 8;
}

/* ---------- Conteúdo ---------- */
const LINHA_EQUIP = { mensal: 'Locação mensal de caminhão munck', diaria: 'Diária de caminhão munck com operador', hora: 'Hora de caminhão munck com operador' };
function chargeRows(s) {
  const rows = [], t = s.tipo || 'hora';
  if (t === 'mensal') rows.push([LINHA_EQUIP.mensal + (s.competencia ? ' — ' + mesLabel(s.competencia, true) : ''), '1 mês', money(s.valorMensal), num(s.valorMensal)]);
  else if (t === 'diaria') rows.push([LINHA_EQUIP.diaria, fmtN(s.diarias || 1) + (num(s.diarias || 1) === 1 ? ' diária' : ' diárias'), money(s.valorDiaria), num(s.valorDiaria) * num(s.diarias || 1)]);
  else rows.push([LINHA_EQUIP.hora, num(s.horas) ? fmtN(s.horas) + ' h' : 'por hora', money(s.valorHora), num(s.valorHora) * num(s.horas)]);
  if (num(s.mobilizacao)) rows.push(['Mobilização e desmobilização do equipamento', '1', money(s.mobilizacao), num(s.mobilizacao)]);
  if (num(s.pedagio)) rows.push(['Pedágios', '1', money(s.pedagio), num(s.pedagio)]);
  if (num(s.adicionais)) rows.push([s.descAdicionais ? s.descAdicionais : 'Serviços adicionais', '1', money(s.adicionais), num(s.adicionais)]);
  return rows;
}
const equipTxt = id => { const t = byId('trucks', id); return t ? [t.modelo, t.munck, t.placa ? 'placa ' + t.placa : ''].filter(Boolean).join(' · ') : ''; };
function itemsAndTotals(P, s, total, totalLabel, info) {
  const rows = chargeRows(s);
  pdfTable(P, [{ l: '#', w: 9 }, { l: 'Descrição', wrap: true, medium: true }, { l: 'Qtd.', w: 24, align: 'right' }, { l: 'Valor unit.', w: 30, align: 'right' }, { l: 'Total', w: 30, align: 'right', bold: true }],
    rows.map((r, i) => [String(i + 1).padStart(2, '0'), r[0], r[1], r[2], num(r[3]) ? money(r[3]) : '—']), { size: 9.2 });
  const sub = rows.reduce((a, r) => a + num(r[3]), 0), lines = [['Subtotal', money(sub)]];
  if (num(s.desconto)) lines.push(['Desconto', '- ' + money(s.desconto), true]);
  pdfTotals(P, lines, total, totalLabel, info);
}

async function pdfOrcamento(q) {
  const c = byId('clients', q.cliente) || {};
  const P = await pdfStart('ORÇAMENTO', 'Nº ' + quoteNo(q), [['Emissão', fmtDate(q.data)], ['Válido até', q.validade ? fmtDate(q.validade) : '']]);
  pdfCards(P, [
    { title: 'Cliente', rows: [['Nome', c.nome, true], ['CPF/CNPJ', c.documento], ['Contato', c.contato], ['Telefone', c.telefone], ['E-mail', c.email], ['Endereço', c.endereco]] },
    { title: 'Serviço', rows: [['Local', q.local || 'a definir', true], ['Data', q.dataPrevista ? `${fmtDate(q.dataPrevista)} (${WEEKDAYS[parseISO(q.dataPrevista).getDay()]})` : 'a combinar'], ['Equipamento', equipTxt(q.caminhao) || 'caminhão munck']] },
  ]);
  pdfBlock(P, 'Descrição do serviço', q.descricao, 9.4);
  itemsAndTotals(P, q, quoteTotal(q), 'Total do orçamento', [
    ['Validade da proposta', q.validade ? `até ${fmtDate(q.validade)}` : ''],
    ['Nota fiscal', q.nf === 'com' ? 'Inclusa no valor' : 'Não inclusa'],
    ['Forma de pagamento', DB.settings.pix ? 'Pix · chave ' + DB.settings.pix : ''],
  ]);
  pdfBlock(P, 'Condições comerciais', q.condicoes);
  pdfSignatures(P, [[c.nome || 'Cliente', 'Nome, assinatura e data'], [DB.settings.empresa, DB.settings.cnpj ? 'CNPJ ' + DB.settings.cnpj : '']],
    'Aceite do orçamento', 'De acordo com os serviços, valores e condições descritos neste orçamento.');
  return pdfFinish(P);
}

async function pdfServico(s) {
  const c = byId('clients', s.cliente) || {}, pago = s.situacao === 'pago';
  const P = await pdfStart(pago ? 'RECIBO' : 'COBRANÇA', s.nf === 'com' && s.nfNumero ? 'NF ' + s.nfNumero : '', [['Emissão', fmtDate(today())], [pago ? 'Pago em' : 'Vencimento', pago ? fmtDate(s.dataPagamento) : fmtDate(s.vencimento)]]);
  pdfCards(P, [
    { title: 'Cliente', rows: [['Nome', c.nome, true], ['CPF/CNPJ', c.documento], ['Telefone', c.telefone], ['Endereço', c.endereco]] },
    { title: 'Serviço', rows: [['Data', fmtDate(s.data) + (s.tipo === 'mensal' && s.competencia ? ` (ref. ${mesLabel(s.competencia, true)})` : ''), true], ['Local', s.local], ['Equipamento', equipTxt(s.caminhao)], ['Operador', nameOf('drivers', s.motorista)]] },
  ]);
  pdfBlock(P, 'Descrição', s.descricao, 9.2);
  itemsAndTotals(P, s, s.total, pago ? 'Total pago' : 'Total a pagar', [['Nota fiscal', s.nf === 'com' ? (s.nfNumero ? 'NF nº ' + s.nfNumero : 'Emitida') : ''], ['Forma de pagamento', pago ? s.formaPagamento : '']]);
  if (pago) {
    pdfStatus(P, true, `PAGO${s.dataPagamento ? ' EM ' + fmtDate(s.dataPagamento) : ''}`, s.formaPagamento ? 'Forma de pagamento: ' + s.formaPagamento : '');
    pdfBlock(P, 'Declaração', `Recebemos de ${c.nome || 'cliente'}${c.documento ? ', CPF/CNPJ ' + c.documento + ',' : ''} a importância de ${money(s.total)} (${extenso(s.total)}), referente ao serviço descrito acima, pelo que damos plena e geral quitação.`, 9.4);
    pdfSignatures(P, [[DB.settings.empresa, [DB.settings.cidade, fmtDate(today())].filter(Boolean).join(', ')]]);
  } else {
    const venc = s.vencimento && s.vencimento < today();
    pdfStatus(P, false, venc ? `EM ATRASO — venceu em ${fmtDate(s.vencimento)}` : `EM ABERTO${s.vencimento ? ' — vence em ' + fmtDate(s.vencimento) : ''}`);
    await pdfPix(P, s.total, 'S' + s.id, s.vencimento);
  }
  return pdfFinish(P);
}

/* Relatório gerencial do período (para o dono e para o contador). */
async function pdfRelatorio(r, titulo) {
  const s = stats(r), d0 = new Date();
  const P = await pdfStart('RELATÓRIO', titulo, [['Período', `${fmtDate(r.from)} a ${fmtDate(r.to)}`], ['Gerado em', fmtDate(today()) + ' ' + pad(d0.getHours()) + ':' + pad(d0.getMinutes())]]);
  const d = P.doc;
  // indicadores
  const k = [['Faturamento', money(s.fat), `${s.servicos} serviço(s)`], ['Custos totais', money(s.custos), ''], ['Lucro líquido', money(s.lucro), s.fat ? 'margem ' + pct(s.margem) : ''], ['Recebido', money(s.recebido), 'pendente ' + money(s.pendente)]];
  const kw = (PW - 9) / 4;
  pdfNeed(P, 26);
  k.forEach(([l, v, n], i) => {
    const x = PX0 + i * (kw + 3), hl = i === 2;
    d.setFillColor(...(hl ? (s.lucro < 0 ? [60, 60, 65] : P.brand) : SOFT)); d.roundedRect(x, P.y, kw, 22, 2, 2, 'F');
    F(P, 'semibold', 6.8, hl ? [255, 255, 255] : MUTED); d.text(l.toUpperCase(), x + 4, P.y + 6, { charSpace: 0.3 });
    F(P, 'bold', 12.5, hl ? [255, 255, 255] : INK); d.text(pdfTxt(v), x + 4, P.y + 13.5);
    if (n) { F(P, 'normal', 7.4, hl ? [255, 235, 235] : MUTED); d.text(pdfTxt(n), x + 4, P.y + 18.5); }
  });
  P.y += 31;
  // resultado por caminhão
  pdfHead(P, 'Resultado por caminhão', 36);
  const tr = DB.trucks.map(t => ({ t, ...stats(r, t.id) })).filter(x => x.t.ativo !== 'nao' || x.servicos || x.custos);
  const g = stats(r, ''); if (g.fat || g.custos) tr.push({ t: { placa: 'Frota geral', modelo: 'custos sem caminhão' }, ...g });
  pdfTable(P, [{ l: 'Caminhão', wrap: true, bold: true }, { l: 'Serviços', w: 18, align: 'right' }, { l: 'Faturamento', w: 28, align: 'right' }, { l: 'Diesel', w: 24, align: 'right' }, { l: 'Manut.', w: 24, align: 'right' }, { l: 'Outros', w: 24, align: 'right' }, { l: 'Lucro', w: 28, align: 'right', bold: true, color: rr => String(rr[6]).startsWith('-') ? [190, 30, 40] : [22, 128, 70] }],
    tr.map(x => [x.t.placa, String(x.servicos), money(x.fat), money(x.diesel), money(x.manut), money(x.desp + x.mot + x.imp), money(x.lucro)]),
    { size: 8.4, zebra: true, foot: ['Total', String(s.servicos), money(s.fat), money(s.diesel), money(s.manut), money(s.desp + s.mot + s.imp), money(s.lucro)] });
  // custos por categoria
  const cats = [['Diesel', s.diesel], ['Manutenção', s.manut], ['Motoristas', s.mot]];
  const ex = {}; DB.expenses.filter(x => inR(x.data, r)).forEach(x => ex[x.categoria || 'Outros'] = (ex[x.categoria || 'Outros'] || 0) + num(x.valor));
  Object.entries(ex).forEach(e => cats.push(e)); if (s.imp) cats.push(['Impostos (NF)', s.imp]);
  const cl = cats.filter(c => c[1] > 0).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...cl.map(c => c[1]));
  pdfHead(P, 'Para onde foi o dinheiro (custos do período)', 12 + cl.length * 6.5);
  cl.forEach(([l, v]) => {
    F(P, 'normal', 8.6, INK); d.text(pdfTxt(l), PX0, P.y);
    d.setFillColor(...SOFT); d.roundedRect(PX0 + 46, P.y - 3, 100, 3.8, 1, 1, 'F');
    d.setFillColor(...mix(P.brand, 255, 0.15)); d.roundedRect(PX0 + 46, P.y - 3, Math.max(1, 100 * v / mx), 3.8, 1, 1, 'F');
    F(P, 'medium', 8.6, INK); d.text(pdfTxt(money(v)), PX1, P.y, { align: 'right' });
    F(P, 'normal', 7.4, MUTED); d.text(s.custos ? pct(v / s.custos * 100) : '', PX1 - 24, P.y, { align: 'right' });
    P.y += 6.5;
  });
  P.y += 5;
  // melhores clientes
  const byC = {}; DB.services.filter(x => inR(x.data, r)).forEach(x => { const o = byC[x.cliente] = byC[x.cliente] || { n: 0, v: 0 }; o.n++; o.v += num(x.total); });
  const top = Object.entries(byC).sort((a, b) => b[1].v - a[1].v).slice(0, 8);
  if (top.length) {
    pdfHead(P, 'Principais clientes do período', 34);
    pdfTable(P, [{ l: 'Cliente', wrap: true, medium: true }, { l: 'Serviços', w: 22, align: 'right' }, { l: 'Faturado', w: 32, align: 'right', bold: true }, { l: '% do total', w: 26, align: 'right' }],
      top.map(([id, o]) => [nameOf('clients', id) || '—', String(o.n), money(o.v), s.fat ? pct(o.v / s.fat * 100) : '']), { size: 8.6 });
  }
  // a receber
  const deb = debtors();
  if (deb.length) {
    pdfHead(P, 'Contas a receber (todas as datas)', 34);
    pdfTable(P, [{ l: 'Cliente', wrap: true, medium: true }, { l: 'Serviços', w: 22, align: 'right' }, { l: 'Desde', w: 26, align: 'right' }, { l: 'Vencido', w: 30, align: 'right', color: rr => rr[4] !== '—' ? [190, 30, 40] : MUTED }, { l: 'Total', w: 30, align: 'right', bold: true }],
      deb.slice(0, 15).map(x => [nameOf('clients', x.cliente) || '—', String(x.list.length), fmtDate(x.oldest), x.vencido ? money(x.vencido) : '—', money(x.total)]),
      { size: 8.6, foot: ['Total a receber', '', '', money(sum(deb, 'vencido')), money(sum(deb, 'total'))] });
  }
  return pdfFinish(P);
}

/* Valor por extenso (para o recibo). */
function extenso(v) {
  const U = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const D = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  const ate999 = n => { if (n === 100) return 'cem'; const c = Math.floor(n / 100), r = n % 100, p = []; if (c) p.push(C[c]); if (r < 20) { if (r) p.push(U[r]); } else { p.push(D[Math.floor(r / 10)] + (r % 10 ? ' e ' + U[r % 10] : '')); } return p.join(' e '); };
  const inteiro = n => {
    if (n === 0) return 'zero';
    const g = [[1e9, 'bilhão', 'bilhões'], [1e6, 'milhão', 'milhões'], [1e3, 'mil', 'mil']], p = [];
    for (const [b, s1, sn] of g) { const q = Math.floor(n / b); if (q) { p.push(b === 1e3 && q === 1 ? 'mil' : ate999(q) + ' ' + (q === 1 ? s1 : sn)); n %= b; } }
    if (n) p.push((p.length && (n < 100 || n % 100 === 0) ? 'e ' : '') + ate999(n));
    return p.join(' ').replace(/ (?=e )/g, ' ');
  };
  const t = Math.round(num(v) * 100), r = Math.floor(t / 100), c = t % 100;
  const parts = [];
  if (r) parts.push(inteiro(r) + (r === 1 ? ' real' : (r % 1e6 === 0 ? ' de reais' : ' reais')));
  if (c) parts.push(ate999(c) + (c === 1 ? ' centavo' : ' centavos'));
  return parts.join(' e ') || 'zero reais';
}

const fileSlug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40);
async function savePDF(builder, rec, name, extra) {
  toast('Gerando PDF…');
  try { const buf = await builder(rec, extra); await download(name, buf, 'application/pdf'); }
  catch (e) { console.error(e); toast('Não foi possível gerar o PDF: ' + (e.message || e)); }
}
