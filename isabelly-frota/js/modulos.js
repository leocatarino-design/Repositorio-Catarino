/* Orçamentos, agenda, contratos de locação mensal, contas fixas, documentos e anexos.
   Carregado antes de app.js: só declara funções; usa as de app.js na hora em que roda. */
'use strict';

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const TIPOS_COBRANCA = [['hora', 'Por hora'], ['diaria', 'Por diária'], ['mensal', 'Mensal']];
const QUOTE_ST = [['rascunho', 'Rascunho'], ['enviado', 'Enviado'], ['aprovado', 'Aprovado'], ['recusado', 'Recusado']];
const AG_ST = [['agendado', 'Agendado'], ['confirmado', 'Confirmado'], ['concluido', 'Concluído'], ['cancelado', 'Cancelado']];
const DOC_GRUPOS = {
  caminhao: ['Laudo de inspeção do munck', 'ART do equipamento', 'Inspeção NR-12', 'Teste de carga do munck', 'CRLV / licenciamento', 'Seguro do veículo', 'Tacógrafo (aferição Inmetro)', 'RNTRC / ANTT'],
  motorista: ['CNH', 'Certificado de operador de munck (NR-11)', 'Exame toxicológico', 'ASO (exame médico)', 'Treinamento NR-35 (altura)', 'Treinamento NR-12'],
  empresa: ['Alvará de funcionamento', 'Seguro de responsabilidade civil', 'Certidões negativas (CND)', 'Outro'],
};
const DOC_TIPOS = [].concat(...Object.values(DOC_GRUPOS));
const DOC_MATRIZ = {
  caminhao: ['Laudo de inspeção do munck', 'ART do equipamento', 'Inspeção NR-12', 'CRLV / licenciamento', 'Seguro do veículo', 'Tacógrafo (aferição Inmetro)', 'RNTRC / ANTT'],
  motorista: ['CNH', 'Certificado de operador de munck (NR-11)', 'Exame toxicológico', 'ASO (exame médico)'],
};
const DOC_CURTO = { 'Laudo de inspeção do munck': 'Laudo munck', 'ART do equipamento': 'ART', 'Inspeção NR-12': 'NR-12', 'CRLV / licenciamento': 'CRLV', 'Seguro do veículo': 'Seguro', 'Tacógrafo (aferição Inmetro)': 'Tacógrafo', 'RNTRC / ANTT': 'ANTT', 'Certificado de operador de munck (NR-11)': 'NR-11', 'Exame toxicológico': 'Toxicológico', 'ASO (exame médico)': 'ASO' };

const mesLabel = (ym, longo) => { const [y, m] = ym.split('-').map(Number); return longo ? `${MONTHS_FULL[m - 1].toLowerCase()} de ${y}` : `${MONTHS[m - 1]}/${String(y).slice(2)}`; };
const ymOf = s => s.slice(0, 7);
const ymAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const ymDiff = (a, b) => { const [ya, ma] = a.split('-').map(Number), [yb, mb] = b.split('-').map(Number); return (ya - yb) * 12 + (ma - mb); };
const dayOf = (ym, dia) => { const [y, m] = ym.split('-').map(Number); const last = new Date(y, m, 0).getDate(); return `${ym}-${pad(Math.min(Math.max(1, num(dia) || 1), last))}`; };
const weekdayTxt = s => WEEKDAYS[parseISO(s).getDay()];
const tagCls = lvl => lvl === 'red' ? 'pend' : lvl === 'amber' ? 'warn' : 'paid';

/* ---------- campos reutilizados ---------- */
function clienteCampos() {
  return [
    { k: 'cliente', l: 'Cliente', t: 'ref', ref: 'clients', empty: '+ Cliente novo (preencha abaixo)' },
    { k: 'novoCliente', l: 'Nome do cliente novo', show: d => !d.cliente, ph: 'Nome ou razão social' },
    { k: 'novoTelefone', l: 'WhatsApp do cliente novo', t: 'tel', show: d => !d.cliente },
  ];
}
const precisaCliente = o => !o.cliente && !String(o.novoCliente || '').trim() ? 'Escolha o cliente ou digite o nome do cliente novo' : null;
function criaClienteNovo(o) {
  if (!o.cliente && String(o.novoCliente || '').trim()) {
    const nome = o.novoCliente.trim();
    let c = DB.clients.find(x => normTxt(x.nome) === normTxt(nome));
    if (!c) { c = { id: uid(), criado: Date.now(), nome, telefone: o.novoTelefone || '' }; DB.clients.push(c); }
    o.cliente = c.id;
  }
  delete o.novoCliente; delete o.novoTelefone;
}
function autoValores(k, d, set) {
  if (k === 'cliente') {
    const c = byId('clients', d.cliente);
    if (!num(d.valorHora)) set('valorHora', num(c?.valorHoraPadrao) || num(DB.settings.valorHora) || '');
    if (!num(d.valorDiaria)) set('valorDiaria', num(c?.valorDiariaPadrao) || num(DB.settings.valorDiaria) || '');
  }
  if (k === 'caminhao' && !d.motorista) {
    const dr = DB.drivers.find(x => x.caminhaoPadrao === d.caminhao && x.ativo !== 'nao');
    if (dr) set('motorista', dr.id);
  }
}
const valoresCampos = (withMensal) => [
  { k: 'tipo', l: 'Cobrar por', money: true, t: 'seg', opts: withMensal ? TIPOS_COBRANCA : TIPOS_COBRANCA.slice(0, 2), def: 'hora', full: true },
  { k: 'valorHora', l: 'Valor da hora (R$)', t: 'money', show: d => (d.tipo || 'hora') === 'hora' },
  { k: 'horas', l: 'Horas previstas', t: 'number', step: 0.5, show: d => (d.tipo || 'hora') === 'hora' },
  { k: 'valorDiaria', l: 'Valor da diária (R$)', t: 'money', show: d => d.tipo === 'diaria' },
  { k: 'diarias', l: 'Quantidade de diárias', t: 'number', step: 0.5, show: d => d.tipo === 'diaria' },
  ...(withMensal ? [{ k: 'valorMensal', l: 'Valor mensal (R$)', t: 'money', show: d => d.tipo === 'mensal' }] : []),
];

function extraEntities() {
  return {
    quotes: {
      one: 'orçamento', fields: [
        { t: 'section', l: 'Orçamento' },
        { k: 'numero', l: 'Nº do orçamento', t: 'number', step: 1, def: () => nextQuoteNumber() },
        { k: 'data', l: 'Data', t: 'date', req: true, def: () => today() },
        ...clienteCampos(),
        { k: 'validade', l: 'Válido até', t: 'date', def: () => addDays(today(), num(DB.settings.validadeOrcamento) || 15) },
        { k: 'dataPrevista', l: 'Data prevista do serviço', t: 'date' },
        { k: 'caminhao', l: 'Caminhão / equipamento', t: 'ref', ref: 'trucks', empty: '— a definir —' },
        { k: 'local', l: 'Local do serviço', full: true, ph: 'Endereço, bairro, cidade' },
        { k: 'descricao', l: 'Descrição do serviço', t: 'textarea', full: true, ph: 'Ex.: içamento e posicionamento de 2 containers de 20 pés…' },
        { t: 'section', l: 'Valores' },
        ...valoresCampos(true),
        { k: 'mobilizacao', l: 'Mobilização / deslocamento (R$)', t: 'money' },
        { k: 'pedagio', l: 'Pedágio (R$)', t: 'money' },
        { k: 'adicionais', l: 'Valores adicionais (R$)', t: 'money' },
        { k: 'descAdicionais', l: 'O que são os adicionais', ph: 'Ex.: ajudante, sinaleiro' },
        { k: 'desconto', l: 'Desconto (R$)', t: 'money' },
        { t: 'total', l: 'Total do orçamento' },
        { t: 'section', l: 'Condições' },
        { k: 'nf', l: 'Nota fiscal', money: true, t: 'seg', opts: [['sem', 'Sem nota'], ['com', 'Com nota']], def: 'sem' },
        { k: 'status', l: 'Situação', t: 'select', opts: QUOTE_ST, def: 'rascunho' },
        { k: 'condicoes', l: 'Condições de pagamento e observações (saem no PDF)', t: 'textarea', full: true, def: () => DB.settings.condicoesOrcamento || '' },
        { k: 'obsInterna', l: 'Anotação interna (não sai no PDF)', full: true },
      ],
      compute: d => ({ total: quoteTotal(d) }),
      onChange: autoValores,
      validate: o => precisaCliente(o),
      beforeSave: criaClienteNovo,
    },
    agenda: {
      one: 'agendamento', dated: true, fields: [
        { t: 'section', l: 'Quando' },
        { k: 'data', l: 'Data', t: 'date', req: true, def: () => today() },
        { k: 'hora', l: 'Horário de chegada', t: 'time' },
        { k: 'dataFim', l: 'Até (se durar mais de um dia)', t: 'date' },
        { k: 'status', l: 'Situação', t: 'select', opts: AG_ST, def: 'agendado' },
        { t: 'section', l: 'Quem e onde' },
        { k: 'caminhao', l: 'Caminhão', t: 'ref', ref: 'trucks', req: true },
        { k: 'motorista', l: 'Motorista / operador', t: 'ref', ref: 'drivers', empty: '— a definir —' },
        ...clienteCampos(),
        { k: 'contatoLocal', l: 'Contato no local', ph: 'Nome e telefone de quem recebe' },
        { k: 'local', l: 'Endereço do serviço', full: true },
        { k: 'descricao', l: 'O que vai ser feito', t: 'textarea', full: true },
        { t: 'section', l: 'Valores combinados (opcional — já vão para o serviço ao concluir)' },
        ...valoresCampos(false),
        { k: 'pedagio', l: 'Pedágio (R$)', t: 'money' },
        { k: 'adicionais', l: 'Adicionais (R$)', t: 'money' },
        { k: 'nf', l: 'Nota fiscal', money: true, t: 'seg', opts: [['sem', 'Sem nota'], ['com', 'Com nota']], def: 'sem' },
        { k: 'obs', l: 'Observações', t: 'textarea', full: true },
      ],
      onChange: autoValores,
      validate: o => precisaCliente(o) || (o.dataFim && o.dataFim < o.data ? 'A data final é antes da inicial' : null),
      confirmMsg: (o, rec) => agendaConflitos(o, rec),
      beforeSave: criaClienteNovo,
      afterSave: o => { const q = byId('quotes', o.orcamentoId); if (q) { q.status = 'aprovado'; q.agendaId = o.id; } },
    },
    contracts: {
      one: 'contrato', fields: [
        { t: 'section', l: 'Contrato de locação mensal' },
        ...clienteCampos(),
        { k: 'caminhao', l: 'Caminhão locado', t: 'ref', ref: 'trucks', req: true },
        { k: 'motorista', l: 'Motorista incluso', t: 'ref', ref: 'drivers', empty: '— só o caminhão, sem motorista —' },
        { k: 'inicio', l: 'Início', t: 'date', req: true, def: () => today() },
        { k: 'fim', l: 'Término (vazio = sem prazo)', t: 'date' },
        { k: 'local', l: 'Local / obra', full: true },
        { t: 'section', l: 'Valores' },
        { k: 'valorMensal', l: 'Valor mensal (R$)', t: 'money', req: true },
        { k: 'diaVencimento', l: 'Dia do vencimento', t: 'number', step: 1, def: 10 },
        { k: 'franquiaHoras', l: 'Horas incluídas por mês (opcional)', t: 'number', step: 1, hint: 'Vazio = sem limite de horas.' },
        { k: 'valorHoraExcedente', l: 'Valor da hora excedente (R$)', t: 'money', show: d => num(d.franquiaHoras) > 0 },
        { k: 'nf', l: 'Nota fiscal', money: true, t: 'seg', opts: [['sem', 'Sem nota'], ['com', 'Com nota']], def: 'sem' },
        { k: 'status', l: 'Situação', t: 'seg', opts: [['ativo', 'Ativo'], ['encerrado', 'Encerrado']], def: 'ativo' },
        { k: 'condicoes', l: 'Condições do contrato', t: 'textarea', full: true, ph: 'Ex.: diesel por conta do cliente; manutenção por conta da locadora…' },
        { k: 'anexos', l: 'Contrato assinado e outros arquivos', t: 'anexos', full: true },
      ],
      validate: o => precisaCliente(o) || (o.fim && o.fim < o.inicio ? 'O término é antes do início' : null),
      confirmMsg: (o, rec) => {
        if (o.status === 'encerrado') return null;
        const outro = DB.contracts.find(c => c.id !== rec?.id && c.status !== 'encerrado' && c.caminhao === o.caminhao && c.inicio <= (o.fim || '9999') && (c.fim || '9999') >= o.inicio);
        return outro ? `O caminhão ${plateOf(o.caminhao)} já tem outro contrato ativo nesse período (${nameOf('clients', outro.cliente)}). Salvar assim mesmo?` : null;
      },
      beforeSave: criaClienteNovo,
    },
    recurring: {
      one: 'conta fixa', fem: true, fields: [
        { k: 'descricao', l: 'Descrição', req: true, full: true, ph: 'Ex.: Parcela do financiamento do caminhão' },
        { k: 'categoria', l: 'Categoria', t: 'select', opts: DESP_CATS, def: 'Financiamento / parcela' },
        { k: 'caminhao', l: 'Caminhão', t: 'ref', ref: 'trucks', empty: 'Frota geral' },
        { k: 'valor', l: 'Valor (R$)', t: 'money', req: true },
        { k: 'diaVencimento', l: 'Dia do vencimento', t: 'number', step: 1, def: 10, req: true },
        { k: 'inicio', l: 'Primeiro vencimento no mês de', t: 'date', def: () => today(), req: true, hint: 'Vale o mês desta data.' },
        { k: 'parcelas', l: 'Número de parcelas', t: 'number', step: 1, hint: 'Vazio = repete todo mês, sem fim.' },
        { k: 'formaPagamento', l: 'Forma de pagamento', t: 'select', opts: PAY, empty: '—' },
        { k: 'ativo', l: 'Situação', t: 'select', opts: [['sim', 'Ativa'], ['nao', 'Encerrada']], def: 'sim' },
        { k: 'obs', l: 'Observações', t: 'textarea', full: true },
      ]
    },
    docs: {
      one: 'documento', fields: [
        { k: 'tipo', l: 'Tipo de documento', t: 'select', opts: DOC_TIPOS, def: DOC_TIPOS[0] },
        { k: 'sobre', l: 'Documento de', t: 'seg', opts: [['caminhao', 'Caminhão'], ['motorista', 'Motorista'], ['empresa', 'Empresa']], def: 'caminhao' },
        { k: 'caminhao', l: 'Caminhão / equipamento', t: 'ref', ref: 'trucks', empty: '—', show: d => d.sobre === 'caminhao' },
        { k: 'motorista', l: 'Motorista / operador', t: 'ref', ref: 'drivers', empty: '—', show: d => d.sobre === 'motorista' },
        { k: 'numero', l: 'Número / identificação' },
        { k: 'emissor', l: 'Emitido por', ph: 'Empresa, órgão ou engenheiro responsável' },
        { k: 'emissao', l: 'Data de emissão', t: 'date' },
        { k: 'validade', l: 'Válido até', t: 'date', hint: 'O sistema avisa antes de vencer.' },
        { k: 'avisarDias', l: 'Avisar quantos dias antes', t: 'number', step: 1, def: 30 },
        { k: 'anexos', l: 'Arquivo do documento (PDF ou foto)', t: 'anexos', full: true },
        { k: 'obs', l: 'Observações', t: 'textarea', full: true },
      ],
      onChange(k, d, set) {
        if (k === 'tipo') { const g = Object.keys(DOC_GRUPOS).find(g => DOC_GRUPOS[g].includes(d.tipo)); if (g && g !== d.sobre) setSeg('sobre', g); }
      },
      validate: o => o.sobre === 'caminhao' && !o.caminhao ? 'Escolha o caminhão' : o.sobre === 'motorista' && !o.motorista ? 'Escolha o motorista' : null,
    },
  };
}
function setSeg(k, v) { $$(`[data-seg="${k}"] button`).forEach(b => b.classList.toggle('on', b.dataset.v === v)); }

/* ================= Anexos =================
   Na versão online os arquivos vão para a nuvem (ASSETS do claude.ai).
   No computador (versão offline) ficam guardados no próprio navegador (IndexedDB) e entram no backup. */
let ASSETS = null;
const anxIcon = t => /pdf/.test(t || '') ? '📄' : /image/.test(t || '') ? '🖼️' : '📎';
const anxLocal = id => String(id || '').startsWith('loc-');
const anxHref = a => anxLocal(a.id) ? `href="#" data-anxopen="${esc(a.id)}"` : `href="/_blob/${encodeURIComponent(a.id)}" target="_blank" rel="noopener"`;
function anxListHTML(k, list) {
  if (!list.length) return '<span class="muted">Nenhum arquivo.</span>';
  return list.map((a, i) => `<span class="anx"><a ${anxHref(a)}>${anxIcon(a.tipo)} ${esc(a.nome || 'arquivo')}</a><button type="button" class="icon-btn" data-anxrm="${k}:${i}" title="Tirar da lista">✕</button></span>`).join('');
}
function anexosFieldHTML(f, v) {
  const list = Array.isArray(v) ? v : [];
  const up = ASSETS ? `<label class="btn sm ghost anx-up">📎 Anexar PDF ou foto<input type="file" data-anxup="${f.k}" accept="image/*,application/pdf" multiple hidden></label>`
    : `<span class="hint">${IN_ARTIFACT ? 'Só quem é editor da página pode anexar arquivos.' : 'Este navegador não permite guardar arquivos.'}</span>`;
  return `<input type="hidden" name="${f.k}" value="${esc(JSON.stringify(list))}"><div class="anx-list" data-anx="${f.k}">${anxListHTML(f.k, list)}</div>${up}`;
}
const anexosCount = r => Array.isArray(r.anexos) && r.anexos.length ? `<a ${anxHref(r.anexos[0])} title="${esc(r.anexos.map(a => a.nome).join(', '))}">📎${r.anexos.length > 1 ? r.anexos.length : ''}</a>` : '';

/* Guarda local dos arquivos (IndexedDB): { blob, nome, tipo } por id */
let ANX_IDB = null;
function anxDB() {
  return ANX_IDB || (ANX_IDB = new Promise((res, rej) => {
    const r = indexedDB.open('isabelly-frota-anexos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('arquivos');
    r.onsuccess = () => res(r.result); r.onerror = () => { ANX_IDB = null; rej(r.error); };
  }));
}
async function anxTx(modo, fn) {
  const db = await anxDB();
  return new Promise((res, rej) => {
    const tx = db.transaction('arquivos', modo), st = tx.objectStore('arquivos'), req = fn(st);
    tx.oncomplete = () => res(req?.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('sem espaço no disco?'));
  });
}
const anxGet = id => anxTx('readonly', st => st.get(id));
const anxPut = (id, rec) => anxTx('readwrite', st => st.put(rec, id));
const ANEXOS_LOCAIS = {
  async upload(file) {
    const id = 'loc-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), tipo = file.type || 'application/pdf';
    await anxPut(id, { blob: file, nome: file.name, tipo });
    return { id, contentType: tipo };
  },
};
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-anxopen]'); if (!a) return;
  e.preventDefault();
  const w = window.open('', '_blank');   // abre já no clique (senão o navegador bloqueia a janela)
  try {
    const r = await anxGet(a.dataset.anxopen);
    if (!r) { w?.close(); toast('Arquivo não encontrado neste computador. Restaure o backup que tem os anexos.'); return; }
    const url = URL.createObjectURL(r.blob.type ? r.blob : new Blob([r.blob], { type: r.tipo }));
    if (w) w.location.href = url; else location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (err) { w?.close(); toast('Não foi possível abrir o arquivo'); }
});
/* Backup: junta os arquivos usados nos lançamentos (em base64) e devolve na restauração. */
function anxIdsUsados(d) {
  const ids = new Set();
  COLLS.forEach(c => (d[c] || []).forEach(r => (Array.isArray(r.anexos) ? r.anexos : []).forEach(a => anxLocal(a.id) && ids.add(a.id))));
  return [...ids];
}
const blobToB64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
async function anxParaBackup(d) {
  const out = {};
  for (const id of anxIdsUsados(d)) {
    const r = await anxGet(id).catch(() => null);
    if (r) out[id] = { nome: r.nome, tipo: r.tipo, b64: await blobToB64(r.blob) };
  }
  return out;
}
async function anxDoBackup(mapa) {
  let n = 0;
  for (const [id, a] of Object.entries(mapa || {})) {
    if (!anxLocal(id) || !a?.b64) continue;
    const bin = atob(a.b64), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    await anxPut(id, { blob: new Blob([u8], { type: a.tipo || 'application/octet-stream' }), nome: a.nome, tipo: a.tipo }); n++;
  }
  return n;
}
async function shrinkImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 900e3) return file;
  try {
    const bmp = await createImageBitmap(file), s = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s);
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.82));
    return b && b.size < file.size ? new File([b], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch (e) { return file; }
}
async function anexoUpload(form, e) {
  const inp = e.target.closest('[data-anxup]'); if (!inp) return;
  const k = inp.dataset.anxup, hid = form.elements[k], files = [...inp.files];
  if (!ASSETS || !files.length) return;
  const btn = form.querySelector('[type=submit]'); if (btn) btn.disabled = true;
  for (const f0 of files) {
    if (f0.size > 20e6) { toast(`${f0.name}: arquivo maior que 20 MB`); continue; }
    toast((ASSETS === ANEXOS_LOCAIS ? 'Guardando ' : 'Enviando ') + f0.name + '…');
    try {
      const f = await shrinkImage(f0);
      const r = await ASSETS.upload(f, f.type ? undefined : { type: 'application/pdf' });
      const list = JSON.parse(hid.value || '[]'); list.push({ id: r.id, nome: f0.name, tipo: r.contentType || f.type });
      hid.value = JSON.stringify(list);
      form.querySelector(`[data-anx="${k}"]`).innerHTML = anxListHTML(k, list);
      toast('Arquivo anexado — clique em Salvar');
    } catch (err) { toast('Não foi possível anexar ' + f0.name + (err?.message ? ': ' + err.message : '')); }
  }
  if (btn) btn.disabled = false;
  inp.value = '';
}
function anexoRemove(form, b) {
  const [k, i] = b.dataset.anxrm.split(':'), hid = form.elements[k];
  const list = JSON.parse(hid.value || '[]'); list.splice(+i, 1); hid.value = JSON.stringify(list);
  form.querySelector(`[data-anx="${k}"]`).innerHTML = anxListHTML(k, list);
}

/* ================= Orçamentos ================= */
const quoteTotal = q => svcTotal(q) + num(q.mobilizacao);
const nextQuoteNumber = () => Math.max(num(DB.settings.numeroOrcamentoInicial) - 1, 0, ...DB.quotes.map(q => num(q.numero))) + 1;
const quoteNo = q => String(num(q.numero) || 0).padStart(4, '0');
const QUOTE_TAG = { rascunho: 'snf', enviado: 'warn', aprovado: 'paid', recusado: 'pend' };
function quoteMsg(q) {
  const c = byId('clients', q.cliente) || {}, S = DB.settings;
  return `Olá, ${c.nome || ''}! Tudo bem?\nAqui é da ${S.empresa}. Segue o orçamento Nº ${quoteNo(q)}:\n\n` +
    `• Serviço: ${q.descricao || 'caminhão munck'}\n` + (q.local ? `• Local: ${q.local}\n` : '') +
    (q.dataPrevista ? `• Data prevista: ${fmtDate(q.dataPrevista)} (${weekdayTxt(q.dataPrevista)})\n` : '') +
    `• Valor: *${money(quoteTotal(q))}*${q.nf === 'com' ? ' (com nota fiscal)' : ''}\n` +
    (q.validade ? `• Válido até ${fmtDate(q.validade)}\n` : '') +
    `\nO PDF com todos os detalhes vai logo abaixo. Qualquer dúvida estou à disposição!`;
}
function quotePreset(q, extra) {
  const ad = num(q.adicionais) + num(q.mobilizacao);
  return {
    cliente: q.cliente, caminhao: q.caminhao || '', local: q.local || '', descricao: q.descricao || '',
    tipo: q.tipo === 'mensal' ? 'diaria' : (q.tipo || 'hora'), valorHora: q.valorHora || '', horas: q.horas || '', valorDiaria: q.valorDiaria || (q.tipo === 'mensal' ? q.valorMensal : ''), diarias: q.diarias || (q.tipo === 'mensal' ? 1 : ''),
    pedagio: q.pedagio || '', adicionais: ad || '', descAdicionais: [num(q.mobilizacao) ? 'Mobilização' : '', q.descAdicionais].filter(Boolean).join(' + '),
    desconto: q.desconto || '', nf: q.nf || 'sem', orcamentoId: q.id, ...extra
  };
}
function sendQuote(q) {
  const c = byId('clients', q.cliente) || {};
  showInfo(`Orçamento Nº ${quoteNo(q)}`, `
    <div class="send-box">
      <div><b>${esc(c.nome || '')}</b><br><span class="muted">${esc(q.descricao || '')}</span></div>
      <div class="send-total">${money(quoteTotal(q))}</div>
    </div>
    <ol class="steps">
      <li><b>Baixe o PDF</b> do orçamento com a logo da empresa.<br><button type="button" class="btn primary" id="qPdf">⬇️ Baixar PDF do orçamento</button></li>
      <li><b>Abra o WhatsApp do cliente</b> com a mensagem pronta e anexe o PDF (📎 → Documento).<br>
        <a class="btn wa" id="qWa" target="_blank" rel="noopener" href="${waLink(c.telefone, quoteMsg(q))}">Enviar no WhatsApp${c.telefone ? '' : ' (escolher contato)'}</a></li>
    </ol>
    <pre class="msg-prev">${esc(quoteMsg(q))}</pre>`);
  $('#qPdf').onclick = () => savePDF(pdfOrcamento, q, `orcamento-${quoteNo(q)}-${fileSlug(c.nome)}.pdf`);
  $('#qWa').addEventListener('click', () => { if (q.status === 'rascunho' || !q.status) { q.status = 'enviado'; q.enviadoEm = today(); save(); softRender(); } });
}
function approveQuote(q) {
  showInfo('Orçamento aprovado! 🎉', `<p>Orçamento Nº ${quoteNo(q)} — <b>${esc(nameOf('clients', q.cliente))}</b> — ${money(quoteTotal(q))}</p>
    <p class="muted">O que fazer agora?</p>
    <div class="choice">
      <button type="button" class="btn primary" id="apAg">📅 Agendar o serviço</button>
      <button type="button" class="btn green" id="apSv">✅ O serviço já foi feito — lançar</button>
      <button type="button" class="btn ghost" id="apOk">Só marcar como aprovado</button>
    </div>`);
  $('#apAg').onclick = () => openForm('agenda', null, quotePreset(q, { data: q.dataPrevista || today() }));
  $('#apSv').onclick = () => openForm('services', null, quotePreset(q, { data: q.dataPrevista && q.dataPrevista <= today() ? q.dataPrevista : today() }));
  $('#apOk').onclick = () => { q.status = 'aprovado'; save(); closeModal(); toast('Orçamento aprovado'); render(); };
}
function pgOrcamentos() {
  const ym = ymOf(today()), qs = DB.quotes.filter(q => ymOf(q.data || '') === ym), resp = DB.quotes.filter(q => ['aprovado', 'recusado'].includes(q.status));
  const abertos = DB.quotes.filter(q => q.status === 'enviado');
  const ap = qs.filter(q => q.status === 'aprovado'), apT = resp.filter(q => q.status === 'aprovado');
  listView('quotes', {
    top: `<div class="kpis">
      ${kpi('Aguardando resposta', money(sum(abertos, quoteTotal)), `${abertos.length} orçamento(s) enviado(s)`, 'amber')}
      ${kpi('Aprovados no mês', money(sum(ap, quoteTotal)), `${ap.length} orçamento(s) feitos em ${mesLabel(ym)}`, 'green')}
      ${kpi('Taxa de aprovação', resp.length ? pct(apT.length / resp.length * 100) : '—', `${apT.length} de ${resp.length} respondidos`, 'dark')}
      ${kpi('Orçado no mês', money(sum(qs, quoteTotal)), `${qs.length} orçamento(s)`, 'red')}</div>`,
    filters: `<select id="fQst"><option value="">Todas situações</option>${QUOTE_ST.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`,
    filter: q => !$('#fQst').value || (q.status || 'rascunho') === $('#fQst').value,
    sort: (a, b) => num(b.numero) - num(a.numero),
    cols: [
      { l: 'Nº / data', v: q => `<b>${quoteNo(q)}</b><br><small class="muted">${fmtDate(q.data)}</small>` },
      { l: 'Cliente', v: q => esc(nameOf('clients', q.cliente)) },
      { l: 'Serviço', wrap: true, v: q => esc((q.descricao || '').length > 48 ? q.descricao.slice(0, 46) + '…' : q.descricao || '') },
      { l: 'Previsto', v: q => q.dataPrevista ? fmtDate(q.dataPrevista) : '—' },
      { l: 'Total', num: true, v: q => `<b>${money(quoteTotal(q))}</b>`, sum: quoteTotal },
      { l: 'Situação', v: q => `<span class="tag ${QUOTE_TAG[q.status || 'rascunho']}">${(QUOTE_ST.find(x => x[0] === (q.status || 'rascunho')) || [])[1]}</span>${q.status === 'enviado' && q.validade && q.validade < today() ? ' <span class="tag pend">validade passou</span>' : ''}${q.agendaId ? ' <span class="tag nf">agendado</span>' : ''}${q.servicoId ? ' <span class="tag nf">virou serviço</span>' : ''}` },
    ],
    actions: q => `<button class="btn sm primary" data-act="send" data-id="${q.id}" title="PDF e WhatsApp">Enviar</button>` +
      (!['aprovado', 'recusado'].includes(q.status) ? `<button class="btn sm green" data-act="ok" data-id="${q.id}" title="Cliente aprovou">✓</button>` : '') +
      `<button class="btn sm ghost" data-act="dup" data-id="${q.id}" title="Duplicar">⧉</button>`,
    onAct: (a, q) => {
      if (a === 'send') sendQuote(q);
      if (a === 'ok') approveQuote(q);
      if (a === 'dup') { const { id, criado, numero, status, agendaId, servicoId, enviadoEm, ...rest } = q; openForm('quotes', null, { ...rest, numero: nextQuoteNumber(), data: today(), validade: addDays(today(), num(DB.settings.validadeOrcamento) || 15), status: 'rascunho' }); }
    },
  });
}

/* ================= Agenda ================= */
let AGW = null;
const agEnd = a => a.dataFim && a.dataFim > a.data ? a.dataFim : a.data;
const agAtivo = a => !['cancelado', 'concluido'].includes(a.status);
const agBetween = (from, to) => DB.agenda.filter(a => a.status !== 'cancelado' && a.data <= to && agEnd(a) >= from);
const ctBetween = (from, to) => DB.contracts.filter(c => c.status !== 'encerrado' && c.inicio <= to && (!c.fim || c.fim >= from));
function agendaConflitos(o, rec) {
  if (!agAtivo(o)) return null;
  const end = o.dataFim && o.dataFim > o.data ? o.dataFim : o.data, msgs = [];
  DB.agenda.filter(a => a.id !== rec?.id && agAtivo(a) && a.data <= end && agEnd(a) >= o.data).forEach(a => {
    if (a.caminhao === o.caminhao) msgs.push(`o caminhão ${plateOf(a.caminhao)} já está agendado em ${fmtDate(a.data)}${a.hora ? ' às ' + a.hora : ''} (${nameOf('clients', a.cliente)})`);
    else if (o.motorista && a.motorista === o.motorista) msgs.push(`o motorista ${nameOf('drivers', a.motorista)} já está em outro serviço em ${fmtDate(a.data)}`);
  });
  ctBetween(o.data, end).filter(c => c.caminhao === o.caminhao).forEach(c => msgs.push(`o caminhão ${plateOf(c.caminhao)} está locado por mês para ${nameOf('clients', c.cliente)}`));
  return msgs.length ? `Atenção: ${msgs.join('; ')}. Salvar assim mesmo?` : null;
}
function osMsg(a) {
  const c = byId('clients', a.cliente) || {}, t = byId('trucks', a.caminhao) || {};
  return `*ORDEM DE SERVIÇO — ${DB.settings.empresa}*\n\n📅 ${fmtDate(a.data)} (${weekdayTxt(a.data)})${a.hora ? ' às ' + a.hora : ''}${a.dataFim && a.dataFim > a.data ? ' até ' + fmtDate(a.dataFim) : ''}\n🚛 ${t.placa || ''} ${t.modelo || ''}\n👤 Cliente: ${c.nome || ''}\n📍 ${a.local || 'local a confirmar'}` +
    (a.contatoLocal ? `\n📞 Contato no local: ${a.contatoLocal}` : '') + (a.descricao ? `\n🔧 ${a.descricao}` : '') + (a.obs ? `\nObs.: ${a.obs}` : '');
}
function confirmaClienteMsg(a) {
  const c = byId('clients', a.cliente) || {}, t = byId('trucks', a.caminhao) || {};
  return `Olá, ${c.nome || ''}! Aqui é da ${DB.settings.empresa}.\nConfirmando o serviço de caminhão munck:\n\n📅 ${fmtDate(a.data)} (${weekdayTxt(a.data)})${a.hora ? ' às ' + a.hora : ''}\n📍 ${a.local || ''}\n🚛 ${t.placa || ''}${a.motorista ? ' — operador ' + nameOf('drivers', a.motorista) : ''}\n\nQualquer mudança é só avisar. Obrigado!`;
}
function concluirAgenda(a) {
  const dias = a.dataFim && a.dataFim > a.data ? diffDays(a.dataFim, a.data) + 1 : 1;
  openForm('services', null, {
    data: a.data, cliente: a.cliente, caminhao: a.caminhao, motorista: a.motorista || '', local: a.local || '', descricao: a.descricao || '',
    tipo: a.tipo || 'hora', valorHora: a.valorHora || '', horas: a.horas || '', valorDiaria: a.valorDiaria || '', diarias: a.diarias || (a.tipo === 'diaria' ? dias : ''),
    pedagio: a.pedagio || '', adicionais: a.adicionais || '', nf: a.nf || 'sem', agendaId: a.id, orcamentoId: a.orcamentoId || ''
  });
}
function agendaAcoes(a) {
  const c = byId('clients', a.cliente) || {}, dr = byId('drivers', a.motorista);
  const st = AG_ST.find(x => x[0] === a.status) || AG_ST[0];
  showInfo(`${fmtDate(a.data)} ${a.hora || ''} — ${plateOf(a.caminhao)}`, `
    <div class="ag-det"><span class="tag ${a.status === 'concluido' ? 'paid' : a.status === 'confirmado' ? 'nf' : a.status === 'cancelado' ? 'snf' : 'warn'}">${st[1]}</span>
      <p><b>${esc(c.nome || '')}</b>${c.telefone ? ' · ' + esc(c.telefone) : ''}<br>📍 ${esc(a.local || '—')}${a.contatoLocal ? '<br>📞 ' + esc(a.contatoLocal) : ''}<br>👷 ${esc(dr?.nome || 'motorista a definir')}${a.descricao ? '<br>🔧 ' + esc(a.descricao) : ''}</p></div>
    <div class="choice">
      ${a.status !== 'concluido' ? `<button type="button" class="btn green" id="agDone">${semValores() ? '✅ Marcar como concluído' : '✅ Concluir e lançar o serviço'}</button>` : a.servicoId ? '<span class="tag paid">Serviço lançado</span>' : semValores() ? '<span class="tag paid">Concluído — o escritório lança a cobrança</span>' : '<button type="button" class="btn green" id="agDone">💲 Lançar o serviço (concluído pelo operador)</button>'}
      ${dr?.telefone || dr ? `<a class="btn wa" target="_blank" rel="noopener" href="${waLink(dr?.telefone, osMsg(a))}">Mandar ordem de serviço ao motorista</a>` : ''}
      <a class="btn wa" target="_blank" rel="noopener" href="${waLink(c.telefone, confirmaClienteMsg(a))}">Confirmar com o cliente</a>
      ${a.status === 'agendado' ? '<button type="button" class="btn ghost" id="agConf">Marcar como confirmado</button>' : ''}
      <button type="button" class="btn ghost" id="agEdit">Editar</button>
      ${agAtivo(a) ? '<button type="button" class="btn danger" id="agCancel">Cancelar agendamento</button>' : ''}
    </div>`);
  $('#agDone')?.addEventListener('click', () => {
    if (!semValores()) return concluirAgenda(a);
    const cur = byId('agenda', a.id) || a; cur.status = 'concluido'; cur.concluidoEm = today(); save(); closeModal(); toast('Serviço marcado como concluído'); render();
  });
  $('#agConf')?.addEventListener('click', () => { a.status = 'confirmado'; save(); closeModal(); render(); });
  $('#agEdit').onclick = () => openForm('agenda', a);
  $('#agCancel')?.addEventListener('click', () => ask('Cancelar este agendamento?', 'Cancelar agendamento').then(ok => { if (ok) { a.status = 'cancelado'; save(); closeModal(); render(); } }));
}
function agChip(a) {
  return `<button type="button" class="ag-chip st-${a.status || 'agendado'}" data-ag="${a.id}">${a.hora ? `<b>${esc(a.hora)}</b> ` : ''}${esc(nameOf('clients', a.cliente) || '—')}<small>${esc(a.local || '')}</small></button>`;
}
function pgAgenda() {
  if (!AGW) AGW = mondayOf(today());
  const days = [...Array(7)].map((_, i) => addDays(AGW, i)), from = days[0], to = days[6], T = today();
  const trucks = DB.trucks.filter(t => t.ativo !== 'nao').sort((a, b) => a.placa.localeCompare(b.placa));
  const items = agBetween(from, to), cts = ctBetween(from, to);
  const grid = trucks.length ? `<table class="ag-grid"><thead><tr><th>Caminhão</th>${days.map(d => `<th class="${d === T ? 'today' : ''}">${weekdayTxt(d)} <span>${fmtDM(d)}</span></th>`).join('')}</tr></thead><tbody>
    ${trucks.map(t => `<tr><td><span class="plate">${esc(t.placa)}</span></td>${days.map(d => {
      const its = items.filter(a => a.caminhao === t.id && a.data <= d && agEnd(a) >= d).sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
      const ct = cts.find(c => c.caminhao === t.id && c.inicio <= d && (!c.fim || c.fim >= d));
      return `<td class="${d === T ? 'today' : ''}">${ct ? `<div class="ag-chip st-contrato" title="Locação mensal">🔒 Locado<small>${esc(nameOf('clients', ct.cliente))}</small></div>` : ''}${its.map(agChip).join('')}<button type="button" class="ag-add" data-new="${t.id}|${d}" title="Agendar">+</button></td>`;
    }).join('')}</tr>`).join('')}</tbody></table>` : '<div class="empty">Cadastre os caminhões para usar a agenda.</div>';
  const prox = DB.agenda.filter(a => agAtivo(a) && agEnd(a) >= T && a.data <= addDays(T, 30)).sort((a, b) => a.data.localeCompare(b.data) || (a.hora || '').localeCompare(b.hora || ''));
  const atras = DB.agenda.filter(a => agAtivo(a) && agEnd(a) < T).sort((a, b) => b.data.localeCompare(a.data));
  const byDay = {}; prox.forEach(a => { const k = a.data < T ? T : a.data; (byDay[k] = byDay[k] || []).push(a); });
  const row = a => `<div class="ag-row" data-ag="${a.id}"><span class="ag-time">${esc(a.hora || '—')}</span><span class="plate">${esc(plateOf(a.caminhao))}</span><span class="grow"><b>${esc(nameOf('clients', a.cliente))}</b> <span class="muted">${esc(a.local || '')}</span>${a.motorista ? ` <span class="muted">· ${esc(nameOf('drivers', a.motorista))}</span>` : ''}</span><span class="tag ${a.status === 'confirmado' ? 'nf' : 'warn'}">${a.status === 'confirmado' ? 'Confirmado' : 'Agendado'}</span></div>`;
  $('#view').innerHTML = `
    <div class="toolbar">
      <button class="btn ghost" id="agPrev">◀</button><b class="ag-range">${fmtDM(from)} a ${fmtDate(to)}</b><button class="btn ghost" id="agNext">▶</button>
      <button class="btn ghost" id="agToday">Hoje</button><span class="grow"></span>
      <button class="btn primary" id="agNew">+ Novo agendamento</button>
    </div>
    <div class="card"><div class="table-wrap">${grid}</div>
      <div class="legend"><span><i style="background:#fff3dc;border:1px solid #e0b25c"></i>Agendado</span><span><i style="background:#e8eefc;border:1px solid #8aa3e6"></i>Confirmado</span><span><i style="background:#e4f5ec;border:1px solid #7cc39b"></i>Concluído</span><span><i style="background:#eee;border:1px solid #bbb"></i>Locado (contrato mensal)</span></div></div>
    ${atras.length ? `<div class="card"><h3>Passaram da data e não foram concluídos <span class="sub">lance o serviço ou cancele</span></h3>${atras.map(row).join('')}</div>` : ''}
    <div class="card"><h3>Próximos 30 dias <span class="sub">${prox.length} agendamento(s)</span></h3>
      ${prox.length ? Object.entries(byDay).map(([d, l]) => `<div class="ag-day">${d === T ? 'Hoje' : d === addDays(T, 1) ? 'Amanhã' : weekdayTxt(d)} · ${fmtDate(d)}</div>${l.map(row).join('')}`).join('') : '<div class="empty">Nada agendado. Clique em “+ Novo agendamento” ou no “+” de um dia na grade.</div>'}
    </div>`;
  $('#agPrev').onclick = () => { AGW = addDays(AGW, -7); render(); };
  $('#agNext').onclick = () => { AGW = addDays(AGW, 7); render(); };
  $('#agToday').onclick = () => { AGW = mondayOf(today()); render(); };
  $('#agNew').onclick = () => openForm('agenda');
  $('#view').onclick = e => {
    const n = e.target.closest('[data-new]'); if (n) { const [t, d] = n.dataset.new.split('|'); openForm('agenda', null, { caminhao: t, data: d, motorista: DB.drivers.find(x => x.caminhaoPadrao === t && x.ativo !== 'nao')?.id || '' }); return; }
    const g = e.target.closest('[data-ag]'); if (g) agendaAcoes(byId('agenda', g.dataset.ag));
  };
}

/* ================= Contratos de locação mensal ================= */
let CTM = null;
function ctMonth(ct, ym) {
  const first = `${ym}-01`, last = dayOf(ym, 31);
  if (ct.inicio > last || (ct.fim && ct.fim < first)) return null;
  const from = ct.inicio > first ? ct.inicio : first, to = ct.fim && ct.fim < last ? ct.fim : last;
  const dias = diffDays(to, from) + 1, diasMes = +last.slice(8);
  return { first, last, from, to, dias, diasMes, parcial: dias < diasMes };
}
const ctCobranca = (ct, ym) => DB.services.find(s => s.contratoId === ct.id && s.competencia === ym);
function ctGerar(ct, ym, opts = {}) {
  const info = ctMonth(ct, ym); if (!info) return null;
  const prop = opts.proporcional ?? info.parcial;
  const base = prop && info.parcial ? Math.round(num(ct.valorMensal) * info.dias / info.diasMes * 100) / 100 : num(ct.valorMensal);
  const exc = Math.max(0, num(opts.horas) - num(ct.franquiaHoras)) * (num(ct.franquiaHoras) ? num(ct.valorHoraExcedente) : 0);
  const s = {
    id: uid(), criado: Date.now(), data: info.from, cliente: ct.cliente, caminhao: ct.caminhao, motorista: ct.motorista || '', local: ct.local || '',
    descricao: `Locação mensal — ${mesLabel(ym, true)}${prop && info.parcial ? ` (proporcional: ${info.dias} de ${info.diasMes} dias)` : ''}`,
    tipo: 'mensal', valorMensal: base, adicionais: exc || '', descAdicionais: exc ? `${fmtN(num(opts.horas) - num(ct.franquiaHoras))} h excedentes × ${money(ct.valorHoraExcedente)}` : '',
    nf: ct.nf || 'sem', situacao: 'pendente', vencimento: opts.vencimento || dayOf(ym, ct.diaVencimento || 10), contratoId: ct.id, competencia: ym,
  };
  s.total = svcTotal(s);
  DB.services.push(s);
  return s;
}
function ctGerarModal(ct, ym) {
  const info = ctMonth(ct, ym), fr = num(ct.franquiaHoras);
  showInfo(`Cobrança de ${mesLabel(ym, true)}`, `
    <p><b>${esc(nameOf('clients', ct.cliente))}</b> · <span class="plate">${esc(plateOf(ct.caminhao))}</span> · ${money(ct.valorMensal)}/mês</p>
    <div class="form-grid">
      ${info.parcial ? `<div class="field full"><label><input type="checkbox" id="ctProp" checked> Cobrar proporcional: ${info.dias} de ${info.diasMes} dias (${fmtDate(info.from)} a ${fmtDate(info.to)})</label></div>` : ''}
      ${fr ? `<div class="field"><label for="ctHoras">Horas usadas no mês</label><input type="number" id="ctHoras" min="0" step="0.5" placeholder="franquia: ${fmtN(fr)} h"><span class="hint">Acima de ${fmtN(fr)} h cobra ${money(ct.valorHoraExcedente)} por hora.</span></div>` : ''}
      <div class="field"><label for="ctVenc">Vencimento</label><input type="date" id="ctVenc" value="${dayOf(ym, ct.diaVencimento || 10)}"></div>
    </div>
    <div class="total-box" style="margin-top:12px"><span>Valor da cobrança</span><b id="ctTot"></b></div>`);
  const calc = () => {
    const prop = $('#ctProp')?.checked ?? false;
    const base = prop && info.parcial ? num(ct.valorMensal) * info.dias / info.diasMes : num(ct.valorMensal);
    const exc = Math.max(0, num($('#ctHoras')?.value) - fr) * (fr ? num(ct.valorHoraExcedente) : 0);
    $('#ctTot').textContent = money(base + exc);
  };
  $('#modalForm').oninput = calc; calc();
  $('.form-actions', $('#modalForm')).insertAdjacentHTML('beforeend', '<button type="button" class="btn primary" id="ctOk">Gerar cobrança</button>');
  $('#ctOk').onclick = () => {
    ctGerar(ct, ym, { proporcional: $('#ctProp')?.checked ?? false, horas: $('#ctHoras')?.value, vencimento: $('#ctVenc').value });
    save(); closeModal(); toast('Cobrança gerada — está em Serviços e em A receber'); render();
  };
}
function pgContratos() {
  if (!CTM) CTM = ymOf(today());
  const ym = CTM, ativos = DB.contracts.filter(c => c.status !== 'encerrado');
  const doMes = DB.contracts.filter(c => ctMonth(c, ym) && (c.status !== 'encerrado' || ctCobranca(c, ym)));
  const gerados = doMes.filter(c => ctCobranca(c, ym)), aGerar = doMes.filter(c => !ctCobranca(c, ym) && c.status !== 'encerrado');
  listView('contracts', {
    top: `<div class="toolbar"><button class="btn ghost" id="ctPrev">◀</button><b class="ag-range">${mesLabel(ym, true)}</b><button class="btn ghost" id="ctNext">▶</button><span class="grow"></span>
        ${aGerar.length ? `<button class="btn green" id="ctAll">Gerar ${aGerar.length} cobrança(s) de ${mesLabel(ym)}</button>` : ''}</div>
      <div class="kpis">${kpi('Contratos ativos', ativos.length, '', 'dark')}${kpi('Receita fixa mensal', money(sum(ativos, 'valorMensal')), 'soma dos contratos ativos', 'green')}
        ${kpi(`Cobrado em ${mesLabel(ym)}`, money(sum(gerados.map(c => ctCobranca(c, ym)), 'total')), `${gerados.length} de ${doMes.length} contrato(s)`, 'red')}${kpi('Falta gerar', aGerar.length, aGerar.length ? 'clique em “Gerar”' : 'tudo em dia', 'amber')}</div>`,
    sort: (a, b) => (a.status === 'encerrado') - (b.status === 'encerrado') || a.inicio.localeCompare(b.inicio),
    cols: [
      { l: 'Cliente', v: c => `<b>${esc(nameOf('clients', c.cliente))}</b>${c.local ? `<br><small class="muted">${esc(c.local)}</small>` : ''}` },
      { l: 'Caminhão', v: c => plateHTML(c.caminhao, '—') + `<br><small class="muted">${c.motorista ? 'com ' + esc(nameOf('drivers', c.motorista)) : 'sem motorista'}</small>` },
      { l: 'Vigência', v: c => `${c.status === 'encerrado' ? '<span class="tag snf">Encerrado</span> ' : ''}${fmtDate(c.inicio)} → ${c.fim ? fmtDate(c.fim) : 'sem prazo'}${c.fim && c.status !== 'encerrado' && diffDays(c.fim, today()) <= 30 && c.fim >= today() ? ' <span class="tag warn">termina logo</span>' : ''}` },
      { l: 'Valor mensal', num: true, v: c => `<b>${money(c.valorMensal)}</b>`, sum: c => c.status !== 'encerrado' ? num(c.valorMensal) : 0 },
      { l: 'Franquia', v: c => num(c.franquiaHoras) ? `${fmtN(c.franquiaHoras)} h + ${money(c.valorHoraExcedente)}/h` : '—' },
      { l: `Cobrança ${mesLabel(ym)}`, v: c => { const s = ctCobranca(c, ym); return s ? `${money(s.total)} <span class="tag ${s.situacao === 'pago' ? 'paid' : 'warn'}">${s.situacao === 'pago' ? 'Pago' : 'Pendente'}</span>` : !ctMonth(c, ym) ? '<span class="muted">fora da vigência</span>' : c.status === 'encerrado' ? '<span class="muted">encerrado</span>' : '<span class="tag pend">A gerar</span>'; } },
    ],
    actions: c => (!ctCobranca(c, ym) && ctMonth(c, ym) && c.status !== 'encerrado' ? `<button class="btn sm green" data-act="gen" data-id="${c.id}">Gerar cobrança</button>` : '') + (Array.isArray(c.anexos) && c.anexos.length ? anexosCount(c) + ' ' : ''),
    onAct: (a, c) => a === 'gen' && ctGerarModal(c, ym),
    after: () => {
      $('#ctPrev').onclick = () => { CTM = ymAdd(CTM, -1); render(); };
      $('#ctNext').onclick = () => { CTM = ymAdd(CTM, 1); render(); };
      $('#ctAll')?.addEventListener('click', () => {
        const com = aGerar.filter(c => num(c.franquiaHoras)), sem = aGerar.filter(c => !num(c.franquiaHoras));
        sem.forEach(c => ctGerar(c, ym));
        if (sem.length) { save(); render(); }
        toast(`${sem.length} cobrança(s) gerada(s)${com.length ? ` — ${com.length} com franquia de horas: gere um a um para informar as horas` : ''}`);
      });
    },
  });
}

/* ================= Contas fixas (despesas que se repetem) ================= */
let CFM = null;
function recOcc(r, ym) {
  const start = ymOf(r.inicio || today()), idx = ymDiff(ym, start);
  if (idx < 0 || (num(r.parcelas) && idx >= num(r.parcelas))) return null;
  const pago = DB.expenses.find(e => e.recorrenteId === r.id && e.competencia === ym);
  if (r.ativo === 'nao' && !pago) return null;
  const venc = dayOf(ym, r.diaVencimento), dd = diffDays(venc, today());
  return { r, ym, venc, pago, parcela: num(r.parcelas) ? `${idx + 1}/${num(r.parcelas)}` : '', lvl: pago ? 'green' : dd < 0 ? 'red' : dd <= 5 ? 'amber' : 'none', dd };
}
const recMonth = ym => DB.recurring.map(r => recOcc(r, ym)).filter(Boolean).sort((a, b) => a.venc.localeCompare(b.venc));
function pagarConta(o) {
  showInfo('Registrar pagamento', `<p><b>${esc(o.r.descricao)}</b>${o.parcela ? ` — parcela ${o.parcela}` : ''} · vence ${fmtDate(o.venc)}</p>
    <div class="form-grid"><div class="field"><label for="pcData">Data do pagamento</label><input type="date" id="pcData" value="${today()}"></div>
    <div class="field"><label for="pcValor">Valor pago (R$)</label><input type="number" step="0.01" id="pcValor" value="${num(o.r.valor)}"></div>
    <div class="field"><label for="pcForma">Forma de pagamento</label><select id="pcForma">${PAY.map(p => `<option${p === o.r.formaPagamento ? ' selected' : ''}>${p}</option>`).join('')}</select></div></div>`);
  $('.form-actions', $('#modalForm')).insertAdjacentHTML('beforeend', '<button type="button" class="btn green" id="pcOk">Confirmar pagamento</button>');
  $('#pcOk').onclick = () => {
    DB.expenses.push({ id: uid(), criado: Date.now(), data: $('#pcData').value || today(), caminhao: o.r.caminhao || '', categoria: o.r.categoria || 'Outros', descricao: o.r.descricao + (o.parcela ? ` (parcela ${o.parcela})` : ` (${mesLabel(o.ym)})`), valor: num($('#pcValor').value), formaPagamento: $('#pcForma').value, recorrenteId: o.r.id, competencia: o.ym });
    save(); closeModal(); toast('Pagamento registrado — entrou em Despesas'); render();
  };
}
function pgContas() {
  if (!CFM) CFM = ymOf(today());
  const occ = recMonth(CFM), tot = sum(occ, o => o.r.valor), pago = sum(occ.filter(o => o.pago), o => o.pago.valor);
  const venc = occ.filter(o => o.lvl === 'red'), aPagar = occ.filter(o => !o.pago);
  const stTag = o => o.pago ? `<span class="tag paid">Pago ${fmtDM(o.pago.data)}</span>` : o.lvl === 'red' ? `<span class="tag pend">Vencida há ${-o.dd} dia(s)</span>` : o.lvl === 'amber' ? `<span class="tag warn">${o.dd === 0 ? 'Vence hoje' : `Vence em ${o.dd} dia(s)`}</span>` : '<span class="tag snf">A vencer</span>';
  listView('recurring', {
    addLabel: 'Nova conta fixa',
    top: `<div class="toolbar"><button class="btn ghost" id="cfPrev">◀</button><b class="ag-range">${mesLabel(CFM, true)}</b><button class="btn ghost" id="cfNext">▶</button></div>
      <div class="kpis">${kpi('Contas do mês', money(tot), `${occ.length} conta(s)`, 'dark')}${kpi('Já pago', money(pago), '', 'green')}${kpi('Falta pagar', money(sum(aPagar, o => o.r.valor)), `${aPagar.length} conta(s)`, 'amber')}${kpi('Vencido', money(sum(venc, o => o.r.valor)), venc.length ? `${venc.length} conta(s) atrasada(s)` : 'nada atrasado', 'red')}</div>
      <div class="card"><h3>Contas de ${mesLabel(CFM, true)}</h3><div class="table-wrap">${occ.length ? tableHTML(occ.map(o => ({ ...o, id: o.r.id })), [
        { l: 'Vencimento', v: o => `${fmtDate(o.venc)} <span class="muted">${weekdayTxt(o.venc)}</span>` },
        { l: 'Conta', v: o => `<b>${esc(o.r.descricao)}</b>${o.parcela ? ` <span class="muted">parcela ${o.parcela}</span>` : ''}` },
        { l: 'Categoria', v: o => esc(o.r.categoria) },
        { l: 'Caminhão', v: o => plateHTML(o.r.caminhao) },
        { l: 'Valor', num: true, v: o => `<b>${money(o.pago ? o.pago.valor : o.r.valor)}</b>`, sum: o => o.pago ? o.pago.valor : o.r.valor },
        { l: 'Situação', v: stTag },
      ], o => o.pago ? `<button class="btn sm ghost" data-undo="${o.r.id}">Desfazer</button>` : `<button class="btn sm green" data-pay="${o.r.id}">Paguei</button>`) : '<div class="empty">Nenhuma conta fixa neste mês. Cadastre abaixo as despesas que se repetem: parcelas, seguro, rastreador, contador, aluguel…</div>'}</div></div>
      <h3 style="margin:22px 0 10px">Contas fixas cadastradas</h3>`,
    sort: (a, b) => (a.ativo === 'nao') - (b.ativo === 'nao') || num(a.diaVencimento) - num(b.diaVencimento),
    cols: [
      { l: 'Descrição', v: r => `<b>${esc(r.descricao)}</b>` },
      { l: 'Categoria', v: r => esc(r.categoria) },
      { l: 'Caminhão', v: r => plateHTML(r.caminhao) },
      { l: 'Dia', num: true, v: r => num(r.diaVencimento) },
      { l: 'Valor', num: true, v: r => money(r.valor), sum: r => r.ativo !== 'nao' ? num(r.valor) : 0 },
      { l: 'Parcelas', v: r => { if (!num(r.parcelas)) return 'todo mês'; const pagas = DB.expenses.filter(e => e.recorrenteId === r.id).length; return `${pagas} de ${num(r.parcelas)} pagas`; } },
      { l: 'Situação', v: r => r.ativo === 'nao' ? '<span class="tag snf">Encerrada</span>' : '<span class="tag paid">Ativa</span>' },
    ],
    after: v => {
      $('#cfPrev').onclick = () => { CFM = ymAdd(CFM, -1); render(); };
      $('#cfNext').onclick = () => { CFM = ymAdd(CFM, 1); render(); };
      v.querySelector('.card').addEventListener('click', e => {
        const p = e.target.closest('[data-pay]'), u = e.target.closest('[data-undo]');
        if (p) pagarConta(occ.find(o => o.r.id === p.dataset.pay));
        if (u) { const o = occ.find(x => x.r.id === u.dataset.undo); ask('Desfazer o pagamento? A despesa lançada será apagada.', 'Desfazer').then(ok => { if (ok) { DB.expenses = DB.expenses.filter(e => e.id !== o.pago.id); save(); render(); } }); }
      });
    },
  });
}

/* ================= Documentos ================= */
function docTarget(d) { return d.sobre === 'caminhao' ? plateHTML(d.caminhao, '—') : d.sobre === 'motorista' ? esc(nameOf('drivers', d.motorista)) : '<span class="muted">Empresa</span>'; }
function docStatus(d) {
  if (!d.validade) return { lvl: 'none', txt: 'sem validade' };
  const ds = dateStatus(d.validade, num(d.avisarDias) || 30);
  return { lvl: ds.lvl, txt: ds.lvl === 'green' ? 'válido até ' + fmtDate(d.validade) : ds.txt };
}
/* O documento mais recente de cada tipo para cada caminhão/motorista (renovação substitui o antigo). */
function docsAtuais() {
  const m = new Map();
  DB.docs.forEach(d => {
    const k = [d.sobre, d.sobre === 'caminhao' ? d.caminhao : d.sobre === 'motorista' ? d.motorista : '', d.tipo].join('|');
    const o = m.get(k);
    if (!o || (d.validade || d.emissao || '') > (o.validade || o.emissao || '')) m.set(k, d);
  });
  return [...m.values()];
}
function docCell(sobre, id, tipo) {
  const d = docsAtuais().find(x => x.sobre === sobre && (sobre === 'caminhao' ? x.caminhao : x.motorista) === id && x.tipo === tipo);
  let val = d?.validade, av = num(d?.avisarDias) || 30, fonte = d ? 'doc' : '';
  if (!d) { // aproveita datas do cadastro
    const t = sobre === 'caminhao' ? byId('trucks', id) : byId('drivers', id);
    val = tipo === 'CRLV / licenciamento' ? t?.vencLicenciamento : tipo === 'Seguro do veículo' ? t?.vencSeguro : tipo === 'CNH' ? t?.cnhValidade : '';
    if (val) fonte = 'cad';
  }
  if (!val) return `<button type="button" class="doc-cell miss" data-adddoc="${sobre}|${id}|${esc(tipo)}" title="Cadastrar">+ cadastrar</button>`;
  const ds = dateStatus(val, av);
  return `<button type="button" class="doc-cell tag ${tagCls(ds.lvl)}" ${d ? `data-editdoc="${d.id}"` : `data-adddoc="${sobre}|${id}|${esc(tipo)}"`} title="${esc(ds.txt)}">${ds.lvl === 'red' ? 'Vencido' : fmtDate(val)}${d && d.anexos?.length ? ' 📎' : ''}</button>`;
}
function pgDocumentos() {
  const atuais = docsAtuais(), st = atuais.map(docStatus);
  const nV = st.filter(s => s.lvl === 'red').length, nA = st.filter(s => s.lvl === 'amber').length, nOk = st.filter(s => s.lvl === 'green').length;
  const trucks = DB.trucks.filter(t => t.ativo !== 'nao'), drivers = DB.drivers.filter(d => d.ativo !== 'nao');
  const matriz = (sobre, rows, label) => rows.length ? `<div class="table-wrap"><table class="doc-matrix"><thead><tr><th>${label}</th>${DOC_MATRIZ[sobre].map(t => `<th>${esc(DOC_CURTO[t] || t)}</th>`).join('')}</tr></thead><tbody>
    ${rows.map(r => `<tr><td>${sobre === 'caminhao' ? `<span class="plate">${esc(r.placa)}</span>` : `<b>${esc(r.nome)}</b>`}</td>${DOC_MATRIZ[sobre].map(t => `<td>${docCell(sobre, r.id, t)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nenhum cadastrado.</div>';
  listView('docs', {
    top: `<div class="kpis">${kpi('Vencidos', nV, nV ? 'regularize antes de trabalhar' : 'nenhum', 'red')}${kpi('Vencendo', nA, 'dentro do prazo de aviso', 'amber')}${kpi('Em dia', nOk, '', 'green')}${kpi('Arquivos anexados', DB.docs.filter(d => d.anexos?.length).length, `de ${DB.docs.length} documento(s)`, 'dark')}</div>
      <div class="card"><h3>Caminhões e equipamentos <span class="sub">clique numa data para ver ou renovar</span></h3>${matriz('caminhao', trucks, 'Caminhão')}</div>
      <div class="card"><h3>Motoristas e operadores</h3>${matriz('motorista', drivers, 'Motorista')}</div>
      <h3 style="margin:22px 0 10px">Todos os documentos</h3>`,
    filters: `<select id="fDs"><option value="">Todos</option><option value="caminhao">Caminhões</option><option value="motorista">Motoristas</option><option value="empresa">Empresa</option></select>
      <select id="fDv"><option value="">Qualquer situação</option><option value="red">Vencidos</option><option value="amber">Vencendo</option><option value="green">Em dia</option></select>`,
    filter: d => (!$('#fDs').value || d.sobre === $('#fDs').value) && (!$('#fDv').value || docStatus(d).lvl === $('#fDv').value),
    sort: (a, b) => (a.validade || '9999').localeCompare(b.validade || '9999'),
    cols: [
      { l: 'Situação', v: d => { const s = docStatus(d); const atual = atuais.includes(d); return !atual ? '<span class="tag snf">Substituído</span>' : s.lvl === 'none' ? '<span class="tag snf">Sem validade</span>' : `<span class="tag ${tagCls(s.lvl)}">${s.lvl === 'red' ? 'Vencido' : s.lvl === 'amber' ? 'Vencendo' : 'Em dia'}</span>`; } },
      { l: 'Documento', v: d => `<b>${esc(d.tipo)}</b>${d.numero ? `<br><small class="muted">Nº ${esc(d.numero)}</small>` : ''}` },
      { l: 'De', v: docTarget },
      { l: 'Emitido por', wrap: true, v: d => esc(d.emissor) },
      { l: 'Emissão', v: d => fmtDate(d.emissao) || '—' },
      { l: 'Validade', v: d => fmtDate(d.validade) || '—' },
      { l: 'Arquivo', v: d => anexosCount(d) || '<span class="muted">—</span>' },
    ],
    after: v => v.onclick = (e => {
      const a = e.target.closest('[data-adddoc]'), ed = e.target.closest('[data-editdoc]');
      if (a) { const [sobre, id, tipo] = a.dataset.adddoc.split('|'); openForm('docs', null, { sobre, tipo, [sobre === 'caminhao' ? 'caminhao' : 'motorista']: id }); }
      if (ed) openForm('docs', byId('docs', ed.dataset.editdoc));
    }),
  });
}

/* ================= Alertas, avisos do menu e painel ================= */
function extraAlerts() {
  const out = [], T = today();
  const semLanc = DB.agenda.filter(a => a.status === 'concluido' && !a.servicoId && a.concluidoEm);
  if (semLanc.length) out.unshift({ lvl: 'amber', txt: `🏗️ ${semLanc.length} serviço(s) concluído(s) pelo operador sem cobrança lançada`, sub: 'Abra na agenda e clique em “Lançar o serviço”', go: 'agenda', top: true });
  docsAtuais().forEach(d => {
    const s = docStatus(d); if (s.lvl !== 'red' && s.lvl !== 'amber') return;
    const quem = d.sobre === 'caminhao' ? plateOf(d.caminhao) : d.sobre === 'motorista' ? nameOf('drivers', d.motorista) : 'Empresa';
    out.push({ lvl: s.lvl, txt: `📄 ${quem} — ${d.tipo}`, sub: s.txt, go: 'documentos' });
  });
  for (let i = -3; i <= 0; i++) recMonth(ymAdd(ymOf(T), i)).forEach(o => {
    if (o.lvl === 'red' || o.lvl === 'amber') out.push({ lvl: o.lvl, txt: `🧾 ${o.r.descricao}${o.parcela ? ' (' + o.parcela + ')' : ''}`, sub: `${money(o.r.valor)} — ${o.lvl === 'red' ? `vencida em ${fmtDate(o.venc)}` : o.dd === 0 ? 'vence hoje' : `vence em ${o.dd} dia(s)`}`, go: 'contas' });
  });
  const ym = ymOf(T);
  DB.contracts.filter(c => c.status !== 'encerrado').forEach(c => {
    if (ctMonth(c, ym) && !ctCobranca(c, ym)) out.push({ lvl: 'amber', txt: `📑 Gerar cobrança de ${mesLabel(ym)} — ${nameOf('clients', c.cliente)}`, sub: `${plateOf(c.caminhao)} · ${money(c.valorMensal)}`, go: 'contratos' });
    if (c.fim && c.fim >= T && diffDays(c.fim, T) <= 30) out.push({ lvl: 'amber', txt: `📑 Contrato de ${nameOf('clients', c.cliente)} termina em ${fmtDate(c.fim)}`, sub: 'renovar ou encerrar', go: 'contratos' });
  });
  DB.quotes.filter(q => q.status === 'enviado' && q.enviadoEm && diffDays(T, q.enviadoEm) >= 4).forEach(q => out.push({ lvl: 'amber', txt: `💬 Cobrar resposta do orçamento ${quoteNo(q)}`, sub: `${nameOf('clients', q.cliente)} · ${money(quoteTotal(q))} · enviado há ${diffDays(T, q.enviadoEm)} dias`, go: 'orcamentos' }));
  const atras = DB.agenda.filter(a => agAtivo(a) && agEnd(a) < T);
  if (atras.length) out.push({ lvl: 'amber', txt: `📅 ${atras.length} agendamento(s) passado(s) sem concluir`, sub: 'lance o serviço para entrar no faturamento', go: 'agenda' });
  return out;
}
function extraBadges() {
  const T = today(), ym = ymOf(T);
  return {
    agenda: DB.agenda.filter(a => agAtivo(a) && a.data <= T && agEnd(a) >= T).length,
    orcamentos: DB.quotes.filter(q => q.status === 'enviado').length,
    contratos: DB.contracts.filter(c => c.status !== 'encerrado' && ctMonth(c, ym) && !ctCobranca(c, ym)).length,
    contas: [-1, 0].reduce((n, i) => n + recMonth(ymAdd(ym, i)).filter(o => o.lvl === 'red' || o.lvl === 'amber').length, 0),
    documentos: docsAtuais().filter(d => ['red', 'amber'].includes(docStatus(d).lvl)).length,
  };
}
function painelAgendaHTML() {
  const T = today(), l = DB.agenda.filter(a => agAtivo(a) && agEnd(a) >= T && a.data <= addDays(T, 6)).sort((a, b) => a.data.localeCompare(b.data) || (a.hora || '').localeCompare(b.hora || ''));
  return `<div class="card"><h3>Agenda — próximos 7 dias <span class="sub"><a href="#agenda">abrir agenda</a></span></h3>${l.length ? l.slice(0, 7).map(a => `<div class="ag-row" data-ag="${a.id}"><span class="ag-time">${a.data <= T ? 'Hoje' : a.data === addDays(T, 1) ? 'Amanhã' : weekdayTxt(a.data) + ' ' + fmtDM(a.data)}<br><small>${esc(a.hora || '')}</small></span><span class="plate">${esc(plateOf(a.caminhao))}</span><span class="grow"><b>${esc(nameOf('clients', a.cliente))}</b><br><small class="muted">${esc(a.local || '')}</small></span></div>`).join('') + (l.length > 7 ? `<p class="muted">+ ${l.length - 7} agendamento(s)</p>` : '') : '<div class="empty">Nada agendado para os próximos dias.</div>'}</div>`;
}
function painelPrevisaoHTML() {
  const T = today(), ym = ymOf(T), fim = dayOf(ym, 31);
  const receber = DB.services.filter(s => s.situacao !== 'pago' && (s.vencimento || s.data) <= fim);
  const contratos = DB.contracts.filter(c => c.status !== 'encerrado' && ctMonth(c, ym) && !ctCobranca(c, ym));
  const contas = recMonth(ym).filter(o => !o.pago);
  const ent = sum(receber, 'total') + sum(contratos, 'valorMensal'), sai = sum(contas, o => o.r.valor), saldo = ent - sai;
  return `<div class="card"><h3>Previsão de caixa — ${mesLabel(ym, true)}</h3>
    <div class="prev-row"><span>A receber de clientes (atrasados + vencendo no mês)</span><b class="pos">${money(sum(receber, 'total'))}</b></div>
    <div class="prev-row"><span>Contratos mensais ainda a cobrar</span><b class="pos">${money(sum(contratos, 'valorMensal'))}</b></div>
    <div class="prev-row"><span>Contas fixas a pagar</span><b class="neg">- ${money(sai)}</b></div>
    <div class="prev-row total"><span>Saldo previsto</span><b class="${saldo < 0 ? 'neg' : 'pos'}">${money(saldo)}</b></div>
    <p class="muted" style="margin-bottom:0">Não inclui diesel, manutenção e pagamento de motoristas, que variam no mês.</p></div>`;
}

/* ================= Logo da empresa ================= */
async function logoFromFile(file) {
  const bmp = await createImageBitmap(file);
  // PNG mantém o fundo transparente; diminui até caber (a logo fica salva junto com as configurações)
  for (const max of [600, 480, 380, 300]) {
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s);
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, cv.width, cv.height);
    const url = cv.toDataURL('image/png');
    if (url.length < 300e3 || max === 300) return url;
  }
}

/* ================= Dados de exemplo dos módulos novos ================= */
function demoExtras(D, add, rnd) {
  const T = today(), ym = ymOf(T), [t0, t1, t2] = D.trucks, [d0, d1, d2] = D.drivers, cli = D.clients;
  // caminhão locado por mês + contrato
  const t3 = add('trucks', { placa: 'MNK4E56', modelo: 'Mercedes Axor 2544', ano: '2020', munck: 'Munck 40 t·m', km: 121500, ativo: 'sim', vencSeguro: addDays(T, 210), vencLicenciamento: addDays(T, 160) });
  const ct = add('contracts', { cliente: cli[1].id, caminhao: t3.id, motorista: '', inicio: addDays(`${ymAdd(ym, -4)}-01`, 11), fim: '', local: 'Centro de distribuição — Duque de Caxias', valorMensal: 18500, diaVencimento: 10, franquiaHoras: 200, valorHoraExcedente: 120, nf: 'com', status: 'ativo', condicoes: 'Diesel por conta do cliente. Manutenção preventiva por conta da locadora, aos sábados.' });
  for (let i = -4; i <= -1; i++) {
    const s = ctGerarDemo(D, ct, ymAdd(ym, i), i === -2 ? 214 : 0);
    if (s) { s.situacao = 'pago'; s.dataPagamento = addDays(s.vencimento, 2); s.formaPagamento = 'Transferência'; }
  }
  // contas fixas, ligando as despesas mensais que o exemplo já criou
  const inicio = D.expenses.reduce((m, e) => e.data < m ? e.data : m, T);
  const rec = (o, match) => { const r = add('recurring', { ativo: 'sim', formaPagamento: 'Boleto', inicio, ...o }); D.expenses.filter(match).forEach(e => { e.recorrenteId = r.id; e.competencia = ymOf(e.data); }); return r; };
  [t0, t1, t2].forEach(t => {
    rec({ descricao: 'Seguro ' + t.placa, categoria: 'Seguro', caminhao: t.id, valor: 780, diaVencimento: 5, parcelas: 12 }, e => e.caminhao === t.id && e.categoria === 'Seguro');
    rec({ descricao: 'Rastreador ' + t.placa, categoria: 'Rastreador', caminhao: t.id, valor: 119.9, diaVencimento: 5 }, e => e.caminhao === t.id && e.categoria === 'Rastreador');
  });
  rec({ descricao: 'Contador', categoria: 'Contador / impostos', caminhao: '', valor: 650, diaVencimento: 5, formaPagamento: 'Pix' }, e => e.categoria === 'Contador / impostos');
  const fin = rec({ descricao: 'Financiamento ' + t1.placa, categoria: 'Financiamento / parcela', caminhao: t1.id, valor: 4850, diaVencimento: 5, parcelas: 48, inicio: `${ymAdd(ym, -17)}-05` }, e => e.categoria === 'Financiamento / parcela');
  rec({ descricao: 'Aluguel do pátio', categoria: 'Aluguel / pátio', caminhao: '', valor: 2500, diaVencimento: 10, inicio: `${ym}-01`, formaPagamento: 'Pix' }, () => false);
  rec({ descricao: 'Financiamento ' + t3.placa, categoria: 'Financiamento / parcela', caminhao: t3.id, valor: 5200, diaVencimento: 20, parcelas: 60, inicio: `${ym}-01` }, () => false);
  void fin;
  // orçamentos
  const pros = add('clients', { nome: 'Shopping Nova Era', telefone: '(21) 98000-1122', contato: 'Ricardo (manutenção)' });
  const q = (o) => add('quotes', { validade: addDays(o.data, 15), condicoes: D.settings.condicoesOrcamento || '', ...o, total: 0 });
  q({ numero: 101, data: addDays(T, -21), cliente: cli[3].id, descricao: 'Retirada de caixa d’água antiga e colocação de nova (5.000 L)', local: 'Recreio - Rio', tipo: 'hora', valorHora: 280, horas: 4, mobilizacao: 250, status: 'recusado', nf: 'sem' });
  const q2 = q({ numero: 102, data: addDays(T, -6), cliente: cli[4].id, caminhao: t1.id, descricao: 'Içamento de 3 condensadoras de ar-condicionado para a cobertura', local: 'Condomínio Vista Mar — Barra da Tijuca', dataPrevista: addDays(T, 2), tipo: 'diaria', valorDiaria: 1900, diarias: 1, mobilizacao: 300, status: 'aprovado', nf: 'com' });
  q({ numero: 103, data: addDays(T, -7), enviadoEm: addDays(T, -7), cliente: pros.id, descricao: 'Remoção e reposicionamento de geradores no estacionamento (operação noturna)', local: 'Shopping Nova Era — Nova Iguaçu', dataPrevista: addDays(T, 12), tipo: 'hora', valorHora: 340, horas: 6, mobilizacao: 400, adicionais: 300, descAdicionais: 'Sinaleiro / adicional noturno', status: 'enviado', nf: 'com' });
  q({ numero: 104, data: addDays(T, -2), enviadoEm: addDays(T, -2), cliente: cli[0].id, caminhao: t2.id, descricao: 'Montagem de estrutura metálica de galpão — vigas de até 9 m', local: 'Itaguaí - RJ', dataPrevista: addDays(T, 9), tipo: 'diaria', valorDiaria: 2300, diarias: 3, mobilizacao: 600, desconto: 300, status: 'enviado', nf: 'com' });
  q({ numero: 105, data: T, cliente: cli[2].id, descricao: 'Descarga de bobinas de aço', local: 'Duque de Caxias - RJ', tipo: 'hora', valorHora: 300, horas: 5, status: 'rascunho', nf: 'com' });
  D.quotes.forEach(x => x.total = quoteTotal(x));
  // agenda
  const ag = (o) => add('agenda', { status: 'agendado', nf: 'sem', ...o });
  ag({ data: addDays(T, -1), hora: '07:30', caminhao: t0.id, motorista: d0.id, cliente: cli[0].id, local: 'Barra da Tijuca - Rio', descricao: 'Içamento de ar-condicionado central', tipo: 'hora', valorHora: 290, horas: 5, status: 'confirmado' });
  ag({ data: T, hora: '08:00', caminhao: t0.id, motorista: d0.id, cliente: cli[2].id, local: 'Av. Brasil, 8.000 — Penha', contatoLocal: 'Sérgio (21) 97777-1234', descricao: 'Descarga de 2 máquinas CNC', tipo: 'hora', valorHora: 300, horas: 4, status: 'confirmado', nf: 'com' });
  ag({ data: addDays(T, 1), hora: '13:00', caminhao: t2.id, motorista: d2.id, cliente: cli[3].id, local: 'Recreio - Rio', descricao: 'Colocação de piscina de fibra', tipo: 'hora', valorHora: 280, horas: 3 });
  const a3 = ag({ data: addDays(T, 2), hora: '07:00', caminhao: t1.id, motorista: d1.id, cliente: cli[4].id, local: 'Condomínio Vista Mar — Barra da Tijuca', contatoLocal: 'Síndico Paulo (21) 96666-0000', descricao: q2.descricao, tipo: 'diaria', valorDiaria: 1900, diarias: 1, adicionais: 300, nf: 'com', orcamentoId: q2.id, status: 'confirmado' });
  q2.agendaId = a3.id;
  ag({ data: addDays(T, 4), dataFim: addDays(T, 5), hora: '07:00', caminhao: t0.id, motorista: d0.id, cliente: cli[0].id, local: 'Niterói - RJ', descricao: 'Montagem de estrutura — 2 diárias', tipo: 'diaria', valorDiaria: 2100, diarias: 2 });
  ag({ data: addDays(T, 8), hora: '09:00', caminhao: t2.id, motorista: d2.id, cliente: cli[1].id, local: 'Porto do Rio - Caju', descricao: 'Movimentação de containers', tipo: 'hora', valorHora: 270, horas: 6 });
  // documentos
  const doc = o => add('docs', { avisarDias: 30, ...o });
  [[t0, 140], [t1, 65], [t2, -6], [t3, 220]].forEach(([t, v], i) => {
    doc({ tipo: 'Laudo de inspeção do munck', sobre: 'caminhao', caminhao: t.id, numero: 'LI-' + (2300 + i), emissor: 'Eng. Marcos Teixeira — CREA-RJ', emissao: addDays(T, v - 365), validade: addDays(T, v) });
    doc({ tipo: 'ART do equipamento', sobre: 'caminhao', caminhao: t.id, numero: 'RJ2026' + (40110 + i), emissor: 'CREA-RJ', emissao: addDays(T, v - 365), validade: addDays(T, v) });
    doc({ tipo: 'Tacógrafo (aferição Inmetro)', sobre: 'caminhao', caminhao: t.id, emissor: 'Posto credenciado Inmetro', emissao: addDays(T, -300 + i * 40), validade: addDays(T, 430 - 300 + i * 40 - (i === 1 ? 110 : 0)) });
    doc({ tipo: 'RNTRC / ANTT', sobre: 'caminhao', caminhao: t.id, numero: '0' + (5512340 + i), emissor: 'ANTT', emissao: addDays(T, -500), validade: addDays(T, 1300) });
  });
  [[d0, 400, 300], [d1, 22, 160], [d2, 290, 75]].forEach(([d, nr11, tox]) => {
    doc({ tipo: 'Certificado de operador de munck (NR-11)', sobre: 'motorista', motorista: d.id, emissor: 'Centro de Treinamento Rio Seguro', emissao: addDays(T, nr11 - 730), validade: addDays(T, nr11) });
    doc({ tipo: 'Exame toxicológico', sobre: 'motorista', motorista: d.id, emissor: 'Laboratório credenciado', emissao: addDays(T, tox - 913), validade: addDays(T, tox) });
    doc({ tipo: 'ASO (exame médico)', sobre: 'motorista', motorista: d.id, emissor: 'Clínica do Trabalho', emissao: addDays(T, -200), validade: addDays(T, 165) });
  });
  void rnd;
}
function ctGerarDemo(D, ct, ym, horas) {
  const keep = DB; DB = D; try { return ctGerar(ct, ym, { horas }); } finally { DB = keep; }
}
