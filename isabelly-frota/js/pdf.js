/* PDFs com a marca da empresa: orçamento e recibo/cobrança.
   Usa jsPDF (carregado só quando precisa). Carregado antes de app.js. */
'use strict';

const JSPDF_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
let jspdfPromise = null;
function loadJsPDF() {
  if (window.jspdf?.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
  if (!jspdfPromise) jspdfPromise = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = JSPDF_URL;
    sc.onload = () => window.jspdf?.jsPDF ? res(window.jspdf.jsPDF) : rej(new Error('gerador de PDF não carregou'));
    sc.onerror = () => { jspdfPromise = null; rej(new Error('sem internet para gerar o PDF')); };
    document.head.appendChild(sc);
  });
  return jspdfPromise;
}

const blobToDataURL = b => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
let DEFAULT_LOGO_DATA = null;
async function logoData() {
  if (DB.settings.logo) return DB.settings.logo;
  if (!DEFAULT_LOGO_DATA) DEFAULT_LOGO_DATA = await fetch('assets/logo.png').then(r => r.blob()).then(blobToDataURL);
  return DEFAULT_LOGO_DATA;
}
const BRAND = [200, 16, 26];
const pdfTxt = v => String(v ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x09\x0a\x0d\x20-\x7e -ÿ–—•€]/g, '');

/* Cabeçalho: logo, dados da empresa e selo do documento. */
async function pdfStart(titulo, linha1, linha2) {
  const JsPDF = await loadJsPDF();
  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  const S = DB.settings;
  let logo = null;
  try { logo = await logoData(); } catch (e) { }
  if (logo) {
    try {
      const pr = doc.getImageProperties(logo), k = Math.min(32 / pr.width, 30 / pr.height), w = pr.width * k, h = pr.height * k;
      doc.addImage(logo, /image\/jpe?g/.test(logo) ? 'JPEG' : 'PNG', 15 + (32 - w) / 2, 10 + (30 - h) / 2, w, h, 'logo', 'SLOW');
    } catch (e) { logo = null; }
  }
  const x0 = logo ? 52 : 15;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(25);
  const nome = doc.splitTextToSize(pdfTxt(S.empresa), 92);
  doc.text(nome, x0, 18);
  let y = 18 + nome.length * 5.6;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8); doc.setTextColor(95);
  [S.cnpj ? 'CNPJ ' + S.cnpj : '', S.endereco || S.cidade, [S.telefone ? 'WhatsApp ' + S.telefone : '', S.email].filter(Boolean).join('   ·   ')]
    .filter(Boolean).forEach(l => { doc.text(pdfTxt(l), x0, y, { maxWidth: 95 }); y += 4.4; });
  // selo do documento
  doc.setFillColor(...BRAND); doc.roundedRect(147, 11, 48, 26, 2.5, 2.5, 'F');
  doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(titulo.length > 10 ? 11.5 : 14);
  doc.text(pdfTxt(titulo), 171, 20.5, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  if (linha1) doc.text(pdfTxt(linha1), 171, 27, { align: 'center' });
  if (linha2) doc.text(pdfTxt(linha2), 171, 32, { align: 'center' });
  doc.setDrawColor(...BRAND); doc.setLineWidth(1.1); doc.line(15, 45, 195, 45);
  return { doc, y: 53 };
}
function pdfNeed(P, h) { if (P.y + h > 275) { P.doc.addPage(); P.y = 18; } }
function pdfSection(P, title) {
  pdfNeed(P, 14);
  const d = P.doc;
  d.setFont('helvetica', 'bold'); d.setFontSize(10); d.setTextColor(...BRAND);
  d.text(pdfTxt(title.toUpperCase()), 15, P.y);
  d.setDrawColor(225); d.setLineWidth(0.3); d.line(15, P.y + 1.8, 195, P.y + 1.8);
  P.y += 7;
}
/* Pares rótulo/valor em duas colunas (valores longos ocupam a linha inteira). */
function pdfKV(P, pairs) {
  const d = P.doc, items = pairs.filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '');
  let col = 0;
  items.forEach(([k, v]) => {
    const long = String(v).length > 42;
    if (long && col === 1) { col = 0; P.y += 5.6; }
    const x = col === 0 ? 15 : 107, w = long ? 150 : 62;
    d.setFontSize(9.5);
    const lines = d.splitTextToSize(pdfTxt(v), w);
    pdfNeed(P, lines.length * 4.6 + 2);
    d.setFont('helvetica', 'bold'); d.setTextColor(110); d.text(pdfTxt(k), x, P.y);
    d.setFont('helvetica', 'normal'); d.setTextColor(25); d.text(lines, x + 26, P.y);
    if (long || col === 1) { P.y += Math.max(1, lines.length) * 4.6 + 1.2; col = 0; }
    else col = 1;
  });
  if (col === 1) P.y += 5.8;
  P.y += 2;
}
/* Tabela de itens: [descrição, qtd, unitário, subtotal] */
function pdfItems(P, rows, total, totalLabel = 'TOTAL') {
  const d = P.doc, X = [15, 113, 140, 168], W = 180;
  pdfNeed(P, 20);
  d.setFillColor(...BRAND); d.rect(15, P.y - 4.6, W, 7, 'F');
  d.setFont('helvetica', 'bold'); d.setFontSize(9); d.setTextColor(255);
  d.text('Descrição', X[0] + 2, P.y); d.text('Qtd.', X[1] + 24, P.y, { align: 'right' }); d.text('Valor unit.', X[2] + 26, P.y, { align: 'right' }); d.text('Subtotal', 193, P.y, { align: 'right' });
  P.y += 7;
  d.setFont('helvetica', 'normal'); d.setTextColor(30);
  rows.forEach((r, i) => {
    const lines = d.splitTextToSize(pdfTxt(r[0]), 94), h = lines.length * 4.4 + 2.6;
    pdfNeed(P, h);
    if (i % 2 === 0) { d.setFillColor(246, 246, 246); d.rect(15, P.y - 4.6, W, h, 'F'); }
    d.setFontSize(9.5); d.text(lines, X[0] + 2, P.y);
    d.text(pdfTxt(r[1]), X[1] + 24, P.y, { align: 'right' }); d.text(pdfTxt(r[2]), X[2] + 26, P.y, { align: 'right' }); d.text(pdfTxt(r[3]), 193, P.y, { align: 'right' });
    P.y += h;
  });
  pdfNeed(P, 14);
  P.y += 1;
  d.setFillColor(25, 25, 25); d.roundedRect(115, P.y - 4, 80, 11, 1.5, 1.5, 'F');
  d.setTextColor(255); d.setFont('helvetica', 'bold'); d.setFontSize(10); d.text(pdfTxt(totalLabel), 119, P.y + 3.2);
  d.setFontSize(13.5); d.text(pdfTxt(money(total)), 192, P.y + 3.4, { align: 'right' });
  P.y += 15;
}
function pdfParagraph(P, text, size = 9.5) {
  if (!String(text || '').trim()) return;
  const d = P.doc; d.setFont('helvetica', 'normal'); d.setFontSize(size); d.setTextColor(40);
  String(text).split('\n').forEach(par => {
    const lines = d.splitTextToSize(pdfTxt(par), 180);
    lines.forEach(l => { pdfNeed(P, 5); d.text(l, 15, P.y); P.y += 4.6; });
  });
  P.y += 2;
}
function pdfSignatures(P, left, right) {
  pdfNeed(P, 30); P.y += 16;
  const d = P.doc; d.setDrawColor(120); d.setLineWidth(0.3);
  d.line(20, P.y, 95, P.y); d.line(115, P.y, 190, P.y);
  d.setFont('helvetica', 'normal'); d.setFontSize(8.8); d.setTextColor(80);
  d.text(pdfTxt(left), 57.5, P.y + 4.5, { align: 'center', maxWidth: 75 }); d.text(pdfTxt(right), 152.5, P.y + 4.5, { align: 'center', maxWidth: 75 });
  P.y += 10;
}
function pdfFinish(P) {
  const d = P.doc, S = DB.settings, n = d.internal.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    d.setPage(i);
    d.setDrawColor(...BRAND); d.setLineWidth(0.6); d.line(15, 284, 195, 284);
    d.setFont('helvetica', 'italic'); d.setFontSize(8.5); d.setTextColor(...BRAND);
    if (S.slogan) d.text(pdfTxt(S.slogan), 15, 289);
    d.setFont('helvetica', 'normal'); d.setTextColor(120);
    d.text(pdfTxt(`${S.telefone || ''}${n > 1 ? `   ·   página ${i}/${n}` : ''}`), 195, 289, { align: 'right' });
  }
  return d.output('arraybuffer');
}

/* Linhas de cobrança comuns a orçamento e serviço. */
function chargeRows(s) {
  const rows = [];
  const t = s.tipo || 'hora';
  if (t === 'mensal') rows.push([`Locação mensal de caminhão munck${s.competencia ? ' — ' + mesLabel(s.competencia, true) : ''}`, '1 mês', money(s.valorMensal), money(s.valorMensal)]);
  else if (t === 'diaria') rows.push(['Diária de caminhão munck com operador', fmtN(s.diarias || 1), money(s.valorDiaria), money(num(s.valorDiaria) * num(s.diarias || 1))]);
  else rows.push(['Hora de caminhão munck com operador', num(s.horas) ? fmtN(s.horas) + ' h' : 'por hora', money(s.valorHora), num(s.horas) ? money(num(s.valorHora) * num(s.horas)) : '—']);
  if (num(s.mobilizacao)) rows.push(['Mobilização / deslocamento', '', '', money(s.mobilizacao)]);
  if (num(s.pedagio)) rows.push(['Pedágio', '', '', money(s.pedagio)]);
  if (num(s.adicionais)) rows.push([s.descAdicionais ? 'Adicionais — ' + s.descAdicionais : 'Valores adicionais', '', '', money(s.adicionais)]);
  if (num(s.desconto)) rows.push(['Desconto', '', '', '- ' + money(s.desconto)]);
  return rows;
}
const equipTxt = id => { const t = byId('trucks', id); return t ? [t.modelo, t.munck, t.placa ? 'placa ' + t.placa : ''].filter(Boolean).join(' · ') : ''; };

async function pdfOrcamento(q) {
  const c = byId('clients', q.cliente) || {};
  const P = await pdfStart('ORÇAMENTO', 'Nº ' + quoteNo(q), 'Emitido em ' + fmtDate(q.data));
  pdfSection(P, 'Cliente');
  pdfKV(P, [['Cliente', c.nome], ['CPF/CNPJ', c.documento], ['Telefone', c.telefone], ['Contato', c.contato], ['Endereço', c.endereco]]);
  pdfSection(P, 'Serviço');
  pdfKV(P, [['Local', q.local], ['Data prevista', q.dataPrevista ? fmtDate(q.dataPrevista) + ' (' + WEEKDAYS[parseISO(q.dataPrevista).getDay()] + ')' : 'a combinar'], ['Equipamento', equipTxt(q.caminhao)], ['Descrição', q.descricao]]);
  pdfSection(P, 'Valores');
  pdfItems(P, chargeRows(q), quoteTotal(q), 'TOTAL DO ORÇAMENTO');
  pdfKV(P, [['Validade', q.validade ? 'até ' + fmtDate(q.validade) : ''], ['Nota fiscal', q.nf === 'com' ? 'Inclusa' : 'Não inclusa']]);
  if (q.condicoes) { pdfSection(P, 'Condições'); pdfParagraph(P, q.condicoes); }
  if (DB.settings.pix) pdfParagraph(P, 'Chave Pix: ' + DB.settings.pix);
  pdfSignatures(P, 'De acordo — ' + (c.nome || 'cliente'), DB.settings.empresa);
  return pdfFinish(P);
}

async function pdfServico(s) {
  const c = byId('clients', s.cliente) || {}, pago = s.situacao === 'pago';
  const P = await pdfStart(pago ? 'RECIBO' : 'COBRANÇA', s.nf === 'com' && s.nfNumero ? 'NF ' + s.nfNumero : 'Serviço de ' + fmtDate(s.data), 'Emitido em ' + fmtDate(today()));
  pdfSection(P, 'Cliente');
  pdfKV(P, [['Cliente', c.nome], ['CPF/CNPJ', c.documento], ['Telefone', c.telefone], ['Endereço', c.endereco]]);
  pdfSection(P, 'Serviço');
  pdfKV(P, [['Data', fmtDate(s.data)], ['Equipamento', equipTxt(s.caminhao)], ['Local', s.local], ['Operador', nameOf('drivers', s.motorista)], ['Descrição', s.descricao]]);
  pdfSection(P, 'Valores');
  pdfItems(P, chargeRows(s), s.total);
  const d = P.doc;
  pdfNeed(P, 14);
  d.setFillColor(...(pago ? [228, 245, 236] : [253, 232, 233])); d.roundedRect(15, P.y - 5, 180, 10, 1.5, 1.5, 'F');
  d.setFont('helvetica', 'bold'); d.setFontSize(10.5); d.setTextColor(...(pago ? [31, 138, 76] : BRAND));
  d.text(pdfTxt(pago ? `PAGO${s.dataPagamento ? ' em ' + fmtDate(s.dataPagamento) : ''}${s.formaPagamento ? ' — ' + s.formaPagamento : ''}` : `EM ABERTO${s.vencimento ? ' — vencimento ' + fmtDate(s.vencimento) : ''}`), 19, P.y + 1.3);
  P.y += 12;
  if (pago) pdfParagraph(P, `Recebemos de ${c.nome || 'cliente'} a importância de ${money(s.total)} referente ao serviço acima descrito, dando plena quitação.`, 10);
  else if (DB.settings.pix) pdfParagraph(P, 'Pagamento via Pix — chave: ' + DB.settings.pix, 10);
  pdfSignatures(P, DB.settings.cidade ? DB.settings.cidade + ', ' + fmtDate(today()) : fmtDate(today()), DB.settings.empresa);
  return pdfFinish(P);
}

const fileSlug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40);
async function savePDF(builder, rec, name) {
  toast('Gerando PDF…');
  try { const buf = await builder(rec); await download(name, buf, 'application/pdf'); }
  catch (e) { console.error(e); toast('Não foi possível gerar o PDF: ' + (e.message || e)); }
}
