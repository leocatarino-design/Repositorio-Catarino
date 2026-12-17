/* Interface do sistema de gestão Arena Primos Beach. */
(function () {
  const S = window.Store;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const main = $('#main');

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const dataBR = (iso) => iso ? iso.split('-').reverse().join('/') : '';
  const mesAtual = () => S.today().slice(0, 7);
  const nomeMes = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); };
  const diaSemana = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
  const addDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return S.isoDate(d); };
  /* Ícones (traço, 24×24) */
  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 3a14 14 0 0 0 0 18M3.6 8.5c4.5 1 12.3 1 16.8 0M3.6 15.5c4.5-1 12.3-1 16.8 0"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16.5 9.5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.4 3.5 5.2"/>',
    whistle: '<circle cx="8.5" cy="14.5" r="5.5"/><path d="M12.5 10.5 21 6v4l-6 2.5M4 6l2 2M9 3v3"/>',
    megaphone: '<path d="M3 10v4a1 1 0 0 0 1 1h2l5 4V5L6 9H4a1 1 0 0 0-1 1Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>',
    cup: '<path d="M5 8h12v6a6 6 0 0 1-12 0Z"/><path d="M17 9.5h1.5a2.5 2.5 0 0 1 0 5H17M8 2.5v2.5M11 2.5v2.5M14 2.5v2.5"/>',
    wallet: '<path d="M20 7V5.5A1.5 1.5 0 0 0 18.5 4H5a2 2 0 0 0 0 4h15v12H5a2 2 0 0 1-2-2V6"/><circle cx="16.5" cy="14" r="1.3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    userPlus: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M19 8v6M16 11h6"/>',
    trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    court: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M12 4v16M3 12h18"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    cake: '<path d="M4 21v-8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8M4 16c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5M2 21h20M12 11V7M12 4.5c.8-.6 1-1.4 0-2.5-1 1.1-.8 1.9 0 2.5Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    heart: '<path d="M19.5 12.6 12 20l-7.5-7.4A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 7.5 6Z"/>',
    whatsapp: '<path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3.2 3.1Z"/><path d="M9 9.2c0 3 2.6 5.8 5.8 5.8l1.2-1.4-1.9-1-1 .8a4 4 0 0 1-2.6-2.6l.8-1-1-1.9Z"/>',
    chevL: '<path d="m15 18-6-6 6-6"/>',
    chevR: '<path d="m9 18 6-6-6-6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    box: '<path d="m21 8-9-5-9 5 9 5 9-5Z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>',
    money: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>',
    down: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>',
    printer: '<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16V5a2 2 0 0 1 2-2h11"/>',
    edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z"/>',
    phone: '<path d="M5 3h3l2 5-2.5 1.5a11 11 0 0 0 7 7L16 14l5 2v3a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2Z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    phoneApp: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 2.9 1-6.2L3 9.6l6.2-.9Z"/>',
  };
  const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
  const chip = (n, tone = '') => `<span class="ic-chip ${tone}">${ic(n)}</span>`;
  const vazio = (n, txt) => `<div class="empty">${chip(n)}${txt}</div>`;
  function pintarIcones(root = document) { root.querySelectorAll('i[data-ic]').forEach((el) => { el.outerHTML = ic(el.dataset.ic); }); }
  pintarIcones();
  const FORMAS = ['Pix', 'Dinheiro', 'Cartão de débito', 'Cartão de crédito'];
  const opts = (arr, sel) => arr.map((o) => {
    const [v, t] = Array.isArray(o) ? o : [o, o];
    return `<option value="${esc(v)}" ${String(v) === String(sel ?? '') ? 'selected' : ''}>${esc(t)}</option>`;
  }).join('');

  function toast(msg) {
    const t = $('#toast'); t.innerHTML = ic('check') + esc(msg); t.classList.remove('hidden');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 2600);
  }
  function tentar(fn) { try { return fn(); } catch (e) { aviso(e.message); return undefined; } }
  /* Diálogos próprios do app (o navegador embutido pode bloquear alert/confirm) */
  function dialogo(msg, botoes) {
    const d = document.createElement('div'); d.className = 'modal dlg';
    d.innerHTML = `<div class="modal-box" role="alertdialog" aria-modal="true"><p class="dlg-msg"></p><div class="form-actions"><div class="right"></div></div></div>`;
    $('.dlg-msg', d).textContent = msg;
    botoes.forEach(([txt, cls, fn]) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = txt; b.onclick = () => { d.remove(); if (fn) fn(); }; $('.right', d).appendChild(b); });
    d.addEventListener('click', (e) => { if (e.target === d) d.remove(); });
    document.body.appendChild(d); $('.right button:last-child', d).focus();
  }
  const aviso = (msg) => dialogo(msg, [['Entendi', 'btn-primary']]);
  const confirmar = (msg, fn, ok = 'Confirmar') => dialogo(msg, [['Cancelar', ''], [ok, /excluir|apagar|remover|cancelar|estornar/i.test(msg) ? 'btn-danger-solid' : 'btn-primary', fn]]);

  /* ---------- Modal ---------- */
  function abrirModal(titulo, html, onMount) {
    $('#modal-title').textContent = titulo;
    $('#modal-body').innerHTML = html;
    $('#modal').classList.remove('hidden');
    const first = $('#modal-body input, #modal-body select'); if (first) first.focus();
    if (onMount) onMount($('#modal-body'));
  }
  function fecharModal() { $('#modal').classList.add('hidden'); $('#modal-body').innerHTML = ''; }
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) fecharModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharModal(); });
  const formData = (form) => Object.fromEntries(new FormData(form).entries());

  /* ---------- Roteamento ---------- */
  const ui = { agendaData: S.today(), finMes: mesAtual(), mensMes: mesAtual(), equipeMes: mesAtual(), presData: S.today(), presTurma: null, busca: '', carrinho: [] };
  const views = { painel, avisos: viewAvisos, agenda, turmas, presenca, clientes, mensalidades, bar, financeiro, equipe, mural, config };
  function render() {
    const v = (location.hash.slice(1) || 'painel');
    const view = views[v] ? v : 'painel';
    const cfg = S.state.config;
    $$('#nav a, .tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.view === view));
    $$('.brand-nome').forEach((el) => { el.textContent = cfg.nome; });
    $$('.brand-logo').forEach((el) => { if (el.getAttribute('src') !== logoUrl()) el.src = logoUrl(); });
    document.documentElement.dataset.theme = cfg.tema || 'sistema';
    document.documentElement.style.setProperty('--cor', cfg.cor || '#2f6fd6');
    const n = avisos().length;
    $$('.bell-count').forEach((el) => { el.textContent = n; el.classList.toggle('hidden', !n); });
    fecharMenu();
    document.title = `${S.state.config.nome} · Gestão`;
    main.innerHTML = views[view]();
    pintarIcones(main);
    const bind = binders[view]; if (bind) bind();
  }
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  function fecharMenu() { $('#sidebar').classList.remove('open'); $('#backdrop').classList.add('hidden'); }
  $('#menu-btn').onclick = () => { $('#sidebar').classList.add('open'); $('#backdrop').classList.remove('hidden'); };
  $('#backdrop').onclick = fecharMenu;
  $('#bell').onclick = () => { location.hash = '#avisos'; };
  $('#tab-mais').onclick = () => { $('#sidebar').classList.add('open'); $('#backdrop').classList.remove('hidden'); };
  const logoUrl = () => S.state.config.logo || 'img/logo.png';
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  let pedidoInstalar = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedidoInstalar = e; });
  S.onChange(render);
  const binders = {};

  /* =================== AVISOS (notificações) =================== */
  function avisos() {
    const st = S.state, hoje = S.today(), lista = [];
    st.lancamentos.filter((l) => l.tipo === 'saida' && !l.pago && l.data < hoje).forEach((l) =>
      lista.push({ ico: 'alert', tom: 'bad', titulo: 'Despesa vencida', texto: `${l.descricao} · ${brl(l.valor)} · venceu em ${dataBR(l.data)}`, link: '#financeiro', acao: 'Pagar despesa' }));
    st.lancamentos.filter((l) => l.tipo === 'saida' && !l.pago && l.data === hoje).forEach((l) =>
      lista.push({ ico: 'clock', tom: 'warn', titulo: 'Despesa vence hoje', texto: `${l.descricao} · ${brl(l.valor)}`, link: '#financeiro', acao: 'Ver despesas' }));
    const atras = st.mensalidades.filter((m) => !m.pago && m.vencimento < hoje);
    if (atras.length) lista.push({ ico: 'card', tom: 'bad', titulo: `${atras.length} mensalidade(s) atrasada(s)`, texto: `Total de ${brl(atras.reduce((s, m) => s + m.valor, 0))} em aberto.`, link: '#mensalidades', acao: 'Ver cobranças' });
    st.clientes.filter((c) => c.ativo !== false && c.nascimento && c.nascimento.slice(5) === hoje.slice(5)).forEach((c) =>
      lista.push({ ico: 'cake', tom: 'gold', titulo: 'Aniversário hoje', texto: c.nome, link: whats(c.telefone, `Parabéns, ${c.nome.split(' ')[0]}! 🎉 A ${st.config.nome} deseja um feliz aniversário!`), acao: 'Mandar parabéns', ext: true }));
    st.produtos.filter((p) => p.estoque <= 5).forEach((p) =>
      lista.push({ ico: 'box', tom: 'warn', titulo: 'Estoque baixo', texto: `${p.nome}: ${p.estoque} unidade(s)`, link: '#bar', acao: 'Repor estoque' }));
    return lista;
  }
  function whats(tel, msg) {
    const n = String(tel || '').replace(/\D/g, '');
    if (!n) return '';
    return `https://wa.me/${n.length <= 11 ? '55' + n : n}?text=${encodeURIComponent(msg || '')}`;
  }
  function viewAvisos() {
    const lista = avisos();
    return `<div class="page-head"><div><h1>Avisos</h1><div class="muted">O que precisa da sua atenção hoje</div></div></div>
      <div class="card">${lista.length ? lista.map((a) => `<div class="list-item">${chip(a.ico, a.tom)}
        <div class="grow"><strong>${esc(a.titulo)}</strong><span class="muted">${esc(a.texto)}</span></div>
        ${a.link ? `<a class="link" href="${esc(a.link)}" ${a.ext ? 'target="_blank" rel="noopener"' : ''}>${esc(a.acao)}${ic('chevR')}</a>` : ''}</div>`).join('')
        : vazio('check', 'Tudo em dia! Nenhum aviso no momento.')}</div>`;
  }

  /* =================== PAINEL =================== */
  const iniciais = (n) => String(n || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
  const CORES_AV = ['#2f6fd6', '#0f9d8a', '#d99a00', '#7c5cd6', '#d0533a', '#1b8fb8', '#3b4f66', '#c2417a'];
  const corAv = (n) => CORES_AV[[...String(n || '')].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % CORES_AV.length];
  const btnWa = (tel, msg) => whats(tel) ? `<a class="wa" target="_blank" rel="noopener" title="Chamar no WhatsApp" href="${esc(whats(tel, msg))}">${ic('whatsapp')}</a>` : '';
  const pessoa = (c, sub, extra = '') => `<div class="list-item"><div class="avatar" style="--av:${corAv(c.nome)}">${esc(iniciais(c.nome))}</div>
    <div class="grow"><strong>${esc(c.nome)}</strong>${sub ? `<span class="muted">${sub}</span>` : ''}</div>${extra}</div>`;
  function alunosEmTurma() {
    const ids = new Set(S.state.turmas.filter((t) => t.ativa !== false).flatMap((t) => t.alunos || []));
    return S.state.clientes.filter((c) => c.ativo !== false && ids.has(c.id));
  }
  function semPresenca(dias = 15) {
    const limite = addDias(S.today(), -dias);
    return alunosEmTurma().map((c) => ({ c, ult: S.ultimaPresenca(c.id) })).filter((x) => !x.ult || x.ult < limite)
      .sort((a, b) => (a.ult || '').localeCompare(b.ult || ''));
  }
  function inadimplentes() {
    const hoje = S.today(), mapa = {};
    S.state.mensalidades.filter((m) => !m.pago && m.vencimento < hoje).forEach((m) => {
      mapa[m.clienteId] = mapa[m.clienteId] || { valor: 0, qtd: 0 }; mapa[m.clienteId].valor += m.valor; mapa[m.clienteId].qtd++;
    });
    return Object.entries(mapa).map(([id, v]) => ({ c: S.byId('clientes', id) || { nome: 'Cliente removido' }, ...v })).sort((a, b) => b.valor - a.valor);
  }
  function painel() {
    const st = S.state, hoje = S.today(), mes = mesAtual();
    const sessoes = S.sessoesTurma(hoje);
    const resHoje = st.reservas.filter((r) => r.data === hoje);
    const agendaHoje = [...resHoje, ...sessoes].sort((a, b) => a.hora - b.hora);
    const horasDisp = st.quadras.length * (st.config.fecha - st.config.abre);
    const horasOcup = agendaHoje.reduce((s, r) => s + r.duracao, 0);
    const ocup = horasDisp ? Math.round((horasOcup / horasDisp) * 100) : 0;
    const lMes = st.lancamentos.filter((l) => l.data.startsWith(mes));
    const entradas = lMes.filter((l) => l.tipo === 'entrada').reduce((s, l) => s + Number(l.valor), 0);
    const saidas = lMes.filter((l) => l.tipo === 'saida' && l.pago).reduce((s, l) => s + Number(l.valor), 0);
    const mensAbertas = st.mensalidades.filter((m) => !m.pago);
    const ativos = st.clientes.filter((c) => c.ativo !== false);

    const dias = Array.from({ length: 7 }, (_, i) => addDias(hoje, i - 6));
    const valores = dias.map((d) => st.lancamentos.filter((l) => l.tipo === 'entrada' && l.data === d).reduce((s, l) => s + Number(l.valor), 0));
    const max = Math.max(...valores, 1);
    const bars = dias.map((d, i) => `<div class="bar-col ${d === hoje ? 'hoje' : ''}" tabindex="0" aria-label="${dataBR(d)}: ${brl(valores[i])}">
        <div class="tip">${dataBR(d).slice(0, 5)} · ${brl(valores[i])}</div><div class="bar" style="height:${(valores[i] / max) * 100}%"></div></div>`).join('');
    const labels = dias.map((d) => `<span>${new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}</span>`).join('');
    const total7 = valores.reduce((s, v) => s + v, 0);

    const aniv = ativos.filter((c) => c.nascimento && c.nascimento.slice(5, 7) === hoje.slice(5, 7)).sort((a, b) => a.nascimento.slice(8).localeCompare(b.nascimento.slice(8)));
    const sem = semPresenca();
    const inad = inadimplentes();
    const saude = ativos.filter((c) => (c.saude || '').trim());
    const nAvisos = avisos().length;
    const bloco = (icone, tom, titulo, itens, txtVazio, link) => `<div class="card"><div class="card-head"><h3>${chip(icone, tom)}${titulo}</h3>${link ? `<a class="link" href="${link}">Ver todos${ic('chevR')}</a>` : ''}</div>
      ${itens.length ? itens.slice(0, 5).join('') : `<div class="muted" style="padding:10px 0">${txtVazio}</div>`}</div>`;
    const h = new Date().getHours();
    const saudacao = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const kpi = (icone, tom, label, valor, sub, cor) => `<div class="card kpi"><div class="top"><span class="label">${label}</span>${chip(icone, tom)}</div>
      <div class="value" ${cor ? `style="color:${cor}"` : ''}>${valor}</div><div class="sub">${sub}</div></div>`;

    return `
      <section class="hero">
        <img class="hero-logo" src="${esc(logoUrl())}" alt="">
        <div class="hero-in">
          <div class="hello">${saudacao}!</div>
          <h1>${esc(st.config.nome)}</h1>
          <div class="date">${diaSemana(hoje)}</div>
          <div class="hero-stats">
            <a class="hero-stat" href="#agenda"><b>${agendaHoje.length}</b><span>horários hoje</span></a>
            <a class="hero-stat" href="#presenca"><b>${sessoes.length}</b><span>aulas de turma</span></a>
            <a class="hero-stat" href="#avisos"><b class="${nAvisos ? 'gold' : ''}">${nAvisos}</b><span>avisos</span></a>
          </div>
        </div>
      </section>
      <div class="quick">
        <button data-acao="aluno">${chip('userPlus')}Novo aluno</button>
        <button data-acao="reserva">${chip('calendar', 'gold')}Nova reserva</button>
        <a href="#presenca">${chip('check', 'good')}Presença</a>
        <a href="#mensalidades">${chip('card', 'warn')}Cobranças</a>
        <a href="#bar">${chip('cup', 'navy')}Vender</a>
      </div>
      <div class="grid kpis">
        ${kpi('users', '', 'Alunos em turmas', alunosEmTurma().length, `${ativos.length} clientes ativos`)}
        ${kpi('court', 'gold', 'Ocupação hoje', ocup + '%', `${resHoje.length} reservas · ${sessoes.length} aulas`)}
        ${kpi('trend', 'good', 'Entradas no mês', brl(entradas), `Despesas pagas ${brl(saidas)}`)}
        ${kpi('wallet', entradas - saidas < 0 ? 'bad' : '', 'Saldo do mês', brl(entradas - saidas), 'entradas − despesas pagas', entradas - saidas < 0 ? 'var(--bad)' : '')}
        ${kpi('card', inad.length ? 'bad' : 'warn', 'A receber', brl(mensAbertas.reduce((s, m) => s + m.valor, 0)), `${inad.length} aluno(s) em atraso`)}
      </div>
      <div class="grid two mb">
        <div class="card"><div class="card-head"><h3>${chip('calendar')}Agenda de hoje</h3><a class="link" href="#agenda">Abrir agenda${ic('chevR')}</a></div>
          ${agendaHoje.length ? agendaHoje.map((r) => {
            const q = esc((S.byId('quadras', r.quadraId) || {}).nome);
            const turma = r.tipo === 'turma';
            return `<div class="list-item" style="cursor:pointer" data-${turma ? 'turma' : 'reserva'}="${turma ? r.turmaId : r.id}">
              <div style="width:58px;font-family:var(--display);font-size:20px;font-weight:700;line-height:1">${S.pad(r.hora)}h<div class="muted" style="font-size:12px;font-family:Barlow;font-weight:500">até ${S.pad(r.hora + r.duracao)}h</div></div>
              <div class="grow"><strong>${turma ? esc(r.nome) : esc(S.clienteNome(r.clienteId, r.clienteNome))}</strong><span class="muted">${q}${turma ? ' · turma' : r.tipo === 'evento' ? ' · evento' : ' · locação'}</span></div>
              ${turma ? `<span class="badge gold">Dar presença</span>` : r.pago ? '<span class="badge good">Pago</span>' : '<span class="badge warn">Pendente</span>'}</div>`;
          }).join('') : vazio('calendar', 'Nada agendado para hoje.')}
        </div>
        <div class="card"><div class="card-head"><h3>${chip('trend', 'good')}Entradas · últimos 7 dias</h3><strong class="display" style="font-family:var(--display);font-size:22px">${brl(total7)}</strong></div>
          <div class="bars">${bars}</div><div class="bar-labels">${labels}</div></div>
      </div>
      <div class="grid two">
        ${bloco('cake', 'gold', 'Aniversariantes do mês', aniv.map((c) => pessoa(c, c.nascimento.slice(8) + '/' + c.nascimento.slice(5, 7),
          btnWa(c.telefone, `Parabéns, ${c.nome.split(' ')[0]}! 🎉 A ${st.config.nome} deseja um feliz aniversário!`))), 'Nenhum aniversariante este mês.')}
        ${bloco('clock', 'warn', 'Sem presença há 15 dias', sem.map((x) => pessoa(x.c, x.ult ? 'Última presença: ' + dataBR(x.ult) : 'Nenhuma presença registrada',
          btnWa(x.c.telefone, `Oi, ${x.c.nome.split(' ')[0]}! Sentimos sua falta nos treinos da ${st.config.nome}. Bora voltar? 🏐`))), 'Todos os alunos estão frequentando.', '#presenca')}
        ${bloco('card', 'bad', 'Inadimplentes', inad.map((x) => pessoa(x.c, `${x.qtd} mensalidade(s) · ${brl(x.valor)}`,
          btnWa(x.c.telefone, `Olá, ${x.c.nome.split(' ')[0]}! Consta em aberto na ${st.config.nome} o valor de ${brl(x.valor)}. Pode nos enviar o comprovante? Obrigado!`))), 'Nenhum aluno inadimplente.', '#mensalidades')}
        ${bloco('heart', 'bad', 'Atenção à saúde', saude.map((c) => pessoa(c, esc(c.saude))), 'Nenhuma observação de saúde cadastrada.', '#clientes')}
      </div>`;
  }
  binders.painel = () => {
    $('[data-acao=aluno]').onclick = () => formCliente({ perfil: 'Aluno' });
    $('[data-acao=reserva]').onclick = () => formReserva({ data: S.today() });
    $$('[data-reserva]').forEach((tr) => { tr.onclick = () => formReserva(S.byId('reservas', tr.dataset.reserva)); });
    $$('[data-turma]').forEach((tr) => { tr.onclick = () => { ui.presData = S.today(); ui.presTurma = tr.dataset.turma; location.hash = '#presenca'; }; });
  };

  /* =================== AGENDA =================== */
  function agenda() {
    const st = S.state, d = ui.agendaData;
    const horas = []; for (let h = st.config.abre; h < st.config.fecha; h++) horas.push(h);
    const res = [...st.reservas.filter((r) => r.data === d), ...S.sessoesTurma(d)];
    const agora = new Date(), hoje = S.today();
    const celula = (q, h) => {
      const r = res.find((x) => x.quadraId === q.id && h >= x.hora && h < x.hora + x.duracao);
      if (r && r.tipo === 'turma') {
        const t = S.byId('turmas', r.turmaId) || {}, prof = S.byId('equipe', t.professorId);
        return `<td><div class="booking turma ${r.hora === h ? '' : 'cont'}" data-turma="${r.turmaId}" title="Turma ${esc(r.nome)}">
          <strong>${r.hora === h ? esc(r.nome) : '↳ continuação'}</strong>
          ${r.hora === h ? `<small>${(t.alunos || []).length} alunos${prof ? ' · ' + esc(prof.nome.split(' ')[0]) : ''}</small>` : ''}</div></td>`;
      }
      if (r) {
        const ini = r.hora === h;
        return `<td><div class="booking ${r.tipo} ${ini ? '' : 'cont'}" data-reserva="${r.id}" title="${esc(S.clienteNome(r.clienteId, r.clienteNome))}">
          <strong>${ini ? esc(S.clienteNome(r.clienteId, r.clienteNome)) : '↳ continuação'}</strong>
          ${ini ? `<small>${S.pad(r.hora)}h–${S.pad(r.hora + r.duracao)}h · ${r.pago ? '✓ pago' : 'pendente'}</small>` : ''}</div></td>`;
      }
      const passado = d < hoje || (d === hoje && h < agora.getHours());
      return `<td><button class="slot ${passado ? 'past' : ''}" data-slot="${q.id}|${h}">+</button></td>`;
    };
    const totalDia = res.reduce((s, r) => s + Number(r.valor || 0), 0);
    const nRes = res.filter((r) => r.tipo !== 'turma').length, nAulas = res.length - nRes;
    return `
      <div class="page-head"><div><h1>Agenda</h1><div class="muted"><span style="text-transform:capitalize">${diaSemana(d)}</span> · ${nRes} reservas · ${nAulas} aulas · ${brl(totalDia)}</div></div>
        <div class="toolbar">
          <div class="datebar"><button data-dia="-1" aria-label="Dia anterior">${ic('chevL')}</button><input type="date" id="agenda-data" value="${d}"><button data-dia="1" aria-label="Próximo dia">${ic('chevR')}</button></div>
          <button data-hoje>Hoje</button><button class="btn-primary" data-nova>${ic('plus')}Nova reserva</button>
        </div></div>
      ${st.quadras.length ? `<div class="card agenda"><table>
        <thead><tr><th>Hora</th>${st.quadras.map((q) => `<th>${esc(q.nome)}<br><span class="muted" style="font-weight:400">${esc(q.modalidade)} · ${brl(q.precoHora)}/h</span></th>`).join('')}</tr></thead>
        <tbody>${horas.map((h) => `<tr class="${d === hoje && h === agora.getHours() ? 'agora' : ''}"><td>${S.pad(h)}:00</td>${st.quadras.map((q) => celula(q, h)).join('')}</tr>`).join('')}</tbody>
      </table>
      <div class="legend"><span style="--c:var(--primary)">Locação</span><span style="--c:var(--turma)">Aula / turma</span><span style="--c:var(--evento)">Evento / torneio</span></div></div>`
        : `<div class="card">${vazio('court', 'Cadastre quadras em Configurações para usar a agenda.')}</div>`}`;
  }
  binders.agenda = () => {
    $('#agenda-data') && ($('#agenda-data').onchange = (e) => { if (e.target.value) { ui.agendaData = e.target.value; render(); } });
    $$('[data-dia]').forEach((b) => { b.onclick = () => { ui.agendaData = addDias(ui.agendaData, Number(b.dataset.dia)); render(); }; });
    $('[data-hoje]').onclick = () => { ui.agendaData = S.today(); render(); };
    $('[data-nova]').onclick = () => formReserva({ data: ui.agendaData });
    $$('[data-slot]').forEach((b) => { b.onclick = () => { const [q, h] = b.dataset.slot.split('|'); formReserva({ data: ui.agendaData, quadraId: q, hora: Number(h) }); }; });
    $$('[data-reserva]').forEach((b) => { b.onclick = () => formReserva(S.byId('reservas', b.dataset.reserva)); });
    $$('[data-turma]').forEach((b) => { b.onclick = () => { ui.presData = ui.agendaData; ui.presTurma = b.dataset.turma; location.hash = '#presenca'; }; });
  };

  function formReserva(r) {
    const st = S.state, novo = !r.id;
    r = { tipo: 'reserva', duracao: 1, hora: st.config.abre, quadraId: (st.quadras[0] || {}).id, ...r };
    const q0 = S.byId('quadras', r.quadraId);
    const valor = r.valor ?? (q0 ? q0.precoHora * r.duracao : 0);
    const horas = []; for (let h = st.config.abre; h < st.config.fecha; h++) horas.push([h, `${S.pad(h)}:00`]);
    const clientes = [['', '— Avulso (digite o nome) —'], ...st.clientes.filter((c) => c.ativo !== false || c.id === r.clienteId).sort((a, b) => a.nome.localeCompare(b.nome)).map((c) => [c.id, c.nome])];
    abrirModal(novo ? 'Nova reserva' : 'Editar reserva', `
      <form id="f-reserva" class="form-grid">
        <div><label>Data</label><input type="date" name="data" value="${r.data}" required></div>
        <div><label>Tipo</label><select name="tipo">${opts([['reserva', 'Locação'], ['aula', 'Aula'], ['evento', 'Evento / torneio']], r.tipo)}</select></div>
        <div><label>Quadra</label><select name="quadraId" required>${opts(st.quadras.map((q) => [q.id, `${q.nome} · ${q.modalidade}`]), r.quadraId)}</select></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <div><label>Início</label><select name="hora">${opts(horas, r.hora)}</select></div>
          <div><label>Duração</label><select name="duracao">${opts([1, 2, 3, 4, 5, 6].map((n) => [n, n + 'h']), r.duracao)}</select></div></div>
        <div><label>Cliente</label><select name="clienteId">${opts(clientes, r.clienteId)}</select></div>
        <div><label>Nome (avulso)</label><input name="clienteNome" value="${esc(r.clienteNome || '')}" placeholder="Ex.: João + 3 amigos"></div>
        <div><label>Valor (R$)</label><input type="number" step="0.01" min="0" name="valor" value="${valor}"></div>
        <div><label>Forma de pagamento</label><select name="forma">${opts(FORMAS, r.forma)}</select></div>
        <div class="full check"><input type="checkbox" name="pago" id="r-pago" ${r.pago ? 'checked' : ''}><label for="r-pago">Pago</label></div>
        ${novo ? `<div class="full"><label>Repetir semanalmente (horário fixo)</label><select name="repetir">${opts([[1, 'Não repetir'], [4, 'Por 4 semanas'], [8, 'Por 8 semanas'], [12, 'Por 12 semanas'], [26, 'Por 6 meses']], 1)}</select></div>` : ''}
        <div class="full"><label>Observações</label><textarea name="obs" rows="2">${esc(r.obs || '')}</textarea></div>
        <div class="full form-actions">
          ${novo ? '' : `<button type="button" class="btn-danger" data-excluir>Excluir</button>${r.grupo ? '<button type="button" class="btn-danger" data-excluir-grupo>Excluir esta e as próximas</button>' : ''}`}
          <div class="right"><button type="button" data-close>Cancelar</button><button class="btn-primary">Salvar</button></div>
        </div>
      </form>`, (el) => {
      const f = $('#f-reserva', el);
      let valorEditado = !novo;
      f.valor.oninput = () => { valorEditado = true; };
      const recalcula = () => { if (valorEditado) return; const q = S.byId('quadras', f.quadraId.value); if (q) f.valor.value = q.precoHora * Number(f.duracao.value); };
      f.quadraId.onchange = recalcula; f.duracao.onchange = recalcula;
      f.onsubmit = (e) => {
        e.preventDefault();
        const d = formData(f);
        if (!d.clienteId && !d.clienteNome.trim()) { aviso('Selecione um cliente ou digite um nome.'); return; }
        const dados = { ...r, ...d, hora: Number(d.hora), duracao: Number(d.duracao), valor: Number(d.valor || 0), pago: !!d.pago, clienteId: d.clienteId || null };
        delete dados.repetir;
        if (dados.hora + dados.duracao > st.config.fecha) { aviso('A reserva ultrapassa o horário de fechamento.'); return; }
        const res = tentar(() => S.salvarReserva(dados, Number(d.repetir || 1)));
        if (!res) return;
        fecharModal();
        toast(res.puladas ? `${res.criadas} reservas criadas · ${res.puladas} semanas puladas por conflito` : res.criadas > 1 ? `${res.criadas} reservas criadas` : 'Reserva salva');
      };
      const ex = $('[data-excluir]', el); if (ex) ex.onclick = () => { confirmar('Excluir esta reserva?', () => { S.excluirReserva(r.id); fecharModal(); toast('Reserva excluída'); }); };
      const exg = $('[data-excluir-grupo]', el); if (exg) exg.onclick = () => { confirmar('Excluir esta reserva e todas as próximas deste horário fixo?', () => { S.excluirReserva(r.id, true); fecharModal(); toast('Reservas excluídas'); }); };
    });
  }

  /* =================== CLIENTES =================== */
  function clientes() {
    const st = S.state, b = ui.busca.toLowerCase();
    const lista = st.clientes.filter((c) => !b || c.nome.toLowerCase().includes(b) || (c.telefone || '').includes(b)).sort((a, b2) => a.nome.localeCompare(b2.nome));
    const hoje = S.today();
    return `
      <div class="page-head"><div><h1>Alunos &amp; clientes</h1><div class="muted">${st.clientes.filter((c) => c.ativo !== false).length} ativos · ${st.clientes.length} cadastrados</div></div><div class="toolbar">
        <div class="search">${ic('search')}<input id="busca" placeholder="Buscar por nome ou telefone" value="${esc(ui.busca)}"></div><button class="btn-primary" data-novo>${ic('plus')}Novo</button></div></div>
      <div class="card table-wrap">${lista.length ? `<table class="cards-m"><thead><tr><th>Nome</th><th>Telefone</th><th>Perfil</th><th>Plano</th><th class="num hide-m">Reservas</th><th>Situação</th><th></th></tr></thead><tbody>
        ${lista.map((c) => {
          const p = c.planoId && S.byId('planos', c.planoId);
          const atras = st.mensalidades.some((m) => m.clienteId === c.id && !m.pago && m.vencimento < hoje);
          const tel = (c.telefone || '').replace(/\D/g, '');
          return `<tr><td><div style="display:flex;gap:10px;align-items:center"><div class="avatar" style="--av:${corAv(c.nome)}">${esc(iniciais(c.nome))}</div><div><strong>${esc(c.nome)}</strong>${c.obs ? `<br><span class="muted">${esc(c.obs)}</span>` : ''}</div></div></td>
            <td>${tel ? `<a href="${esc(whats(c.telefone))}" target="_blank" rel="noopener" class="link" title="WhatsApp">${ic('whatsapp')} ${esc(c.telefone)}</a>` : '<span class="muted">—</span>'}</td>
            <td>${esc(c.perfil || 'Avulso')}${c.nivel ? ` <span class="muted">· ${esc(c.nivel)}</span>` : ''}</td><td>${p ? esc(p.nome) : '<span class="muted">—</span>'}</td>
            <td class="num hide-m">${st.reservas.filter((r) => r.clienteId === c.id).length}</td>
            <td>${c.ativo === false ? '<span class="badge">Inativo</span>' : atras ? '<span class="badge bad">Mensalidade atrasada</span>' : '<span class="badge good">Ativo</span>'}${(c.saude || '').trim() ? ` <span class="badge bad" title="${esc(c.saude)}">${ic('heart')} saúde</span>` : ''}</td>
            <td class="num"><button class="btn-sm" data-editar="${c.id}">${ic('edit')}Editar</button></td></tr>`;
        }).join('')}</tbody></table>` : vazio('users', 'Nenhum cliente encontrado.')}</div>`;
  }
  binders.clientes = () => {
    const i = $('#busca');
    i.oninput = () => { ui.busca = i.value; const pos = i.selectionStart; render(); const n = $('#busca'); n.focus(); n.setSelectionRange(pos, pos); };
    $('[data-novo]').onclick = () => formCliente({});
    $$('[data-editar]').forEach((b) => { b.onclick = () => formCliente(S.byId('clientes', b.dataset.editar)); });
  };
  function formCliente(c) {
    const st = S.state, novo = !c.id;
    abrirModal(novo ? 'Novo cliente' : 'Editar cliente', `
      <form id="f-cli" class="form-grid">
        <div class="full"><label>Nome completo</label><input name="nome" value="${esc(c.nome || '')}" required></div>
        <div><label>Telefone / WhatsApp</label><input name="telefone" value="${esc(c.telefone || '')}" placeholder="(11) 99999-9999"></div>
        <div><label>E-mail</label><input type="email" name="email" value="${esc(c.email || '')}"></div>
        <div><label>Perfil</label><select name="perfil">${opts(['Avulso', 'Aluno', 'Mensalista (horário fixo)', 'Professor'], c.perfil)}</select></div>
        <div><label>Nível</label><select name="nivel">${opts(['', 'Iniciante', 'Intermediário', 'Avançado'], c.nivel)}</select></div>
        <div><label>Plano mensal</label><select name="planoId">${opts([['', 'Sem plano'], ...st.planos.map((p) => [p.id, `${p.nome} · ${brl(p.valor)}`])], c.planoId)}</select></div>
        <div><label>Data de nascimento</label><input type="date" name="nascimento" value="${esc(c.nascimento || '')}"></div>
        <div><label>Responsável (menores)</label><input name="responsavel" value="${esc(c.responsavel || '')}" placeholder="Nome e telefone"></div>
        <div><label>Turmas</label><div class="muted" style="padding-top:8px">${esc(S.state.turmas.filter((t) => (t.alunos || []).includes(c.id)).map((t) => t.nome).join(', ') || '— vincule em Turmas —')}</div></div>
        <div class="full"><label>Saúde (alergias, lesões, restrições, medicamentos)</label><textarea name="saude" rows="2" placeholder="Deixe em branco se não houver">${esc(c.saude || '')}</textarea></div>
        <div class="full"><label>Observações</label><input name="obs" value="${esc(c.obs || '')}"></div>
        <div class="full check"><input type="checkbox" name="ativo" id="c-ativo" ${c.ativo === false ? '' : 'checked'}><label for="c-ativo">Cliente ativo</label></div>
        <div class="full form-actions">${novo ? '' : '<button type="button" class="btn-danger" data-excluir>Excluir</button>'}
          <div class="right"><button type="button" data-close>Cancelar</button><button class="btn-primary">Salvar</button></div></div>
      </form>`, (el) => {
      const f = $('#f-cli', el);
      f.onsubmit = (e) => { e.preventDefault(); const d = formData(f); S.salvarCliente({ ...c, ...d, nome: d.nome.trim(), ativo: !!d.ativo, planoId: d.planoId || null }); fecharModal(); toast('Cliente salvo'); };
      const ex = $('[data-excluir]', el);
      if (ex) ex.onclick = () => { confirmar(`Excluir ${c.nome}?`, () => { if (tentar(() => { S.excluirCliente(c.id); return true; })) { fecharModal(); toast('Cliente excluído'); } }); };
    });
  }

  /* =================== MENSALIDADES =================== */
  function mensalidades() {
    const st = S.state, mes = ui.mensMes, hoje = S.today();
    const lista = st.mensalidades.filter((m) => m.competencia === mes).sort((a, b) => S.clienteNome(a.clienteId).localeCompare(S.clienteNome(b.clienteId)));
    const pagas = lista.filter((m) => m.pago), abertas = lista.filter((m) => !m.pago);
    const soma = (a) => a.reduce((s, m) => s + m.valor, 0);
    return `
      <div class="page-head"><div><h1>Mensalidades</h1><div class="muted" style="text-transform:capitalize">${nomeMes(mes)}</div></div>
        <div class="toolbar"><input type="month" id="mens-mes" value="${mes}"><button class="btn-primary" data-gerar>${ic('plus')}Gerar mensalidades do mês</button></div></div>
      <div class="grid kpis">
        <div class="card kpi"><div class="top"><span class="label">Previsto</span>${chip('card')}</div><div class="value">${brl(soma(lista))}</div><div class="sub">${lista.length} cobranças</div></div>
        <div class="card kpi"><div class="top"><span class="label">Recebido</span>${chip('check', 'good')}</div><div class="value">${brl(soma(pagas))}</div><div class="sub">${pagas.length} pagas</div>
          <div class="progress" style="margin-top:10px"><div style="width:${soma(lista) ? Math.round(soma(pagas) / soma(lista) * 100) : 0}%"></div></div></div>
        <div class="card kpi"><div class="top"><span class="label">Em aberto</span>${chip('alert', 'bad')}</div><div class="value">${brl(soma(abertas))}</div><div class="sub">${abertas.filter((m) => m.vencimento < hoje).length} atrasadas</div></div>
      </div>
      <div class="card table-wrap">${lista.length ? `<table class="cards-m"><thead><tr><th>Cliente</th><th>Plano</th><th>Vencimento</th><th class="num">Valor</th><th>Situação</th><th></th></tr></thead><tbody>
        ${lista.map((m) => {
          const p = S.byId('planos', m.planoId);
          const sit = m.pago ? `<span class="badge good">Pago ${dataBR(m.pagoEm)}</span> <span class="muted">${esc(m.forma || '')}</span>` : m.vencimento < hoje ? '<span class="badge bad">Atrasada</span>' : '<span class="badge warn">Em aberto</span>';
          return `<tr><td>${esc(S.clienteNome(m.clienteId))}</td><td>${esc(p ? p.nome : '—')}</td><td>${dataBR(m.vencimento)}</td><td class="num">${brl(m.valor)}</td><td>${sit}</td>
            <td style="white-space:nowrap">${m.pago ? `<button class="btn-sm" data-estornar="${m.id}">Estornar</button>` : `<button class="btn-sm btn-primary" data-pagar="${m.id}">Receber</button> <button class="btn-sm btn-danger" data-excluir="${m.id}">Excluir</button>`}</td></tr>`;
        }).join('')}</tbody></table>` : `${vazio('card', `Nenhuma mensalidade em ${nomeMes(mes)}. Vincule clientes a um plano e clique em “Gerar mensalidades do mês”.`)}`}</div>`;
  }
  binders.mensalidades = () => {
    $('#mens-mes').onchange = (e) => { if (e.target.value) { ui.mensMes = e.target.value; render(); } };
    $('[data-gerar]').onclick = () => { const n = S.gerarMensalidades(ui.mensMes); toast(n ? `${n} mensalidades geradas` : 'Nenhuma mensalidade nova a gerar'); };
    $$('[data-pagar]').forEach((b) => { b.onclick = () => escolherForma('Receber mensalidade', (forma) => { S.pagarMensalidade(b.dataset.pagar, true, forma); toast('Pagamento registrado'); }); });
    $$('[data-estornar]').forEach((b) => { b.onclick = () => { confirmar('Estornar este pagamento?', () => { S.pagarMensalidade(b.dataset.estornar, false); }); }; });
    $$('[data-excluir]').forEach((b) => { b.onclick = () => { confirmar('Excluir esta cobrança?', () => { S.excluirMensalidade(b.dataset.excluir); }); }; });
  };
  function escolherForma(titulo, cb) {
    abrirModal(titulo, `<form id="f-forma"><label>Forma de pagamento</label><select name="forma">${opts(FORMAS)}</select>
      <div class="form-actions"><div class="right"><button type="button" data-close>Cancelar</button><button class="btn-primary">Confirmar</button></div></div></form>`,
    (el) => { $('#f-forma', el).onsubmit = (e) => { e.preventDefault(); const f = e.target.forma.value; fecharModal(); cb(f); }; });
  }

  /* =================== BAR & LOJA =================== */
  function bar() {
    const st = S.state, hoje = S.today();
    const cart = ui.carrinho;
    const total = cart.reduce((s, i) => s + i.qtd * i.preco, 0);
    const vendasHoje = st.vendas.filter((v) => v.data === hoje).sort((a, b) => b.hora.localeCompare(a.hora));
    const cats = [...new Set(st.produtos.map((p) => p.categoria || 'Outros'))];
    return `
      <div class="page-head"><div><h1>Bar &amp; Loja</h1><div class="muted">Vendas hoje: ${vendasHoje.length} · ${brl(vendasHoje.reduce((s, v) => s + v.total, 0))}</div></div>
        <div class="toolbar"><button data-produtos>${ic('box')}Produtos e estoque</button></div></div>
      <div class="pos">
        <div class="card">${cats.map((cat) => `<h3>${esc(cat)}</h3><div class="products" style="margin-bottom:16px">
          ${st.produtos.filter((p) => (p.categoria || 'Outros') === cat).map((p) => {
            const noCart = (cart.find((i) => i.produtoId === p.id) || {}).qtd || 0;
            return `<button class="product" data-add="${p.id}" ${p.estoque - noCart <= 0 ? 'disabled' : ''}>${noCart ? `<span class="qtd">${noCart}</span>` : ''}<strong>${esc(p.nome)}</strong><div class="price">${brl(p.preco)}</div><div class="stock">Estoque: ${p.estoque >= 999 ? '∞' : p.estoque - noCart}</div></button>`;
          }).join('')}</div>`).join('') || vazio('cup', 'Cadastre produtos para começar a vender.')}</div>
        <div class="card comanda"><div class="card-head"><h3>${chip('cup', 'navy')}Comanda</h3>${cart.length ? `<span class="badge gold">${cart.reduce((s, i) => s + i.qtd, 0)} itens</span>` : ''}</div>
          ${cart.length ? cart.map((i, idx) => `<div class="cart-line"><span class="name">${esc(i.nome)}<br><span class="muted">${brl(i.preco)}</span></span>
            <button class="btn-sm" data-menos="${idx}">−</button><strong>${i.qtd}</strong><button class="btn-sm" data-mais="${idx}">+</button></div>`).join('') : '<div class="empty">Toque nos produtos para adicionar.</div>'}
          <div class="cart-total">${brl(total)}</div>
          <label>Cliente (opcional)</label><select id="venda-cli">${opts([['', '—'], ...st.clientes.filter((c) => c.ativo !== false).map((c) => [c.id, c.nome])])}</select>
          <label style="margin-top:8px">Forma de pagamento</label><select id="venda-forma">${opts(FORMAS)}</select>
          <div style="display:flex;gap:8px;margin-top:12px"><button data-limpar ${cart.length ? '' : 'disabled'}>Limpar</button><button class="btn-gold" style="flex:1" data-finalizar ${cart.length ? '' : 'disabled'}>Finalizar venda</button></div>
          <h3 style="margin-top:22px">Vendas de hoje</h3>
          ${vendasHoje.length ? vendasHoje.map((v) => `<div class="cart-line"><span class="name"><strong>${v.hora}</strong> · ${brl(v.total)} <span class="muted">${esc(v.forma)}</span><br><span class="muted">${esc(v.itens.map((i) => `${i.qtd}× ${i.nome}`).join(', '))}</span></span><button class="btn-sm btn-danger" data-cancelar="${v.id}">Cancelar</button></div>`).join('') : '<div class="muted">Nenhuma venda ainda.</div>'}
        </div>
      </div>`;
  }
  binders.bar = () => {
    $$('[data-add]').forEach((b) => { b.onclick = () => {
      const p = S.byId('produtos', b.dataset.add); const i = ui.carrinho.find((x) => x.produtoId === p.id);
      if (i) i.qtd++; else ui.carrinho.push({ produtoId: p.id, nome: p.nome, preco: p.preco, qtd: 1 }); render();
    }; });
    $$('[data-mais]').forEach((b) => { b.onclick = () => { const i = ui.carrinho[b.dataset.mais]; const p = S.byId('produtos', i.produtoId); if (p && i.qtd < p.estoque) i.qtd++; render(); }; });
    $$('[data-menos]').forEach((b) => { b.onclick = () => { const i = ui.carrinho[b.dataset.menos]; i.qtd--; if (!i.qtd) ui.carrinho.splice(b.dataset.menos, 1); render(); }; });
    $('[data-limpar]').onclick = () => { ui.carrinho = []; render(); };
    $('[data-finalizar]').onclick = () => {
      const forma = $('#venda-forma').value, cli = $('#venda-cli').value;
      const itens = ui.carrinho; ui.carrinho = [];
      if (tentar(() => S.registrarVenda(itens, forma, cli))) toast('Venda registrada'); else { ui.carrinho = itens; render(); }
    };
    $$('[data-cancelar]').forEach((b) => { b.onclick = () => { confirmar('Cancelar esta venda? O estoque será devolvido.', () => { S.cancelarVenda(b.dataset.cancelar); toast('Venda cancelada'); }); }; });
    $('[data-produtos]').onclick = gerenciarProdutos;
  };
  function gerenciarProdutos() {
    const st = S.state;
    const linha = (p) => `<tr data-id="${p.id || ''}"><td><input name="nome" value="${esc(p.nome || '')}" placeholder="Nome"></td>
      <td><input name="categoria" value="${esc(p.categoria || '')}" placeholder="Bebidas" style="width:110px"></td>
      <td><input name="preco" type="number" step="0.01" min="0" value="${p.preco ?? ''}" style="width:90px"></td>
      <td><input name="estoque" type="number" step="1" value="${p.estoque ?? 0}" style="width:80px"></td>
      <td>${p.id ? `<button type="button" class="btn-sm btn-danger" data-del="${p.id}">✕</button>` : ''}</td></tr>`;
    abrirModal('Produtos e estoque', `<form id="f-prod"><div class="table-wrap"><table><thead><tr><th>Produto</th><th>Categoria</th><th>Preço</th><th>Estoque</th><th></th></tr></thead>
      <tbody>${st.produtos.map(linha).join('')}${linha({})}</tbody></table></div>
      <p class="muted">Use estoque 999 para itens sem controle (ex.: aluguel). Preencha a última linha para adicionar um produto.</p>
      <div class="form-actions"><div class="right"><button type="button" data-close>Fechar</button><button class="btn-primary">Salvar alterações</button></div></div></form>`, (el) => {
      $$('[data-del]', el).forEach((b) => { b.onclick = () => { confirmar('Excluir produto?', () => { S.excluirProduto(b.dataset.del); gerenciarProdutos(); }); }; });
      $('#f-prod', el).onsubmit = (e) => {
        e.preventDefault();
        $$('tbody tr', el).forEach((tr) => {
          const g = (n) => $(`[name=${n}]`, tr).value;
          if (!g('nome').trim()) return;
          S.salvarProduto({ id: tr.dataset.id || undefined, nome: g('nome').trim(), categoria: g('categoria').trim() || 'Outros', preco: Number(g('preco') || 0), estoque: Number(g('estoque') || 0) });
        });
        fecharModal(); toast('Produtos salvos');
      };
    });
  }

  /* =================== FINANCEIRO =================== */
  function financeiro() {
    const st = S.state, mes = ui.finMes, hoje = S.today(), filtro = ui.finFiltro || 'todos';
    const doMes = st.lancamentos.filter((l) => l.data.startsWith(mes)).sort((a, b) => b.data.localeCompare(a.data));
    const ent = doMes.filter((l) => l.tipo === 'entrada');
    const saiPagas = doMes.filter((l) => l.tipo === 'saida' && l.pago);
    const aPagar = doMes.filter((l) => l.tipo === 'saida' && !l.pago);
    const atrasadas = st.lancamentos.filter((l) => l.tipo === 'saida' && !l.pago && l.data < hoje);
    const soma = (a) => a.reduce((s, l) => s + Number(l.valor), 0);
    const filtros = {
      todos: doMes, entradas: ent, despesas: doMes.filter((l) => l.tipo === 'saida'),
      vencidas: atrasadas, hoje: st.lancamentos.filter((l) => l.tipo === 'saida' && !l.pago && l.data === hoje), pendentes: aPagar,
    };
    const lista = filtros[filtro] || doMes;
    const porCat = {}; [...ent, ...saiPagas].forEach((l) => { const k = `${l.tipo}|${l.categoria}`; porCat[k] = (porCat[k] || 0) + Number(l.valor); });
    const porForma = {}; ent.forEach((l) => { const k = l.forma || 'Não informado'; porForma[k] = (porForma[k] || 0) + Number(l.valor); });
    const resumo = (tipo) => Object.entries(porCat).filter(([k]) => k.startsWith(tipo)).sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `<tr><td>${esc(k.split('|')[1])}</td><td class="num">${brl(v)}</td></tr>`).join('') || '<tr><td class="muted" colspan="2">—</td></tr>';
    const resultado = soma(ent) - soma(saiPagas);
    const situacao = (l) => l.tipo === 'entrada' ? '<span class="badge good">Entrada</span>'
      : l.pago ? `<span class="badge info">Despesa paga</span>`
      : l.data < hoje ? '<span class="badge bad">Vencida</span>' : l.data === hoje ? '<span class="badge warn">Vence hoje</span>' : '<span class="badge warn">A pagar</span>';
    const filtroBtn = (k, t) => `<button class="chip ${filtro === k ? 'on' : ''}" data-filtro="${k}">${t}</button>`;
    return `
      <div class="page-head"><div><h1>Financeiro</h1><div class="muted" style="text-transform:capitalize">${nomeMes(mes)}</div></div>
        <div class="toolbar"><input type="month" id="fin-mes" value="${mes}"><button data-csv class="hide-m">${ic('down')}CSV</button><button data-print class="hide-m">${ic('printer')}Imprimir</button>
        <button data-novo="entrada">${ic('plus')}Entrada</button><button class="btn-primary" data-novo="saida">${ic('plus')}Despesa</button></div></div>
      <div class="grid kpis">
        <div class="card kpi"><div class="top"><span class="label">Faturado no mês</span>${chip('trend', 'good')}</div><div class="value">${brl(soma(ent))}</div><div class="sub">${ent.length} entradas</div></div>
        <div class="card kpi"><div class="top"><span class="label">Despesas pagas</span>${chip('money')}</div><div class="value">${brl(soma(saiPagas))}</div><div class="sub">${saiPagas.length} pagas no mês</div></div>
        <div class="card kpi"><div class="top"><span class="label">Resultado</span>${chip('wallet', 'gold')}</div><div class="value" style="color:${resultado < 0 ? 'var(--bad)' : 'inherit'}">${brl(resultado)}</div><div class="sub">faturado − despesas pagas</div></div>
        <div class="card kpi"><div class="top"><span class="label">A pagar no mês</span>${chip('clock', 'warn')}</div><div class="value">${brl(soma(aPagar))}</div><div class="sub">${aPagar.length} despesas pendentes</div></div>
        <div class="card kpi"><div class="top"><span class="label">Em atraso</span>${chip('alert', 'bad')}</div><div class="value" style="color:${atrasadas.length ? 'var(--bad)' : 'inherit'}">${brl(soma(atrasadas))}</div><div class="sub">inclui meses anteriores</div></div>
      </div>
      <div class="grid kpis" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">
        <div class="card"><h3>Entradas por categoria</h3><table><tbody>${resumo('entrada')}</tbody></table></div>
        <div class="card"><h3>Despesas pagas por categoria</h3><table><tbody>${resumo('saida')}</tbody></table></div>
        <div class="card"><h3>Entradas por forma de pagamento</h3><table><tbody>${Object.entries(porForma).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${brl(v)}</td></tr>`).join('') || '<tr><td class="muted">—</td></tr>'}</tbody></table></div>
      </div>
      <div class="chips">${filtroBtn('todos', 'Todos do mês')}${filtroBtn('entradas', 'Entradas')}${filtroBtn('despesas', 'Despesas')}${filtroBtn('pendentes', 'A pagar')}${filtroBtn('hoje', 'Vencem hoje')}${filtroBtn('vencidas', 'Vencidas')}</div>
      <div class="card table-wrap">${lista.length ? `<table class="cards-m"><thead><tr><th>Data / venc.</th><th>Situação</th><th>Categoria</th><th>Descrição</th><th>Forma</th><th class="num">Valor</th><th></th></tr></thead><tbody>
        ${lista.map((l) => `<tr><td>${dataBR(l.data)}</td><td>${situacao(l)}</td>
          <td>${esc(l.categoria)}</td><td>${esc(l.descricao)}${l.origem ? ' <span class="badge" title="Gerado automaticamente">auto</span>' : ''}</td><td>${esc(l.forma || '')}</td>
          <td class="num"><strong style="color:${l.tipo === 'saida' ? 'var(--bad)' : 'var(--good)'}">${l.tipo === 'saida' ? '−' : '+'}${brl(l.valor)}</strong></td>
          <td style="white-space:nowrap">${l.tipo === 'saida' && !l.pago ? `<button class="btn-sm btn-primary" data-pagar="${l.id}">Pagar</button> ` : ''}${l.origem ? '' : `<button class="btn-sm" data-editar="${l.id}">Editar</button>`}</td></tr>`).join('')}</tbody></table>` : vazio('wallet', 'Nenhum lançamento encontrado.')}</div>`;
  }
  binders.financeiro = () => {
    $('#fin-mes').onchange = (e) => { if (e.target.value) { ui.finMes = e.target.value; render(); } };
    $$('[data-filtro]').forEach((b) => { b.onclick = () => { ui.finFiltro = b.dataset.filtro; render(); }; });
    $$('[data-novo]').forEach((b) => { b.onclick = () => formLancamento({ tipo: b.dataset.novo, data: S.today(), pago: true }); });
    $$('[data-editar]').forEach((b) => { b.onclick = () => formLancamento(S.byId('lancamentos', b.dataset.editar)); });
    $$('[data-pagar]').forEach((b) => { b.onclick = () => escolherForma('Pagar despesa', (forma) => { S.pagarDespesa(b.dataset.pagar, true, forma); toast('Despesa paga'); }); });
    $('[data-print]').onclick = () => window.print();
    $('[data-csv]').onclick = () => {
      const rows = [['Data', 'Tipo', 'Situação', 'Categoria', 'Descrição', 'Forma', 'Valor']].concat(
        S.state.lancamentos.filter((l) => l.data.startsWith(ui.finMes)).sort((a, b) => a.data.localeCompare(b.data))
          .map((l) => [dataBR(l.data), l.tipo === 'saida' ? 'Despesa' : 'Entrada', l.tipo === 'saida' ? (l.pago ? 'Paga' : 'A pagar') : 'Recebida', l.categoria, l.descricao, l.forma || '',
            ((l.tipo === 'saida' ? -1 : 1) * Number(l.valor)).toFixed(2).replace('.', ',')]));
      const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
      baixar(`financeiro-${ui.finMes}.csv`, '\ufeff' + csv, 'text/csv');
    };
  };
  function formLancamento(l) {
    const novo = !l.id, saida = l.tipo === 'saida';
    const cats = saida
      ? ['Aluguel do espaço', 'Salários / professores', 'Pró-labore', 'Água e luz', 'Internet / telefone', 'Areia e manutenção', 'Compras do bar', 'Material esportivo', 'Marketing', 'Impostos', 'Outros']
      : ['Locação de quadra', 'Aulas', 'Mensalidades', 'Bar & Loja', 'Eventos / torneios', 'Day use', 'Outros'];
    abrirModal(`${novo ? 'Nova' : 'Editar'} ${saida ? 'despesa' : 'entrada'}`, `
      <form id="f-lanc" class="form-grid">
        <div><label>${saida ? 'Vencimento' : 'Data'}</label><input type="date" name="data" value="${l.data}" required></div>
        <div><label>Valor (R$)</label><input type="number" step="0.01" min="0.01" name="valor" value="${l.valor ?? ''}" required></div>
        <div><label>Categoria</label><select name="categoria">${opts(cats.includes(l.categoria) || !l.categoria ? cats : [...cats, l.categoria], l.categoria)}</select></div>
        <div><label>Forma</label><select name="forma">${opts(FORMAS, l.forma)}</select></div>
        <div class="full"><label>Descrição</label><input name="descricao" value="${esc(l.descricao || '')}" required placeholder="${saida ? 'Ex.: Conta de luz de dezembro' : ''}"></div>
        ${saida ? `<div class="full check"><input type="checkbox" name="pago" id="l-pago" ${l.pago ? 'checked' : ''}><label for="l-pago">Já está paga</label></div>
        ${novo ? `<div class="full"><label>Repetir (despesa fixa)</label><select name="repetir">${opts([[1, 'Não repetir'], [3, 'Próximos 3 meses'], [6, 'Próximos 6 meses'], [12, 'Próximos 12 meses']], 1)}</select></div>` : ''}` : ''}
        <div class="full form-actions">${novo ? '' : '<button type="button" class="btn-danger" data-excluir>Excluir</button>'}
          <div class="right"><button type="button" data-close>Cancelar</button><button class="btn-primary">Salvar</button></div></div>
      </form>`, (el) => {
      const f = $('#f-lanc', el);
      f.onsubmit = (e) => {
        e.preventDefault(); const d = formData(f); const n = Number(d.repetir || 1); delete d.repetir;
        const base = { ...l, ...d, valor: Number(d.valor), pago: saida ? !!d.pago : true };
        for (let i = 0; i < n; i++) {
          const dt = new Date(d.data + 'T12:00:00'); const dia = dt.getDate(); dt.setDate(1); dt.setMonth(dt.getMonth() + i);
          dt.setDate(Math.min(dia, new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate()));
          S.salvarLancamento(i === 0 ? base : { ...base, id: undefined, data: S.isoDate(dt), pago: false });
        }
        fecharModal(); toast(n > 1 ? `${n} despesas lançadas` : 'Lançamento salvo');
      };
      const ex = $('[data-excluir]', el); if (ex) ex.onclick = () => { confirmar('Excluir lançamento?', () => { if (tentar(() => { S.excluirLancamento(l.id); return true; })) fecharModal(); }); };
    });
  }
  function baixar(nome, conteudo, tipo) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo })); a.download = nome; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* =================== CONFIGURAÇÕES =================== */
  function config() {
    const st = S.state, c = st.config;
    const horas = Array.from({ length: 25 }, (_, h) => [h, `${S.pad(h)}:00`]);
    return `
      <div class="page-head"><div><h1>Configurações</h1><div class="muted">Identidade da arena, horários, quadras e planos</div></div></div>
      <div class="grid two">
        <div class="card"><div class="card-head"><h3>${chip('star', 'gold')}Identidade da arena</h3></div>
          <div class="logo-edit"><img src="${esc(logoUrl())}" alt="Logo"><div><strong style="font-family:var(--display);font-size:22px;text-transform:uppercase">${esc(c.nome)}</strong>
            <div class="toolbar" style="margin-top:8px"><label class="btn btn-sm" style="margin:0">${ic('image')}Trocar logo<input type="file" accept="image/*" id="logo-file" hidden></label>
            ${c.logo ? '<button class="btn-sm" data-logo-padrao>Usar logo padrão</button>' : ''}</div></div></div>
          <label>Cor principal</label>
          <div class="swatches" style="margin-bottom:6px">${CORES_MARCA.map(([cor, nome]) => `<label title="${nome}"><input type="radio" name="cor" value="${cor}" ${(c.cor || '#2f6fd6') === cor ? 'checked' : ''}><span style="--c:${cor}"></span></label>`).join('')}</div>
          <p class="muted" style="font-size:13px;margin:6px 0 0">Logo e cores ficam só nesta arena. Ideal para usar o sistema com a marca de cada cliente.</p>
        </div>
        <div class="card"><div class="card-head"><h3>${chip('phoneApp')}Instalar como aplicativo</h3></div>
          <p style="margin-top:0">Use o sistema como um app no celular ou computador: abre em tela cheia, com ícone próprio e funciona até sem internet.</p>
          <button class="btn-gold" data-instalar>${ic('down')}Instalar aplicativo</button>
          <div class="muted" style="font-size:13px;margin-top:12px;line-height:1.5"><strong>iPhone:</strong> no Safari, toque em Compartilhar → “Adicionar à Tela de Início”.<br><strong>Android:</strong> no Chrome, menu ⋮ → “Instalar app”.</div>
        </div>
        <div class="card"><div class="card-head"><h3>${chip('gear')}Funcionamento</h3></div><form id="f-cfg" class="form-grid">
          <div class="full"><label>Nome da arena</label><input name="nome" value="${esc(c.nome)}" required></div>
          <div><label>Abre às</label><select name="abre">${opts(horas.slice(0, 24), c.abre)}</select></div>
          <div><label>Fecha às</label><select name="fecha">${opts(horas.slice(1), c.fecha)}</select></div>
          <div><label>Dia de vencimento das mensalidades</label><input type="number" min="1" max="31" name="diaVencimento" value="${c.diaVencimento}"></div>
          <div><label>Tema</label><select name="tema">${opts([['sistema', 'Sistema (automático)'], ['claro', 'Claro'], ['escuro', 'Escuro']], c.tema)}</select></div>
          <div class="full"><button class="btn-primary">Salvar</button></div></form></div>
        <div class="card"><div class="card-head"><h3>${chip('down', 'good')}Backup dos dados</h3></div>
          <p class="muted">Os dados ficam salvos apenas neste navegador. Exporte um backup regularmente e use “Importar” para restaurar ou levar para outro computador.</p>
          <div class="toolbar"><button class="btn-primary" data-exportar>${ic('down')}Baixar backup</button><button data-copiar-backup>${ic('copy')}Copiar backup</button>
          <label class="btn" style="margin:0;font-size:14px;color:var(--ink)">Importar backup<input type="file" accept=".json,application/json" id="importar" hidden></label>
          <button class="btn-danger" data-resetar>Apagar tudo</button></div></div>
        <div class="card"><div class="card-head"><h3>${chip('court')}Quadras</h3></div><table><thead><tr><th>Nome</th><th>Modalidade</th><th class="num">Preço/hora</th><th></th></tr></thead><tbody>
          ${st.quadras.map((q) => `<tr><td>${esc(q.nome)}</td><td>${esc(q.modalidade)}</td><td class="num">${brl(q.precoHora)}</td><td><button class="btn-sm" data-quadra="${q.id}">Editar</button></td></tr>`).join('')}
          </tbody></table><button style="margin-top:10px" data-quadra="">${ic('plus')}Nova quadra</button></div>
        <div class="card"><div class="card-head"><h3>${chip('card', 'warn')}Planos mensais</h3></div><table><thead><tr><th>Plano</th><th class="num">Valor</th><th class="num">Clientes</th><th></th></tr></thead><tbody>
          ${st.planos.map((p) => `<tr><td>${esc(p.nome)}</td><td class="num">${brl(p.valor)}</td><td class="num">${st.clientes.filter((x) => x.planoId === p.id).length}</td><td><button class="btn-sm" data-plano="${p.id}">Editar</button></td></tr>`).join('')}
          </tbody></table><button style="margin-top:10px" data-plano="">${ic('plus')}Novo plano</button></div>
      </div>`;
  }
  binders.config = () => {
    $$('[name=cor]').forEach((r) => { r.onchange = () => { S.salvarConfig({ cor: r.value }); toast('Cor atualizada'); }; });
    $('#logo-file').onchange = (e) => {
      const file = e.target.files[0]; if (!file) return;
      const img = new Image();
      img.onload = () => { // reduz para 256px para caber no armazenamento do aparelho
        const k = Math.min(1, 256 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(img.src);
        if (tentar(() => { S.salvarConfig({ logo: cv.toDataURL('image/png') }); return true; })) toast('Logo atualizada');
      };
      img.onerror = () => aviso('Não foi possível ler esta imagem.');
      img.src = URL.createObjectURL(file);
    };
    const lp = $('[data-logo-padrao]'); if (lp) lp.onclick = () => { S.salvarConfig({ logo: null }); toast('Logo padrão restaurada'); };
    $('[data-instalar]').onclick = () => {
      if (pedidoInstalar) { pedidoInstalar.prompt(); pedidoInstalar = null; }
      else aviso(window.matchMedia('(display-mode: standalone)').matches ? 'O aplicativo já está instalado.' : 'Use o menu do navegador:\n\niPhone (Safari): Compartilhar → Adicionar à Tela de Início\nAndroid (Chrome): menu ⋮ → Instalar app\nComputador (Chrome/Edge): ícone de instalar na barra de endereço');
    };
    $('#f-cfg').onsubmit = (e) => {
      e.preventDefault(); const d = formData(e.target);
      const abre = Number(d.abre), fecha = Number(d.fecha);
      if (fecha <= abre) { aviso('O horário de fechamento deve ser depois da abertura.'); return; }
      S.salvarConfig({ nome: d.nome.trim(), abre, fecha, tema: d.tema, diaVencimento: Math.min(31, Math.max(1, Number(d.diaVencimento) || 10)) }); toast('Configurações salvas');
    };
    $('[data-copiar-backup]').onclick = () => navigator.clipboard.writeText(S.exportar()).then(() => toast('Backup copiado — cole num arquivo ou mensagem para guardar'), () => aviso('Não foi possível copiar.'));
    $('[data-exportar]').onclick = () => baixar(`backup-arena-${S.today()}.json`, S.exportar(), 'application/json');
    $('#importar').onchange = (e) => {
      const file = e.target.files[0]; if (!file) return;
      file.text().then((txt) => { confirmar('Importar substituirá todos os dados atuais. Continuar?', () => { if (tentar(() => { S.importar(txt); return true; })) toast('Backup importado'); }); });
    };
    $('[data-resetar]').onclick = () => confirmar('Apagar TODOS os dados? Exporte um backup antes. Esta ação não pode ser desfeita.', () => { S.resetar(); toast('Dados apagados'); }, 'Apagar tudo');
    $$('[data-quadra]').forEach((b) => { b.onclick = () => formSimples('quadra', S.byId('quadras', b.dataset.quadra) || {}); });
    $$('[data-plano]').forEach((b) => { b.onclick = () => formSimples('plano', S.byId('planos', b.dataset.plano) || {}); });
  };
  const CORES_MARCA = [['#2f6fd6', 'Azul'], ['#1d4ed8', 'Azul royal'], ['#0e7490', 'Petróleo'], ['#0f9d8a', 'Verde-água'], ['#15803d', 'Verde'], ['#c2410c', 'Laranja'], ['#be123c', 'Vermelho'], ['#7c3aed', 'Roxo'], ['#334155', 'Grafite']];
  function formSimples(tipo, o) {
    const q = tipo === 'quadra', novo = !o.id;
    abrirModal(`${novo ? (q ? 'Nova' : 'Novo') : 'Editar'} ${tipo}`, `<form id="f-s" class="form-grid">
      <div class="${q ? '' : 'full'}"><label>Nome</label><input name="nome" value="${esc(o.nome || '')}" required></div>
      ${q ? `<div><label>Modalidade</label><select name="modalidade">${opts(['Beach Tennis', 'Vôlei de Praia', 'Futevôlei', 'Futebol de areia', 'Multiuso'], o.modalidade)}</select></div>` : ''}
      <div class="full"><label>${q ? 'Preço por hora (R$)' : 'Valor mensal (R$)'}</label><input type="number" step="0.01" min="0" name="valor" value="${q ? o.precoHora ?? '' : o.valor ?? ''}" required></div>
      <div class="full form-actions">${novo ? '' : '<button type="button" class="btn-danger" data-excluir>Excluir</button>'}
        <div class="right"><button type="button" data-close>Cancelar</button><button class="btn-primary">Salvar</button></div></div></form>`, (el) => {
      $('#f-s', el).onsubmit = (e) => {
        e.preventDefault(); const d = formData(e.target);
        if (q) S.salvarQuadra({ ...o, nome: d.nome.trim(), modalidade: d.modalidade, precoHora: Number(d.valor) });
        else S.salvarPlano({ ...o, nome: d.nome.trim(), valor: Number(d.valor) });
        fecharModal(); toast('Salvo');
      };
      const ex = $('[data-excluir]', el);
      if (ex) ex.onclick = () => { confirmar('Excluir?', () => { if (tentar(() => { q ? S.excluirQuadra(o.id) : S.excluirPlano(o.id); return true; })) { fecharModal(); toast('Excluído'); } }); };
    });
  }

  /* =================== TURMAS =================== */
  const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const horarioTurma = (t) => `${(t.dias || []).map((d) => DIAS[d]).join(', ') || 'sem dias'} · ${S.pad(t.hora)}h–${S.pad(Number(t.hora) + Number(t.duracao || 1))}h`;
  function turmas() {
    const st = S.state;
    const lista = [...st.turmas].sort((a, b) => a.nome.localeCompare(b.nome));
    return `
      <div class="page-head"><div><h1>Turmas</h1><div class="muted">${lista.filter((t) => t.ativa !== false).length} turmas ativas · ${alunosEmTurma().length} alunos</div></div>
        <div class="toolbar"><button class="btn-primary" data-nova>${ic('plus')}Nova turma</button></div></div>
      ${!st.equipe.length ? '<div class="info">' + ic('info') + '<span>Dica: cadastre os professores em <a href="#equipe">Equipe</a> para vinculá-los às turmas e calcular a remuneração por aula.</span></div>' : ''}
      ${lista.length ? `<div class="grid cards">${lista.map((t) => {
        const prof = S.byId('equipe', t.professorId), q = S.byId('quadras', t.quadraId), n = (t.alunos || []).length;
        const pct = t.capacidade ? Math.min(100, Math.round(n / t.capacidade * 100)) : 0;
        return `<div class="card turma-card"><div class="card-head" style="align-items:flex-start"><div><div class="mod">${esc(t.modalidade || '')}${t.nivel ? ' · ' + esc(t.nivel) : ''}</div><h3>${esc(t.nome)}</h3></div>
          ${t.ativa === false ? '<span class="badge">Inativa</span>' : t.capacidade && n >= t.capacidade ? '<span class="badge warn">Lotada</span>' : ''}</div>
          <div class="meta"><div>${ic('clock')}${horarioTurma(t)}</div><div>${ic('pin')}${esc(q ? q.nome : '—')}</div><div>${ic('whistle')}${esc(prof ? prof.nome : 'Sem professor')}</div>
          <div>${ic('users')}<strong style="color:var(--ink)">${n}</strong>${t.capacidade ? ' / ' + t.capacidade : ''} alunos</div></div>
          ${t.capacidade ? `<div class="progress" style="margin:-4px 0 14px"><div style="width:${pct}%;background:linear-gradient(90deg,var(--primary),var(--gold))"></div></div>` : ''}
          <div class="toolbar"><button class="btn-sm btn-primary" data-presenca="${t.id}">${ic('check')}Presença</button><button class="btn-sm" data-editar="${t.id}">${ic('edit')}Editar</button></div></div>`;
      }).join('')}</div>` : `<div class="card">${vazio('ball', 'Nenhuma turma cadastrada. Crie a primeira, ex.: “Futevôlei – Iniciante 19h”.')}</div>`}`;
  }
  binders.turmas = () => {
    $('[data-nova]').onclick = () => formTurma({});
    $$('[data-editar]').forEach((b) => { b.onclick = () => formTurma(S.byId('turmas', b.dataset.editar)); });
    $$('[data-presenca]').forEach((b) => { b.onclick = () => { ui.presTurma = b.dataset.presenca; ui.presData = S.today(); location.hash = '#presenca'; }; });
  };
  function formTurma(t) {
    const st = S.state, novo = !t.id;
    t = { duracao: 1, hora: 19, dias: [], alunos: [], quadraId: (st.quadras[0] || {}).id, ativa: true, ...t };
    const horas = []; for (let h = st.config.abre; h < st.config.fecha; h++) horas.push([h, `${S.pad(h)}:00`]);
    const clientes = st.clientes.filter((c) => c.ativo !== false || (t.alunos || []).includes(c.id)).sort((a, b) => a.nome.localeCompare(b.nome));
    abrirModal(novo ? 'Nova turma' : 'Editar turma', `
      <form id="f-turma" class="form-grid">
        <div class="full"><label>Nome da turma</label><input name="nome" value="${esc(t.nome || '')}" required placeholder="Ex.: Vôlei Kids – Iniciante"></div>
        <div><label>Modalidade</label><select name="modalidade">${opts(['Beach Tennis', 'Vôlei de Praia', 'Futevôlei', 'Futebol de areia', 'Funcional', 'Outra'], t.modalidade)}</select></div>
        <div><label>Nível</label><select name="nivel">${opts(['', 'Kids', 'Iniciante', 'Intermediário', 'Avançado', 'Escolinha'], t.nivel)}</select></div>
        <div><label>Professor</label><select name="professorId">${opts([['', '— sem professor —'], ...st.equipe.filter((m) => m.ativo !== false || m.id === t.professorId).map((m) => [m.id, m.nome])], t.professorId)}</select></div>
        <div><label>Quadra</label><select name="quadraId">${opts(st.quadras.map((q) => [q.id, q.nome]), t.quadraId)}</select></div>
        <div class="full"><label>Dias da semana</label><div class="dias">${DIAS.map((d, i) => `<label><input type="checkbox" name="dia" value="${i}" ${t.dias.includes(i) ? 'checked' : ''}>${d}</label>`).join('')}</div></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <div><label>Início</label><select name="hora">${opts(horas, t.hora)}</select></div>
          <div><label>Duração</label><select name="duracao">${opts([1, 2, 3].map((n) => [n, n + 'h']), t.duracao)}</select></div></div>
        <div><label>Capacidade (vagas)</label><input type="number" min="0" name="capacidade" value="${t.capacidade || ''}" placeholder="Ex.: 12"></div>
        <div class="full"><label>Alunos da turma (<span id="n-sel">${t.alunos.length}</span> selecionados)</label>
          <input id="busca-aluno" placeholder="Filtrar alunos…" style="margin-bottom:6px">
          <div class="check-list">${clientes.length ? clientes.map((c) => `<label data-nome="${esc(c.nome.toLowerCase())}"><input type="checkbox" name="aluno" value="${c.id}" ${t.alunos.includes(c.id) ? 'checked' : ''}>${esc(c.nome)}</label>`).join('') : '<div class="muted" style="padding:8px 0">Cadastre alunos em “Alunos &amp; clientes”.</div>'}</div></div>
        <div class="full check"><input type="checkbox" name="ativa" id="t-ativa" ${t.ativa !== false ? 'checked' : ''}><label for="t-ativa">Turma ativa (ocupa a quadra na agenda)</label></div>
        <div class="full form-actions">${novo ? '' : '<button type="button" class="btn-danger" data-excluir>Excluir</button>'}
          <div class="right"><button type="button" data-close>Cancelar</button><button class="btn-primary">Salvar</button></div></div>
      </form>`, (el) => {
      const f = $('#f-turma', el);
      $('#busca-aluno', el).oninput = (e) => { const q = e.target.value.toLowerCase(); $$('.check-list label', el).forEach((l) => { l.style.display = l.dataset.nome.includes(q) ? '' : 'none'; }); };
      f.onchange = () => { $('#n-sel', el).textContent = $$('[name=aluno]:checked', el).length; };
      f.onsubmit = (e) => {
        e.preventDefault(); const d = formData(f);
        const dias = $$('[name=dia]:checked', el).map((x) => Number(x.value));
        if (!dias.length) { aviso('Escolha pelo menos um dia da semana.'); return; }
        const dados = { ...t, nome: d.nome.trim(), modalidade: d.modalidade, nivel: d.nivel, professorId: d.professorId || null, quadraId: d.quadraId,
          dias, hora: Number(d.hora), duracao: Number(d.duracao), capacidade: Number(d.capacidade) || 0, ativa: !!d.ativa,
          alunos: $$('[name=aluno]:checked', el).map((x) => x.value) };
        if (dados.hora + dados.duracao > st.config.fecha) { aviso('A turma termina depois do horário de fechamento.'); return; }
        const salvar = () => { if (tentar(() => S.salvarTurma(dados))) { fecharModal(); toast('Turma salva'); } };
        if (dados.capacidade && dados.alunos.length > dados.capacidade) confirmar(`A turma tem ${dados.alunos.length} alunos e capacidade ${dados.capacidade}. Salvar mesmo assim?`, salvar, 'Salvar');
        else salvar();
      };
      const ex = $('[data-excluir]', el); if (ex) ex.onclick = () => { confirmar(`Excluir a turma ${t.nome}? O histórico de presença dela também será apagado.`, () => { S.excluirTurma(t.id); fecharModal(); toast('Turma excluída'); }); };
    });
  }

  /* =================== PRESENÇA =================== */
  function presenca() {
    const st = S.state, d = ui.presData;
    const doDia = st.turmas.filter((t) => t.ativa !== false && (t.dias || []).includes(new Date(d + 'T12:00:00').getDay())).sort((a, b) => a.hora - b.hora);
    let t = ui.presTurma && S.byId('turmas', ui.presTurma);
    if (!t && doDia.length) t = doDia[0];
    const alunos = t ? (t.alunos || []).map((id) => S.byId('clientes', id)).filter(Boolean).sort((a, b) => a.nome.localeCompare(b.nome)) : [];
    const pres = new Set(st.presencas.filter((p) => t && p.turmaId === t.id && p.data === d).map((p) => p.clienteId));
    const futuro = d > S.today();
    // frequência dos últimos 30 dias
    const ini = addDias(S.today(), -30);
    const freq = (c) => st.presencas.filter((p) => p.clienteId === c.id && t && p.turmaId === t.id && p.data >= ini).length;
    return `
      <div class="page-head"><div><h1>Presença</h1><div class="muted" style="text-transform:capitalize">${diaSemana(d)}</div></div>
        <div class="toolbar"><div class="datebar"><button data-dia="-1" aria-label="Dia anterior">${ic('chevL')}</button><input type="date" id="pres-data" value="${d}"><button data-dia="1" aria-label="Próximo dia">${ic('chevR')}</button></div><button data-hoje>Hoje</button></div></div>
      <div class="chips">
        ${doDia.length ? doDia.map((x) => `<button class="chip ${t && x.id === t.id ? 'on' : ''}" data-turma="${x.id}">${S.pad(x.hora)}h · ${esc(x.nome)}</button>`).join('') : '<span class="muted" style="align-self:center">Nenhuma turma neste dia da semana.</span>'}
        ${t && !doDia.includes(t) ? `<span class="badge warn">${esc(t.nome)} não tem aula neste dia</span>` : ''}
        <select id="outra-turma" style="width:auto;min-height:0;padding:6px 10px;border-radius:99px"><option value="">Outra turma…</option>${opts(st.turmas.map((x) => [x.id, x.nome]))}</select>
      </div>
      ${t ? `<div class="card">
        <div class="card-head"><div><h2>${esc(t.nome)}</h2><div class="muted">${horarioTurma(t)}</div></div><div style="text-align:right"><div style="font-family:var(--display);font-size:30px;font-weight:700;line-height:1">${pres.size}<span class="muted" style="font-size:18px">/${alunos.length}</span></div><span class="muted" style="font-size:12px">presentes</span></div></div>
        <div class="progress" style="margin:6px 0 10px"><div style="width:${alunos.length ? Math.round(pres.size / alunos.length * 100) : 0}%"></div></div>
        ${futuro ? '<div class="info">' + ic('info') + '<span>Esta data é futura. Você pode registrar presença antecipada, mas confira no dia.</span></div>' : ''}
        ${alunos.length ? `<div class="toolbar" style="margin:6px 0 4px"><button class="btn-sm" data-todos>Marcar todos</button><button class="btn-sm" data-nenhum>Limpar</button></div>
        ${alunos.map((c) => pessoa(c, `${freq(c)} presença(s) nos últimos 30 dias${(c.saude || '').trim() ? ' · <span style="color:var(--bad)">saúde: ' + esc(c.saude) + '</span>' : ''}`,
          `<button class="presenca-btn ${pres.has(c.id) ? 'on' : ''}" data-aluno="${c.id}">${pres.has(c.id) ? ic('check') + 'Presente' : 'Marcar'}</button>`)).join('')}`
        : vazio('users', 'Nenhum aluno nesta turma. Adicione alunos em Turmas → Editar.')}
      </div>` : ''}
      <div class="card" style="margin-top:16px"><div class="card-head"><h3>${chip('clock', 'warn')}Sem presença há 15 dias</h3></div>
        ${semPresenca().map((x) => pessoa(x.c, x.ult ? 'Última presença: ' + dataBR(x.ult) : 'Nenhuma presença registrada',
          btnWa(x.c.telefone, `Oi, ${x.c.nome.split(' ')[0]}! Sentimos sua falta nos treinos da ${st.config.nome}. Bora voltar? 🏐`))).join('') || '<div class="muted" style="padding:10px 0">Todos frequentando.</div>'}
      </div>`;
  }
  binders.presenca = () => {
    const t = ui.presTurma ? S.byId('turmas', ui.presTurma) : null;
    const turmaAtual = () => ($('[data-turma].on') || {}).dataset?.turma || (t && t.id);
    $('#pres-data').onchange = (e) => { if (e.target.value) { ui.presData = e.target.value; ui.presTurma = null; render(); } };
    $$('[data-dia]').forEach((b) => { b.onclick = () => { ui.presData = addDias(ui.presData, Number(b.dataset.dia)); ui.presTurma = null; render(); }; });
    $('[data-hoje]').onclick = () => { ui.presData = S.today(); ui.presTurma = null; render(); };
    $$('[data-turma]').forEach((b) => { b.onclick = () => { ui.presTurma = b.dataset.turma; render(); }; });
    $('#outra-turma').onchange = (e) => { if (e.target.value) { ui.presTurma = e.target.value; render(); } };
    $$('[data-aluno]').forEach((b) => { b.onclick = () => { const id = turmaAtual(); ui.presTurma = id; S.marcarPresenca(id, b.dataset.aluno, ui.presData, !b.classList.contains('on')); }; });
    const todos = $('[data-todos]'); if (todos) todos.onclick = () => { const id = turmaAtual(); ui.presTurma = id; $$('[data-aluno]').forEach((b) => { if (!b.classList.contains('on')) S.marcarPresenca(id, b.dataset.aluno, ui.presData, true); }); };
    const nenhum = $('[data-nenhum]'); if (nenhum) nenhum.onclick = () => { const id = turmaAtual(); ui.presTurma = id; $$('[data-aluno]').forEach((b) => { if (b.classList.contains('on')) S.marcarPresenca(id, b.dataset.aluno, ui.presData, false); }); };
  };

  /* =================== EQUIPE =================== */
  function equipe() {
    const st = S.state, mes = ui.equipeMes;
    const previa = S.previaFechamento(mes);
    const fechs = st.fechamentos.filter((f) => f.competencia === mes);
    return `
      <div class="page-head"><div><h1>Equipe</h1><div class="muted">Professores e funcionários</div></div>
        <div class="toolbar"><button class="btn-primary" data-novo>${ic('plus')}Novo membro</button></div></div>
      <div class="grid cards" style="margin-bottom:14px">${st.equipe.length ? st.equipe.map((m) => {
        const nt = st.turmas.filter((t) => t.professorId === m.id && t.ativa !== false);
        return `<div class="card">${pessoa(m, `${esc(m.funcao || 'Professor')} · ${m.ativo === false ? 'Inativo' : 'Ativo'}`)}
          <div class="turma-card"><div class="meta">${m.telefone ? `<div>${ic('phone')}${esc(m.telefone)}</div>` : ''}${m.email ? `<div>${ic('mail')}${esc(m.email)}</div>` : ''}
          <div>${ic('money')}Fixo ${brl(m.salarioFixo)} + ${brl(m.valorAula)}/aula</div><div>${ic('ball')}${nt.length ? esc(nt.map((t) => t.nome).join(', ')) : 'Sem turmas'}</div></div></div>
          <div class="toolbar"><button class="btn-sm" data-editar="${m.id}">${ic('edit')}Gerenciar</button>${whats(m.telefone) ? `<a class="btn btn-sm" target="_blank" rel="noopener" href="${esc(whats(m.telefone))}">${ic('whatsapp')}WhatsApp</a>` : ''}</div></div>`;
      }).join('') : `<div class="card">${vazio('whistle', 'Nenhum membro cadastrado.')}</div>`}</div>
      <div class="card">
        <div class="card-head"><h3>${chip('money', 'gold')}Fechar período · remuneração</h3><input type="month" id="eq-mes" value="${mes}" style="width:auto"></div>
        <div class="info">${ic('info')}<span>O fechamento soma o salário fixo e as aulas dadas no mês (aulas com presença registrada × valor por aula). Cada profissional gera uma <strong>despesa a pagar</strong> no Financeiro. Rodar de novo no mesmo mês não duplica: quem já foi fechado é ignorado.</span></div>
        ${previa.length ? `<div class="table-wrap"><table><thead><tr><th>Profissional</th><th class="num">Fixo</th><th class="num">Aulas dadas</th><th class="num">Valor/aula</th><th class="num">Total</th><th>Situação</th></tr></thead><tbody>
          ${previa.map((p) => `<tr><td>${esc(p.nome)}</td><td class="num">${brl(p.fixo)}</td><td class="num">${p.aulas}</td><td class="num">${brl(p.valorAula)}</td><td class="num"><strong>${brl(p.total)}</strong></td>
            <td>${p.feito ? `<span class="badge good">Fechado em ${dataBR(p.feito.criadoEm)}</span>` : p.total > 0 ? '<span class="badge warn">Prévia</span>' : '<span class="muted">Nada a pagar</span>'}</td></tr>`).join('')}
          </tbody></table></div>
          <div class="toolbar" style="margin-top:12px"><label style="margin:0">Vencimento do pagamento</label><input type="date" id="eq-venc" value="${addDias(mes + '-01', 35).slice(0, 8)}05" style="width:auto">
          <button class="btn-primary" data-fechar ${previa.some((p) => !p.feito && p.total > 0) ? '' : 'disabled'}>Fechar ${nomeMes(mes)}</button></div>`
        : vazio('whistle', 'Cadastre membros ativos para calcular a remuneração.')}
        ${fechs.length ? `<p class="muted" style="margin-top:12px">Total fechado em ${nomeMes(mes)}: <strong>${brl(fechs.reduce((s, f) => s + f.total, 0))}</strong></p>` : ''}
      </div>`;
  }
  binders.equipe = () => {
    $('[data-novo]').onclick = () => formMembro({});
    $$('[data-editar]').forEach((b) => { b.onclick = () => formMembro(S.byId('equipe', b.dataset.editar)); });
    $('#eq-mes').onchange = (e) => { if (e.target.value) { ui.equipeMes = e.target.value; render(); } };
    const f = $('[data-fechar]');
    if (f) f.onclick = () => {
      const venc = $('#eq-venc').value || S.today();
      confirmar(`Fechar a remuneração de ${nomeMes(ui.equipeMes)}? Serão criadas despesas a pagar com vencimento em ${dataBR(venc)}.`, () => {
        const n = S.fecharPeriodo(ui.equipeMes, venc); toast(`${n} fechamento(s) gerado(s) no Financeiro`);
      }, 'Fechar período');
    };
  };
  function formMembro(m) {
    const novo = !m.id;
    abrirModal(novo ? 'Novo membro da equipe' : 'Gerenciar membro', `
      <form id="f-membro" class="form-grid">
        <div class="full"><label>Nome completo</label><input name="nome" value="${esc(m.nome || '')}" required></div>
        <div><label>Função</label><select name="funcao">${opts(['Professor', 'Recepção', 'Bar', 'Manutenção', 'Gerente', 'Outro'], m.funcao)}</select></div>
        <div><label>Telefone / WhatsApp</label><input name="telefone" value="${esc(m.telefone || '')}" placeholder="(21) 99999-9999"></div>
        <div class="full"><label>E-mail</label><input type="email" name="email" value="${esc(m.email || '')}"></div>
        <div><label>Salário fixo mensal (R$)</label><input type="number" step="0.01" min="0" name="salarioFixo" value="${m.salarioFixo ?? 0}"></div>
        <div><label>Valor por aula (R$)</label><input type="number" step="0.01" min="0" name="valorAula" value="${m.valorAula ?? 0}"></div>
        <div class="full"><label>Chave Pix / dados bancários</label><input name="pix" value="${esc(m.pix || '')}"></div>
        <div class="full check"><input type="checkbox" name="ativo" id="m-ativo" ${m.ativo === false ? '' : 'checked'}><label for="m-ativo">Ativo</label></div>
        <div class="full form-actions">${novo ? '' : '<button type="button" class="btn-danger" data-excluir>Remover</button>'}
          <div class="right"><button type="button" data-close>Cancelar</button><button class="btn-primary">Salvar</button></div></div>
      </form>`, (el) => {
      $('#f-membro', el).onsubmit = (e) => {
        e.preventDefault(); const d = formData(e.target);
        S.salvarMembro({ ...m, ...d, nome: d.nome.trim(), salarioFixo: Number(d.salarioFixo || 0), valorAula: Number(d.valorAula || 0), ativo: !!d.ativo });
        fecharModal(); toast('Membro salvo');
      };
      const ex = $('[data-excluir]', el);
      if (ex) ex.onclick = () => { confirmar(`Remover ${m.nome}?`, () => { if (tentar(() => { S.excluirMembro(m.id); return true; })) { fecharModal(); toast('Membro removido'); } }); };
    });
  }

  /* =================== COMUNICADOS =================== */
  function mural() {
    const st = S.state;
    const lista = [...st.comunicados].sort((a, b) => b.data.localeCompare(a.data));
    return `
      <div class="page-head"><div><h1>Comunicados</h1><div class="muted">Avisos para todos os alunos ou para uma turma</div></div>
        <div class="toolbar"><button class="btn-primary" data-novo>${ic('plus')}Novo comunicado</button></div></div>
      <div class="info">${ic('info')}<span>Os comunicados ficam registrados aqui. Use “Enviar no WhatsApp” para compartilhar no grupo da arena ou da turma.</span></div>
      ${lista.length ? lista.map((c) => {
        const t = c.turmaId && S.byId('turmas', c.turmaId);
        const texto = `*${c.titulo}*\n\n${c.texto}\n\n— ${st.config.nome}`;
        return `<div class="card" style="margin-bottom:12px"><div class="card-head"><h3>${chip('megaphone', 'gold')}${esc(c.titulo)}</h3>
          <span class="badge ${t ? 'info' : 'good'}">${t ? esc(t.nome) : 'Geral'}</span></div>
          <div class="muted" style="margin-bottom:8px">Publicado em ${dataBR(c.data)}</div><div class="post">${esc(c.texto)}</div>
          <div class="toolbar" style="margin-top:12px"><a class="btn btn-sm btn-primary" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(texto)}">${ic('whatsapp')}Enviar no WhatsApp</a>
          <button class="btn-sm" data-copiar="${c.id}">${ic('copy')}Copiar</button><button class="btn-sm" data-editar="${c.id}">${ic('edit')}Editar</button></div></div>`;
      }).join('') : `<div class="card">${vazio('megaphone', 'Nenhum comunicado publicado.')}</div>`}`;
  }
  binders.mural = () => {
    $('[data-novo]').onclick = () => formComunicado({});
    $$('[data-editar]').forEach((b) => { b.onclick = () => formComunicado(S.byId('comunicados', b.dataset.editar)); });
    $$('[data-copiar]').forEach((b) => { b.onclick = () => {
      const c = S.byId('comunicados', b.dataset.copiar);
      navigator.clipboard.writeText(`${c.titulo}\n\n${c.texto}`).then(() => toast('Texto copiado'), () => aviso('Não foi possível copiar.'));
    }; });
  };
  function formComunicado(c) {
    const novo = !c.id;
    abrirModal(novo ? 'Novo comunicado' : 'Editar comunicado', `
      <form id="f-com" class="form-grid">
        <div class="full"><label>Título</label><input name="titulo" value="${esc(c.titulo || '')}" required placeholder="Ex.: 💧 AVISO IMPORTANTE"></div>
        <div class="full"><label>Para</label><select name="turmaId">${opts([['', 'Geral (todos os alunos)'], ...S.state.turmas.map((t) => [t.id, t.nome])], c.turmaId)}</select></div>
        <div class="full"><label>Mensagem</label><textarea name="texto" rows="7" required>${esc(c.texto || '')}</textarea></div>
        <div class="full form-actions">${novo ? '' : '<button type="button" class="btn-danger" data-excluir>Excluir</button>'}
          <div class="right"><button type="button" data-close>Cancelar</button><button class="btn-primary">Publicar</button></div></div>
      </form>`, (el) => {
      $('#f-com', el).onsubmit = (e) => { e.preventDefault(); const d = formData(e.target); S.salvarComunicado({ ...c, ...d, turmaId: d.turmaId || null }); fecharModal(); toast('Comunicado publicado'); };
      const ex = $('[data-excluir]', el); if (ex) ex.onclick = () => { confirmar('Excluir comunicado?', () => { S.excluirComunicado(c.id); fecharModal(); }); };
    });
  }

  render();
})();
