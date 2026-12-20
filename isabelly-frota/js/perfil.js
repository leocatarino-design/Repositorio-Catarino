/* ================= Menu enxuto, perfis de uso e busca global ================= */

/* Seções que juntam várias telas numa entrada só do menu (com abas no topo). */
const SECOES = {
  frota: { t: 'Frota', i: '🚛', pages: ['caminhoes', 'motoristas', 'documentos', 'diesel', 'manutencao'] },
  financeiro: { t: 'Financeiro', i: '💼', pages: ['despesas', 'contas', 'pagmot', 'relatorios'] },
};
const secaoDe = k => Object.keys(SECOES).find(s => SECOES[s].pages.includes(k));
const ABA_DESC = { caminhoes: 'Placas, KM, extrato e lucro de cada caminhão', motoristas: 'Contatos, CNH e forma de pagamento', documentos: 'CNH, CRLV, laudos, ART e vencimentos', diesel: 'Abastecimentos, litros e consumo (km/L)', manutencao: 'Revisões feitas e próximas trocas', despesas: 'Gastos avulsos: seguro, multa, lavagem…', contas: 'Contas que se repetem todo mês', pagmot: 'Diárias, comissões e vales dos motoristas', relatorios: 'Resultado do período e relatório em PDF' };
const ABA_NOME = { caminhoes: 'Caminhões', motoristas: 'Motoristas', documentos: 'Documentos', diesel: 'Diesel', manutencao: 'Manutenção', despesas: 'Despesas', contas: 'Contas fixas', pagmot: 'Pag. motoristas', relatorios: 'Relatórios' };

/* Ordem e grupos do menu lateral (10 entradas). */
const MENU = [
  ['Dia a dia', ['painel', 'agenda', 'orcamentos', 'servicos', 'contratos', 'receber']],
  ['Gestão', ['@frota', '@financeiro', 'clientes', 'config']],
];

/* Perfis: o que cada pessoa vê neste aparelho. */
const PERFIS = {
  admin: { t: 'Administrador', i: '👑', d: 'Vê tudo: lucro, relatórios, configurações, backup.' },
  escritorio: { t: 'Escritório', i: '🗂️', d: 'Orçamentos, agenda, serviços, cobranças, clientes e frota. Sem lucro, relatórios e configurações.' },
  operador: { t: 'Operador / motorista', i: '👷', d: 'Agenda do dia, caminhões, documentos, diesel e manutenção. Sem valores de serviços nem financeiro.' },
};
const PERFIL_PAGES = {
  escritorio: ['painel', 'agenda', 'orcamentos', 'servicos', 'contratos', 'receber', 'caminhoes', 'motoristas', 'documentos', 'diesel', 'manutencao', 'despesas', 'contas', 'pagmot', 'clientes'],
  operador: ['painel', 'agenda', 'caminhoes', 'documentos', 'diesel', 'manutencao'],
};
const perfil = () => PERFIS[UI.perfil] ? UI.perfil : 'admin';
const isAdmin = () => perfil() === 'admin';
const semValores = () => perfil() === 'operador';   // operador não vê nenhum R$
/* Cadastros que o operador só consulta (não cria nem edita). */
const soLeitura = c => semValores() && ['trucks', 'drivers', 'clients'].includes(c);
/* Colunas de tabela: `money` some para o operador; `lucro` (faturou/gastou/lucro) só o administrador vê. */
const colsPerfil = cols => cols.filter(c => !(c.money && semValores()) && !(c.lucro && !isAdmin()));
const podeVer = k => SECOES[k] ? SECOES[k].pages.some(podeVer) : isAdmin() || (PERFIL_PAGES[perfil()] || []).includes(k);

/* Submenus: abrem e fecham clicando no título. Ao entrar numa tela da seção, ela abre sozinha. */
let navUltima = '';
const navAberto = s => !!(UI.navAberto || {})[s];
function navSetAberto(s, v) { UI.navAberto = { ...(UI.navAberto || {}), [s]: v }; saveUI(); }
function navEntrou(key) {
  if (key === navUltima) return;
  navUltima = key;
  const s = secaoDe(key) || (SECOES[key] ? key : '');
  if (s && !navAberto(s)) navSetAberto(s, true);
}
document.addEventListener('click', e => {
  const b = e.target.closest('#nav [data-sec]'); if (!b) return;
  e.preventDefault();
  navSetAberto(b.dataset.sec, !navAberto(b.dataset.sec));
  render();
});

/* Monta o menu lateral respeitando o perfil; devolve o HTML. */
function navHTML(key, badge) {
  navEntrou(key);
  const sec = secaoDe(key);
  return MENU.map(([g, itens]) => {
    const links = itens.map(it => {
      if (it[0] === '@') {
        const s = it.slice(1), S = SECOES[s], vis = S.pages.filter(podeVer);
        if (!vis.length) return '';
        const n = vis.reduce((a, p) => a + (badge[p] || 0), 0), dentro = sec === s || key === s, aberto = navAberto(s);
        return `<button type="button" class="nav-sec${aberto ? ' open' : dentro ? ' active' : ''}" data-sec="${s}" aria-expanded="${aberto}" title="${aberto ? 'Recolher' : 'Abrir'} ${S.t}"><span class="ico">${S.i}</span>${S.t}${n && !aberto ? `<span class="badge">${n}</span>` : ''}<span class="chev">${aberto ? '▾' : '▸'}</span></button>` +
          (aberto ? `<div class="nav-sub"><a href="#${s}" class="${key === s ? 'active' : ''}">Visão geral</a>${vis.map(p => `<a href="#${p}" class="${p === key ? 'active' : ''}">${ABA_NOME[p]}${badge[p] ? `<span class="badge">${badge[p]}</span>` : ''}</a>`).join('')}</div>` : '');
      }
      if (!podeVer(it)) return '';
      const p = PAGES[it];
      return `<a href="#${it}" class="${it === key ? 'active' : ''}"><span class="ico">${p.i}</span>${p.t}${badge[it] ? `<span class="badge">${badge[it]}</span>` : ''}</a>`;
    }).join('');
    return links ? `<div class="nav-group">${g}</div>${links}` : '';
  }).join('');
}

/* Caminho no topo: "← Frota" nas telas internas e "← Painel" nas telas-resumo. */
function crumbHTML(key) {
  const s = secaoDe(key);
  if (s) return `<a href="#${s}" class="crumb-back" title="Voltar para ${SECOES[s].t}">←<span> ${SECOES[s].t}</span></a>`;
  if (SECOES[key]) return `<a href="#painel" class="crumb-back" title="Voltar para o Painel">←<span> Painel</span></a>`;
  return '';
}

/* Tela-resumo de uma seção (o "menu consolidado"). */
function pgSecao(s) {
  const S = SECOES[s], vis = S.pages.filter(podeVer);
  const badge = LOADING ? {} : { manutencao: maintSchedule().filter(x => x.lvl !== 'green').length, ...extraBadges() };
  $('#view').innerHTML = `<p class="muted" style="margin-top:0">Escolha o que quer abrir. Para voltar, use <b>← Painel</b> no topo ou o menu ao lado.</p>
    <div class="hub">${vis.map(p => `<a class="hub-tile" href="#${p}"><span class="hub-ico">${PAGES[p].i}</span><span class="hub-txt"><b>${ABA_NOME[p]}</b><small>${p === 'caminhoes' && !isAdmin() ? 'Placas, KM, consumo e documentos' : ABA_DESC[p]}</small></span>${badge[p] ? `<span class="badge">${badge[p]}</span>` : ''}<span class="hub-go">›</span></a>`).join('')}</div>`;
}

function perfilFootHTML() {
  const P = PERFIS[perfil()];
  return `<button type="button" class="perfil-btn" id="perfilBtn" title="Trocar perfil de uso">${P.i} ${P.t} <span>trocar</span></button>`;
}

/* ---- Senha do administrador: guardada embaralhada (PBKDF2), nunca legível no backup ----
   Chave de recuperação: o próprio dono imprime/anota e usa para criar uma senha nova. */
const REC_ALF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const pinB64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
async function pinHash(txt, sal) {
  const s = sal || pinB64(crypto.getRandomValues(new Uint8Array(16)));
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(txt)), 'PBKDF2', false, ['deriveBits']);
  const h = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(atob(s), c => c.charCodeAt(0)), iterations: 150000 }, k, 256);
  return { s, h: pinB64(h) };
}
const pinConfere = async (txt, reg) => !!(reg && reg.s && reg.h) && (await pinHash(txt, reg.s)).h === reg.h;
const recLimpa = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const temPinAdmin = () => !!(DB.settings.pinHash || String(DB.settings.pinAdmin || '').trim());
let PIN_MIGRANDO = false;
function pinMigra() {   // senha antiga, gravada em texto → passa a ficar embaralhada
  const S = DB.settings, velha = String(S.pinAdmin || '').trim();
  if (!('pinAdmin' in S) || PIN_MIGRANDO || !window.crypto?.subtle) return;
  if (!velha) { delete S.pinAdmin; save(); return; }
  PIN_MIGRANDO = true;
  pinHash(velha).then(h => { S.pinHash = h; delete S.pinAdmin; save(); }).finally(() => { PIN_MIGRANDO = false; });
}
async function pinVerifica(txt) {
  const S = DB.settings;
  if (S.pinHash) return pinConfere(String(txt).trim(), S.pinHash);
  return String(txt).trim() === String(S.pinAdmin || '').trim();
}
async function novaChaveRecuperacao() {
  const r = crypto.getRandomValues(new Uint8Array(16));
  const cod = Array.from(r, b => REC_ALF[b % 32]).join('');
  DB.settings.recHash = await pinHash(cod);
  save();
  return cod.replace(/(.{4})(?=.)/g, '$1-');
}
function mostraChaveRecuperacao(cod) {
  const emp = esc(DB.settings.empresa || '');
  showInfo('🔑 Chave de recuperação da senha', `<p style="margin-top:0">Se um dia esquecer a senha do administrador, é com esta chave que você cria uma senha nova, sozinho. <b>Imprima ou anote e guarde num lugar seguro</b>, longe do computador.</p>
    <div class="lic-cod" style="margin:14px 0"><span>Chave de recuperação</span><b id="recCod" style="margin-bottom:0">${cod}</b></div>
    <div class="form-actions" style="justify-content:center"><button type="button" class="btn" id="recCopia">Copiar</button><button type="button" class="btn primary" id="recImprime">🖨️ Imprimir</button></div>
    <p class="muted" style="margin-bottom:0">Ela não aparece de novo. Se perder, entre como administrador e gere outra em <b>Configurações → Acesso e perfis</b>. Quem tiver a chave consegue trocar a senha: não deixe junto do computador.</p>`);
  $('#recCopia').onclick = () => navigator.clipboard?.writeText(cod).then(() => toast('Chave copiada'), () => toast(cod));
  $('#recImprime').onclick = () => {
    const w = window.open('', '_blank'); if (!w) { toast('Anote a chave: ' + cod); return; }
    w.document.write(`<!doctype html><meta charset="utf-8"><title>Chave de recuperação</title><body style="font-family:Arial,sans-serif;padding:40px;max-width:640px">
      <h2>Chave de recuperação da senha do administrador</h2><p>${emp} · sistema de gestão da frota · gerada em ${new Date().toLocaleDateString('pt-BR')}</p>
      <p style="font:bold 28px monospace;letter-spacing:3px;border:2px dashed #999;padding:18px;text-align:center">${cod}</p>
      <p><b>Esqueceu a senha?</b> No rodapé do menu clique em TROCAR → Administrador → “Esqueci a senha”, digite esta chave e crie uma senha nova.</p>
      <p>Guarde esta folha em lugar seguro, longe do computador. Quem tiver esta chave consegue trocar a senha.</p>
      <script>setTimeout(()=>print(),300)<\/script></body>`);
    w.document.close();
  };
}
function esqueciSenha() {
  const S = DB.settings;
  if (!S.recHash) {
    showInfo('Esqueci a senha', `<p style="margin-top:0">Não há chave de recuperação cadastrada neste sistema, então não é possível trocar a senha por aqui.</p><p class="muted" style="margin-bottom:0">Se tiver um backup feito antes de criar a senha, dá para restaurá-lo (Configurações → Backup) — mas para chegar lá é preciso estar como administrador.</p>`);
    return;
  }
  showInfo('Criar uma senha nova', `<div class="field"><label>Chave de recuperação</label><input id="recIn" autocomplete="off" placeholder="XXXX-XXXX-XXXX-XXXX" style="font-family:ui-monospace,Consolas,monospace;text-transform:uppercase"><span class="hint">A chave que você imprimiu ou anotou quando criou a senha.</span></div>
    <div class="field"><label>Nova senha</label><input type="password" id="recP1" inputmode="numeric" autocomplete="new-password" placeholder="4 a 6 números"></div>
    <div class="field"><label>Repita a nova senha</label><input type="password" id="recP2" inputmode="numeric" autocomplete="new-password"></div>
    <div class="form-actions"><button type="button" class="btn primary" id="recOk">Trocar a senha</button></div>`);
  $('#recIn').focus();
  $('#recOk').onclick = async () => {
    const c = recLimpa($('#recIn').value), p1 = $('#recP1').value.trim(), p2 = $('#recP2').value.trim();
    if (p1.length < 4) return toast('A senha nova precisa de pelo menos 4 caracteres');
    if (p1 !== p2) return toast('As duas senhas não são iguais');
    if (!(await pinConfere(c, S.recHash))) { toast('Chave de recuperação incorreta'); $('#recIn').select(); return; }
    S.pinHash = await pinHash(p1); delete S.pinAdmin; save();
    UI.perfil = 'admin'; saveUI(); render();
    const nova = await novaChaveRecuperacao();   // a chave usada deixa de valer
    toast('Senha trocada ✓');
    mostraChaveRecuperacao(nova);
  };
}

function trocarPerfil() {
  const temPin = temPinAdmin();
  showInfo('Quem está usando este aparelho?', `<div class="perfis">${Object.entries(PERFIS).map(([k, p]) => `
    <button type="button" class="perfil-opt${k === perfil() ? ' on' : ''}" data-perfil="${k}"><b>${p.i} ${p.t}</b><span>${p.d}</span></button>`).join('')}</div>
    <div class="field" id="pinBox" hidden><label>Senha do administrador</label><input type="password" inputmode="numeric" id="pinIn" autocomplete="off"><span class="hint">Definida em Configurações → Acesso.</span>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn primary" id="pinOk">Entrar como administrador</button><a href="#" id="pinEsqueci">Esqueci a senha</a></div></div>
    <p class="muted" style="margin-bottom:0">O perfil vale só para este aparelho. ${temPin ? 'Voltar para Administrador pede a senha.' : 'Dica: crie uma senha de administrador em Configurações para o Escritório e o Operador não entrarem no financeiro.'}</p>`);
  const form = $('#modalForm');
  const aplica = k => { document.body.classList.remove('menu-open'); UI.perfil = k; saveUI(); closeModal(); toast('Perfil: ' + PERFIS[k].t); if (!podeVer(location.hash.slice(1))) location.hash = 'painel'; render(); };
  form.onclick = async e => {
    const b = e.target.closest('[data-perfil]');
    if (b) {
      const k = b.dataset.perfil;
      if (k === 'admin' && !isAdmin() && temPin) { $('#pinBox').hidden = false; $('#pinIn').focus(); return; }
      aplica(k);
    }
    if (e.target.id === 'pinEsqueci') { e.preventDefault(); esqueciSenha(); return; }
    if (e.target.id === 'pinOk') {
      if (await pinVerifica($('#pinIn').value)) aplica('admin');
      else { toast('Senha incorreta'); $('#pinIn').select(); }
    }
  };
  form.onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'pinIn') { e.preventDefault(); $('#pinOk').click(); } };
}

/* Painel conforme o perfil. */
function pgPainelPerfil() {
  if (LOADING) { $('#view').innerHTML = '<div class="card"><div class="empty">⏳ Carregando os dados da nuvem…</div></div>'; return; }
  const al = alerts().filter(a => perfil() !== 'operador' || !(/receber|servicos|orcamentos|contas/.test(a.go) || a.txt.includes('sem cobrança')));
  const alertasHTML = `<div class="card"><h3>Avisos <span class="sub">${al.length ? al.length + ' item(ns)' : ''}</span></h3>
    ${al.length ? `<ul class="alerts">${al.slice(0, 8).map(a => `<li><span class="dot ${a.lvl}"></span><span class="txt"><a href="#${a.go}" style="color:inherit;text-decoration:none"><b>${esc(a.txt)}</b></a><small>${esc(a.sub || '')}</small></span></li>`).join('')}</ul>`
      : '<div class="empty">Tudo em dia ✅</div>'}</div>`;
  const hoje = today(), amanha = ymdAdd(hoje, 1);
  const ags = DB.agenda.filter(a => agAtivo(a) && a.data <= amanha && agEnd(a) >= hoje).sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
  const agHTML = `<div class="card"><h3>Hoje e amanhã <span class="sub"><a href="#agenda">ver agenda</a></span></h3>
    ${ags.length ? ags.map(a => { const c = byId('clients', a.cliente) || {}, t = byId('trucks', a.caminhao) || {}, m = byId('drivers', a.motorista) || {};
      return `<div class="dia-item" data-ag="${a.id}"><div class="dia-quando"><b>${a.data === hoje ? 'Hoje' : 'Amanhã'}</b><span>${esc(a.hora || '')}</span></div>
      <div class="dia-txt"><b>${esc(c.nome || a.clienteNome || 'Cliente')}</b><span>${esc(a.local || '')}</span><small>${t.placa ? `<span class="plate">${esc(t.placa)}</span> ` : ''}${esc(m.nome || '')}</small></div>
      ${a.local ? `<a class="btn sm ghost" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.local)}">📍 Mapa</a>` : ''}</div>`; }).join('')
      : '<div class="empty">Nada agendado para hoje e amanhã.</div>'}</div>`;

  if (perfil() === 'operador') {
    $('#view').innerHTML = `<div class="atalhos">
      <a class="onb-tile" href="#diesel"><b>⛽ Lançar abastecimento</b><span>litros, KM e cupom</span></a>
      <a class="onb-tile" href="#manutencao"><b>🔧 Manutenção</b><span>o que está vencendo</span></a>
      <a class="onb-tile" href="#documentos"><b>🗂️ Documentos</b><span>CNH, laudos, CRLV</span></a></div>
      <div class="grid two">${agHTML}${alertasHTML}</div>`;
  } else {
    const deb = debtors(), tot = sum(deb, 'total'), venc = sum(deb, 'vencido');
    const mes = ymOf(hoje), svcMes = DB.services.filter(s => ymOf(s.data) === mes);
    const orcAb = DB.quotes.filter(q => ['rascunho', 'enviado'].includes(q.status || 'rascunho'));
    $('#view').innerHTML = `<div class="kpis">
      ${kpi('A receber', money(tot), `${deb.length} cliente(s)`, 'amber')}
      ${kpi('Vencido', money(venc), venc ? 'cobrar hoje' : 'nada vencido', 'red')}
      ${kpi('Serviços no mês', svcMes.length, `${svcMes.filter(s => s.situacao !== 'pago').length} pendente(s) de pagamento`, 'dark')}
      ${kpi('Orçamentos em aberto', orcAb.length, 'aguardando resposta', 'dark')}</div>
      <div class="grid two">${painelAgendaHTML()}${alertasHTML}</div>
      <div class="grid two" style="margin-top:18px"><div class="card"><h3>Quem está devendo <span class="sub"><a href="#receber">ver tudo</a></span></h3>
      ${deb.length ? deb.slice(0, 6).map(d => { const c = byId('clients', d.cliente) || {}; return `<div class="client-debt"><div class="who"><b>${esc(c.nome || '(cliente excluído)')}</b><small>${d.list.length} serviço(s)${d.vencido ? ` · <span class="neg">${money(d.vencido)} vencido</span>` : ''}</small></div><div class="amt">${money(d.total)}</div></div>`; }).join('') : '<div class="empty">Ninguém devendo 🎉</div>'}</div>
      <div class="card"><h3>Atalhos</h3><div class="atalhos" style="margin:0">
        <a class="onb-tile" href="#orcamentos"><b>📝 Novo orçamento</b><span>PDF com a logo</span></a>
        <a class="onb-tile" href="#servicos"><b>🏗️ Lançar serviço</b><span>horas ou diária</span></a>
        <a class="onb-tile" href="#receber"><b>💰 Cobrar</b><span>WhatsApp e e-mail</span></a></div></div></div>`;
  }
  $('#view').onclick = e => { if (e.target.closest('a')) return; const g = e.target.closest('[data-ag]'); if (g) agendaAcoes(byId('agenda', g.dataset.ag)); };
}
function ymdAdd(d, n) { const x = parseISO(d); x.setDate(x.getDate() + n); return toISO(x); }

/* ================= Busca global ================= */
function buscaIndice() {
  const r = [], ad = isAdmin(), op = perfil() === 'operador';
  const add = (tipo, ico, txt, sub, abrir, k) => r.push({ tipo, ico, txt, sub, abrir, k: normTxt([txt, sub, k].join(' ')) });
  if (!op) DB.clients.forEach(c => add('Cliente', '🤝', c.nome, [c.documento, c.telefone, c.cidade].filter(Boolean).join(' · '), () => { location.hash = 'clientes'; setTimeout(() => openForm('clients', c), 60); }, c.email));
  DB.trucks.forEach(t => add('Caminhão', '🚛', t.placa, [t.modelo, t.munck].filter(Boolean).join(' · '), () => { location.hash = 'caminhoes'; if (!op) setTimeout(() => (ad && typeof truckExtrato === 'function') ? truckExtrato(t) : openForm('trucks', t), 60); }, t.apelido));
  if (!op) DB.drivers.forEach(m => add('Motorista', '👷', m.nome, m.telefone || '', () => { location.hash = 'motoristas'; setTimeout(() => openForm('drivers', m), 60); }, m.cpf));
  const desc = arr => arr.slice().sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
  if (!op) desc(DB.services).forEach(s => add('Serviço', '🏗️', `${nameOf('clients', s.cliente)} — ${fmtDate(s.data)}`, [s.local, money(s.total), s.situacao === 'pago' ? 'pago' : 'pendente'].filter(Boolean).join(' · '), () => { location.hash = 'servicos'; setTimeout(() => openForm('services', s), 60); }, [s.nfNumero, s.descricao, plateOf(s.caminhao)].join(' ')));
  if (!op) desc(DB.quotes).forEach(q => add('Orçamento', '📝', `Nº ${quoteNo(q)} — ${nameOf('clients', q.cliente) || q.clienteNome || ''}`, [fmtDate(q.data), money(quoteTotal(q))].join(' · '), () => { location.hash = 'orcamentos'; setTimeout(() => openForm('quotes', q), 60); }, q.local));
  desc(DB.agenda).forEach(a => add('Agenda', '📅', `${nameOf('clients', a.cliente) || a.clienteNome || 'Agendamento'} — ${fmtDate(a.data)}`, [a.hora, a.local].filter(Boolean).join(' · '), () => { location.hash = 'agenda'; setTimeout(() => agendaAcoes(a), 60); }, plateOf(a.caminhao)));
  return r;
}
function initBusca() {
  const tb = $('#topbar'); if (!tb || $('#gsearch')) return;
  tb.querySelector('h1').insertAdjacentHTML('afterend', `<div class="gsearch"><input type="search" id="gsearch" placeholder="🔍 Buscar cliente, placa, orçamento…" autocomplete="off" aria-label="Buscar"><div id="gresults" hidden></div></div>`);
  const inp = $('#gsearch'), box = $('#gresults'); let res = [], sel = 0;
  const show = () => {
    const q = normTxt(inp.value.trim());
    if (q.length < 2) { box.hidden = true; return; }
    const termos = q.split(/\s+/);
    res = buscaIndice().filter(x => termos.every(t => x.k.includes(t))).slice(0, 12); sel = 0;
    box.innerHTML = res.length ? res.map((x, i) => `<button type="button" class="gres${i === sel ? ' on' : ''}" data-i="${i}"><span class="gico">${x.ico}</span><span><b>${esc(x.txt)}</b><small>${esc(x.tipo)}${x.sub ? ' · ' + esc(x.sub) : ''}</small></span></button>`).join('') : '<div class="gnone">Nada encontrado</div>';
    box.hidden = false;
  };
  const abrir = i => { const x = res[i]; if (!x) return; box.hidden = true; inp.value = ''; inp.blur(); x.abrir(); };
  inp.oninput = show; inp.onfocus = show;
  inp.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!res.length) return; sel = (sel + (e.key === 'ArrowDown' ? 1 : res.length - 1)) % res.length; box.querySelectorAll('.gres').forEach((b, i) => b.classList.toggle('on', i === sel)); }
    else if (e.key === 'Enter') { e.preventDefault(); abrir(sel); }
    else if (e.key === 'Escape') { box.hidden = true; inp.blur(); }
  };
  box.onmousedown = e => { const b = e.target.closest('.gres'); if (b) { e.preventDefault(); abrir(+b.dataset.i); } };
  inp.onblur = () => setTimeout(() => { box.hidden = true; }, 150);
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && $('#modal').hidden) { e.preventDefault(); inp.focus(); } });
}

/* Cartão de acesso nas Configurações. */
function acessoHTML() {
  const S = DB.settings, tem = temPinAdmin();
  return `<div class="card"><h3>Acesso e perfis</h3>
    <p class="muted" style="margin-top:0">Cada aparelho escolhe um perfil no rodapé do menu (<b>${PERFIS[perfil()].i} ${PERFIS[perfil()].t}</b> aqui). Escritório e Operador não veem lucro, relatórios nem estas configurações.</p>
    ${tem ? `<p class="auto-status ${S.recHash ? 'ok' : 'warn'}">${S.recHash ? '🔒 Senha do administrador criada. Chave de recuperação gerada.' : '⚠️ Senha criada, mas <b>sem chave de recuperação</b>. Gere uma abaixo: sem ela, se esquecer a senha, não há como trocar.'}</p>` : ''}
    <form id="pinForm"><div class="form-grid">
      <div class="field"><label>${tem ? 'Nova senha do administrador' : 'Senha do administrador'}</label><input type="password" name="pin1" inputmode="numeric" autocomplete="new-password" placeholder="ex.: 4 a 6 números"><span class="hint">Pedida para voltar ao perfil Administrador. Fica guardada embaralhada: ninguém consegue ler, nem no backup.</span></div>
      <div class="field"><label>Repita a senha</label><input type="password" name="pin2" inputmode="numeric" autocomplete="new-password"></div>
    </div><div class="form-actions"><button class="btn primary">${tem ? 'Trocar senha' : 'Criar senha'}</button>${tem ? '<button type="button" class="btn" id="recNova">🔑 Gerar nova chave de recuperação</button><button type="button" class="btn ghost" id="pinRemove">Remover senha</button>' : ''}<button type="button" class="btn ghost" id="perfilCfg">Trocar perfil deste aparelho</button></div></form></div>`;
}
function wireAcesso() {
  const f = $('#pinForm'); if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(f), p1 = String(fd.get('pin1') || '').trim(), p2 = String(fd.get('pin2') || '').trim();
    if (p1.length < 4) return toast('A senha precisa de pelo menos 4 caracteres');
    if (p1 !== p2) return toast('As duas senhas não são iguais');
    DB.settings.pinHash = await pinHash(p1); delete DB.settings.pinAdmin;
    const cod = await novaChaveRecuperacao();
    render(); toast('Senha do administrador salva');
    mostraChaveRecuperacao(cod);
  };
  $('#recNova')?.addEventListener('click', async () => { const cod = await novaChaveRecuperacao(); render(); mostraChaveRecuperacao(cod); });
  $('#pinRemove')?.addEventListener('click', () => { if (!confirm('Remover a senha do administrador? Qualquer pessoa poderá entrar como Administrador neste sistema.')) return; delete DB.settings.pinHash; delete DB.settings.pinAdmin; delete DB.settings.recHash; save(); render(); toast('Senha removida'); });
  $('#perfilCfg').onclick = trocarPerfil;
}
