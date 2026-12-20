/* ================= Envio automático por e-mail (Gmail do usuário) =================
   Usa o conector Gmail da conta Claude de quem está usando o sistema.
   Sem conector (ou fora do claude.ai) o recurso some e o resto continua funcionando. */
const MAIL_SERVER = 'Gmail';
let MCP = null;            // namespace do conector, ou null
let MAIL_STATE = 'off';    // off | ok | nao-conectado | reconectar | bloqueado | negado

function initMail() {
  if (!window.claude) return;
  window.claude.use('mcp').then(m => {
    MCP = m || null;
    if (!MCP) return;
    MAIL_STATE = 'ok';
    MCP.listTools(MAIL_SERVER).then(r => {
      const s = (r?.servers || []).find(x => x.server === MAIL_SERVER);
      if (!s || !(s.tools || []).length) MAIL_STATE = 'nao-conectado';
      else if (s.authStatus === 'needs_reauth') MAIL_STATE = 'reconectar';
      if (location.hash.includes('config')) render();
    }).catch(() => { });
  }).catch(() => { MCP = null; });
}

const mailOn = () => !!MCP && !['nao-conectado', 'bloqueado'].includes(MAIL_STATE);
const mailAuto = () => mailOn() && (DB.settings.reciboEmail || 'auto') === 'auto';
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim());

function mailErrMsg(e) {
  switch (e?.code) {
    case 'needs_reauth': MAIL_STATE = 'reconectar'; return 'O Gmail precisa ser reconectado (claude.ai → Configurações → Conectores).';
    case 'server_not_connected': case 'server_not_found': MAIL_STATE = 'nao-conectado'; return 'O Gmail não está conectado. Conecte em claude.ai → Configurações → Conectores.';
    case 'selection_required': return 'Há mais de uma conta Gmail conectada — escolha qual usar no aviso do claude.ai.';
    case 'not_in_manifest': case 'approval_required': case 'consent_required': MAIL_STATE = 'negado'; return 'O envio por e-mail não foi autorizado. Clique em “Enviar por e-mail” para autorizar.';
    case 'blocked_by_policy': MAIL_STATE = 'bloqueado'; return 'Sua organização bloqueou o envio de e-mail por aplicativos.';
    case 'tool_error': return 'O Gmail recusou o envio: ' + String(e.message || '').slice(0, 160);
    case 'server_unavailable': case 'upstream_error': case 'cancelled':
      return 'O Gmail não respondeu. Confira na sua caixa “Enviados” antes de tentar de novo.';
    default: return 'Não foi possível enviar o e-mail' + (e?.message ? ': ' + String(e.message).slice(0, 160) : '.');
  }
}

function abToB64(buf) {
  const b = new Uint8Array(buf); let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}

const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function mailHTML(titulo, intro, linhas, total, extra) {
  const S = DB.settings, cor = S.cor || '#c8101a';
  return `<div style="font-family:Arial,Helvetica,sans-serif;color:#1f2329;max-width:560px">
  <div style="border-top:4px solid ${escH(cor)};padding:18px 0 6px"><b style="font-size:18px">${escH(S.empresa)}</b>${S.slogan ? `<div style="color:#6b7280;font-size:13px">${escH(S.slogan)}</div>` : ''}</div>
  <h2 style="font-size:17px;margin:14px 0 8px;color:${escH(cor)}">${escH(titulo)}</h2>
  <p style="margin:0 0 12px">${intro}</p>
  <table style="border-collapse:collapse;width:100%;font-size:14px">${linhas.map(([a, b]) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee;color:#6b7280">${escH(a)}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right">${escH(b)}</td></tr>`).join('')}
  <tr><td style="padding:10px 0;font-weight:bold">Total</td><td style="padding:10px 0;text-align:right;font-weight:bold;font-size:16px">${escH(total)}</td></tr></table>
  ${extra || ''}
  <p style="margin:16px 0 0">O documento em PDF segue em anexo.</p>
  <p style="margin:14px 0 0;color:#6b7280;font-size:13px">${escH(S.empresa)}${S.telefone ? ' · ' + escH(S.telefone) : ''}${S.email ? ' · ' + escH(S.email) : ''}</p></div>`;
}

/* Envia um ou mais serviços do mesmo cliente. Divide em vários e-mails se os anexos passarem do limite. */
async function enviarEmailServicos(list, para) {
  const S = DB.settings, c = byId('clients', list[0].cliente) || {}, pago = list.every(s => s.situacao === 'pago');
  const anexos = [];
  for (const s of list) {
    const buf = await pdfServico(s);
    anexos.push({ content: abToB64(buf), filename: `${pago ? 'recibo' : 'cobranca'}-${fileSlug(c.nome || 'cliente')}-${s.data}${list.length > 1 ? '-' + s.id.slice(-4) : ''}.pdf`, mimeType: 'application/pdf' });
  }
  const lotes = []; let cur = [], tam = 0;
  for (const a of anexos) { if (cur.length && tam + a.content.length > 960000) { lotes.push(cur); cur = []; tam = 0; } cur.push(a); tam += a.content.length; }
  if (cur.length) lotes.push(cur);
  const tot = sum(list, 'total');
  const linhas = list.slice().sort((a, b) => a.data.localeCompare(b.data)).map(s => [fmtDate(s.data) + (s.local ? ' — ' + s.local : ''), money(s.total)]);
  const pagoTxt = list[0].dataPagamento ? ` em ${fmtDate(list[0].dataPagamento)}` + (list[0].formaPagamento ? ` (${list[0].formaPagamento})` : '') : '';
  const titulo = pago ? (list.length > 1 ? 'Recibos de pagamento' : 'Recibo de pagamento') : 'Cobrança de serviço';
  const intro = pago
    ? `Olá, ${escH(c.nome || '')}! Confirmamos o recebimento do pagamento${escH(pagoTxt)}. Muito obrigado pela confiança!`
    : `Olá, ${escH(c.nome || '')}! Segue o demonstrativo do serviço para pagamento${list[0].vencimento ? ' até ' + escH(fmtDate(list[0].vencimento)) : ''}.`;
  const pix = !pago && S.pix ? `<p style="margin:14px 0 0;font-size:13px"><b>Pix:</b> ${escH(S.pix)}<br><span style="color:#6b7280">Pix copia e cola:</span><br><code style="word-break:break-all;font-size:12px">${escH(pixPayload(tot, 'S' + list[0].id))}</code></p>` : '';
  for (let i = 0; i < lotes.length; i++) {
    await MCP.callTool(MAIL_SERVER, 'send_message', {
      to: [para.trim()],
      subject: `${titulo} — ${S.empresa}${lotes.length > 1 ? ` (${i + 1}/${lotes.length})` : ''}`,
      body: reciboTexto(list[0]).replace(/\*/g, ''),
      htmlBody: mailHTML(titulo, intro, linhas, money(tot), pix),
      attachments: lotes[i],
    });
  }
  list.forEach(s => { const cur = byId('services', s.id); if (cur) cur.emailEnviado = today(); });
  save();
}

/* Depois de "Recebi": manda sozinho (se configurado) e mostra o resultado com o atalho do WhatsApp. */
async function aposPagamento(list) {
  const grupos = {};
  list.forEach(s => (grupos[s.cliente] = grupos[s.cliente] || []).push(s));
  const res = [];
  for (const [cid, ls] of Object.entries(grupos)) {
    const c = byId('clients', cid) || {};
    const r = { c, ls, ok: false, msg: '' };
    if (!mailAuto()) r.msg = '';
    else if (!validEmail(c.email)) r.msg = 'Cliente sem e-mail cadastrado.';
    else {
      toast('Enviando recibo por e-mail…');
      try { await enviarEmailServicos(ls, c.email); r.ok = true; }
      catch (e) { console.error(e); r.msg = mailErrMsg(e); }
    }
    res.push(r);
  }
  const algum = res.some(r => r.ok);
  showInfo('Pagamento registrado ✓', res.map((r, i) => {
    const txt = reciboTexto(r.ls[0]) + (r.ls.length > 1 ? `\n\n(+${r.ls.length - 1} serviço(s) pagos — total ${money(sum(r.ls, 'total'))})` : '');
    return `<div class="send-box"><div><b>${esc(r.c.nome || '')}</b><br><span class="muted">${r.ls.length} serviço(s)</span></div><div class="send-total">${money(sum(r.ls, 'total'))}</div></div>
    <ul class="auto-list">
      <li class="${r.ok ? 'ok' : r.msg ? 'warn' : ''}">${r.ok ? `📧 Recibo em PDF enviado para <b>${esc(r.c.email)}</b>` : r.msg ? `📧 ${esc(r.msg)}` : mailLocalOn() ? '📧 Mandar o recibo por e-mail (o PDF é salvo e o e-mail abre pronto — é só anexar)' : '📧 Envio automático por e-mail desligado'}
        ${!r.ok && (mailOn() || mailLocalOn()) ? `<br><span class="inline-mail"><input type="email" placeholder="e-mail do cliente" value="${esc(r.c.email || '')}" data-mail="${i}"><button type="button" class="btn sm primary" data-send="${i}">${mailOn() ? 'Enviar por e-mail' : '📧 Abrir e-mail com o PDF'}</button></span>` : ''}</li>
      <li>💬 <a class="btn wa sm" target="_blank" rel="noopener" href="${waLink(r.c.telefone, txt)}">Mandar recibo no WhatsApp</a></li>
      <li>📄 <button type="button" class="btn sm ghost" data-pdf="${i}">Baixar PDF</button></li>
    </ul>`;
  }).join('') + (window.claude && !MCP ? '<p class="muted">Para o recibo ir sozinho por e-mail, abra o sistema pelo claude.ai com o Gmail conectado.</p>' : ''));
  const form = $('#modalForm');
  form.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.pdf !== undefined) { const r = res[+b.dataset.pdf]; r.ls.forEach(s => savePDF(pdfServico, s, `recibo-${fileSlug(r.c.nome || 'cliente')}-${s.data}.pdf`)); }
    if (b.dataset.send !== undefined) {
      const r = res[+b.dataset.send], inp = form.querySelector(`[data-mail="${b.dataset.send}"]`), para = inp.value.trim();
      if (!validEmail(para)) { toast('Digite um e-mail válido'); inp.focus(); return; }
      if (!window.claude) await abrirEmailLocal(r.ls, para, r.c);
      else await enviarComBotao(b, r.ls, para, r.c);
    }
  };
  if (algum) toast('Recibo enviado por e-mail ✓');
}

async function enviarComBotao(b, ls, para, c) {
  b.disabled = true; const t0 = b.textContent; b.textContent = 'Enviando…';
  try {
    await enviarEmailServicos(ls, para);
    const cc = c && c.id && byId('clients', c.id); if (cc && !cc.email) { cc.email = para; save(); }
    b.textContent = 'Enviado ✓'; toast('E-mail enviado para ' + para);
  } catch (e) { console.error(e); toast(mailErrMsg(e)); b.disabled = false; b.textContent = t0; }
}

/* ---------- Versão do computador: o e-mail abre já preenchido e o PDF é salvo para anexar ---------- */
const MAIL_APPS = { gmail: 'Gmail', outlook: 'Outlook / Hotmail', programa: 'programa de e-mail do computador' };
const mailLocalOn = () => !window.claude && (DB.settings.reciboEmail || 'auto') !== 'nao';
function mailTextoServicos(ls, c) {
  const S = DB.settings, pago = ls.every(s => s.situacao === 'pago'), v = ls.length > 1;
  const linhas = ls.slice().sort((a, b) => a.data.localeCompare(b.data)).map(s => `• ${fmtDate(s.data)}${s.local ? ' – ' + s.local : ''}: ${money(s.total)}`).join('\n');
  return `Olá, ${c?.nome || ''}!\n\nSegue em anexo ${pago ? 'o recibo de pagamento' : 'o demonstrativo de cobrança'} do${v ? 's' : ''} serviço${v ? 's' : ''} de caminhão munck:\n\n${linhas}\n\nTotal: ${money(sum(ls, 'total'))}${pago ? ' — pago, obrigado!' : ''}` +
    (!pago && S.pix ? `\n\nPara pagar via Pix, use a chave: ${S.pix}\n(o QR Code está no PDF em anexo)` : '') + `\n\nQualquer dúvida, estamos à disposição.\n\n${S.empresa}${S.telefone ? '\n' + S.telefone : ''}${S.email ? '\n' + S.email : ''}`;
}
function mailComposeURL(app, para, assunto, corpo) {
  const enc = encodeURIComponent;
  return app === 'gmail' ? `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(para)}&su=${enc(assunto)}&body=${enc(corpo)}`
    : app === 'outlook' ? `https://outlook.live.com/mail/0/deeplink/compose?to=${enc(para)}&subject=${enc(assunto)}&body=${enc(corpo)}`
      : `mailto:${para}?subject=${enc(assunto)}&body=${enc(corpo)}`;
}
function abrirCompose(app, url) {
  if (app === 'programa') { const a = document.createElement('a'); a.href = url; document.body.appendChild(a); a.click(); a.remove(); }
  else window.open(url, '_blank', 'noopener');
}
async function abrirEmailLocal(ls, para, c) {
  const S = DB.settings, pago = ls.every(s => s.situacao === 'pago'), app = MAIL_APPS[S.emailApp] ? S.emailApp : 'gmail';
  const assunto = `${pago ? 'Recibo de pagamento' : 'Cobrança'} — ${S.empresa}`;
  // abre o e-mail ainda dentro do clique (senão o navegador bloqueia a janela) e depois salva o PDF
  abrirCompose(app, mailComposeURL(app, para, assunto, mailTextoServicos(ls, c)));
  const cc = c && c.id && byId('clients', c.id); if (cc && !cc.email) { cc.email = para; save(); }
  for (const s of ls) await savePDF(pdfServico, s, `${s.situacao === 'pago' ? 'recibo' : 'cobranca'}-${fileSlug(c?.nome || 'cliente')}-${s.data}.pdf`);
  toast('PDF salvo em Downloads. No e-mail, clique em 📎 Anexar, escolha o PDF e envie.');
}
function mailLocalHTML() {
  const S = DB.settings;
  return `<div class="card"><h3>E-mail</h3>
    <p class="auto-status ok">📧 Para mandar recibo ou cobrança por e-mail, o sistema salva o PDF e abre o e-mail já escrito para o cliente. Você só clica em 📎 Anexar, escolhe o PDF e envia.</p>
    <form id="autoForm"><div class="form-grid">
      <div class="field"><label>Onde você lê seus e-mails</label><select name="emailApp">
        ${Object.entries(MAIL_APPS).map(([v, l]) => `<option value="${v}"${(S.emailApp || 'gmail') === v ? ' selected' : ''}>${v === 'programa' ? 'Programa do computador (Outlook, Thunderbird…)' : l + ' (no navegador)'}</option>`).join('')}
      </select><span class="hint">Na primeira vez, entre na sua conta de e-mail na janela que abrir. Depois ela fica conectada.</span></div>
      <div class="field"><label>Opção de e-mail no recibo</label><select name="reciboEmail">
        ${[['auto', 'Mostrar'], ['nao', 'Não usar e-mail']].map(([v, l]) => `<option value="${v}"${((S.reciboEmail || 'auto') === 'nao' ? 'nao' : 'auto') === v ? ' selected' : ''}>${l}</option>`).join('')}
      </select><span class="hint">O WhatsApp com o recibo pronto aparece sempre.</span></div>
    </div><div class="form-actions"><button class="btn primary">Salvar</button><button type="button" class="btn ghost" id="mailTestLocal">Testar: abrir um e-mail para mim</button></div></form></div>`;
}

function mailStatusHTML() {
  const S = DB.settings;
  if (!window.claude) return mailLocalHTML();
  const st = !window.claude ? ['warn', 'Disponível quando o sistema é aberto pelo link do claude.ai.']
    : !MCP ? ['warn', 'Envio por e-mail indisponível nesta tela (abra pelo claude.ai, logado na sua conta).']
      : MAIL_STATE === 'nao-conectado' ? ['warn', 'Gmail não conectado. Conecte em claude.ai → Configurações → Conectores → Gmail.']
        : MAIL_STATE === 'reconectar' ? ['warn', 'Gmail desconectado. Reconecte em claude.ai → Configurações → Conectores.']
          : MAIL_STATE === 'bloqueado' ? ['warn', 'Sua organização bloqueou o envio de e-mail por aplicativos.']
            : ['ok', 'Gmail pronto. Os e-mails saem da sua conta Gmail conectada.'];
  return `<div class="card"><h3>Automação</h3>
    <p class="auto-status ${st[0]}">${st[0] === 'ok' ? '✅' : '⚠️'} ${esc(st[1])}</p>
    <form id="autoForm"><div class="form-grid">
      <div class="field full"><label>Quando eu clicar em “Recebi”</label><select name="reciboEmail">
        ${[['auto', 'Enviar o recibo em PDF por e-mail para o cliente na hora'], ['manual', 'Só mostrar o botão para eu enviar'], ['nao', 'Não usar e-mail']].map(([v, l]) => `<option value="${v}"${(S.reciboEmail || 'auto') === v ? ' selected' : ''}>${l}</option>`).join('')}
      </select><span class="hint">O cliente precisa ter e-mail no cadastro. O WhatsApp com o recibo pronto aparece sempre, para você mandar com um toque.</span></div>
    </div><div class="form-actions"><button class="btn primary">Salvar</button>${mailOn() ? '<button type="button" class="btn ghost" id="mailTest">Enviar e-mail de teste para mim</button>' : ''}</div></form></div>`;
}

function wireMailConfig() {
  const f = $('#autoForm'); if (!f) return;
  f.onsubmit = e => {
    e.preventDefault(); const fd = new FormData(f);
    DB.settings.reciboEmail = fd.get('reciboEmail'); if (fd.has('emailApp')) DB.settings.emailApp = fd.get('emailApp');
    save(); toast(fd.has('emailApp') ? 'Configuração de e-mail salva' : 'Automação salva'); render();
  };
  $('#mailTestLocal')?.addEventListener('click', () => {
    const S = DB.settings, app = new FormData(f).get('emailApp') || 'gmail';
    abrirCompose(app, mailComposeURL(app, validEmail(S.email) ? S.email : '', `Teste de e-mail — ${S.empresa}`, 'Se esta janela abriu com o e-mail pronto, está tudo certo. Pode fechar sem enviar.'));
  });
  $('#mailTest')?.addEventListener('click', async e => {
    const S = DB.settings, para = S.email;
    if (!validEmail(para)) { toast('Preencha o e-mail da empresa em “Dados da empresa” primeiro'); return; }
    const b = e.target; b.disabled = true; b.textContent = 'Enviando…';
    try {
      await MCP.callTool(MAIL_SERVER, 'send_message', {
        to: [para], subject: `Teste de envio — ${S.empresa}`,
        body: 'Este é um teste do envio automático de recibos. Se chegou, está tudo certo!',
        htmlBody: mailHTML('Teste de envio', 'Se este e-mail chegou, o envio automático de recibos está funcionando. ✅', [], '—', ''),
      });
      MAIL_STATE = 'ok'; b.textContent = 'Enviado ✓'; toast('E-mail de teste enviado para ' + para);
    } catch (err) { console.error(err); toast(mailErrMsg(err)); b.disabled = false; b.textContent = 'Enviar e-mail de teste para mim'; }
  });
}
