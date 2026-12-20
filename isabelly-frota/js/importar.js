/* Importar e exportar planilhas (Excel .xlsx/.xls, .csv, .ods).
   Carregado antes de app.js; usa as funções de app.js só na hora do clique. */
'use strict';

const XLSX_URL = 'js/vendor/xlsx.full.min.js';   // SheetJS 0.18.5 (Apache-2.0), guardado junto com o sistema
let xlsxPromise = null;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (!xlsxPromise) xlsxPromise = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = XLSX_URL;
    sc.onload = () => window.XLSX ? res(window.XLSX) : rej(new Error('biblioteca não carregou'));
    sc.onerror = () => { xlsxPromise = null; rej(new Error('componente de planilhas não encontrado')); };
    document.head.appendChild(sc);
  });
  return xlsxPromise;
}

/* Colunas de cada cadastro: [campo, título no modelo, outros nomes aceitos na planilha] */
const IMP = {
  clients: {
    sheet: 'Clientes', key: r => normTxt(r.documento) ? 'd' + onlyDigits(r.documento) : 'n' + normTxt(r.nome), cols: [
      ['nome', 'Nome / razão social', ['nome', 'cliente', 'razao social', 'nome fantasia', 'empresa', 'nome cliente']],
      ['documento', 'CPF / CNPJ', ['cpf', 'cnpj', 'cpf cnpj', 'documento', 'doc']],
      ['telefone', 'Telefone / WhatsApp', ['telefone', 'celular', 'whatsapp', 'fone', 'tel', 'telefone 1', 'contato telefone']],
      ['contato', 'Pessoa de contato', ['contato', 'responsavel', 'nome contato']],
      ['email', 'E-mail', ['email', 'e mail']],
      ['endereco', 'Endereço', ['endereco', 'logradouro', 'rua', 'endereco completo']],
      ['_bairro', 'Bairro', ['bairro']],
      ['_cidade', 'Cidade', ['cidade', 'municipio']],
      ['_uf', 'UF', ['uf', 'estado']],
      ['_cep', 'CEP', ['cep']],
      ['valorHoraPadrao', 'Valor da hora combinado (opcional)', ['valor hora (r$)', 'valor da hora (r$)', 'valor hora', 'valor da hora', 'preco hora', 'hora']],
      ['valorDiariaPadrao', 'Valor da diária combinada (opcional)', ['valor diaria (r$)', 'valor da diaria (r$)', 'valor diaria', 'valor da diaria', 'preco diaria', 'diaria']],
      ['obs', 'Observações', ['observacoes', 'observacao', 'obs']],
    ]
  },
  trucks: {
    sheet: 'Caminhões', key: r => 'p' + plateKey(r.placa), cols: [
      ['placa', 'Placa', ['placa', 'placa veiculo']],
      ['modelo', 'Modelo / marca', ['modelo', 'marca', 'marca modelo', 'veiculo', 'caminhao']],
      ['ano', 'Ano', ['ano', 'ano modelo', 'ano fabricacao']],
      ['munck', 'Munck / capacidade', ['munck', 'guindaste', 'capacidade', 'guindauto']],
      ['km', 'KM atual', ['km', 'km atual', 'quilometragem', 'hodometro']],
      ['vencSeguro', 'Vencimento do seguro', ['vencimento seguro', 'seguro', 'venc seguro']],
      ['vencLicenciamento', 'Vencimento licenciamento / IPVA', ['licenciamento', 'ipva', 'vencimento licenciamento', 'crlv', 'venc licenciamento']],
      ['obs', 'Observações', ['observacoes', 'observacao', 'obs']],
    ]
  },
  drivers: {
    sheet: 'Motoristas', key: r => normTxt(r.cpf) ? 'c' + onlyDigits(r.cpf) : 'n' + normTxt(r.nome), cols: [
      ['nome', 'Nome', ['nome', 'motorista', 'nome motorista', 'operador']],
      ['telefone', 'Telefone / WhatsApp', ['telefone', 'celular', 'whatsapp', 'fone', 'tel']],
      ['cpf', 'CPF', ['cpf']],
      ['cnh', 'Nº da CNH', ['cnh', 'numero cnh', 'registro cnh', 'n cnh']],
      ['cnhValidade', 'Validade da CNH', ['validade cnh', 'vencimento cnh', 'validade', 'venc cnh']],
      ['valorPagamento', 'Valor da diária / % / salário', ['diaria', 'valor diaria', 'valor', 'salario', 'comissao']],
      ['caminhaoPadrao', 'Caminhão (placa)', ['placa', 'caminhao', 'veiculo']],
      ['pix', 'Chave Pix', ['pix', 'chave pix']],
      ['obs', 'Observações', ['observacoes', 'observacao', 'obs']],
    ]
  },
  services: {
    sheet: 'Serviços', key: r => [r.data, r.cliente, r.caminhao, num(r.total).toFixed(2)].join('|'), cols: [
      ['data', 'Data', ['data', 'dia', 'data servico', 'data do servico']],
      ['cliente', 'Cliente', ['cliente', 'nome cliente', 'razao social', 'nome']],
      ['caminhao', 'Placa', ['placa', 'caminhao', 'veiculo']],
      ['motorista', 'Motorista', ['motorista', 'operador']],
      ['local', 'Local', ['local', 'endereco', 'obra', 'local atendimento']],
      ['descricao', 'Descrição', ['descricao', 'servico', 'servico realizado']],
      ['valorHora', 'Valor da hora', ['valor hora', 'valor da hora', 'preco hora']],
      ['horas', 'Horas', ['horas', 'qtd horas', 'horas trabalhadas', 'quantidade horas']],
      ['valorDiaria', 'Valor da diária', ['valor diaria', 'valor da diaria', 'preco diaria']],
      ['diarias', 'Diárias', ['diarias', 'qtd diarias', 'quantidade diarias']],
      ['pedagio', 'Pedágio', ['pedagio', 'pedagios']],
      ['adicionais', 'Adicionais', ['adicionais', 'valores adicionais', 'extras', 'adicional']],
      ['desconto', 'Desconto', ['desconto']],
      ['total', 'Total cobrado', ['total', 'valor total', 'valor cobrado', 'valor', 'total cobrado']],
      ['nf', 'Nota fiscal (sim/não)', ['nota fiscal', 'nf', 'nota', 'com nota', 'nota fiscal sim nao']],
      ['nfNumero', 'Nº da nota', ['numero nf', 'numero nota', 'n nf', 'n nota', 'numero nota fiscal']],
      ['situacao', 'Situação (pago/pendente)', ['situacao', 'status', 'pago', 'situacao pago pendente']],
      ['vencimento', 'Vencimento', ['vencimento', 'data vencimento']],
      ['dataPagamento', 'Data do pagamento', ['data pagamento', 'pago em', 'data recebimento']],
      ['formaPagamento', 'Forma de pagamento', ['forma pagamento', 'pagamento', 'forma']],
      ['obs', 'Observações', ['observacoes', 'observacao', 'obs']],
    ]
  },
  fuel: {
    sheet: 'Diesel', key: r => [r.data, r.caminhao, num(r.total).toFixed(2)].join('|'), cols: [
      ['data', 'Data', ['data', 'dia']],
      ['caminhao', 'Placa', ['placa', 'caminhao', 'veiculo']],
      ['litros', 'Litros', ['litros', 'quantidade', 'qtd litros', 'lts']],
      ['precoLitro', 'Preço por litro', ['preco litro', 'valor litro', 'preco', 'r litro']],
      ['total', 'Valor total', ['total', 'valor total', 'valor']],
      ['km', 'KM', ['km', 'hodometro', 'quilometragem']],
      ['posto', 'Posto', ['posto', 'local', 'fornecedor']],
      ['formaPagamento', 'Forma de pagamento', ['forma pagamento', 'pagamento']],
    ]
  },
  maint: {
    sheet: 'Manutenção', key: r => [r.data, r.caminhao, r.tipo, num(r.valor).toFixed(2)].join('|'), cols: [
      ['data', 'Data', ['data', 'dia']],
      ['caminhao', 'Placa', ['placa', 'caminhao', 'veiculo']],
      ['tipo', 'Tipo', ['tipo', 'tipo manutencao', 'categoria']],
      ['descricao', 'O que foi feito', ['descricao', 'servico', 'o que foi feito', 'pecas']],
      ['oficina', 'Oficina', ['oficina', 'fornecedor', 'mecanico']],
      ['km', 'KM', ['km', 'hodometro', 'quilometragem']],
      ['valor', 'Valor', ['valor', 'total', 'valor total', 'custo']],
      ['proxData', 'Próxima (data)', ['proxima data', 'proxima', 'proxima manutencao']],
      ['proxKm', 'Próxima (KM)', ['proximo km', 'proxima km', 'km proxima']],
    ]
  },
  expenses: {
    sheet: 'Despesas', key: r => [r.data, r.caminhao, r.categoria, num(r.valor).toFixed(2), normTxt(r.descricao)].join('|'), cols: [
      ['data', 'Data', ['data', 'dia', 'vencimento']],
      ['caminhao', 'Placa (vazio = frota geral)', ['placa', 'caminhao', 'veiculo']],
      ['categoria', 'Categoria', ['categoria', 'tipo', 'conta']],
      ['descricao', 'Descrição', ['descricao', 'historico', 'detalhe']],
      ['valor', 'Valor', ['valor', 'total', 'valor total']],
      ['formaPagamento', 'Forma de pagamento', ['forma pagamento', 'pagamento']],
    ]
  },
  dpay: {
    sheet: 'Pag. motoristas', key: r => [r.data, r.motorista, num(r.valor).toFixed(2)].join('|'), cols: [
      ['data', 'Data', ['data', 'dia', 'data pagamento']],
      ['motorista', 'Motorista', ['motorista', 'nome']],
      ['caminhao', 'Placa', ['placa', 'caminhao']],
      ['tipo', 'Tipo', ['tipo']],
      ['referencia', 'Referente a', ['referente', 'referencia', 'referente a']],
      ['valor', 'Valor', ['valor', 'total']],
      ['formaPagamento', 'Forma de pagamento', ['forma pagamento', 'pagamento']],
    ]
  },
};
const IMP_ORDER = ['clients', 'trucks', 'drivers', 'services', 'fuel', 'maint', 'expenses', 'dpay'];

/* ---------- normalização ---------- */
const normTxt = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const normHead = v => normTxt(v).split(' ').filter(w => !['de', 'da', 'do', 'das', 'dos', 'e', 'r'].includes(w)).join(' ');
const onlyDigits = v => String(v ?? '').replace(/\D/g, '');
const plateKey = v => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function parseNum(v) {
  if (typeof v === 'number') return isFinite(v) ? v : '';
  let s = String(v ?? '').replace(/R\$|\s|%/gi, '');
  if (!s) return '';
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isFinite(n) ? n : '';
}
function parseDate(v) {
  if (v === '' || v == null) return '';
  if (typeof v === 'number' && v > 20000 && v < 80000) { // número de série do Excel
    const d = new Date(Math.round((v - 25569) * 864e5));
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  if (v instanceof Date && !isNaN(v)) return toISO(v);
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
  if (m) { let y = +m[3]; if (y < 100) y += 2000; if (+m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) return `${y}-${pad(+m[2])}-${pad(+m[1])}`; }
  return '';
}
const yes = v => /^(s|sim|x|yes|y|1|true|com|pago|paga|quitado|ok|recebido)\b/.test(normTxt(v));
const phoneFmt = v => { const d = onlyDigits(v); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : String(v ?? '').trim(); };

/* ---------- leitura do arquivo ---------- */
function sheetRows(XL, ws) {
  const rows = XL.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false });
  let h = rows.findIndex((r, i) => i < 15 && r.filter(c => String(c).trim() !== '').length >= 2);
  if (h < 0) h = 0;
  const heads = (rows[h] || []).map((c, i) => String(c).trim() || `Coluna ${i + 1}`);
  const data = rows.slice(h + 1).filter(r => r.some(c => String(c).trim() !== ''));
  return { heads, data };
}
function autoMap(c, heads) {
  const sortT = t => t.split(' ').sort().join(' ');
  const map = {}, used = new Set(), nh = heads.map(h => sortT(normHead(h)));
  IMP[c].cols.forEach(([k, label, syn]) => {
    const cands = [normHead(label), ...syn.map(normHead)].map(sortT);
    for (const cand of cands) {
      const i = nh.findIndex((h, j) => !used.has(j) && h === cand);
      if (i >= 0) { map[k] = i; used.add(i); return; }
    }
  });
  return map;
}

/* Converte as linhas da planilha em registros, achando ou criando clientes/caminhões/motoristas pelo nome ou placa. */
function buildImport(c, heads, data, map) {
  const E = ENT[c], fieldType = k => (E.fields.find(f => f.k === k) || {}).t || (k === 'total' ? 'money' : undefined);
  const created = { clients: [], trucks: [], drivers: [] };
  const findRef = (coll, raw) => {
    const s = String(raw ?? '').trim(); if (!s) return '';
    const key = coll === 'trucks' ? plateKey(s) : normTxt(s);
    const match = r => coll === 'trucks' ? plateKey(r.placa) === key : normTxt(r.nome) === key;
    let r = DB[coll].find(match) || created[coll].find(match);
    if (!r) {
      r = coll === 'trucks' ? { id: uid(), criado: Date.now(), placa: key, ativo: 'sim' } : coll === 'drivers' ? { id: uid(), criado: Date.now(), nome: s, ativo: 'sim', tipoPagamento: 'diaria' } : { id: uid(), criado: Date.now(), nome: s };
      created[coll].push(r);
    }
    return r.id;
  };
  const existingKeys = new Map();
  DB[c].forEach(r => existingKeys.set(IMP[c].key(r), r));
  const seenKeys = new Set();
  const out = { novos: [], atualizados: [], duplicados: 0, invalidos: [], created };
  data.forEach((row, idx) => {
    const r = {}, refs = {};
    Object.entries(map).forEach(([k, i]) => {
      if (i === '' || i == null) return;
      const v = row[i];
      if (v === '' || v == null) return;
      if (k.startsWith('_')) { r[k] = String(v).trim(); return; }
      const t = fieldType(k);
      if (t === 'money' || t === 'number') { const n = parseNum(v); if (n !== '') r[k] = n; }
      else if (t === 'date') { const d = parseDate(v); if (d) r[k] = d; }
      else if (t === 'ref') { const sv = String(v).trim(); if (sv) refs[k] = sv; r[k] = sv ? '?' : ''; }
      else if (t === 'tel') r[k] = phoneFmt(v);
      else r[k] = String(v).trim();
    });
    // campos especiais
    if (c === 'clients') {
      const extra = [r._bairro, [r._cidade, r._uf].filter(Boolean).join(' - '), r._cep ? 'CEP ' + r._cep : ''].filter(Boolean).join(', ');
      if (extra) r.endereco = [r.endereco, extra].filter(Boolean).join(', ');
    }
    Object.keys(r).forEach(k => { if (k.startsWith('_')) delete r[k]; });
    if (c === 'trucks' && r.placa) r.placa = plateKey(r.placa);
    if (c === 'services') {
      if (map.nf != null && map.nf !== '') r.nf = yes(row[map.nf]) && !/^(nao|n|sem)/.test(normTxt(row[map.nf])) ? 'com' : 'sem'; else r.nf = r.nfNumero ? 'com' : 'sem';
      if (r.nfNumero && r.nf === 'sem') r.nf = 'com';
      if (map.situacao != null && map.situacao !== '') { const sv = normTxt(row[map.situacao]); r.situacao = /^(pendente|aberto|em aberto|a receber|nao|n|devendo)/.test(sv) ? 'pendente' : yes(sv) ? 'pago' : 'pendente'; }
      else r.situacao = r.dataPagamento ? 'pago' : 'pendente';
      r.tipo = num(r.diarias) || (num(r.valorDiaria) && !num(r.horas)) ? 'diaria' : 'hora';
      if (r.tipo === 'diaria' && !num(r.diarias)) r.diarias = 1;
      const typed = num(r.total);
      const calc = svcTotal(r);
      if (typed && !calc) { // só o total veio na planilha: guarda como 1 diária desse valor
        r.tipo = 'diaria'; r.diarias = 1; r.valorDiaria = Math.max(0, typed - num(r.pedagio) - num(r.adicionais) + num(r.desconto));
      }
      r.total = svcTotal(r);
    }
    if (c === 'fuel' && !num(r.total) && num(r.litros) && num(r.precoLitro)) r.total = +(num(r.litros) * num(r.precoLitro)).toFixed(2);
    if (c === 'fuel' && num(r.total) && num(r.litros) && !num(r.precoLitro)) r.precoLitro = +(num(r.total) / num(r.litros)).toFixed(3);
    if (c === 'maint' && r.tipo) { const t = MAINT_TIPOS.find(x => normTxt(x) === normTxt(r.tipo)); r.tipo = t || r.tipo; }
    if (c === 'expenses' && r.categoria) { const t = DESP_CATS.find(x => normTxt(x) === normTxt(r.categoria)); r.categoria = t || r.categoria; }
    if (c === 'expenses' && !r.categoria) r.categoria = 'Outros';
    if (c === 'maint' && !r.tipo) r.tipo = 'Outros';
    if (c === 'drivers' && !r.tipoPagamento) r.tipoPagamento = 'diaria';
    // obrigatórios
    const req = E.fields.filter(f => f.req).map(f => f.k);
    const falta = req.filter(k => !r[k] && !(k === 'total' && num(r.total)));
    if (falta.length) { out.invalidos.push({ linha: idx + 1, falta: falta.map(k => E.fields.find(f => f.k === k).l) }); return; }
    Object.entries(refs).forEach(([k, v]) => { r[k] = findRef(E.fields.find(f => f.k === k).ref, v); });
    const key = IMP[c].key(r);
    if (seenKeys.has(key)) { out.duplicados++; return; }
    seenKeys.add(key);
    const ex = existingKeys.get(key);
    if (ex) {
      if (['clients', 'trucks', 'drivers'].includes(c)) out.atualizados.push({ ex, r });
      else out.duplicados++;
      return;
    }
    out.novos.push({ id: uid(), criado: Date.now() + idx, ...(c === 'trucks' || c === 'drivers' ? { ativo: 'sim' } : {}), ...r });
  });
  return out;
}

/* ---------- tela de importação ---------- */
async function openImport(c, file) {
  if (LOADING) { toast('Aguarde carregar os dados'); return; }
  if (!file) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.xlsx,.xls,.csv,.ods';
    inp.onchange = () => inp.files[0] && openImport(c, inp.files[0]);
    inp.click(); return;
  }
  let XL;
  try { toast('Lendo a planilha…'); XL = await loadXLSX(); }
  catch (e) { toast('Não deu para abrir a planilha: ' + e.message); return; }
  let wb;
  try { wb = XL.read(await file.arrayBuffer(), { type: 'array', raw: false, cellDates: false }); }
  catch (e) { toast('Arquivo não reconhecido como planilha'); return; }
  const st = { c, sheet: guessSheet(wb, c), map: null };
  const draw = () => {
    const { heads, data } = sheetRows(XL, wb.Sheets[st.sheet]);
    if (!st.map) st.map = autoMap(st.c, heads);
    const res = buildImport(st.c, heads, data, st.map);
    const E = ENT[st.c], cfg = IMP[st.c];
    const opt = (sel) => `<option value="">— não importar —</option>` + heads.map((h, i) => `<option value="${i}"${sel === i ? ' selected' : ''}>${esc(h)}</option>`).join('');
    const sample = (k, i) => {
      if (i === undefined || i === '') return '';
      const v = data.find(r => String(r[i]).trim() !== '')?.[i] ?? '';
      const t = (E.fields.find(f => f.k === k) || {}).t;
      return esc(String(t === 'date' ? fmtDate(parseDate(v)) || v : v).slice(0, 40));
    };
    const cr = res.created;
    const prev = res.novos.slice(0, 5);
    const showCols = cfg.cols.filter(([k]) => !k.startsWith('_') && prev.some(r => r[k] !== undefined && r[k] !== '')).slice(0, 7);
    const fmtV = (k, v) => { const t = (E.fields.find(f => f.k === k) || {}).t; if (t === 'money') return money(v); if (t === 'date') return fmtDate(v); if (t === 'ref') { const f = E.fields.find(x => x.k === k); const rr = byId(f.ref, v) || cr[f.ref].find(x => x.id === v); return esc(rr ? (rr.placa || rr.nome) : ''); } return esc(v); };
    const form = $('#modalForm');
    form.innerHTML = `
      <div class="form-grid">
        <div class="field"><label for="impType">Importar para</label><select id="impType">${IMP_ORDER.map(k => `<option value="${k}"${k === st.c ? ' selected' : ''}>${IMP[k].sheet}</option>`).join('')}</select></div>
        <div class="field"><label for="impSheet">Aba da planilha</label><select id="impSheet">${wb.SheetNames.map(n => `<option${n === st.sheet ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
      </div>
      <div class="imp-sum">
        <span class="tag paid">${res.novos.length} novo(s)</span>
        ${res.atualizados.length ? `<span class="tag nf">${res.atualizados.length} já existe(m) — será(ão) atualizado(s)</span>` : ''}
        ${res.duplicados ? `<span class="tag snf">${res.duplicados} repetido(s) — ignorado(s)</span>` : ''}
        ${res.invalidos.length ? `<span class="tag pend" title="${esc(res.invalidos.slice(0, 8).map(x => 'linha ' + x.linha + ': falta ' + x.falta.join(', ')).join(' · '))}">${res.invalidos.length} sem dado obrigatório — ignorado(s)</span>` : ''}
        ${cr.clients.length ? `<span class="tag warn">+${cr.clients.length} cliente(s) novo(s)</span>` : ''}
        ${cr.trucks.length ? `<span class="tag warn">+${cr.trucks.length} caminhão(ões) novo(s)</span>` : ''}
        ${cr.drivers.length ? `<span class="tag warn">+${cr.drivers.length} motorista(s) novo(s)</span>` : ''}
        <span class="muted">${data.length} linha(s) na aba</span>
      </div>
      ${res.invalidos.length ? `<p class="muted" style="margin:6px 0 0">Ignoradas: ${esc(res.invalidos.slice(0, 4).map(x => 'linha ' + x.linha + ' (falta ' + x.falta.join(', ') + ')').join('; '))}${res.invalidos.length > 4 ? '…' : ''}</p>` : ''}
      <div class="form-section" style="margin-top:14px">Qual coluna da sua planilha vai em cada campo</div>
      <div class="table-wrap"><table class="imp-map"><thead><tr><th>Campo no sistema</th><th>Coluna da planilha</th><th>Exemplo</th></tr></thead><tbody>
        ${cfg.cols.map(([k, label]) => `<tr><td>${esc(label)}${E.fields.find(f => f.k === k)?.req ? ' <span class="neg">*</span>' : ''}</td><td><select data-map="${k}">${opt(st.map[k])}</select></td><td class="muted">${sample(k, st.map[k])}</td></tr>`).join('')}
      </tbody></table></div>
      ${prev.length ? `<div class="form-section" style="margin-top:14px">Prévia</div><div class="table-wrap">${tableHTML(prev, showCols.map(([k, label]) => ({ l: esc(label), num: ['money', 'number'].includes((E.fields.find(f => f.k === k) || {}).t), v: r => fmtV(k, r[k]) })))}</div>` : ''}
      <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancelar</button>
        <button type="button" class="btn primary" id="impGo"${res.novos.length + res.atualizados.length ? '' : ' disabled'}>Importar ${res.novos.length + res.atualizados.length} registro(s)</button></div>`;
    $('#impType').onchange = e => { st.c = e.target.value; st.map = null; st.sheet = guessSheet(wb, st.c, st.sheet); draw(); };
    $('#impSheet').onchange = e => { st.sheet = e.target.value; st.map = null; draw(); };
    $$('[data-map]', form).forEach(s => s.onchange = () => { st.map[s.dataset.map] = s.value === '' ? '' : +s.value; draw(); });
    $('#impGo').onclick = () => {
      ['clients', 'trucks', 'drivers'].forEach(k => DB[k].push(...cr[k]));
      res.atualizados.forEach(({ ex, r }) => Object.entries(r).forEach(([k, v]) => { if (v !== '' && v != null) ex[k] = v; }));
      DB[st.c].push(...res.novos);
      save(); closeModal();
      toast(`Importado: ${res.novos.length} novo(s), ${res.atualizados.length} atualizado(s)`);
      if (location.hash !== '#' + PAGE_OF[st.c]) location.hash = '#' + PAGE_OF[st.c]; else render();
    };
  };
  const form = $('#modalForm');
  form.oninput = null; form.onclick = null; form.onsubmit = e => e.preventDefault();
  showModal('Importar planilha — ' + file.name);
  try { draw(); } catch (e) { console.error(e); closeModal(); toast('Não consegui ler essa planilha'); }
}
const PAGE_OF = { clients: 'clientes', trucks: 'caminhoes', drivers: 'motoristas', services: 'servicos', fuel: 'diesel', maint: 'manutencao', expenses: 'despesas', dpay: 'pagmot' };
function guessSheet(wb, c, fallback) {
  const want = normTxt(IMP[c].sheet), alt = { clients: 'client', trucks: 'caminh', drivers: 'motorist', services: 'servic', fuel: 'diesel', maint: 'manut', expenses: 'despes', dpay: 'pag' }[c];
  return wb.SheetNames.find(n => normTxt(n) === want) || wb.SheetNames.find(n => normTxt(n).includes(alt)) || fallback || wb.SheetNames[0];
}

/* ---------- exportar tudo / modelo ---------- */
function exportRows(c) {
  const E = ENT[c];
  return DB[c].slice().sort((a, b) => (a.data || '').localeCompare(b.data || '') || String(a.nome || a.placa || '').localeCompare(String(b.nome || b.placa || ''))).map(r => {
    const o = {};
    IMP[c].cols.forEach(([k, label]) => {
      if (k.startsWith('_')) return;
      const f = E.fields.find(x => x.k === k) || {};
      let v = r[k];
      if (f.t === 'ref') { const rr = byId(f.ref, v); v = rr ? (rr.placa || rr.nome) : ''; }
      else if (f.t === 'date') v = v ? fmtDate(v) : '';
      else if (f.t === 'money' || f.t === 'number') v = v === '' || v == null ? '' : num(v);
      else if (k === 'nf') v = v === 'com' ? 'Sim' : 'Não';
      else if (k === 'situacao') v = v === 'pago' ? 'Pago' : 'Pendente';
      o[label] = v ?? '';
    });
    return o;
  });
}
async function exportExcel(modelo) {
  let XL;
  try { XL = await loadXLSX(); } catch (e) { toast('Não deu para gerar o Excel: ' + e.message); return; }
  const wb = XL.utils.book_new();
  if (modelo) {
    const ws = XL.utils.aoa_to_sheet([
      ['Como usar esta planilha'],
      [''],
      ['• Cada aba é um tipo de cadastro. Preencha só as abas que quiser importar.'],
      ['• Colunas com * são obrigatórias. Todas as outras são opcionais e podem ficar em branco.'],
      ['• A linha 2 de cada aba é só um exemplo: apague ou escreva por cima.'],
      ['• Datas no formato dd/mm/aaaa. Valores podem ser 1500 ou R$ 1.500,00.'],
      ['• Em Serviços, Diesel, Manutenção e Despesas, o cliente, a placa e o motorista são ligados pelo nome/placa; se não existirem, são cadastrados automaticamente.'],
      ['• Clientes: "Valor da hora/diária combinado" é o preço que você costuma cobrar daquele cliente — serve só para já vir preenchido no serviço.'],
      ['• No sistema: Configurações → Importar do Excel (ou o botão 📥 Importar Excel em cada tela).'],
    ]);
    ws['!cols'] = [{ wch: 120 }];
    XL.utils.book_append_sheet(wb, ws, 'Como usar');
  }
  IMP_ORDER.forEach(c => {
    const reqK = new Set(ENT[c].fields.filter(f => f.req).map(f => f.k));
    const heads = IMP[c].cols.filter(([k]) => modelo || !k.startsWith('_')).map(([k, l]) => modelo && reqK.has(k) ? l + ' *' : l);
    const rows = modelo ? [] : exportRows(c);
    const ws = rows.length ? XL.utils.json_to_sheet(rows, { header: heads }) : XL.utils.aoa_to_sheet([heads, ...(modelo ? [MODELO_EX[c] || []] : [])]);
    ws['!cols'] = heads.map(h => ({ wch: Math.max(12, h.length + 2) }));
    XL.utils.book_append_sheet(wb, ws, IMP[c].sheet.slice(0, 31));
  });
  const out = XL.write(wb, { bookType: 'xlsx', type: 'array' });
  download(modelo ? 'modelo-importacao-isabelly.xlsx' : `isabelly-frota-${today()}.xlsx`, out, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
const MODELO_EX = {
  clients: ['Construtora Exemplo Ltda', '12.345.678/0001-90', '(21) 99999-0000', 'Carlos', 'contato@exemplo.com', 'Av. Brasil, 1000', 'Centro', 'Rio de Janeiro', 'RJ', '20000-000', '', '', ''],
  trucks: ['ABC1D23', 'VW 24.280', 2019, 'Munck 45 t·m', 180000, '30/06/2027', '31/10/2027', ''],
  drivers: ['João da Silva', '(21) 98888-0000', '123.456.789-00', '01234567890', '15/08/2028', 250, 'ABC1D23', 'joao@pix.com', ''],
  services: ['25/11/2026', 'Construtora Exemplo Ltda', 'ABC1D23', 'João da Silva', 'Duque de Caxias - RJ', 'Içamento de container', 280, 4, '', '', 15.8, '', '', '', 'Sim', '1234', 'Pendente', '10/12/2026', '', 'Pix', ''],
  fuel: ['25/11/2026', 'ABC1D23', 150, 6.19, '', 180350, 'Posto Exemplo', 'Cartão'],
  maint: ['20/11/2026', 'ABC1D23', 'Troca de óleo', 'Óleo + filtros', 'Oficina Exemplo', 180000, 1450, '', 195000],
  expenses: ['05/11/2026', 'ABC1D23', 'Seguro', 'Parcela do seguro', 780, 'Boleto'],
  dpay: ['29/11/2026', 'João da Silva', 'ABC1D23', 'Diária', 'Semana 23 a 29/11', 1250, 'Pix'],
};
