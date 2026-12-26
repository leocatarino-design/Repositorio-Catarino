/* Isabelly Frota — controle de caminhões munck, serviços, custos e lucro.
   Tudo roda no navegador; os dados ficam salvos no aparelho (localStorage). */
'use strict';

/* ================= Utilidades ================= */
const KEY = 'isabelly-frota-v1';
const UIKEY = 'isabelly-frota-ui';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const strip = s => String(s ?? '').replace(/<[^>]+>/g, ' ');
const num = v => { if (v === '' || v == null) return 0; const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = v => BRL.format(num(v));
const fmtN = (v, d = 1) => num(v).toLocaleString('pt-BR', { maximumFractionDigits: d });
const pct = v => fmtN(v, 1) + '%';
const pad = n => String(n).padStart(2, '0');
const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => toISO(new Date());
const fmtDate = s => s ? s.split('-').reverse().join('/') : '';
const fmtDM = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '';
const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return toISO(d); };
const diffDays = (a, b) => Math.round((parseISO(a) - parseISO(b)) / 864e5);
const mondayOf = s => { const d = parseISO(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return toISO(d); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const sum = (arr, f) => arr.reduce((a, x) => a + num(typeof f === 'function' ? f(x) : x[f]), 0);
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MONTHS_FULL = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const compact = v => { const a = Math.abs(v); return a >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + 'mi' : a >= 1000 ? (v / 1000).toFixed(a >= 1e4 ? 0 : 1).replace('.', ',') + 'k' : String(Math.round(v)); };

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, 2200);
}

/* ================= Dados ================= */
const COLLS = ['trucks', 'drivers', 'clients', 'services', 'fuel', 'maint', 'expenses', 'dpay', 'quotes', 'agenda', 'contracts', 'recurring', 'docs'];
function blank() {
  const s = {
    settings: {
      empresa: 'Isabelly Transportes e Locações de Munck', telefone: '(21) 96439-5590', pix: '', cidade: 'Rio de Janeiro - RJ',
      impostoNF: 0, alertaDias: 15, alertaKm: 1000, valorHora: 0, valorDiaria: 0,
      cor: '#c8101a', pixTipo: '', pixNome: '', pixCidade: '',
      cnpj: '', endereco: '', email: '', slogan: 'Força, segurança e confiança em cada elevação!', logo: '', reciboEmail: 'auto',
      validadeOrcamento: 15, condicoesOrcamento: 'Pagamento: 50% na aprovação e 50% na conclusão do serviço, via Pix ou transferência.\nHora mínima de 4 horas. A hora é contada da saída à volta do equipamento.\nAcesso ao local, nivelamento do solo e autorizações por conta do contratante.'
    }
  };
  COLLS.forEach(c => s[c] = []);
  return s;
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      COLLS.forEach(c => { if (!Array.isArray(d[c])) d[c] = []; });
      d.settings = { ...blank().settings, ...(d.settings || {}) };
      return d;
    }
  } catch (e) { console.error(e); }
  return blank();
}
const IN_ARTIFACT = !!window.claude;
const DEFAULT_LOGO_SRC = window.DEFAULT_LOGO_SRC || 'assets/logo.png';   // a versão offline traz a logo embutida
let DB = IN_ARTIFACT ? blank() : load();
let CLOUD = null, LOADING = IN_ARTIFACT;

/* Nuvem: cada registro é um documento (ex.: services/<id>); config/settings guarda as configurações.
   save() compara o estado atual com o último sincronizado e grava só o que mudou. */
const stable = v => Array.isArray(v) ? '[' + v.map(stable).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}' : JSON.stringify(v ?? null);
const SYNCED = {}, QUEUED = {}, CHAIN = {};
let inflight = 0, pendingOps = 0, syncErr = '';
const waitQ = [];
const slot = () => inflight < 6 ? (inflight++, Promise.resolve()) : new Promise(r => waitQ.push(r));
const release = () => { const n = waitQ.shift(); if (n) n(); else inflight--; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function backupAgora() {
  DB.settings.ultimoBackup = today(); save();
  let anexos = {};
  if (!IN_ARTIFACT && ASSETS === ANEXOS_LOCAIS) { try { anexos = await anxParaBackup(DB); } catch (e) { toast('Atenção: não deu para incluir os anexos no backup'); } }
  const n = Object.keys(anexos).length;
  download(`backup-${fileSlug(DB.settings.empresa) || 'frota'}-${today()}.json`, JSON.stringify(n ? { ...DB, _anexos: anexos } : DB, null, 1), 'application/json');
  toast(`Backup baixado${n ? ` (com ${n} anexo${n > 1 ? 's' : ''})` : ''} — guarde em um pendrive ou no Google Drive`);
  render();
}
function setStatus() {
  const el = $('#syncStatus'); if (!el) return;
  if (!IN_ARTIFACT) {
    const ub = DB.settings.ultimoBackup, dias = ub ? diffDays(today(), ub) : null;
    el.innerHTML = `💻 Dados salvos neste computador.<br>${ub ? `Último backup: ${dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`}` : '<b style="color:#f5b041">Nenhum backup feito ainda</b>'}` +
      (isAdmin() ? `<button type="button" class="btn sm backup-btn" id="backupNow">💾 Fazer backup agora</button>` : '');
    return;
  }
  el.textContent = LOADING ? '⏳ Carregando dados…'
    : !CLOUD ? '⚠️ Sem conexão com a nuvem — os dados ficam só neste aparelho.'
    : syncErr ? '⚠️ ' + syncErr
    : pendingOps ? `☁️ Salvando… (${pendingOps})` : '☁️ Tudo salvo na nuvem';
}
async function writeDoc(k, data) {
  await slot();
  try {
    for (let i = 0; ; i++) {
      try { if (data === null) await CLOUD.doc(k).delete(); else await CLOUD.doc(k).set(data); syncErr = ''; return; }
      catch (e) {
        const c = e && e.code;
        if ((c === 'unavailable' || c === 'resource_exhausted') && i < 5) { await sleep(800 * 2 ** i + Math.random() * 400); continue; }
        delete SYNCED[k];
        syncErr = c === 'invalid_argument' ? 'Você não tem permissão para alterar os dados.' : c === 'quota_exceeded' ? 'Limite de armazenamento atingido.' : 'Erro ao salvar — confira sua internet.';
        toast(syncErr); return;
      }
    }
  } finally { release(); }
}
function queueWrite(k, data) {
  QUEUED[k] = data; pendingOps++; setStatus();
  CHAIN[k] = (CHAIN[k] || Promise.resolve()).then(() => writeDoc(k, data)).then(() => {
    if (QUEUED[k] === data) delete QUEUED[k];
    pendingOps--; setStatus();
  });
}
function save() {
  if (!CLOUD) {
    try { localStorage.setItem(KEY, JSON.stringify(DB)); }
    catch (e) { toast('Não foi possível salvar neste aparelho: ' + e.message); }
    return;
  }
  const seen = new Set();
  COLLS.forEach(c => DB[c].forEach(r => {
    const k = c + '/' + r.id; seen.add(k);
    const j = stable(r);
    if (SYNCED[k] !== j) { SYNCED[k] = j; queueWrite(k, JSON.parse(j)); }
  }));
  Object.keys(SYNCED).forEach(k => { if (k !== 'config/settings' && !seen.has(k)) { delete SYNCED[k]; queueWrite(k, null); } });
  const sj = stable(DB.settings);
  if (SYNCED['config/settings'] !== sj) { SYNCED['config/settings'] = sj; queueWrite('config/settings', JSON.parse(sj)); }
}
let renderT;
function softRender() {
  clearTimeout(renderT);
  renderT = setTimeout(() => { if ($('#modal').hidden && $('#ask').hidden) render(); else softRender(); }, 150);
}
function startCloud(db) {
  CLOUD = db;
  const firsts = new Set();
  const done = src => { firsts.add(src); if (firsts.size === COLLS.length + 1 && LOADING) { LOADING = false; clearTimeout(lt); setStatus(); render(); } };
  const lt = setTimeout(() => { if (LOADING) { LOADING = false; syncErr = 'A nuvem está demorando para responder. Confira a internet.'; setStatus(); render(); } }, 10000);
  const onErr = e => { syncErr = e.code === 'revoked' ? 'Acesso aos dados foi removido.' : 'Conexão com a nuvem interrompida. Recarregue a página.'; setStatus(); };
  COLLS.forEach(c => {
    db.collection(c).onSnapshot(snap => {
      const recs = new Map(snap.docs.map(d => [d.id, { ...d.data(), id: d.id }]));
      Object.keys(SYNCED).forEach(k => { if (k.startsWith(c + '/') && !(k.slice(c.length + 1) in QUEUED) && !recs.has(k.slice(c.length + 1))) delete SYNCED[k]; });
      recs.forEach((r, id) => { if (!((c + '/' + id) in QUEUED)) SYNCED[c + '/' + id] = stable(r); });
      Object.entries(QUEUED).forEach(([k, v]) => { if (k.startsWith(c + '/')) { const id = k.slice(c.length + 1); if (v === null) recs.delete(id); else recs.set(id, v); } });
      DB[c] = [...recs.values()];
      if (!snap.metadata.fromCache) done(c);
      softRender();
    }, onErr);
  });
  db.doc('config/settings').onSnapshot(snap => {
    if (!('config/settings' in QUEUED)) {
      if (snap.exists) { DB.settings = { ...blank().settings, ...snap.data() }; SYNCED['config/settings'] = stable(snap.data()); }
    }
    if (!snap.metadata.fromCache) done('settings');
    softRender();
  }, onErr);
}

/* Confirmação dentro da página (o confirm() do navegador não funciona em todo lugar). */
function ask(msg, okLabel = 'Confirmar', danger = true) {
  return new Promise(res => {
    const box = $('#ask');
    $('#askMsg').textContent = msg;
    const ok = $('#askOk'); ok.textContent = okLabel; ok.className = 'btn ' + (danger ? 'primary' : 'green');
    box.hidden = false;
    const finish = v => { box.hidden = true; ok.onclick = $('#askNo').onclick = null; res(v); };
    ok.onclick = () => finish(true); $('#askNo').onclick = () => finish(false);
  });
}
const byId = (c, id) => id ? DB[c].find(r => r.id === id) : undefined;
const nameOf = (c, id) => byId(c, id)?.nome || '';
const plateOf = id => byId('trucks', id)?.placa || '';
const plateHTML = (id, emptyTxt = 'Frota geral') => { const t = byId('trucks', id); return t ? `<span class="plate">${esc(t.placa)}</span>` : `<span class="muted">${emptyTxt}</span>`; };
const refLabel = (c, r) => c === 'trucks' ? r.placa + (r.modelo ? ' — ' + r.modelo : '') : r.nome;

/* ================= Período ================= */
let UI = { sel: 'month', from: '', to: '' };
try { UI = { ...UI, ...JSON.parse(localStorage.getItem(UIKEY) || '{}') }; } catch (e) { }
function saveUI() { try { localStorage.setItem(UIKEY, JSON.stringify(UI)); } catch (e) { } }

function range() {
  const t = today(), d = parseISO(t), y = d.getFullYear(), m = d.getMonth();
  switch (UI.sel) {
    case 'week': { const s = mondayOf(t); return { from: s, to: addDays(s, 6) }; }
    case 'lastweek': { const s = addDays(mondayOf(t), -7); return { from: s, to: addDays(s, 6) }; }
    case 'month': return { from: toISO(new Date(y, m, 1)), to: toISO(new Date(y, m + 1, 0)) };
    case 'lastmonth': return { from: toISO(new Date(y, m - 1, 1)), to: toISO(new Date(y, m, 0)) };
    case 'year': return { from: `${y}-01-01`, to: `${y}-12-31` };
    case 'custom': return { from: UI.from || '0000-01-01', to: UI.to || '9999-12-31' };
    default: return { from: '0000-01-01', to: '9999-12-31' };
  }
}
const inR = (s, r) => !!s && s >= r.from && s <= r.to;
function periodText() {
  const r = range();
  if (UI.sel === 'all') return 'todo o histórico';
  if (UI.sel === 'month' || UI.sel === 'lastmonth') { const d = parseISO(r.from); return MONTHS_FULL[d.getMonth()] + ' de ' + d.getFullYear(); }
  if (UI.sel === 'year') return 'ano de ' + r.from.slice(0, 4);
  return fmtDate(r.from) + ' a ' + fmtDate(r.to);
}

/* ================= Cálculos ================= */
function svcTotal(s) {
  const base = s.tipo === 'mensal' ? num(s.valorMensal) : s.tipo === 'diaria' ? num(s.valorDiaria) * num(s.diarias) : num(s.valorHora) * num(s.horas);
  return Math.max(0, base + num(s.pedagio) + num(s.adicionais) - num(s.desconto));
}
function svcCobranca(s) {
  if (s.tipo === 'mensal') return `Mensal ${s.competencia ? mesLabel(s.competencia) : ''} · ${money(s.valorMensal)}`;
  return s.tipo === 'diaria'
    ? `${fmtN(s.diarias)} diária(s) × ${money(s.valorDiaria)}`
    : `${fmtN(s.horas)} h × ${money(s.valorHora)}`;
}

/** Estatísticas de um período. truckId: undefined = frota inteira; '' = só lançamentos sem caminhão; id = um caminhão. */
function stats(r, truckId) {
  const f = x => inR(x.data, r) && (truckId === undefined || (x.caminhao || '') === truckId);
  const svcs = DB.services.filter(f);
  const o = { servicos: svcs.length, horas: 0, diarias: 0, fat: 0, nf: 0, snf: 0, recebido: 0, pendente: 0, diesel: 0, litros: 0, manut: 0, desp: 0, mot: 0, imp: 0 };
  svcs.forEach(s => {
    const t = num(s.total);
    o.fat += t;
    if (s.nf === 'com') o.nf += t; else o.snf += t;
    if (s.situacao === 'pago') o.recebido += t; else o.pendente += t;
    if (s.tipo === 'diaria') o.diarias += num(s.diarias); else o.horas += num(s.horas);
  });
  DB.fuel.filter(f).forEach(x => { o.diesel += num(x.total); o.litros += num(x.litros); });
  o.manut = sum(DB.maint.filter(f), 'valor');
  o.desp = sum(DB.expenses.filter(f), 'valor');
  o.mot = sum(DB.dpay.filter(f), 'valor');
  o.imp = o.nf * num(DB.settings.impostoNF) / 100;
  o.custos = o.diesel + o.manut + o.desp + o.mot + o.imp;
  o.lucro = o.fat - o.custos;
  o.margem = o.fat ? o.lucro / o.fat * 100 : 0;
  return o;
}

function kmAtual(tid) {
  let k = num(byId('trucks', tid)?.km);
  DB.fuel.forEach(x => { if (x.caminhao === tid) k = Math.max(k, num(x.km)); });
  DB.maint.forEach(x => { if (x.caminhao === tid) k = Math.max(k, num(x.km)); });
  return k;
}
function consumo(tid) {
  const fs = DB.fuel.filter(x => x.caminhao === tid && num(x.km) > 0).sort((a, b) => num(a.km) - num(b.km));
  if (fs.length < 2) return null;
  const km = num(fs[fs.length - 1].km) - num(fs[0].km);
  const l = sum(fs.slice(1), 'litros');
  return l > 0 && km > 0 ? km / l : null;
}

function dateStatus(dateStr, days) {
  if (!dateStr) return null;
  const dd = diffDays(dateStr, today());
  if (dd < 0) return { lvl: 'red', txt: `venceu em ${fmtDate(dateStr)}` };
  if (dd <= days) return { lvl: 'amber', txt: dd === 0 ? 'vence hoje' : `vence em ${dd} dia(s) — ${fmtDate(dateStr)}` };
  return { lvl: 'green', txt: fmtDate(dateStr) };
}

/** Agenda de manutenção: última manutenção de cada tipo por caminhão que tenha "próxima" definida. */
function maintSchedule() {
  const S = DB.settings, AD = num(S.alertaDias) || 15, AK = num(S.alertaKm) || 1000;
  const out = [];
  DB.maint.forEach(m => {
    if (!m.proxData && !num(m.proxKm)) return;
    const newer = DB.maint.some(o => o !== m && o.caminhao === m.caminhao && o.tipo === m.tipo &&
      (o.data > m.data || (o.data === m.data && (o.criado || 0) > (m.criado || 0))));
    if (newer) return;
    const km = kmAtual(m.caminhao);
    let lvl = 'green', why = [], score = 1e9;
    const up = l => { if (l === 'red' || (l === 'amber' && lvl === 'green')) lvl = l; };
    if (m.proxData) {
      const ds = dateStatus(m.proxData, AD); up(ds.lvl);
      why.push(ds.lvl === 'green' ? `previsto para ${fmtDate(m.proxData)}` : ds.txt);
      score = Math.min(score, diffDays(m.proxData, today()));
    }
    if (num(m.proxKm)) {
      const falta = num(m.proxKm) - km;
      if (falta <= 0) { up('red'); why.push(`passou ${fmtN(-falta, 0)} km do previsto (${fmtN(m.proxKm, 0)} km)`); }
      else { if (falta <= AK) up('amber'); why.push(`faltam ${fmtN(falta, 0)} km (aos ${fmtN(m.proxKm, 0)} km)`); }
      score = Math.min(score, falta / 100);
    }
    out.push({ m, lvl, why: why.join(' · '), score, km });
  });
  const ord = { red: 0, amber: 1, green: 2 };
  return out.sort((a, b) => ord[a.lvl] - ord[b.lvl] || a.score - b.score);
}

function alerts() {
  const out = [];
  if (!IN_ARTIFACT && isAdmin() && COLLS.some(c => DB[c].length)) {
    const ub = DB.settings.ultimoBackup, dias = ub ? diffDays(today(), ub) : null;
    if (dias === null || dias >= 7) out.push({ lvl: dias === null || dias >= 15 ? 'red' : 'amber', top: true, txt: '💾 Faça o backup dos dados', sub: dias === null ? 'Ainda não foi feito nenhum backup. Se o computador der problema, os dados se perdem.' : `O último foi há ${dias} dias. Clique em “Fazer backup agora”, no menu.`, go: 'config' });
  }
  if (isAdmin()) { const la = licAlerta(); if (la) out.push(la); }
  maintSchedule().forEach(x => {
    if (x.lvl !== 'green') out.push({ lvl: x.lvl, txt: `🔧 ${plateOf(x.m.caminhao)} — ${x.m.tipo}`, sub: x.why, go: 'manutencao' });
  });
  DB.trucks.filter(t => t.ativo !== 'nao').forEach(t => {
    [['vencSeguro', 'Seguro'], ['vencLicenciamento', 'Licenciamento / IPVA']].forEach(([k, l]) => {
      const ds = dateStatus(t[k], 30);
      if (ds && ds.lvl !== 'green') out.push({ lvl: ds.lvl, txt: `📄 ${t.placa} — ${l}`, sub: ds.txt, go: 'caminhoes' });
    });
  });
  DB.drivers.filter(d => d.ativo !== 'nao').forEach(d => {
    const ds = dateStatus(d.cnhValidade, 30);
    if (ds && ds.lvl !== 'green') out.push({ lvl: ds.lvl, txt: `🪪 CNH de ${d.nome}`, sub: ds.txt, go: 'motoristas' });
  });
  const venc = DB.services.filter(s => s.situacao !== 'pago' && s.vencimento && s.vencimento < today());
  if (venc.length) out.push({ lvl: 'red', txt: `💰 ${venc.length} cobrança(s) vencida(s)`, sub: `${money(sum(venc, 'total'))} em atraso`, go: 'receber' });
  out.push(...extraAlerts());
  const ord = { red: 0, amber: 1 };
  return out.sort((a, b) => !!b.top - !!a.top || ord[a.lvl] - ord[b.lvl]);
}

function debtors() {
  const m = new Map(), t = today();
  DB.services.filter(s => s.situacao !== 'pago').forEach(s => {
    if (!m.has(s.cliente)) m.set(s.cliente, { cliente: s.cliente, total: 0, vencido: 0, list: [], oldest: s.data });
    const o = m.get(s.cliente);
    o.total += num(s.total); o.list.push(s);
    if (s.data < o.oldest) o.oldest = s.data;
    if (s.vencimento && s.vencimento < t) o.vencido += num(s.total);
  });
  return [...m.values()].sort((a, b) => b.total - a.total);
}

function driverSummary(r) {
  return DB.drivers.map(d => {
    const sv = DB.services.filter(s => s.motorista === d.id && inR(s.data, r));
    const dias = new Set(sv.map(s => s.data)).size;
    const fat = sum(sv, 'total');
    const pago = sum(DB.dpay.filter(p => p.motorista === d.id && inR(p.data, r)), 'valor');
    const v = num(d.valorPagamento);
    let devido = null;
    if (d.tipoPagamento === 'diaria') devido = dias * v;
    else if (d.tipoPagamento === 'comissao') devido = fat * v / 100;
    const saldo = devido === null ? null : Math.round((devido - pago) * 100) / 100;
    return { d, servicos: sv.length, dias, fat, pago, devido, saldo: Math.abs(saldo) < 0.05 && saldo !== null ? 0 : saldo };
  });
}

/* ================= WhatsApp / recibo ================= */
function waLink(phone, text) {
  let dg = String(phone || '').replace(/\D/g, '');
  if (dg && dg.length <= 11) dg = '55' + dg;
  return `https://wa.me/${dg}?text=${encodeURIComponent(text)}`;
}
function cobrancaMsg(d) {
  const c = byId('clients', d.cliente) || { nome: 'cliente' }, S = DB.settings;
  const lines = d.list.slice().sort((a, b) => a.data.localeCompare(b.data))
    .map(s => `• ${fmtDate(s.data)}${s.local ? ' – ' + s.local : ''}: ${money(s.total)}${s.nf === 'com' && s.nfNumero ? ' (NF ' + s.nfNumero + ')' : ''}`);
  return `Olá, ${c.nome}! Aqui é da ${S.empresa}.\n\nSegue o resumo dos serviços de munck em aberto:\n${lines.join('\n')}\n\n*Total: ${money(d.total)}*` +
    (S.pix ? `\n\nChave Pix: ${S.pix}\nPix copia e cola (já com o valor):\n${pixPayload(d.total, 'C' + String(d.cliente).slice(0, 20))}` : '') + `\n\nQualquer dúvida estamos à disposição. Obrigado!`;
}

function reciboTexto(s) {
  const c = byId('clients', s.cliente) || {}, S = DB.settings, t = byId('trucks', s.caminhao) || {}, pago = s.situacao === 'pago';
  return `*${pago ? 'RECIBO' : 'SERVIÇO / COBRANÇA'} — ${S.empresa}*\nCliente: ${c.nome || ''}\nData: ${fmtDate(s.data)}\nLocal: ${s.local || '—'}\nCaminhão: ${t.placa || ''}\n${svcCobranca(s)}` +
    (num(s.pedagio) ? `\nPedágio: ${money(s.pedagio)}` : '') + (num(s.adicionais) ? `\nAdicionais: ${money(s.adicionais)}` : '') + (num(s.desconto) ? `\nDesconto: -${money(s.desconto)}` : '') +
    `\n*Total: ${money(s.total)}*\n${pago ? 'PAGO' + (s.dataPagamento ? ' em ' + fmtDate(s.dataPagamento) : '') : 'Pendente' + (s.vencimento ? ' — vencimento ' + fmtDate(s.vencimento) : '') + (S.pix ? '\n\nPix: ' + S.pix + '\nPix copia e cola:\n' + pixPayload(s.total, 'S' + s.id) : '')}`;
}
function recibo(s) {
  const c = byId('clients', s.cliente) || {}, pago = s.situacao === 'pago', txt = reciboTexto(s);
  showInfo(pago ? 'Recibo' : 'Cobrança', `<div class="send-box"><div><b>${esc(c.nome || '')}</b><br><span class="muted">${fmtDate(s.data)} · ${esc(s.local || '')}</span></div><div class="send-total">${money(s.total)}</div></div>
    <ol class="steps"><li><b>Baixe o ${pago ? 'recibo' : 'demonstrativo de cobrança'} em PDF</b> com a logo da empresa${!pago && DB.settings.pix ? ' e o QR Code Pix para o cliente pagar' : ''}.<br><button type="button" class="btn primary" id="recDl">⬇️ Baixar PDF</button></li>
    <li><b>Mande no WhatsApp do cliente</b> e anexe o PDF (📎 → Documento).<br><a class="btn wa" target="_blank" rel="noopener" href="${waLink(c.telefone, txt)}">Enviar no WhatsApp</a></li>
    ${mailOn() ? `<li><b>Ou mande por e-mail</b>, já com o PDF anexado${s.emailEnviado ? ` <span class="muted">(último envio ${fmtDate(s.emailEnviado)})</span>` : ''}.<br><span class="inline-mail"><input type="email" id="recMail" placeholder="e-mail do cliente" value="${esc(c.email || '')}"><button type="button" class="btn primary" id="recSend">📧 Enviar por e-mail</button></span></li>`
      : mailLocalOn() ? `<li><b>Ou mande por e-mail:</b> o PDF é salvo e o e-mail abre pronto (${esc(MAIL_APPS[DB.settings.emailApp || 'gmail'])}). É só clicar em 📎 Anexar, escolher o PDF e enviar.<br><span class="inline-mail"><input type="email" id="recMail" placeholder="e-mail do cliente" value="${esc(c.email || '')}"><button type="button" class="btn primary" id="recSend">📧 Abrir e-mail com o PDF</button></span></li>` : ''}</ol>
    <pre class="msg-prev">${esc(txt)}</pre>`);
  $('#recDl').onclick = () => savePDF(pdfServico, s, `${pago ? 'recibo' : 'cobranca'}-${fileSlug(c.nome || 'cliente')}-${s.data}.pdf`);
  $('#recSend')?.addEventListener('click', e => {
    const para = $('#recMail').value.trim();
    if (!validEmail(para)) { toast('Digite um e-mail válido'); $('#recMail').focus(); return; }
    if (!window.claude) abrirEmailLocal([s], para, byId('clients', s.cliente));
    else enviarComBotao(e.target, [s], para, byId('clients', s.cliente));
  });
}

/* ================= Cadastros (definição dos formulários) ================= */
const PAY = ['Pix', 'Dinheiro', 'Transferência', 'Boleto', 'Cartão', 'Cheque'];
const MAINT_TIPOS = ['Troca de óleo', 'Filtros', 'Pneus', 'Freios', 'Revisão geral', 'Hidráulico / munck', 'Cabo de aço / gancho', 'Elétrica', 'Suspensão', 'Embreagem / câmbio', 'Funilaria / pintura', 'Outros'];
const DESP_CATS = ['Seguro', 'IPVA / licenciamento', 'Financiamento / parcela', 'Multa', 'Pedágio (custo próprio)', 'Ajudante / sinaleiro', 'Alimentação', 'Lavagem', 'Rastreador', 'Contador / impostos', 'Telefone / internet', 'Aluguel / pátio', 'Outros'];
const DPAY_TIPOS = ['Diária', 'Salário', 'Comissão', 'Adiantamento / vale', 'Bônus', 'Hora extra', 'Outros'];

const ENT = {
  trucks: {
    one: 'caminhão', fields: [
      { k: 'placa', l: 'Placa', req: true, upper: true, ph: 'ABC1D23' },
      { k: 'modelo', l: 'Modelo / marca', ph: 'Ex.: VW 24.280' },
      { k: 'ano', l: 'Ano', t: 'number', step: 1 },
      { k: 'munck', l: 'Munck / capacidade', ph: 'Ex.: 45 t·m' },
      { k: 'km', l: 'KM atual (hodômetro)', t: 'number', step: 1, hint: 'Atualiza sozinho pelos abastecimentos e manutenções.' },
      { k: 'ativo', l: 'Situação', t: 'select', opts: [['sim', 'Ativo'], ['nao', 'Inativo / vendido']], def: 'sim' },
      { k: 'vencSeguro', l: 'Vencimento do seguro', t: 'date' },
      { k: 'vencLicenciamento', l: 'Vencimento licenciamento / IPVA', t: 'date' },
      { k: 'obs', l: 'Observações', t: 'textarea', full: true },
    ],
    validate: (o, rec) => DB.trucks.some(t => t.placa === o.placa && t.id !== rec?.id) ? 'Já existe um caminhão com essa placa' : null,
  },
  drivers: {
    one: 'motorista', fields: [
      { k: 'nome', l: 'Nome', req: true, full: true },
      { k: 'telefone', l: 'Telefone / WhatsApp', t: 'tel' },
      { k: 'cpf', l: 'CPF' },
      { k: 'cnh', l: 'Nº da CNH' },
      { k: 'cnhValidade', l: 'Validade da CNH', t: 'date' },
      { k: 'tipoPagamento', l: 'Forma de pagamento', t: 'select', opts: [['diaria', 'Por diária trabalhada'], ['comissao', 'Comissão (% do faturamento)'], ['fixo', 'Salário fixo mensal']], def: 'diaria' },
      { k: 'valorPagamento', l: 'Valor (R$ da diária, % ou salário)', t: 'money' },
      { k: 'caminhaoPadrao', l: 'Caminhão que costuma dirigir', t: 'ref', ref: 'trucks', empty: '— nenhum —' },
      { k: 'pix', l: 'Chave Pix' },
      { k: 'ativo', l: 'Situação', t: 'select', opts: [['sim', 'Ativo'], ['nao', 'Inativo']], def: 'sim' },
      { k: 'obs', l: 'Observações', t: 'textarea', full: true },
    ]
  },
  clients: {
    one: 'cliente', fields: [
      { k: 'nome', l: 'Nome / razão social', req: true, full: true },
      { k: 'documento', l: 'CPF / CNPJ' },
      { k: 'telefone', l: 'Telefone / WhatsApp', t: 'tel' },
      { k: 'contato', l: 'Pessoa de contato' },
      { k: 'email', l: 'E-mail', t: 'email' },
      { k: 'endereco', l: 'Endereço', full: true },
      { k: 'valorHoraPadrao', l: 'Valor da hora combinado (R$)', t: 'money', hint: 'Preenche sozinho nos serviços.' },
      { k: 'valorDiariaPadrao', l: 'Valor da diária combinado (R$)', t: 'money' },
      { k: 'obs', l: 'Observações', t: 'textarea', full: true },
    ]
  },
  services: {
    one: 'serviço', dated: true, fields: [
      { t: 'section', l: 'Atendimento' },
      { k: 'data', l: 'Data do serviço', t: 'date', req: true, def: () => today() },
      { k: 'cliente', l: 'Cliente', t: 'ref', ref: 'clients', req: true },
      { k: 'caminhao', l: 'Caminhão (placa)', t: 'ref', ref: 'trucks', req: true },
      { k: 'motorista', l: 'Motorista', t: 'ref', ref: 'drivers', empty: '— sem motorista —' },
      { k: 'local', l: 'Local do atendimento', full: true, ph: 'Endereço, bairro, cidade' },
      { k: 'descricao', l: 'Descrição do serviço', t: 'textarea', full: true, ph: 'Ex.: içamento de container, descarga de vigas…' },
      { t: 'section', l: 'Cobrança' },
      { k: 'tipo', l: 'Cobrar por', t: 'seg', opts: [['hora', 'Por hora'], ['diaria', 'Por diária'], ['mensal', 'Mensal (locação)']], def: 'hora', full: true },
      { k: 'valorHora', l: 'Valor da hora (R$)', t: 'money', show: d => (d.tipo || 'hora') === 'hora' },
      { k: 'horas', l: 'Horas trabalhadas', t: 'number', step: 0.5, show: d => (d.tipo || 'hora') === 'hora' },
      { k: 'valorMensal', l: 'Valor mensal (R$)', t: 'money', show: d => d.tipo === 'mensal' },
      { k: 'valorDiaria', l: 'Valor da diária (R$)', t: 'money', show: d => d.tipo === 'diaria' },
      { k: 'diarias', l: 'Quantidade de diárias', t: 'number', step: 0.5, def: 1, show: d => d.tipo === 'diaria' },
      { k: 'pedagio', l: 'Pedágio (R$)', t: 'money' },
      { k: 'adicionais', l: 'Valores adicionais (R$)', t: 'money' },
      { k: 'descAdicionais', l: 'O que são os adicionais', ph: 'Ex.: deslocamento, ajudante, hora parada' },
      { k: 'desconto', l: 'Desconto (R$)', t: 'money' },
      { t: 'total' },
      { t: 'section', l: 'Nota fiscal e pagamento' },
      { k: 'nf', l: 'Nota fiscal', t: 'seg', opts: [['sem', 'Sem nota'], ['com', 'Com nota']], def: 'sem' },
      { k: 'nfNumero', l: 'Nº da nota fiscal', show: d => d.nf === 'com' },
      { k: 'situacao', l: 'Situação', t: 'seg', opts: [['pendente', 'Pendente'], ['pago', 'Pago']], def: 'pendente' },
      { k: 'vencimento', l: 'Vencimento (combinado para pagar)', t: 'date', show: d => d.situacao !== 'pago' },
      { k: 'dataPagamento', l: 'Data do pagamento', t: 'date', show: d => d.situacao === 'pago' },
      { k: 'formaPagamento', l: 'Forma de pagamento', t: 'select', opts: PAY, empty: '—', money: true },
      { k: 'obs', l: 'Observações', t: 'textarea', full: true },
      { k: 'anexos', l: 'Arquivos (nota fiscal, fotos, ordem de serviço assinada)', t: 'anexos', full: true },
    ],
    compute: d => ({ total: svcTotal(d) }),
    afterSave(o) {
      const a = byId('agenda', o.agendaId); if (a) { a.status = 'concluido'; a.servicoId = o.id; }
      const q = byId('quotes', o.orcamentoId); if (q) { q.status = 'aprovado'; q.servicoId = o.id; }
    },
    onChange(k, d, set) {
      if (k === 'cliente') {
        const c = byId('clients', d.cliente);
        if (!num(d.valorHora)) set('valorHora', num(c?.valorHoraPadrao) || num(DB.settings.valorHora) || '');
        if (!num(d.valorDiaria)) set('valorDiaria', num(c?.valorDiariaPadrao) || num(DB.settings.valorDiaria) || '');
      }
      if (k === 'caminhao' && !d.motorista) {
        const dr = DB.drivers.find(x => x.caminhaoPadrao === d.caminhao && x.ativo !== 'nao');
        if (dr) set('motorista', dr.id);
      }
      if (k === 'situacao' && d.situacao === 'pago' && !d.dataPagamento) set('dataPagamento', today());
      if (k === 'data' && !d.vencimento) set('vencimento', '');
    },
  },
  fuel: {
    one: 'abastecimento', dated: true, fields: [
      { k: 'data', l: 'Data', t: 'date', req: true, def: () => today() },
      { k: 'caminhao', l: 'Caminhão (placa)', t: 'ref', ref: 'trucks', req: true },
      { k: 'litros', l: 'Litros', t: 'number', step: 0.01 },
      { k: 'precoLitro', l: 'Preço por litro (R$)', t: 'number', step: 0.001, money: true },
      { k: 'total', l: 'Valor total (R$)', t: 'money', req: true, hint: 'Calculado por litros × preço (pode editar).' },
      { k: 'km', l: 'KM no abastecimento', t: 'number', step: 1, hint: 'Usado para média de consumo e alerta de manutenção.' },
      { k: 'posto', l: 'Posto' },
      { k: 'formaPagamento', l: 'Forma de pagamento', t: 'select', opts: PAY, empty: '—', money: true },
      { k: 'obs', l: 'Observações', t: 'textarea', full: true },
      { k: 'anexos', l: 'Cupom / nota do posto, foto do painel (KM)', t: 'anexos', full: true },
    ],
    onChange(k, d, set) {
      if ((k === 'litros' || k === 'precoLitro') && num(d.litros) && num(d.precoLitro)) set('total', (num(d.litros) * num(d.precoLitro)).toFixed(2));
    },
  },
  maint: {
    one: 'manutenção', fem: true, dated: true, fields: [
      { k: 'data', l: 'Data', t: 'date', req: true, def: () => today() },
      { k: 'caminhao', l: 'Caminhão (placa)', t: 'ref', ref: 'trucks', req: true },
      { k: 'tipo', l: 'Tipo', t: 'select', opts: MAINT_TIPOS, def: 'Troca de óleo' },
      { k: 'oficina', l: 'Oficina / fornecedor' },
      { k: 'descricao', l: 'O que foi feito', t: 'textarea', full: true },
      { k: 'km', l: 'KM do caminhão', t: 'number', step: 1 },
      { k: 'valor', l: 'Valor (R$)', t: 'money', req: true },
      { t: 'section', l: 'Próxima manutenção (para o alerta)' },
      { k: 'proxData', l: 'Próxima em (data)', t: 'date' },
      { k: 'proxKm', l: 'Próxima em (KM)', t: 'number', step: 1, hint: 'Ex.: KM atual + 15.000' },
      { k: 'anexos', l: 'Nota / orçamento da oficina, fotos', t: 'anexos', full: true },
    ],
  },
  expenses: {
    one: 'despesa', fem: true, dated: true, fields: [
      { k: 'data', l: 'Data', t: 'date', req: true, def: () => today() },
      { k: 'caminhao', l: 'Caminhão', t: 'ref', ref: 'trucks', empty: 'Frota geral (não é de um caminhão)' },
      { k: 'categoria', l: 'Categoria', t: 'select', opts: DESP_CATS, def: 'Outros' },
      { k: 'valor', l: 'Valor (R$)', t: 'money', req: true },
      { k: 'descricao', l: 'Descrição', full: true },
      { k: 'formaPagamento', l: 'Forma de pagamento', t: 'select', opts: PAY, empty: '—', money: true },
      { k: 'anexos', l: 'Comprovante / boleto', t: 'anexos', full: true },
    ],
  },
  dpay: {
    one: 'pagamento de motorista', dated: true, fields: [
      { k: 'data', l: 'Data do pagamento', t: 'date', req: true, def: () => today() },
      { k: 'motorista', l: 'Motorista', t: 'ref', ref: 'drivers', req: true },
      { k: 'caminhao', l: 'Caminhão (para o lucro por veículo)', t: 'ref', ref: 'trucks', empty: 'Frota geral' },
      { k: 'tipo', l: 'Tipo', t: 'select', opts: DPAY_TIPOS, def: 'Diária' },
      { k: 'referencia', l: 'Referente a', ph: 'Ex.: semana 10 a 16/11' },
      { k: 'valor', l: 'Valor (R$)', t: 'money', req: true },
      { k: 'formaPagamento', l: 'Forma de pagamento', t: 'select', opts: PAY, empty: '—', money: true },
      { k: 'obs', l: 'Observações', t: 'textarea', full: true },
    ],
    onChange(k, d, set) {
      if (k === 'motorista' && !d.caminhao) { const dr = byId('drivers', d.motorista); if (dr?.caminhaoPadrao) set('caminhao', dr.caminhaoPadrao); }
    },
  },
};

Object.assign(ENT, extraEntities());

/* ================= Modal e formulários ================= */
function showModal(title) { $('#modalTitle').textContent = title; $('#modal').hidden = false; document.body.style.overflow = 'hidden'; }
function closeModal() { $('#modal').hidden = true; document.body.style.overflow = ''; }

function fieldHTML(f, d) {
  if (semValores() && !FORM_CUSTO && (f.t === 'money' || f.t === 'total' || f.money)) return '';
  if (f.t === 'section') return `<div class="form-section">${esc(f.l)}</div>`;
  if (f.t === 'total') return `<div class="total-box"><span>${esc(f.l || 'Total cobrado')}</span><b data-total>R$ 0,00</b></div>`;
  const v = d[f.k] ?? '', id = 'f_' + f.k, ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
  let inp, hint = f.hint || '';
  switch (f.t) {
    case 'textarea': inp = `<textarea name="${f.k}" id="${id}"${ph}>${esc(v)}</textarea>`; break;
    case 'select': inp = `<select name="${f.k}" id="${id}">${f.empty !== undefined ? `<option value="">${esc(f.empty)}</option>` : ''}${f.opts.map(o => {
      const [ov, ol] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(ov)}"${String(v) === String(ov) ? ' selected' : ''}>${esc(ol)}</option>`;
    }).join('')}</select>`; break;
    case 'ref': {
      const rows = DB[f.ref].filter(r => r.ativo !== 'nao' || r.id === v).sort((a, b) => refLabel(f.ref, a).localeCompare(refLabel(f.ref, b)));
      inp = `<select name="${f.k}" id="${id}"><option value="">${esc(f.req ? 'Selecione…' : (f.empty || '—'))}</option>${rows.map(r => `<option value="${r.id}"${r.id === v ? ' selected' : ''}>${esc(refLabel(f.ref, r))}</option>`).join('')}</select>`;
      if (!rows.length) hint = `Nenhum cadastrado ainda — cadastre em “${{ trucks: 'Caminhões', clients: 'Clientes', drivers: 'Motoristas' }[f.ref]}”.`;
      break;
    }
    case 'seg': inp = `<div class="seg" data-seg="${f.k}">${f.opts.map(([ov, ol]) => `<button type="button" data-v="${ov}" class="${v === ov ? 'on' : ''}">${esc(ol)}</button>`).join('')}</div>`; break;
    case 'anexos': inp = anexosFieldHTML(f, v); break;
    case 'money': inp = `<input type="number" inputmode="decimal" step="0.01" min="0" name="${f.k}" id="${id}" value="${esc(v)}" placeholder="0,00">`; break;
    case 'number': inp = `<input type="number" inputmode="decimal" step="${f.step || 'any'}" min="0" name="${f.k}" id="${id}" value="${esc(v)}"${ph}>`; break;
    default: inp = `<input type="${f.t || 'text'}" name="${f.k}" id="${id}" value="${esc(v)}"${ph}${f.upper ? ' style="text-transform:uppercase"' : ''}>`;
  }
  return `<div class="field${f.full ? ' full' : ''}${f.req ? ' req' : ''}" data-f="${f.k}"><label for="${id}">${esc(f.l)}</label>${inp}${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>`;
}

function countRefs(id) { let n = 0; COLLS.forEach(c => DB[c].forEach(x => { if (x.id !== id && Object.values(x).includes(id)) n++; })); return n; }

let FORM_CUSTO = false;   // formulário de gasto do veículo (diesel/manutenção): operador vê os valores
function openForm(c, rec, preset) {
  FORM_CUSTO = ['fuel', 'maint'].includes(c);
  const E = ENT[c], isNew = !rec, d = rec ? { ...rec } : {};
  if (isNew) {
    E.fields.forEach(f => { if (f.k && f.def !== undefined) d[f.k] = typeof f.def === 'function' ? f.def() : f.def; });
    Object.assign(d, preset || {});
  }
  const form = $('#modalForm');
  form.innerHTML = `<div class="form-grid">${E.fields.map(f => fieldHTML(f, d)).join('')}</div>
    <div class="form-actions">${!isNew && !semValores() ? '<button type="button" class="btn danger left" data-del>Excluir</button>' : ''}
    <button type="button" class="btn ghost" data-close>Cancelar</button><button type="submit" class="btn primary">Salvar</button></div>`;
  const read = () => {
    const o = { ...d };
    E.fields.forEach(f => {
      if (!f.k) return;
      if (f.t === 'seg') { const sg = form.querySelector(`[data-seg="${f.k}"]`); if (sg) o[f.k] = sg.querySelector('.on')?.dataset.v ?? ''; }
      else if (f.t === 'anexos') { try { o[f.k] = JSON.parse(form.elements[f.k]?.value || '[]'); } catch (e) { o[f.k] = []; } }
      else { const el = form.elements[f.k]; if (el) o[f.k] = el.value.trim(); }
    });
    return o;
  };
  const set = (k, v) => { const el = form.elements[k]; if (el) el.value = v; };
  const refresh = () => {
    const o = read();
    E.fields.forEach(f => { if (f.show) { const w = form.querySelector(`[data-f="${f.k}"]`); if (w) w.hidden = !f.show(o); } });
    const tb = form.querySelector('[data-total]');
    if (tb && E.compute) tb.textContent = money(E.compute(o).total);
  };
  form.oninput = e => { const k = e.target.name; if (k && E.onChange) E.onChange(k, read(), set); refresh(); };
  form.onclick = e => {
    const b = e.target.closest('[data-seg] button');
    if (b) {
      $$('button', b.parentNode).forEach(x => x.classList.toggle('on', x === b));
      if (E.onChange) E.onChange(b.parentNode.dataset.seg, read(), set);
      refresh();
    }
    if (e.target.closest('[data-anxrm]')) anexoRemove(form, e.target.closest('[data-anxrm]'));
    if (e.target.closest('[data-del]')) {
      const n = countRefs(rec.id);
      const msg = n ? `Este cadastro está ligado a ${n} lançamento(s). Se excluir, eles ficam sem essa informação. Dica: você pode marcar como “Inativo”. Excluir mesmo assim?` : 'Excluir este registro?';
      ask(msg, 'Excluir').then(ok => { if (ok) { DB[c] = DB[c].filter(r => r.id !== rec.id); save(); closeModal(); toast('Excluído'); render(); } });
    }
  };
  form.onchange = e => anexoUpload(form, e);
  let busy = false;
  form.onsubmit = async e => {
    e.preventDefault();
    if (busy) return;
    const o = read(); let ok = true;
    E.fields.forEach(f => {
      if (!f.req || !form.querySelector(`[data-f="${f.k}"]`)) return;
      const bad = !o[f.k] || (f.t === 'money' && !num(o[f.k]) && o[f.k] !== '0');
      form.querySelector(`[data-f="${f.k}"]`).classList.toggle('invalid', bad);
      if (bad) ok = false;
    });
    if (!ok) { toast('Preencha os campos obrigatórios (*)'); return; }
    E.fields.forEach(f => { if (f.upper && o[f.k]) o[f.k] = o[f.k].toUpperCase().replace(/\s+/g, ''); });
    if (E.compute) Object.assign(o, E.compute(o));
    const err = E.validate && E.validate(o, rec);
    if (err) { toast(err); return; }
    const warn = E.confirmMsg && E.confirmMsg(o, rec);
    if (warn) { busy = true; const go = await ask(warn, 'Salvar assim mesmo', false); busy = false; if (!go) return; }
    if (E.beforeSave) E.beforeSave(o, rec);
    if (isNew) { o.id = uid(); o.criado = Date.now(); DB[c].push(o); }
    else DB[c][DB[c].findIndex(r => r.id === rec.id)] = o;
    if (E.afterSave) E.afterSave(o, isNew);
    save(); closeModal(); toast('Salvo!'); render();
  };
  showModal((isNew ? (E.fem ? 'Nova ' : 'Novo ') : 'Editar ') + E.one);
  refresh();
  if (isNew) setTimeout(() => form.querySelector('input,select')?.focus(), 30);
}

function showInfo(title, html) {
  const form = $('#modalForm');
  form.oninput = null; form.onclick = null; form.onchange = null; form.onsubmit = e => e.preventDefault();
  form.innerHTML = html + `<div class="form-actions"><button type="button" class="btn ghost" data-close>Fechar</button></div>`;
  showModal(title);
}

/* ================= Tabelas ================= */
function tableHTML(rows, cols, actions) {
  cols = colsPerfil(cols);
  if (!rows.length) return `<div class="empty">Nenhum registro${UI.sel !== 'all' ? ' neste período' : ''}.</div>`;
  const hasFoot = cols.some(c => c.sum);
  return `<table><thead><tr>${cols.map(c => `<th class="${c.num ? 'num' : ''}">${c.l}</th>`).join('')}${actions ? '<th class="actions"></th>' : ''}</tr></thead>
  <tbody>${rows.map(r => `<tr data-id="${r.id || ''}">${cols.map(c => `<td class="${c.num ? 'num' : ''}${c.wrap ? ' wrap' : ''}">${c.v(r)}</td>`).join('')}${actions ? `<td class="actions">${actions(r)}</td>` : ''}</tr>`).join('')}</tbody>
  ${hasFoot ? `<tfoot><tr>${cols.map((c, i) => `<td class="${c.num ? 'num' : ''}">${c.sum ? c.fmt ? c.fmt(sum(rows, c.sum)) : money(sum(rows, c.sum)) : i === 0 ? `${rows.length} registro(s)` : ''}</td>`).join('')}${actions ? '<td></td>' : ''}</tr></tfoot>` : ''}</table>`;
}
const editBtn = r => `<button class="btn sm ghost" data-act="edit" data-id="${r.id}">Editar</button>`;
const optList = (c, label) => DB[c].slice().sort((a, b) => refLabel(c, a).localeCompare(refLabel(c, b))).map(r => `<option value="${r.id}">${esc(label ? label(r) : refLabel(c, r))}</option>`).join('');

let LASTQ = { c: '', q: '' };
function listView(c, cfg) {
  const E = ENT[c], view = $('#view');
  view.innerHTML = `${cfg.top || ''}<div class="toolbar"><input type="search" id="q" placeholder="Filtrar esta lista…">${cfg.filters || ''}<span class="grow"></span>${cfg.buttons || ''}${IMP[c] && isAdmin() ? '<button class="btn ghost" id="impBtn">📥 Importar Excel</button>' : ''}${soLeitura(c) ? '' : `<button class="btn primary" id="addBtn">+ ${cfg.addLabel || (E.fem ? 'Nova ' : 'Novo ') + E.one}</button>`}</div>
    <div class="card"><div class="table-wrap" id="tbl"></div></div>${cfg.bottom || ''}`;
  if (LASTQ.c === c) $('#q').value = LASTQ.q;
  const draw = () => {
    LASTQ = { c, q: $('#q').value };
    const q = $('#q').value.toLowerCase().trim(), r = range();
    let rows = DB[c].filter(x => !E.dated || inR(x.data, r));
    if (cfg.filter) rows = rows.filter(cfg.filter);
    if (q) rows = rows.filter(x => cfg.cols.map(col => strip(col.v(x))).join(' ').toLowerCase().includes(q));
    rows.sort(cfg.sort || ((a, b) => (b.data || '').localeCompare(a.data || '') || (b.criado || 0) - (a.criado || 0)));
    $('#tbl').innerHTML = tableHTML(rows, cfg.cols, r => (cfg.actions ? cfg.actions(r) : '') + (soLeitura(c) ? '' : editBtn(r)));
  };
  $('#q').oninput = draw;
  $$('.toolbar select', view).forEach(s => s.oninput = draw);
  $('#addBtn')?.addEventListener('click', () => openForm(c, null, cfg.preset ? cfg.preset() : null));
  $('#impBtn')?.addEventListener('click', () => openImport(c));
  $('#tbl').onclick = e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const rec = byId(c, b.dataset.id);
    if (b.dataset.act === 'edit') openForm(c, rec); else cfg.onAct && cfg.onAct(b.dataset.act, rec, b);
  };
  draw();
  if (cfg.after) cfg.after(view);
}

/* ================= Gráfico ================= */
function barChart(data) {
  if (!data.length || data.every(d => !d.fat && !d.custos)) return '<div class="empty" style="padding:60px 0">O gráfico aparece quando houver serviços e despesas lançados.</div>';
  const W = 760, H = 270, L = 58, R = 12, T = 14, B = 34, w = W - L - R, h = H - T - B;
  const hi = Math.max(1, ...data.map(d => Math.max(d.fat, d.custos, d.lucro)));
  const lo = Math.min(0, ...data.map(d => d.lucro));
  const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(v => v >= raw);
  const yMin = Math.floor(lo / step) * step, yMax = Math.ceil(hi / step) * step, nT = Math.round((yMax - yMin) / step);
  const y = v => T + (yMax - v) / (yMax - yMin) * h;
  const gw = w / data.length, bw = Math.min(26, gw * .32);
  let g = '';
  for (let i = 0; i <= nT; i++) {
    const v = yMin + step * i, yy = y(v);
    g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#eee"/><text x="${L - 6}" y="${yy + 4}" font-size="13" fill="#888" text-anchor="end">${compact(v)}</text>`;
  }
  g += `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="#bbb"/>`;
  const pts = [];
  data.forEach((d, i) => {
    const cx = L + gw * i + gw / 2;
    const bar = (v, x, col, lbl) => { const y0 = y(0), y1 = y(Math.max(0, v)); return `<rect x="${x}" y="${y1}" width="${bw}" height="${Math.max(0, y0 - y1)}" rx="3" style="fill:${col}"><title>${lbl}: ${money(v)}</title></rect>`; };
    g += bar(d.fat, cx - bw - 1, 'var(--red)', d.label + ' — Faturamento') + bar(d.custos, cx + 1, '#3a3a3a', d.label + ' — Custos');
    g += `<text x="${cx}" y="${H - 12}" font-size="13" fill="#555" text-anchor="middle">${esc(d.label)}</text>`;
    pts.push([cx, y(d.lucro), d]);
  });
  g += `<polyline points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="#1f8a4c" stroke-width="2.5"/>`;
  g += pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="#fff" stroke="#1f8a4c" stroke-width="2.5"><title>${p[2].label} — Lucro: ${money(p[2].lucro)}</title></circle>`).join('');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de faturamento, custos e lucro">${g}</svg>
  <div class="legend"><span><i style="background:var(--red)"></i>Faturamento</span><span><i style="background:#3a3a3a"></i>Custos</span><span><i style="background:#1f8a4c;height:4px;vertical-align:3px"></i>Lucro líquido</span></div></div>`;
}

function buckets(mode, from, to) {
  const out = [];
  if (mode === 'week') {
    for (let s = mondayOf(from); s <= to; s = addDays(s, 7)) { const e = addDays(s, 6); out.push({ from: s, to: e, label: `${fmtDM(s)}–${fmtDM(e)}` }); }
  } else {
    let d = parseISO(from); d = new Date(d.getFullYear(), d.getMonth(), 1);
    while (toISO(d) <= to) {
      const e = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      out.push({ from: toISO(d), to: toISO(e), label: `${MONTHS[d.getMonth()]}/${String(d.getFullYear()).slice(2)}` });
      d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    }
  }
  return out;
}
function lastMonths(n, tid) {
  const d = new Date(), from = toISO(new Date(d.getFullYear(), d.getMonth() - n + 1, 1));
  return buckets('month', from, today()).map(b => ({ ...stats(b, tid), label: b.label }));
}

function bars(items, color = 'var(--red)') {
  const max = Math.max(1, ...items.map(i => Math.abs(i.v)));
  return items.map(i => `<div class="bar-row"><span class="name">${i.name}</span><span class="track"><span class="fill" style="width:${Math.abs(i.v) / max * 100}%;background:${i.color || color}"></span></span><span class="v">${i.fmt ? i.fmt(i.v) : money(i.v)}</span></div>`).join('');
}

/* ================= Páginas ================= */
function kpi(lbl, val, note = '', cls = '') { return `<div class="kpi ${cls}"><div class="lbl">${lbl}</div><div class="val">${val}</div>${note ? `<div class="note">${note}</div>` : ''}</div>`; }

function truckResultTable(r) {
  const rows = DB.trucks.filter(t => t.ativo !== 'nao' || stats(r, t.id).servicos).map(t => ({ id: t.id, t, ...stats(r, t.id) }));
  const g = stats(r, '');
  if (g.custos || g.fat) rows.push({ id: '', t: null, ...g });
  if (!rows.length) return '<div class="empty">Cadastre seus caminhões para ver o resultado de cada um.</div>';
  const cols = [
    { l: 'Caminhão', v: x => x.t ? `<span class="plate">${esc(x.t.placa)}</span> <span class="muted">${esc(x.t.modelo || '')}</span>` : '<span class="muted">Frota geral (sem caminhão)</span>' },
    { l: 'Serviços', num: true, v: x => x.servicos, sum: 'servicos', fmt: v => v },
    { l: 'Faturamento', num: true, v: x => money(x.fat), sum: 'fat' },
    { l: 'Diesel', num: true, v: x => money(x.diesel), sum: 'diesel' },
    { l: 'Manutenção', num: true, v: x => money(x.manut), sum: 'manut' },
    { l: 'Despesas', num: true, v: x => money(x.desp), sum: 'desp' },
    { l: 'Motoristas', num: true, v: x => money(x.mot), sum: 'mot' },
  ];
  if (num(DB.settings.impostoNF)) cols.push({ l: 'Impostos NF', num: true, v: x => money(x.imp), sum: 'imp' });
  cols.push(
    { l: 'Gasto total', num: true, v: x => money(x.custos), sum: 'custos' },
    { l: 'Lucro líquido', num: true, v: x => `<b class="${x.lucro < 0 ? 'neg' : 'pos'}">${money(x.lucro)}</b>`, sum: 'lucro', fmt: v => `<span class="${v < 0 ? 'neg' : 'pos'}">${money(v)}</span>` },
    { l: 'Margem', num: true, v: x => x.fat ? pct(x.margem) : '—' },
  );
  return tableHTML(rows, cols);
}

function pgPainel() {
  if (!isAdmin()) return pgPainelPerfil();
  const r = range(), s = stats(r), deb = debtors(), totPend = sum(deb, 'total'), al = alerts();
  const venc = sum(deb, 'vencido');
  const kp = [
    kpi('Faturamento', money(s.fat), `${s.servicos} serviço(s) · ${fmtN(s.horas)} h · ${fmtN(s.diarias)} diária(s)`, 'red'),
    kpi('Recebido', money(s.recebido), `pendente no período: ${money(s.pendente)}`, 'green'),
    kpi('A receber (total)', money(totPend), venc ? `<span class="neg">${money(venc)} vencido</span>` : `${deb.length} cliente(s)`, 'amber'),
    kpi('Diesel', money(s.diesel), `${fmtN(s.litros, 0)} litros`, 'dark'),
    kpi('Manutenção', money(s.manut), '', 'dark'),
    kpi('Outras despesas', money(s.desp), '', 'dark'),
    kpi('Motoristas', money(s.mot), '', 'dark'),
  ];
  if (num(DB.settings.impostoNF)) kp.push(kpi('Impostos (NF)', money(s.imp), `${pct(num(DB.settings.impostoNF))} sobre ${money(s.nf)}`, 'dark'));
  kp.push(kpi('Lucro líquido', money(s.lucro), s.fat ? `margem ${pct(s.margem)}` : '', 'big' + (s.lucro < 0 ? ' neg' : '')));

  if (LOADING) { $('#view').innerHTML = '<div class="card"><div class="empty">⏳ Carregando os dados da nuvem…</div></div>'; return; }
  const noData = !DB.trucks.length && !DB.services.length;
  $('#view').innerHTML = `
  ${noData ? onboardingHTML() : ''}
  <div class="kpis">${kp.join('')}</div>
  <div class="grid two">
    <div class="card"><h3>Faturamento × custos <span class="sub">últimos 6 meses</span></h3>${barChart(lastMonths(6))}</div>
    <div class="card"><h3>Alertas <span class="sub">${al.length ? al.length + ' item(ns)' : ''}</span></h3>
      ${al.length ? `<ul class="alerts">${al.slice(0, 7).map(a => `<li><span class="dot ${a.lvl}"></span><span class="txt"><a href="#${a.go}" style="color:inherit;text-decoration:none"><b>${esc(a.txt)}</b></a><small>${esc(a.sub)}</small></span></li>`).join('')}</ul>${al.length > 7 ? `<p class="muted">+ ${al.length - 7} alerta(s)</p>` : ''}`
      : '<div class="empty">Tudo em dia ✅<br><small>Manutenções, documentos e cobranças sem pendências.</small></div>'}
    </div>
  </div>
  <div class="grid two">${painelAgendaHTML()}${painelPrevisaoHTML()}</div>
  <div class="card" style="margin-top:18px"><h3>Resultado por caminhão <span class="sub">${periodText()}</span></h3><div class="table-wrap">${truckResultTable(r)}</div></div>
  <div class="grid two">
    <div class="card"><h3>Quem está devendo <span class="sub"><a href="#receber">ver tudo</a></span></h3>
      ${deb.length ? deb.slice(0, 6).map(d => { const c = byId('clients', d.cliente) || {}; return `<div class="client-debt"><div class="who"><b>${esc(c.nome || '(cliente excluído)')}</b><small>${d.list.length} serviço(s) · desde ${fmtDate(d.oldest)}${d.vencido ? ` · <span class="neg">${money(d.vencido)} vencido</span>` : ''}</small></div><div class="amt">${money(d.total)}</div><a class="btn wa sm" target="_blank" rel="noopener" href="${waLink(c.telefone, cobrancaMsg(d))}">Cobrar</a></div>`; }).join('') : '<div class="empty">Nenhum cliente devendo 🎉</div>'}
    </div>
    <div class="card"><h3>Lucro por caminhão <span class="sub">${periodText()}</span></h3>
      ${DB.trucks.length ? bars(DB.trucks.filter(t => t.ativo !== 'nao').map(t => { const x = stats(r, t.id); return { name: `<span class="plate">${esc(t.placa)}</span>`, v: x.lucro, color: x.lucro < 0 ? '#3a3a3a' : '#1f8a4c' }; }).sort((a, b) => b.v - a.v)) : '<div class="empty">—</div>'}
      <h3 style="margin-top:18px">Com nota × sem nota</h3>
      ${bars([{ name: 'Com NF', v: s.nf, color: '#2747a8' }, { name: 'Sem NF', v: s.snf, color: '#888' }])}
    </div>
  </div>`;
  $('#demoBtn')?.addEventListener('click', loadDemo);
  if (noData) wireOnboarding();
  $('#view').onclick = e => { const g = e.target.closest('[data-ag]'); if (g) agendaAcoes(byId('agenda', g.dataset.ag)); };
}

function pgServicos() {
  listView('services', {
    filters: `<select id="fSit"><option value="">Todas situações</option><option value="pendente">Pendentes</option><option value="pago">Pagos</option></select>
      <select id="fNF"><option value="">Com e sem nota</option><option value="com">Com nota fiscal</option><option value="sem">Sem nota fiscal</option></select>
      <select id="fTruck"><option value="">Todos caminhões</option>${optList('trucks', t => t.placa)}</select>`,
    filter: s => (!$('#fSit').value || (s.situacao || 'pendente') === $('#fSit').value) && (!$('#fNF').value || s.nf === $('#fNF').value) && (!$('#fTruck').value || s.caminhao === $('#fTruck').value),
    cols: [
      { l: 'Data', v: s => fmtDate(s.data) },
      { l: 'Cliente', v: s => esc(nameOf('clients', s.cliente)) + (s.contratoId ? ' <span class="tag nf">contrato</span>' : '') },
      { l: 'Caminhão', v: s => plateHTML(s.caminhao, '—') },
      { l: 'Motorista', v: s => esc(nameOf('drivers', s.motorista)) },
      { l: 'Local', wrap: true, v: s => esc(s.local) },
      { l: 'Cobrança', v: s => svcCobranca(s) },
      { l: 'Pedágio + adic.', num: true, v: s => num(s.pedagio) + num(s.adicionais) ? money(num(s.pedagio) + num(s.adicionais)) : '—', sum: s => num(s.pedagio) + num(s.adicionais) },
      { l: 'Total', num: true, v: s => `<b>${money(s.total)}</b>`, sum: 'total' },
      { l: 'Situação', v: s => s.situacao === 'pago' ? '<span class="tag paid">Pago</span>' : (s.vencimento && s.vencimento < today() ? '<span class="tag pend">Vencido</span>' : '<span class="tag warn">Pendente</span>') },
      { l: 'NF', v: s => s.nf === 'com' ? `<span class="tag nf">NF ${esc(s.nfNumero || '')}</span>` : '<span class="tag snf">sem NF</span>' },
    ],
    actions: s => (s.situacao !== 'pago' ? `<button class="btn sm green" data-act="pay" data-id="${s.id}">Recebi</button>` : '') + `<button class="btn sm ghost" data-act="rec" data-id="${s.id}" title="Recibo / cobrança em PDF">📄</button>` + anexosCount(s),
    onAct: (a, s) => {
      if (a === 'rec') recibo(s);
      if (a === 'pay') marcarPago([s]);
    },
  });
}

function marcarPago(list) {
  const form = $('#modalForm');
  const tot = sum(list, 'total');
  showInfo('Registrar pagamento', `<p>${list.length} serviço(s) — <b>${money(tot)}</b></p>
    <div class="form-grid"><div class="field"><label>Data do pagamento</label><input type="date" id="pgData" value="${today()}"></div>
    <div class="field"><label>Forma de pagamento</label><select id="pgForma">${PAY.map(p => `<option>${p}</option>`).join('')}</select></div></div>
    ${mailAuto() ? (() => { const ems = [...new Set(list.map(x => (byId('clients', x.cliente) || {}).email).filter(validEmail))]; return ems.length ? `<p class="auto-status ok">📧 O recibo em PDF vai sozinho por e-mail para <b>${esc(ems.join(', '))}</b>.</p>` : '<p class="auto-status warn">📧 Cliente sem e-mail no cadastro — depois de confirmar você pode digitar o e-mail ou mandar no WhatsApp.</p>'; })() : ''}`);
  $('.form-actions', form).insertAdjacentHTML('beforeend', '<button type="button" class="btn green" id="pgOk">Confirmar pagamento</button>');
  $('#pgOk').onclick = () => {
    const dt = $('#pgData').value || today(), fm = $('#pgForma').value;
    list.forEach(s => { s.situacao = 'pago'; s.dataPagamento = dt; s.formaPagamento = fm; });
    save(); closeModal(); render(); aposPagamento(list);
  };
}

function pgReceber() {
  const deb = debtors(), tot = sum(deb, 'total'), venc = sum(deb, 'vencido');
  const pend = DB.services.filter(s => s.situacao !== 'pago').sort((a, b) => a.data.localeCompare(b.data));
  $('#view').innerHTML = `
  <div class="kpis">${kpi('Total a receber', money(tot), `${pend.length} serviço(s)`, 'amber')}${kpi('Vencido', money(venc), 'passou do vencimento', 'red')}${kpi('Clientes devendo', deb.length, '', 'dark')}</div>
  <p class="muted" style="margin-top:-6px">Mostra todas as pendências, de qualquer data.</p>
  <div class="card"><h3>Por cliente</h3>
  ${deb.length ? deb.map((d, i) => { const c = byId('clients', d.cliente) || {}; return `<div class="client-debt"><div class="who"><b>${esc(c.nome || '(cliente excluído)')}</b><small>${esc(c.telefone || 'sem telefone')} · ${d.list.length} serviço(s) desde ${fmtDate(d.oldest)}${d.vencido ? ` · <span class="neg">${money(d.vencido)} vencido</span>` : ''}</small></div>
    <div class="amt">${money(d.total)}</div>
    <a class="btn wa sm" target="_blank" rel="noopener" href="${waLink(c.telefone, cobrancaMsg(d))}">Cobrar no WhatsApp</a>
    <button class="btn sm green" data-payall="${i}">Recebi tudo</button></div>`; }).join('') : '<div class="empty">Nenhum cliente devendo 🎉</div>'}
  </div>
  <div class="card"><h3>Serviços pendentes</h3><div class="table-wrap">${tableHTML(pend, [
    { l: 'Data', v: s => fmtDate(s.data) },
    { l: 'Cliente', v: s => esc(nameOf('clients', s.cliente)) },
    { l: 'Caminhão', v: s => plateHTML(s.caminhao, '—') },
    { l: 'Local', wrap: true, v: s => esc(s.local) },
    { l: 'Vencimento', v: s => s.vencimento ? (s.vencimento < today() ? `<span class="tag pend">${fmtDate(s.vencimento)}</span>` : fmtDate(s.vencimento)) : '—' },
    { l: 'Dias em aberto', num: true, v: s => diffDays(today(), s.data) },
    { l: 'NF', v: s => s.nf === 'com' ? '<span class="tag nf">com NF</span>' : '<span class="tag snf">sem NF</span>' },
    { l: 'Total', num: true, v: s => `<b>${money(s.total)}</b>`, sum: 'total' },
  ], s => `<button class="btn sm green" data-pay="${s.id}">Recebi</button><button class="btn sm ghost" data-rec="${s.id}">🖨️</button>`)}</div></div>`;
  $('#view').onclick = e => {
    const t = e.target;
    if (t.dataset.payall !== undefined) marcarPago(deb[+t.dataset.payall].list);
    if (t.dataset.pay) marcarPago([byId('services', t.dataset.pay)]);
    if (t.dataset.rec) recibo(byId('services', t.dataset.rec));
  };
}

function truckExtrato(t) {
  const r = range(), s = stats(r, t.id), f = x => x.caminhao === t.id && inR(x.data, r);
  const lst = (title, rows, cols) => `<h3 style="margin-top:16px">${title}</h3><div class="table-wrap">${tableHTML(rows.sort((a, b) => b.data.localeCompare(a.data)), cols)}</div>`;
  showInfo(`Extrato ${t.placa} — ${periodText()}`, `
    <div class="kpis">${kpi('Faturou', money(s.fat), `${s.servicos} serviço(s)`, 'red')}${kpi('Gastou', money(s.custos), '', 'dark')}${kpi('Lucro', money(s.lucro), s.fat ? 'margem ' + pct(s.margem) : '', 'big' + (s.lucro < 0 ? ' neg' : ''))}</div>
    <p class="muted">KM atual: <b>${fmtN(kmAtual(t.id), 0)}</b>${consumo(t.id) ? ` · média ${fmtN(consumo(t.id), 2)} km/L` : ''}</p>
    ${lst('Serviços', DB.services.filter(f), [{ l: 'Data', v: x => fmtDate(x.data) }, { l: 'Cliente', v: x => esc(nameOf('clients', x.cliente)) }, { l: 'Total', num: true, v: x => money(x.total), sum: 'total' }, { l: '', v: x => x.situacao === 'pago' ? '<span class="tag paid">Pago</span>' : '<span class="tag warn">Pendente</span>' }])}
    ${lst('Diesel', DB.fuel.filter(f), [{ l: 'Data', v: x => fmtDate(x.data) }, { l: 'Litros', num: true, v: x => fmtN(x.litros), sum: 'litros', fmt: v => fmtN(v) }, { l: 'Total', num: true, v: x => money(x.total), sum: 'total' }])}
    ${lst('Manutenção', DB.maint.filter(f), [{ l: 'Data', v: x => fmtDate(x.data) }, { l: 'Tipo', v: x => esc(x.tipo) }, { l: 'Valor', num: true, v: x => money(x.valor), sum: 'valor' }])}
    ${lst('Despesas', DB.expenses.filter(f), [{ l: 'Data', v: x => fmtDate(x.data) }, { l: 'Categoria', v: x => esc(x.categoria) }, { l: 'Valor', num: true, v: x => money(x.valor), sum: 'valor' }])}
    ${lst('Motoristas', DB.dpay.filter(f), [{ l: 'Data', v: x => fmtDate(x.data) }, { l: 'Motorista', v: x => esc(nameOf('drivers', x.motorista)) }, { l: 'Valor', num: true, v: x => money(x.valor), sum: 'valor' }])}`);
}

function pgCaminhoes() {
  const r = range();
  listView('trucks', {
    sort: (a, b) => (a.ativo === 'nao') - (b.ativo === 'nao') || a.placa.localeCompare(b.placa),
    cols: [
      { l: 'Placa', v: t => `<span class="plate">${esc(t.placa)}</span>` },
      { l: 'Modelo', v: t => esc(t.modelo) + (t.ano ? ` <span class="muted">${esc(t.ano)}</span>` : '') },
      { l: 'Munck', v: t => esc(t.munck) },
      { l: 'KM atual', num: true, v: t => fmtN(kmAtual(t.id), 0) },
      { l: 'Média', num: true, v: t => consumo(t.id) ? fmtN(consumo(t.id), 2) + ' km/L' : '—' },
      { l: 'Serviços', num: true, v: t => stats(r, t.id).servicos },
      { l: 'Faturou', lucro: true, num: true, v: t => money(stats(r, t.id).fat), sum: t => stats(r, t.id).fat },
      { l: 'Gastou', lucro: true, num: true, v: t => money(stats(r, t.id).custos), sum: t => stats(r, t.id).custos },
      { l: 'Lucro', lucro: true, num: true, v: t => { const l = stats(r, t.id).lucro; return `<b class="${l < 0 ? 'neg' : 'pos'}">${money(l)}</b>`; }, sum: t => stats(r, t.id).lucro },
      { l: 'Documentos', v: t => [['vencSeguro', 'Seguro'], ['vencLicenciamento', 'Licenc.']].map(([k, l]) => { const ds = dateStatus(t[k], 30); return ds ? `<span class="tag ${ds.lvl === 'red' ? 'pend' : ds.lvl === 'amber' ? 'warn' : 'paid'}" title="${esc(ds.txt)}">${l} ${fmtDM(t[k])}</span>` : ''; }).join(' ') || '—' },
      { l: 'Situação', v: t => t.ativo === 'nao' ? '<span class="tag snf">Inativo</span>' : '<span class="tag paid">Ativo</span>' },
    ],
    actions: t => isAdmin() ? `<button class="btn sm" data-act="ext" data-id="${t.id}">Extrato</button>` : '',
    onAct: (a, t) => a === 'ext' && truckExtrato(t),
    top: isAdmin() ? `<p class="muted" style="margin-top:0">Valores de faturamento, gastos e lucro referentes a: <b>${periodText()}</b>.</p>` : '',
  });
}

function pgMotoristas() {
  const r = range(), sm = driverSummary(r);
  const tipoTxt = d => d.tipoPagamento === 'comissao' ? `${fmtN(d.valorPagamento)}% do faturamento` : d.tipoPagamento === 'fixo' ? `${money(d.valorPagamento)}/mês` : `${money(d.valorPagamento)}/diária`;
  listView('drivers', {
    sort: (a, b) => (a.ativo === 'nao') - (b.ativo === 'nao') || a.nome.localeCompare(b.nome),
    cols: [
      { l: 'Nome', v: d => `<b>${esc(d.nome)}</b>` },
      { l: 'Telefone', v: d => esc(d.telefone) },
      { l: 'CNH', v: d => { const ds = dateStatus(d.cnhValidade, 30); return ds ? `<span class="tag ${ds.lvl === 'red' ? 'pend' : ds.lvl === 'amber' ? 'warn' : 'paid'}">${fmtDate(d.cnhValidade)}</span>` : '—'; } },
      { l: 'Pagamento', v: d => tipoTxt(d) },
      { l: 'Caminhão', v: d => plateHTML(d.caminhaoPadrao, '—') },
      { l: 'Situação', v: d => d.ativo === 'nao' ? '<span class="tag snf">Inativo</span>' : '<span class="tag paid">Ativo</span>' },
    ],
    actions: d => d.telefone ? `<a class="btn sm wa" target="_blank" rel="noopener" href="${waLink(d.telefone, `Olá, ${d.nome}!`)}">WhatsApp</a>` : '',
    bottom: `<div class="card"><h3>Pagamentos dos motoristas <span class="sub">${periodText()}</span></h3><div class="table-wrap">${tableHTML(sm.filter(x => x.d.ativo !== 'nao' || x.servicos || x.pago), [
      { l: 'Motorista', v: x => `<b>${esc(x.d.nome)}</b>` },
      { l: 'Dias trabalhados', num: true, v: x => x.dias, sum: 'dias', fmt: v => v },
      { l: 'Serviços', num: true, v: x => x.servicos, sum: 'servicos', fmt: v => v },
      { l: 'Faturamento gerado', num: true, v: x => money(x.fat), sum: 'fat' },
      { l: 'A pagar (calculado)', num: true, v: x => x.devido === null ? `<span class="muted">${tipoTxt(x.d)}</span>` : money(x.devido), sum: x => x.devido || 0 },
      { l: 'Já pago', num: true, v: x => money(x.pago), sum: 'pago' },
      { l: 'Saldo', num: true, v: x => x.saldo === null ? '—' : `<b class="${x.saldo > 0.005 ? 'neg' : 'pos'}">${money(x.saldo)}</b>`, sum: x => x.saldo || 0 },
    ], x => `<button class="btn sm primary" data-paydrv="${x.d.id}" data-val="${x.saldo > 0 ? x.saldo.toFixed(2) : ''}">Pagar</button>`)}</div>
    <p class="muted" style="margin-bottom:0">“A pagar” = dias trabalhados × diária, ou % do faturamento, conforme o cadastro do motorista. Saldo positivo = falta pagar.</p></div>`,
    after: v => v.addEventListener('click', e => {
      const b = e.target.closest('[data-paydrv]'); if (!b) return;
      const d = byId('drivers', b.dataset.paydrv);
      openForm('dpay', null, { motorista: d.id, caminhao: d.caminhaoPadrao || '', valor: b.dataset.val, tipo: d.tipoPagamento === 'comissao' ? 'Comissão' : d.tipoPagamento === 'fixo' ? 'Salário' : 'Diária', referencia: periodText() });
    }),
  });
}

function pgClientes() {
  const info = id => { const sv = DB.services.filter(s => s.cliente === id); return { n: sv.length, fat: sum(sv, 'total'), aberto: sum(sv.filter(s => s.situacao !== 'pago'), 'total'), ultimo: sv.reduce((m, s) => s.data > m ? s.data : m, '') }; };
  listView('clients', {
    sort: (a, b) => a.nome.localeCompare(b.nome),
    cols: [
      { l: 'Cliente', v: c => `<b>${esc(c.nome)}</b>${c.contato ? `<br><small class="muted">${esc(c.contato)}</small>` : ''}` },
      { l: 'CPF / CNPJ', v: c => esc(c.documento) },
      { l: 'Telefone', v: c => esc(c.telefone) },
      { l: 'Serviços', num: true, v: c => info(c.id).n },
      { l: 'Último', v: c => fmtDate(info(c.id).ultimo) || '—' },
      { l: 'Total faturado', num: true, v: c => money(info(c.id).fat), sum: c => info(c.id).fat },
      { l: 'Em aberto', num: true, v: c => { const a = info(c.id).aberto; return a ? `<b class="neg">${money(a)}</b>` : '<span class="muted">—</span>'; }, sum: c => info(c.id).aberto },
    ],
    actions: c => `<button class="btn sm primary" data-act="svc" data-id="${c.id}">+ Serviço</button>`,
    onAct: (a, c) => a === 'svc' && openForm('services', null, { cliente: c.id, valorHora: c.valorHoraPadrao || DB.settings.valorHora || '', valorDiaria: c.valorDiariaPadrao || DB.settings.valorDiaria || '' }),
    top: '<p class="muted" style="margin-top:0">Totais de todo o histórico.</p>',
  });
}

function pgDiesel() {
  const r = range(), fs = DB.fuel.filter(x => inR(x.data, r)), l = sum(fs, 'litros'), t = sum(fs, 'total');
  listView('fuel', {
    top: !isAdmin() ? `<div class="kpis">${kpi('Gasto com diesel', money(t), periodText(), 'red')}${kpi('Litros', fmtN(l, 0) + ' L', `${fs.length} abastecimento(s)`, 'dark')}${kpi('Preço médio', l ? money(t / l) + '/L' : '—', '', 'dark')}</div>` : `<div class="kpis">${kpi('Gasto com diesel', money(t), periodText(), 'red')}${kpi('Litros', fmtN(l, 0) + ' L', `${fs.length} abastecimento(s)`, 'dark')}${kpi('Preço médio', l ? money(t / l) + '/L' : '—', '', 'dark')}${kpi('% do faturamento', stats(r).fat ? pct(t / stats(r).fat * 100) : '—', 'quanto do faturado vai pro diesel', 'amber')}</div>`,
    filters: `<select id="fTruck"><option value="">Todos caminhões</option>${optList('trucks', t => t.placa)}</select>`,
    filter: x => !$('#fTruck').value || x.caminhao === $('#fTruck').value,
    cols: [
      { l: 'Data', v: x => fmtDate(x.data) },
      { l: 'Caminhão', v: x => plateHTML(x.caminhao, '—') },
      { l: 'Litros', num: true, v: x => fmtN(x.litros, 2), sum: 'litros', fmt: v => fmtN(v, 2) },
      { l: 'R$/litro', num: true, v: x => num(x.precoLitro) ? money(x.precoLitro) : '—' },
      { l: 'Total', num: true, v: x => `<b>${money(x.total)}</b>`, sum: 'total' },
      { l: 'KM', num: true, v: x => num(x.km) ? fmtN(x.km, 0) : '—' },
      { l: 'Posto', v: x => esc(x.posto) + (x.anexos?.length ? ' ' + anexosCount(x) : '') },
      { l: 'Pagamento', v: x => esc(x.formaPagamento) },
    ],
    bottom: `<div class="card"><h3>Diesel por caminhão <span class="sub">${periodText()}</span></h3>${DB.trucks.length ? bars(DB.trucks.map(tk => { const s = stats(r, tk.id); const c = consumo(tk.id); return { name: `<span class="plate">${esc(tk.placa)}</span>`, v: s.diesel, fmt: v => `${money(v)}${c ? ` · ${fmtN(c, 2)} km/L` : ''}` }; }).sort((a, b) => b.v - a.v)) : '<div class="empty">—</div>'}</div>`,
  });
}

function pgManutencao() {
  const sch = maintSchedule();
  listView('maint', {
    top: `<div class="card"><h3>Quando fazer manutenção</h3>${sch.length ? `<div class="table-wrap">${tableHTML(sch.map(x => ({ ...x, id: x.m.id })), [
      { l: '', v: x => `<span class="tag ${x.lvl === 'red' ? 'pend' : x.lvl === 'amber' ? 'warn' : 'paid'}">${x.lvl === 'red' ? 'Atrasada' : x.lvl === 'amber' ? 'Em breve' : 'Em dia'}</span>` },
      { l: 'Caminhão', v: x => plateHTML(x.m.caminhao, '—') },
      { l: 'Manutenção', v: x => esc(x.m.tipo) },
      { l: 'Última', v: x => fmtDate(x.m.data) + (num(x.m.km) ? ` · ${fmtN(x.m.km, 0)} km` : '') },
      { l: 'KM atual', num: true, v: x => fmtN(x.km, 0) },
      { l: 'Situação', wrap: true, v: x => esc(x.why) },
    ], x => `<button class="btn sm primary" data-act="done" data-id="${x.m.id}">Registrar feita</button>`)}</div>`
        : '<div class="empty">Nenhuma manutenção programada. Ao lançar uma manutenção, preencha “Próxima em (data/KM)” para receber o alerta.</div>'}</div>`,
    filters: `<select id="fTruck"><option value="">Todos caminhões</option>${optList('trucks', t => t.placa)}</select>`,
    filter: x => !$('#fTruck').value || x.caminhao === $('#fTruck').value,
    cols: [
      { l: 'Data', v: x => fmtDate(x.data) },
      { l: 'Caminhão', v: x => plateHTML(x.caminhao, '—') },
      { l: 'Tipo', v: x => esc(x.tipo) },
      { l: 'O que foi feito', wrap: true, v: x => esc(x.descricao) },
      { l: 'Oficina', v: x => esc(x.oficina) },
      { l: 'KM', num: true, v: x => num(x.km) ? fmtN(x.km, 0) : '—' },
      { l: 'Valor', num: true, v: x => `<b>${money(x.valor)}</b>`, sum: 'valor' },
      { l: 'Próxima', v: x => [x.proxData ? fmtDate(x.proxData) : '', num(x.proxKm) ? fmtN(x.proxKm, 0) + ' km' : ''].filter(Boolean).join(' / ') || '—' },
    ],
    after: v => v.querySelector('.card').addEventListener('click', e => {
      const b = e.target.closest('[data-act="done"]'); if (!b) return; e.stopPropagation();
      const m = byId('maint', b.dataset.id);
      openForm('maint', null, { caminhao: m.caminhao, tipo: m.tipo, oficina: m.oficina, km: kmAtual(m.caminhao) || '' });
    }),
  });
}

function pgDespesas() {
  const r = range(), ex = DB.expenses.filter(x => inR(x.data, r));
  const cats = {}; ex.forEach(x => cats[x.categoria || 'Outros'] = (cats[x.categoria || 'Outros'] || 0) + num(x.valor));
  listView('expenses', {
    filters: `<select id="fTruck"><option value="">Todos</option><option value="__geral">Frota geral</option>${optList('trucks', t => t.placa)}</select>
      <select id="fCat"><option value="">Todas categorias</option>${DESP_CATS.map(c => `<option>${c}</option>`).join('')}</select>`,
    filter: x => { const ft = $('#fTruck').value; return (!ft || (ft === '__geral' ? !x.caminhao : x.caminhao === ft)) && (!$('#fCat').value || x.categoria === $('#fCat').value); },
    cols: [
      { l: 'Data', v: x => fmtDate(x.data) },
      { l: 'Caminhão', v: x => plateHTML(x.caminhao) },
      { l: 'Categoria', v: x => esc(x.categoria) },
      { l: 'Descrição', wrap: true, v: x => esc(x.descricao) + (x.recorrenteId ? ' <span class="tag nf">conta fixa</span>' : '') + (x.anexos?.length ? ' ' + anexosCount(x) : '') },
      { l: 'Pagamento', v: x => esc(x.formaPagamento) },
      { l: 'Valor', num: true, v: x => `<b>${money(x.valor)}</b>`, sum: 'valor' },
    ],
    bottom: `<div class="card"><h3>Despesas por categoria <span class="sub">${periodText()}</span></h3>${Object.keys(cats).length ? bars(Object.entries(cats).map(([name, v]) => ({ name: esc(name), v })).sort((a, b) => b.v - a.v)).replace(/class="name"/g, 'class="name" style="width:170px"') : '<div class="empty">Nenhuma despesa no período.</div>'}
      <p class="muted" style="margin-bottom:0">Diesel, manutenção e pagamento de motoristas têm telas próprias.</p></div>`,
  });
}

function pgPagMot() {
  listView('dpay', {
    filters: `<select id="fDrv"><option value="">Todos motoristas</option>${optList('drivers')}</select>`,
    filter: x => !$('#fDrv').value || x.motorista === $('#fDrv').value,
    cols: [
      { l: 'Data', v: x => fmtDate(x.data) },
      { l: 'Motorista', v: x => `<b>${esc(nameOf('drivers', x.motorista))}</b>` },
      { l: 'Caminhão', v: x => plateHTML(x.caminhao) },
      { l: 'Tipo', v: x => esc(x.tipo) },
      { l: 'Referente a', wrap: true, v: x => esc(x.referencia) },
      { l: 'Pagamento', v: x => esc(x.formaPagamento) },
      { l: 'Valor', num: true, v: x => `<b>${money(x.valor)}</b>`, sum: 'valor' },
    ],
    top: `<p class="muted" style="margin-top:0">Veja quanto falta pagar a cada motorista na tela <a href="#motoristas">Motoristas</a>.</p>`,
  });
}

let REP = { mode: 'week', truck: '' };
function pgRelatorios() {
  $('#view').innerHTML = `<div class="toolbar"><div class="seg" id="repMode"><button data-v="week" class="${REP.mode === 'week' ? 'on' : ''}">Semanal</button><button data-v="month" class="${REP.mode === 'month' ? 'on' : ''}">Mensal</button></div>
    <select id="repTruck"><option value="">Frota inteira</option>${optList('trucks', t => t.placa)}</select><span class="grow"></span>
    <button class="btn primary" id="repPdf">📄 Relatório em PDF</button><button class="btn ghost" id="repCsv">Planilha (CSV)</button></div>
    <div id="repBody"></div>`;
  $('#repTruck').value = REP.truck;
  const draw = () => {
    const r = range(), all = [].concat(...COLLS.filter(c => ENT[c]?.dated).map(c => DB[c].map(x => x.data))).filter(Boolean).sort();
    const from = r.from === '0000-01-01' ? (all[0] || today()) : r.from;
    const maxD = [today(), all[all.length - 1] || today()].sort()[1];
    const to = r.to > maxD ? maxD : r.to;
    const tid = REP.truck || undefined;
    const rows = buckets(REP.mode, from, to).map(b => { const rr = { from: b.from < from ? from : b.from, to: b.to > to ? to : b.to }; return { label: REP.mode === 'week' ? `${fmtDM(rr.from)}–${fmtDM(rr.to)}` : b.label, from: rr.from, to: rr.to, ...stats(rr, tid) }; });
    const imp = num(DB.settings.impostoNF);
    const cols = [
      { l: REP.mode === 'week' ? 'Semana' : 'Mês', v: x => `<b>${x.label}</b>` },
      { l: 'Serviços', num: true, v: x => x.servicos, sum: 'servicos', fmt: v => v },
      { l: 'Horas', num: true, v: x => fmtN(x.horas), sum: 'horas', fmt: v => fmtN(v) },
      { l: 'Diárias', num: true, v: x => fmtN(x.diarias), sum: 'diarias', fmt: v => fmtN(v) },
      { l: 'Faturamento', num: true, v: x => `<b>${money(x.fat)}</b>`, sum: 'fat' },
      { l: 'Com NF', num: true, v: x => money(x.nf), sum: 'nf' },
      { l: 'Sem NF', num: true, v: x => money(x.snf), sum: 'snf' },
      { l: 'Recebido', num: true, v: x => money(x.recebido), sum: 'recebido' },
      { l: 'Pendente', num: true, v: x => money(x.pendente), sum: 'pendente' },
      { l: 'Diesel', num: true, v: x => money(x.diesel), sum: 'diesel' },
      { l: 'Manutenção', num: true, v: x => money(x.manut), sum: 'manut' },
      { l: 'Despesas', num: true, v: x => money(x.desp), sum: 'desp' },
      { l: 'Motoristas', num: true, v: x => money(x.mot), sum: 'mot' },
      ...(imp ? [{ l: 'Impostos', num: true, v: x => money(x.imp), sum: 'imp' }] : []),
      { l: 'Lucro líquido', num: true, v: x => `<b class="${x.lucro < 0 ? 'neg' : 'pos'}">${money(x.lucro)}</b>`, sum: 'lucro', fmt: v => `<span class="${v < 0 ? 'neg' : 'pos'}">${money(v)}</span>` },
    ];
    const chartRows = rows.slice(-(REP.mode === 'week' ? 12 : 12));
    $('#repBody').innerHTML = `<div class="card"><h3>${REP.mode === 'week' ? 'Faturamento semanal' : 'Faturamento mensal'} — ${REP.truck ? plateOf(REP.truck) : 'frota inteira'} <span class="sub">${periodText()}${rows.length > chartRows.length ? ' · gráfico mostra os 12 últimos' : ''}</span></h3>${barChart(chartRows)}</div>
      <div class="card"><div class="table-wrap">${tableHTML(rows.slice().reverse(), cols)}</div></div>`;
    REP.rows = rows; REP.cols = cols;
  };
  $('#repMode').onclick = e => { const b = e.target.closest('button'); if (!b) return; REP.mode = b.dataset.v; $$('#repMode button').forEach(x => x.classList.toggle('on', x === b)); draw(); };
  $('#repTruck').oninput = e => { REP.truck = e.target.value; draw(); };
  $('#repPdf').onclick = () => {
    const r = range(), all = DB.services.map(x => x.data).sort();
    const rr = { from: r.from === '0000-01-01' ? (all[0] || today()) : r.from, to: r.to > today() ? today() : r.to };
    savePDF(pdfRelatorio, rr, `relatorio-${fileSlug(periodText())}-${today()}.pdf`, periodText());
  };
  $('#repCsv').onclick = () => {
    const keys = ['label', 'servicos', 'horas', 'diarias', 'fat', 'nf', 'snf', 'recebido', 'pendente', 'diesel', 'manut', 'desp', 'mot', 'imp', 'lucro'];
    const head = ['Período', 'Serviços', 'Horas', 'Diárias', 'Faturamento', 'Com NF', 'Sem NF', 'Recebido', 'Pendente', 'Diesel', 'Manutenção', 'Despesas', 'Motoristas', 'Impostos', 'Lucro líquido'];
    downloadCSV(`relatorio-${REP.mode === 'week' ? 'semanal' : 'mensal'}-${today()}.csv`, [head, ...REP.rows.map(x => keys.map(k => x[k]))]);
  };
  draw();
}

function csvCell(v) {
  if (typeof v === 'number') return String(Math.round(v * 100) / 100).replace('.', ',');
  const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
async function download(name, content, type) {
  if (IN_ARTIFACT) {
    const dl = await window.claude.use('downloads').catch(() => null);
    if (!dl) { toast('Download indisponível neste aparelho'); return; }
    try { await dl.save({ filename: name, data: new Blob([content], { type }) }); }
    catch (e) { if (e?.code !== 'declined') toast(e?.code === 'host_unavailable' ? 'Abra no navegador do computador para baixar' : 'Não foi possível baixar o arquivo'); }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function downloadCSV(name, rows) { download(name, '﻿' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'text/csv;charset=utf-8'); }

function exportServicosCSV() {
  const head = ['Data', 'Cliente', 'CPF/CNPJ', 'Placa', 'Motorista', 'Local', 'Descrição', 'Cobrança', 'Valor hora', 'Horas', 'Valor diária', 'Diárias', 'Pedágio', 'Adicionais', 'Desconto', 'Total', 'Nota fiscal', 'Nº NF', 'Situação', 'Vencimento', 'Data pagamento', 'Forma pagamento'];
  const rows = DB.services.slice().sort((a, b) => a.data.localeCompare(b.data)).map(s => {
    const c = byId('clients', s.cliente) || {};
    return [fmtDate(s.data), c.nome, c.documento, plateOf(s.caminhao), nameOf('drivers', s.motorista), s.local, s.descricao, s.tipo === 'diaria' ? 'Diária' : 'Hora',
      num(s.valorHora), num(s.horas), num(s.valorDiaria), num(s.diarias), num(s.pedagio), num(s.adicionais), num(s.desconto), num(s.total),
      s.nf === 'com' ? 'Com nota' : 'Sem nota', s.nfNumero, s.situacao === 'pago' ? 'Pago' : 'Pendente', fmtDate(s.vencimento), fmtDate(s.dataPagamento), s.formaPagamento];
  });
  downloadCSV(`servicos-${today()}.csv`, [head, ...rows]);
}

function pgConfig() {
  const S = DB.settings;
  const counts = COLLS.map(c => DB[c].length).reduce((a, b) => a + b, 0);
  $('#view').innerHTML = `
  <div class="card"><h3>Dados da empresa</h3>
    <form id="cfgForm"><div class="form-grid">
      <div class="field full"><label>Nome da empresa</label><input name="empresa" value="${esc(S.empresa)}"${typeof licEmpresaFixa === 'function' && licEmpresaFixa() ? ' readonly title="Nome registrado na licença do sistema"' : ''}></div>
      <div class="field"><label>Telefone / WhatsApp</label><input name="telefone" value="${esc(S.telefone)}"></div>
      <div class="field"><label>Cidade</label><input name="cidade" value="${esc(S.cidade)}"></div>
      <div class="field"><label>CNPJ / CPF</label><input name="cnpj" value="${esc(S.cnpj || '')}"></div>
      <div class="field"><label>E-mail</label><input name="email" type="email" value="${esc(S.email || '')}"></div>
      <div class="field full"><label>Endereço</label><input name="endereco" value="${esc(S.endereco || '')}"></div>
      <div class="field full"><label>Chave Pix (aparece na cobrança e no recibo)</label><input name="pix" value="${esc(S.pix)}"></div>
      <div class="field"><label>Tipo da chave Pix</label><select name="pixTipo">${[['', 'Descobrir sozinho'], ['cpf', 'CPF / CNPJ'], ['celular', 'Celular'], ['email', 'E-mail'], ['aleatoria', 'Chave aleatória']].map(([v, l]) => `<option value="${v}"${(S.pixTipo || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select><span class="hint">Usado no QR Code Pix da cobrança.</span></div>
      <div class="field"><label>Nome do titular do Pix (opcional)</label><input name="pixNome" value="${esc(S.pixNome || '')}" placeholder="${esc(S.empresa)}"></div>
      <div class="field full"><label>Frase da empresa (rodapé dos PDFs)</label><input name="slogan" value="${esc(S.slogan || '')}"></div>
      <div class="field"><label>Cor da marca</label><span class="color-pick"><input type="color" name="cor" value="${esc(S.cor || '#c8101a')}"><span class="hint">Usada no sistema e nos PDFs.</span></span></div>
      <div class="form-section">Logo (aparece no menu, nos orçamentos e recibos)</div>
      <div class="field full logo-field"><img src="${esc(S.logo || DEFAULT_LOGO_SRC)}" alt="Logo atual" id="logoPrev">
        <span><label class="btn ghost sm">Trocar logo<input type="file" id="logoFile" accept="image/png,image/jpeg,image/webp" hidden></label>
        ${S.logo ? '<button type="button" class="btn ghost sm" id="logoRm">Voltar para a logo padrão</button>' : ''}
        <span class="hint">PNG com fundo transparente fica melhor.</span></span></div>
      <div class="form-section">Orçamentos</div>
      <div class="field"><label>Validade padrão do orçamento (dias)</label><input type="number" name="validadeOrcamento" value="${esc(S.validadeOrcamento || 15)}"></div>
      <div class="field"><label>Próximo número de orçamento</label><input type="number" name="numeroOrcamentoInicial" value="${esc(nextQuoteNumber())}"><span class="hint">Use se já tinha uma numeração antes.</span></div>
      <div class="field full"><label>Condições padrão (saem no PDF do orçamento)</label><textarea name="condicoesOrcamento">${esc(S.condicoesOrcamento || '')}</textarea></div>
      <div class="form-section">Valores e cálculos</div>
      <div class="field"><label>Valor da hora padrão (R$)</label><input type="number" step="0.01" name="valorHora" value="${esc(S.valorHora || '')}"></div>
      <div class="field"><label>Valor da diária padrão (R$)</label><input type="number" step="0.01" name="valorDiaria" value="${esc(S.valorDiaria || '')}"></div>
      <div class="field"><label>Imposto sobre serviços com nota (%)</label><input type="number" step="0.01" name="impostoNF" value="${esc(S.impostoNF || '')}"><span class="hint">Ex.: 6 para Simples Nacional. Descontado do lucro só nos serviços com NF. Deixe 0 se não quiser calcular.</span></div>
      <div class="field"></div>
      <div class="form-section">Alertas</div>
      <div class="field"><label>Avisar manutenção com quantos dias de antecedência</label><input type="number" name="alertaDias" value="${esc(S.alertaDias)}"></div>
      <div class="field"><label>Avisar manutenção com quantos KM de antecedência</label><input type="number" name="alertaKm" value="${esc(S.alertaKm)}"></div>
    </div><div class="form-actions"><button class="btn primary">Salvar configurações</button></div></form>
  </div>
  ${mailStatusHTML()}
  ${acessoHTML()}
  ${licencaHTML()}
  <div class="card"><h3>Backup e planilhas</h3>
    <p class="muted" style="margin-top:0">${CLOUD ? `Os dados ficam salvos <b>na nuvem</b> (${counts} registros) e aparecem em qualquer aparelho que abrir este link. Mesmo assim, baixe um backup de vez em quando.` : `Os dados ficam salvos <b>neste aparelho/navegador</b> (${counts} registros). Faça backup com frequência e guarde no Google Drive ou WhatsApp. Para usar em outro aparelho, baixe o backup aqui e restaure lá.`}</p>
    <div class="toolbar" style="margin:0">
      <button class="btn primary" id="bkExport">⬇️ Baixar backup</button>
      <label class="btn ghost">⬆️ Restaurar backup<input type="file" id="bkImport" accept=".json,application/json" hidden></label>
      <button class="btn ghost" id="xlsAll">Exportar tudo para Excel</button>
      <button class="btn ghost" id="csvSvc">Exportar serviços (CSV)</button>
    </div>
    ${S.ultimoBackup ? `<p class="muted">Último backup: ${fmtDate(S.ultimoBackup)}</p>` : ''}
  </div>
  <details class="card advanced"><summary>Avançado <span class="sub">importar planilhas, dados de exemplo, apagar tudo</span></summary>
    <h3 style="margin-top:14px">Importar do Excel</h3>
    <p class="muted" style="margin-top:0">Traga clientes, caminhões, motoristas, serviços, abastecimentos, manutenções e despesas de uma planilha (.xlsx, .xls, .csv). O sistema reconhece as colunas pelo nome — você confere numa prévia antes de importar. Quem já existe (mesmo CPF/CNPJ, placa ou nome) é atualizado, não duplicado.</p>
    <div class="toolbar" style="margin:0">
      <select id="impTypeCfg">${IMP_ORDER.map(k => `<option value="${k}">${IMP[k].sheet}</option>`).join('')}</select>
      <button class="btn primary" id="impCfg">📥 Escolher planilha</button>
      <button class="btn ghost" id="impModelo">Baixar planilha modelo</button>
    </div>
    <p class="muted" style="margin-bottom:0">Dica: a planilha modelo tem uma aba para cada cadastro, com uma linha de exemplo. Pode colar seus dados nela e importar.</p>
    <h3 style="margin-top:18px">Outros</h3><div class="toolbar" style="margin:0">
    <button class="btn ghost" id="demoBtn">Carregar dados de exemplo</button>
    <button class="btn danger" id="wipe">Apagar todos os dados</button></div></details>`;
  $('#cfgForm').onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    for (const [k, v] of fd) S[k] = ['valorHora', 'valorDiaria', 'impostoNF', 'alertaDias', 'alertaKm', 'validadeOrcamento', 'numeroOrcamentoInicial'].includes(k) ? num(v) : String(v).trim();
    save(); toast('Configurações salvas'); render();
  };
  $('#logoFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { S.logo = await logoFromFile(f); save(); toast('Logo atualizada'); render(); } catch (err) { toast('Não foi possível ler a imagem'); }
  };
  wireMailConfig();
  wireAcesso();
  wireLicenca();
  $('#logoRm')?.addEventListener('click', () => { S.logo = ''; save(); render(); });
  $('#bkExport').onclick = backupAgora;
  $('#bkImport').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const d = JSON.parse(rd.result);
        if (!d || !Array.isArray(d.services) || !Array.isArray(d.trucks)) throw new Error('arquivo não parece um backup deste sistema');
        ask('Restaurar este backup? Os dados atuais serão substituídos pelos do arquivo.', 'Restaurar').then(async ok => {
          if (!ok) return;
          const anexos = d._anexos; delete d._anexos;
          COLLS.forEach(c => { if (!Array.isArray(d[c])) d[c] = []; });
          d.settings = { ...blank().settings, ...(d.settings || {}) };
          let n = 0;
          if (anexos && !IN_ARTIFACT) { try { n = await anxDoBackup(anexos); } catch (e) { toast('Os dados voltaram, mas não deu para restaurar os anexos'); } }
          DB = d; save(); toast(`Backup restaurado!${n ? ` (${n} anexo${n > 1 ? 's' : ''})` : ''}`); render();
        });
      } catch (err) { toast('Não foi possível restaurar: ' + err.message); }
    };
    rd.readAsText(f);
  };
  $('#csvSvc').onclick = exportServicosCSV;
  $('#xlsAll').onclick = () => exportExcel(false);
  $('#impModelo').onclick = () => exportExcel(true);
  $('#impCfg').onclick = () => openImport($('#impTypeCfg').value);
  $('#demoBtn').onclick = loadDemo;
  $('#wipe').onclick = () => {
    ask('Apagar TODOS os lançamentos e cadastros? Não dá para desfazer — baixe um backup antes.', 'Apagar tudo').then(ok => {
      if (!ok) return;
      const st = DB.settings; DB = blank(); DB.settings = { ...DB.settings, ...st }; delete DB.settings.demo; save(); toast('Dados apagados'); render();
    });
  };
}

/* ================= Dados de exemplo ================= */
/* Faixa enquanto os dados de exemplo estiverem carregados, para não misturar com os dados reais. */
function demoAviso() {
  const v = $('#view'); if (!v) return;
  const d = document.createElement('div');
  d.className = 'demo-aviso';
  d.innerHTML = `<span>🧪 <b>Dados de exemplo.</b> Clientes, serviços e valores aqui são inventados, só para conhecer o sistema.</span>${isAdmin() ? '<button type="button" class="btn sm primary" id="demoApaga">Apagar exemplos e começar a usar</button>' : ''}`;
  v.prepend(d);
  d.querySelector('#demoApaga')?.addEventListener('click', async () => {
    if (!(await ask('Apagar todos os dados de exemplo e começar com o sistema vazio? Os dados da empresa (nome, logo, Pix, senha) continuam.', 'Apagar exemplos'))) return;
    const st = DB.settings; DB = blank(); DB.settings = { ...DB.settings, ...st }; delete DB.settings.demo;
    save(); location.hash = '#painel'; toast('Pronto! Sistema vazio, pode começar.'); render();
  });
}

async function loadDemo() {
  const has = COLLS.some(c => DB[c].length);
  if (has && !(await ask('Isso vai SUBSTITUIR os dados atuais por dados de exemplo. Continuar?', 'Substituir'))) return;
  let seed = 20261201; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const D = blank(); D.settings = { ...DB.settings, impostoNF: DB.settings.impostoNF || 6 };
  const T0 = today(); let n = 0; const id = () => 'd' + (++n).toString(36) + uid();
  const add = (c, o) => { o.id = id(); o.criado = Date.now() + n; D[c].push(o); return o; };

  const trucks = [['RIO2A45', 'VW 24.280 Constellation', '2019', 'Munck 45 t·m', 0.47], ['KXP7J12', 'Mercedes Atego 2430', '2021', 'Munck 30 t·m', 0.42], ['LUM3C08', 'Volvo VM 270', '2017', 'Munck 60 t·m', 0.33]]
    .map(([placa, modelo, ano, munck, p]) => add('trucks', { placa, modelo, ano, munck, km: 0, ativo: 'sim', vencSeguro: addDays(T0, 140), vencLicenciamento: addDays(T0, 200), p }));
  trucks[0].vencLicenciamento = addDays(T0, 18); trucks[2].vencSeguro = addDays(T0, -2);
  const drv = [['Carlos Souza', 'diaria', 260, 0], ['Marcos Lima', 'diaria', 240, 1], ['Anderson Silva', 'comissao', 12, 2]]
    .map(([nome, tipoPagamento, valorPagamento, t]) => add('drivers', { nome, telefone: '(21) 9' + Math.floor(rnd() * 9e7 + 1e7), cnhValidade: addDays(T0, 400), tipoPagamento, valorPagamento, caminhaoPadrao: trucks[t].id, ativo: 'sim', pix: '' }));
  drv[1].cnhValidade = addDays(T0, 22);
  const cli = [['Construtora Alfa Ltda', '12.345.678/0001-90', 290, 2100], ['Galpão Logística Beta', '98.765.432/0001-10', 270, 1900], ['Metalúrgica Duque', '45.111.222/0001-33', 300, 2200], ['João Pereira', '123.456.789-00', 280, 0], ['Condomínio Vista Mar', '33.444.555/0001-66', 0, 1800]]
    .map(([nome, documento, h, dd]) => add('clients', { nome, documento, telefone: '(21) 9' + Math.floor(rnd() * 9e7 + 1e7), valorHoraPadrao: h, valorDiariaPadrao: dd }));
  const locais = ['Duque de Caxias - RJ', 'Barra da Tijuca - Rio', 'Niterói - RJ', 'Nova Iguaçu - RJ', 'Porto do Rio - Caju', 'São Gonçalo - RJ', 'Recreio - Rio', 'Itaguaí - RJ', 'Centro - Rio'];
  const descs = ['Içamento de container', 'Descarga de vigas metálicas', 'Remoção de máquina', 'Colocação de caixa d’água', 'Transporte de gerador', 'Montagem de estrutura'];
  const start = addDays(T0, -150);
  const km = trucks.map((t, i) => [182000, 96000, 241000][i]);
  for (let d = start; d <= T0; d = addDays(d, 1)) {
    const wd = parseISO(d).getDay(); if (wd === 0) continue;
    trucks.forEach((t, i) => {
      if (rnd() < t.p * (wd === 6 ? .5 : 1)) {
        const c = pick(cli); const diaria = rnd() < .25 && num(c.valorDiariaPadrao);
        const s = {
          data: d, cliente: c.id, caminhao: t.id, motorista: drv[i].id, local: pick(locais), descricao: pick(descs),
          tipo: diaria ? 'diaria' : 'hora', valorHora: c.valorHoraPadrao || 280, horas: diaria ? '' : 3 + Math.floor(rnd() * 11) / 2,
          valorDiaria: c.valorDiariaPadrao || 2000, diarias: diaria ? 1 : '', pedagio: rnd() < .3 ? (15.8 * (1 + Math.floor(rnd() * 3))).toFixed(2) : '',
          adicionais: rnd() < .12 ? 150 : '', descAdicionais: '', desconto: '', nf: rnd() < .45 ? 'com' : 'sem', vencimento: addDays(d, 15),
        };
        if (s.adicionais) s.descAdicionais = 'Deslocamento';
        if (s.nf === 'com') s.nfNumero = String(1000 + n);
        const age = diffDays(T0, d);
        s.situacao = rnd() < (age > 30 ? .985 : age > 12 ? .65 : .3) ? 'pago' : 'pendente';
        if (s.situacao === 'pago') { s.dataPagamento = addDays(d, Math.min(age, Math.floor(rnd() * 15))); s.formaPagamento = pick(['Pix', 'Pix', 'Transferência', 'Boleto', 'Dinheiro']); }
        s.total = svcTotal(s);
        add('services', s);
        km[i] += 40 + Math.floor(rnd() * 90);
      }
      if (rnd() < .085) { const l = 110 + Math.floor(rnd() * 110), p = +(6.09 + rnd() * .3).toFixed(3); add('fuel', { data: d, caminhao: t.id, litros: l, precoLitro: p, total: +(l * p).toFixed(2), km: km[i], posto: pick(['Posto Ipiranga Av. Brasil', 'Posto Shell Linha Vermelha', 'Posto BR Rio-Santos']), formaPagamento: 'Cartão' }); }
    });
    if (d.slice(8) === '05') {
      trucks.forEach(t => {
        add('expenses', { data: d, caminhao: t.id, categoria: 'Seguro', valor: 780, descricao: 'Parcela do seguro', formaPagamento: 'Boleto' });
        add('expenses', { data: d, caminhao: t.id, categoria: 'Rastreador', valor: 119.9, descricao: 'Mensalidade rastreador', formaPagamento: 'Boleto' });
      });
      add('expenses', { data: d, caminhao: '', categoria: 'Contador / impostos', valor: 650, descricao: 'Honorários contador', formaPagamento: 'Pix' });
      add('expenses', { data: d, caminhao: trucks[1].id, categoria: 'Financiamento / parcela', valor: 4850, descricao: 'Parcela financiamento', formaPagamento: 'Boleto' });
    }
    if (rnd() < .04) add('expenses', { data: d, caminhao: pick(trucks).id, categoria: pick(['Ajudante / sinaleiro', 'Lavagem', 'Alimentação']), valor: pick([80, 120, 150, 200]), descricao: '', formaPagamento: 'Pix' });
  }
  // manutenções
  const mt = (i, dAgo, tipo, valor, kmAt, proxKmAdd, proxDias, desc) => add('maint', { data: addDays(T0, -dAgo), caminhao: trucks[i].id, tipo, valor, km: kmAt, descricao: desc, oficina: pick(['Oficina Diesel Center', 'Hidráulica Rio Munck', 'Auto Mecânica Caxias']), proxKm: proxKmAdd ? kmAt + proxKmAdd : '', proxData: proxDias ? addDays(T0, -dAgo + proxDias) : '' });
  mt(0, 95, 'Troca de óleo', 1450, km[0] - 9500, 10000, 0, 'Óleo do motor + filtros');
  mt(1, 40, 'Troca de óleo', 1380, km[1] - 3800, 15000, 0, 'Óleo do motor + filtros');
  mt(2, 70, 'Troca de óleo', 1520, km[2] - 6200, 15000, 0, 'Óleo do motor + filtros');
  mt(2, 180, 'Hidráulico / munck', 3200, km[2] - 14000, 0, 175, 'Revisão do sistema hidráulico e vedações');
  mt(0, 120, 'Pneus', 6800, km[0] - 13000, 0, 300, '4 pneus traseiros');
  mt(1, 20, 'Freios', 980, km[1] - 1500, 0, 160, 'Pastilhas e lonas');
  mt(0, 60, 'Cabo de aço / gancho', 1250, km[0] - 6000, 0, 72, 'Inspeção e troca do cabo de aço');
  // pagamentos dos motoristas (semanal, aos sábados)
  drv.forEach(dr => {
    const sv = D.services.filter(s => s.motorista === dr.id), wk = {};
    sv.forEach(s => { const m = mondayOf(s.data); (wk[m] = wk[m] || []).push(s); });
    Object.entries(wk).forEach(([m, list]) => {
      const pay = addDays(m, 5); if (pay > T0) return;
      const v = dr.tipoPagamento === 'diaria' ? new Set(list.map(s => s.data)).size * dr.valorPagamento : sum(list, 'total') * dr.valorPagamento / 100;
      add('dpay', { data: pay, motorista: dr.id, caminhao: dr.caminhaoPadrao, tipo: dr.tipoPagamento === 'diaria' ? 'Diária' : 'Comissão', referencia: `Semana ${fmtDM(m)} a ${fmtDM(addDays(m, 6))}`, valor: +v.toFixed(2), formaPagamento: 'Pix' });
    });
  });
  trucks.forEach((t, i) => { delete t.p; t.km = km[i] - 12000; });
  demoExtras(D, add, rnd);
  D.settings.demo = true;
  DB = D; save(); toast('Dados de exemplo carregados'); location.hash = '#painel'; render();
}

/* ================= Navegação ================= */
const PAGES = {
  painel: { t: 'Painel', i: '📊', f: pgPainel, p: true, g: 'Operação' },
  agenda: { t: 'Agenda', i: '📅', f: pgAgenda, g: 'Operação' },
  orcamentos: { t: 'Orçamentos', i: '📝', f: pgOrcamentos, g: 'Operação' },
  servicos: { t: 'Serviços', i: '🏗️', f: pgServicos, p: true, g: 'Operação' },
  contratos: { t: 'Contratos mensais', i: '📑', f: pgContratos, g: 'Operação' },
  receber: { t: 'A receber', i: '💰', f: pgReceber, g: 'Operação' },
  caminhoes: { t: 'Caminhões', i: '🚛', f: pgCaminhoes, p: true, g: 'Frota' },
  motoristas: { t: 'Motoristas', i: '👷', f: pgMotoristas, p: true, g: 'Frota' },
  documentos: { t: 'Documentos', i: '🗂️', f: pgDocumentos, g: 'Frota' },
  diesel: { t: 'Diesel', i: '⛽', f: pgDiesel, p: true, g: 'Frota' },
  manutencao: { t: 'Manutenção', i: '🔧', f: pgManutencao, p: true, g: 'Frota' },
  despesas: { t: 'Despesas', i: '🧾', f: pgDespesas, p: true, g: 'Financeiro' },
  contas: { t: 'Contas fixas', i: '🔁', f: pgContas, g: 'Financeiro' },
  pagmot: { t: 'Pag. motoristas', i: '💵', f: pgPagMot, p: true, g: 'Financeiro' },
  relatorios: { t: 'Relatórios', i: '📈', f: pgRelatorios, p: true, g: 'Financeiro' },
  frota: { t: 'Frota', i: '🚛', f: () => pgSecao('frota') },
  financeiro: { t: 'Financeiro', i: '💼', f: () => pgSecao('financeiro') },
  clientes: { t: 'Clientes', i: '🤝', f: pgClientes, g: 'Cadastros' },
  config: { t: 'Configurações', i: '⚙️', f: pgConfig, g: 'Cadastros' },
};

function applyBrand() {
  const c = hexRGB(DB.settings.cor), st = document.documentElement.style;
  if (!c) { ['--red', '--red-dark', '--red-soft'].forEach(v => st.removeProperty(v)); return; }
  st.setProperty('--red', `rgb(${c})`); st.setProperty('--red-dark', `rgb(${mix(c, 0, 0.3)})`); st.setProperty('--red-soft', `rgb(${mix(c, 255, 0.9)})`);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', DB.settings.cor);
}
function onboardingHTML() {
  const S = DB.settings, done = S.setupOk;
  return `<div class="card onboard">
    <div class="onb-head"><div><h3>${done ? 'Tudo pronto para começar' : 'Bem-vindo! Vamos deixar o sistema com a cara da sua empresa'}</h3>
      <p class="muted">${done ? 'Cadastre os caminhões, motoristas e clientes — ou importe tudo de uma planilha Excel.' : 'Esses dados aparecem nos orçamentos, recibos e cobranças em PDF. Dá para mudar depois em Configurações.'}</p></div>
      <span class="onb-step">${done ? 'Passo 2 de 2' : 'Passo 1 de 2'}</span></div>
    ${done ? `<div class="onb-next">
      <a class="onb-tile" href="#caminhoes"><b>🚛 Caminhões</b><span>placa, modelo, munck</span></a>
      <a class="onb-tile" href="#motoristas"><b>👷 Motoristas</b><span>contato e forma de pagamento</span></a>
      <a class="onb-tile" href="#clientes"><b>🤝 Clientes</b><span>ou importe do Excel</span></a>
      <a class="onb-tile" href="#orcamentos"><b>📝 Primeiro orçamento</b><span>PDF com a sua logo</span></a></div>
      <div class="toolbar" style="margin:14px 0 0"><button class="btn ghost" id="demoBtn">Ver o sistema com dados de exemplo</button></div>`
    : `<form id="onbForm"><div class="form-grid">
      <div class="field full req"><label>Nome da empresa</label><input name="empresa" value="${esc(S.empresa)}" required${typeof licEmpresaFixa === 'function' && licEmpresaFixa() ? ' readonly title="Nome registrado na licença do sistema"' : ''}></div>
      <div class="field"><label>CNPJ / CPF</label><input name="cnpj" value="${esc(S.cnpj || '')}"></div>
      <div class="field"><label>Telefone / WhatsApp</label><input name="telefone" value="${esc(S.telefone || '')}"></div>
      <div class="field"><label>Cidade</label><input name="cidade" value="${esc(S.cidade || '')}"></div>
      <div class="field"><label>Chave Pix</label><input name="pix" value="${esc(S.pix || '')}" placeholder="para o QR Code da cobrança"></div>
      <div class="field full logo-field"><img src="${esc(S.logo || DEFAULT_LOGO_SRC)}" alt="Logo" id="onbLogoPrev"><span><label class="btn ghost sm">Enviar a logo<input type="file" id="onbLogo" accept="image/png,image/jpeg,image/webp" hidden></label>
        <label class="color-pick">Cor da marca <input type="color" name="cor" value="${esc(S.cor || '#c8101a')}"></label><span class="hint">PNG sem fundo fica melhor.</span></span></div>
    </div><div class="form-actions"><button type="button" class="btn ghost" id="demoBtn">Só quero ver com dados de exemplo</button><button class="btn primary">Salvar e continuar</button></div></form>`}
  </div>`;
}
function wireOnboarding() {
  const f = $('#onbForm'); if (!f) return;
  f.onsubmit = e => {
    e.preventDefault();
    for (const [k, v] of new FormData(f)) DB.settings[k] = String(v).trim();
    DB.settings.setupOk = true; save(); toast('Dados da empresa salvos'); render();
  };
  $('#onbLogo').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try { DB.settings.logo = await logoFromFile(file); $('#onbLogoPrev').src = DB.settings.logo; save(); toast('Logo enviada'); } catch (err) { toast('Não foi possível ler a imagem'); }
  };
}

function render() {
  if (typeof licEmpresaAplica === 'function') licEmpresaAplica();
  if (typeof pinMigra === 'function') pinMigra();
  applyBrand();
  let key = PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'painel';
  if (!podeVer(key)) key = 'painel';
  const P = PAGES[key];
  const badge = LOADING ? {} : { receber: debtors().length, manutencao: maintSchedule().filter(x => x.lvl !== 'green').length, ...extraBadges() };
  $('#nav').innerHTML = navHTML(key, badge);
  const cb = crumbHTML(key), cr = $('#crumb');
  cr.innerHTML = cb; cr.hidden = !cb;
  $('#perfilFoot').innerHTML = perfilFootHTML();
  initBusca();
  const lg = DB.settings.logo || DEFAULT_LOGO_SRC, im = $('.brand img');
  if (im && im.getAttribute('src') !== lg) im.setAttribute('src', lg);
  $('#pageTitle').textContent = P.t;
  $('#periodBox').style.visibility = P.p && (isAdmin() || key !== 'painel') ? 'visible' : 'hidden';
  $('#view').onclick = null;
  if (LOADING && key !== 'painel') $('#view').innerHTML = '<div class="card"><div class="empty">⏳ Carregando os dados da nuvem…</div></div>';
  else P.f();
  if (DB.settings.demo && !LOADING) demoAviso();
  setStatus();
  document.title = `${P.t} · ${(DB.settings.empresa || 'Frota').split(' ')[0]} Frota`;
}

function initPeriod() {
  const sel = $('#periodSel'), box = $('#customDates');
  sel.value = UI.sel; box.hidden = UI.sel !== 'custom';
  $('#dFrom').value = UI.from || ''; $('#dTo').value = UI.to || '';
  sel.oninput = () => {
    UI.sel = sel.value; box.hidden = UI.sel !== 'custom';
    if (UI.sel === 'custom' && !UI.from) { const r = { from: toISO(new Date(new Date().getFullYear(), new Date().getMonth(), 1)), to: today() }; UI.from = r.from; UI.to = r.to; $('#dFrom').value = r.from; $('#dTo').value = r.to; }
    saveUI(); render();
  };
  $('#dFrom').oninput = e => { UI.from = e.target.value; saveUI(); render(); };
  $('#dTo').oninput = e => { UI.to = e.target.value; saveUI(); render(); };
}

document.addEventListener('click', e => {
  if (e.target.closest('[data-close]') || e.target.id === 'modal') closeModal();
  if (e.target.closest('#backupNow')) backupAgora();
  if (e.target.closest('#perfilBtn')) trocarPerfil();
  if (e.target.closest('#menuClose')) document.body.classList.remove('menu-open');
  else if (e.target.closest('#menuBtn')) document.body.classList.toggle('menu-open');
  else if (!e.target.isConnected || e.target.closest('#nav [data-sec]')) { /* abriu/fechou submenu: menu continua aberto */ }
  else if (e.target.closest('#nav a') || (!e.target.closest('#sidebar') && document.body.classList.contains('menu-open'))) document.body.classList.remove('menu-open');
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden && $('#ask').hidden) closeModal(); });
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
window.addEventListener('storage', e => { if (!CLOUD && e.key === KEY) { DB = load(); render(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#ask').hidden) $('#askNo').click(); });

initPeriod();
// No computador, o sistema só abre depois de conferir a licença deste aparelho.
if (IN_ARTIFACT) render(); else licencaIniciar().then(() => render());
if (IN_ARTIFACT) {
  window.claude.use('assets').then(a => { ASSETS = a || null; }).catch(() => { });
  initMail();
  window.claude.use('db').then(db => {
    if (db) startCloud(db);
    else { LOADING = false; DB = load(); render(); }
  }).catch(() => { LOADING = false; DB = load(); render(); });
} else {
  if ('indexedDB' in window) ASSETS = ANEXOS_LOCAIS;   // anexos guardados no próprio computador
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
}
