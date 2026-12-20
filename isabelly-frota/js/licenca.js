/* ================= Licença de uso (versão do computador) =================
   Cada computador tem um código. A chave de ativação é assinada (ECDSA P-256) com a chave
   privada que só o vendedor tem, no "Gerador de licenças"; aqui fica só a chave pública,
   que confere a assinatura mas não consegue criar chaves.
   Chave: IFL1.<dados em base64url>.<assinatura em base64url>
   Dados: { e: empresa, m: e-mail, q: código do computador, d: emitida em, x: vence em (ou vazio) } */
const LIC_PUB = { kty: 'EC', crv: 'P-256', x: 'BKWgnIfMoBGpTtQhmCDHbJA246neWXa89jonSToRupU', y: '9IG0WDiXW-Q0ut-nsZHfbA6_RsAc5bL6vvpePYEpnKk' };
const LIC_KEY = 'isabelly-frota-licenca', LIC_MAQ = 'isabelly-frota-maquina', LIC_VISTO = 'isabelly-frota-ultimo-dia';
let LICENCA = null;   // dados da licença válida

const licB64 = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); const b = atob(s + '='.repeat((4 - s.length % 4) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const licHoje = () => new Date().toLocaleDateString('sv-SE');   // AAAA-MM-DD no fuso local
const licLS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
const licFmtCod = c => String(c || '').replace(/(.{4})(?=.)/g, '$1-');
const licLimpa = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/* Código do computador: vem do instalador (?maq=, tirado da identificação do Windows).
   Sem ele (arquivo aberto direto), usa um código sorteado e guardado neste navegador. */
function licMaquina() {
  let q = '';
  try { q = licLimpa(new URLSearchParams(location.search).get('maq')); } catch (e) { }
  if (q.length >= 8) return q;
  let r = licLimpa(licLS(LIC_MAQ));
  if (r.length < 8) {
    const alf = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(12));
    r = 'N' + [...b.slice(1)].map(x => alf[x % 32]).join('');
    licLS(LIC_MAQ, r);
  }
  return r;
}

/* Data "de verdade": não deixa voltar o relógio do computador para fugir do vencimento. */
function licDiaEfetivo() {
  const h = licHoje(), v = licLS(LIC_VISTO) || '';
  if (h > v) { licLS(LIC_VISTO, h); return h; }
  return v || h;
}

async function licVerifica(chave, maq) {
  const p = String(chave || '').trim().replace(/\s+/g, '').split('.');
  if (p.length !== 3 || p[0] !== 'IFL1') return { ok: false, msg: 'Chave incompleta. Copie e cole a chave inteira, do jeito que recebeu.' };
  let dados;
  try {
    const pub = await crypto.subtle.importKey('jwk', LIC_PUB, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, licB64(p[2]), new TextEncoder().encode(p[1]));
    if (!ok) return { ok: false, msg: 'Chave inválida.' };
    dados = JSON.parse(new TextDecoder().decode(licB64(p[1])));
  } catch (e) { return { ok: false, msg: 'Chave inválida.' }; }
  if (dados.q !== '*' && licLimpa(dados.q) !== maq) return { ok: false, msg: 'Esta chave é de outro computador. Peça uma chave para o código mostrado nesta tela.' };
  if (dados.x && licDiaEfetivo() > dados.x) return { ok: false, vencida: true, dados, msg: `A licença venceu em ${dados.x.split('-').reverse().join('/')}. Peça a renovação.` };
  return { ok: true, dados };
}

function licTelaHTML(maq, msg, vencida) {
  const cod = licFmtCod(maq), txt = `Olá! Preciso da chave de ativação do sistema Isabelly Frota.\nCódigo do computador: ${cod}`;
  return `<div class="lic-box">
    <img src="${DEFAULT_LOGO_SRC}" alt="" class="lic-logo">
    <h1>${vencida ? 'Renovar a licença' : 'Ativar o sistema'}</h1>
    <p class="muted">${vencida ? 'A licença deste computador venceu. Envie o código abaixo para receber a chave de renovação.' : 'Este computador ainda não está ativado. Envie o código abaixo para quem instalou o sistema e cole aqui a chave que receber.'}</p>
    <div class="lic-cod"><span>Código deste computador</span><b id="licCod">${cod}</b>
      <div class="lic-acoes"><button type="button" class="btn ghost sm" id="licCopia">Copiar código</button><a class="btn wa sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Enviar pelo WhatsApp</a></div></div>
    <label for="licChave">Chave de ativação</label>
    <textarea id="licChave" rows="4" placeholder="Cole aqui a chave (começa com IFL1.)" spellcheck="false"></textarea>
    <p class="lic-msg" id="licMsg">${msg ? esc(msg) : ''}</p>
    <button type="button" class="btn primary" id="licAtivar">Ativar</button>
  </div>`;
}

/* Mostra a tela de ativação até a chave ser válida. Resolve quando o sistema pode abrir. */
function licAtivacao(maq, msg, vencida) {
  return new Promise(resolve => {
    document.body.classList.add('lic-bloq');
    let el = document.getElementById('licTela');
    if (!el) { el = document.createElement('div'); el.id = 'licTela'; document.body.appendChild(el); }
    el.innerHTML = licTelaHTML(maq, msg, vencida);
    el.querySelector('#licCopia').onclick = () => { navigator.clipboard?.writeText(licFmtCod(maq)).then(() => toast('Código copiado'), () => toast(licFmtCod(maq))); };
    el.querySelector('#licAtivar').onclick = async () => {
      const chave = el.querySelector('#licChave').value, m = el.querySelector('#licMsg');
      m.textContent = 'Conferindo…'; m.className = 'lic-msg';
      const r = await licVerifica(chave, maq);
      if (!r.ok) { m.textContent = r.msg; m.className = 'lic-msg erro'; return; }
      licLS(LIC_KEY, chave.trim().replace(/\s+/g, ''));
      LICENCA = r.dados; el.remove(); document.body.classList.remove('lic-bloq');
      toast('Sistema ativado ✓'); resolve(true);
    };
  });
}

async function licencaIniciar() {
  const maq = licMaquina(), salva = licLS(LIC_KEY), emb = window.LIC_EMBUTIDA || '';
  let r = salva ? await licVerifica(salva, maq) : null;
  if (!(r && r.ok) && emb) {   // chave que já vem dentro do instalador (licença da empresa)
    const re = await licVerifica(emb, maq);
    if (re.ok) { licLS(LIC_KEY, emb); r = re; }
  }
  if (r && r.ok) { LICENCA = r.dados; licEmpresaAplica(); return true; }
  if (salva) return licAtivacao(maq, r.vencida ? '' : 'A licença guardada não vale para este computador.', r.vencida);
  return licAtivacao(maq);
}

/* Licença da empresa (vale em qualquer computador): o nome da empresa fica preso ao da licença. */
const licEmpresaFixa = () => !!(LICENCA && LICENCA.q === '*' && LICENCA.e);
function licEmpresaAplica() {
  if (!licEmpresaFixa() || typeof DB === 'undefined' || !DB.settings) return;
  if (DB.settings.empresa !== LICENCA.e) { DB.settings.empresa = LICENCA.e; try { save(); } catch (e) { } }
}

/* Cartão em Configurações */
function licencaHTML() {
  if (IN_ARTIFACT || !LICENCA) return '';
  const L = LICENCA, fd = d => d ? d.split('-').reverse().join('/') : '';
  const resta = L.x ? Math.round((new Date(L.x + 'T12:00') - new Date(licHoje() + 'T12:00')) / 864e5) : null;
  return `<div class="card"><h3>Licença</h3>
    <p class="auto-status ${resta !== null && resta <= 15 ? 'warn' : 'ok'}">🔐 Sistema ativado${L.e ? ` para <b>${esc(L.e)}</b>` : ''}${L.x ? ` — válido até <b>${fd(L.x)}</b>${resta <= 15 ? ` (faltam ${resta} dia${resta === 1 ? '' : 's'})` : ''}` : ' — sem vencimento'}.</p>
    <p class="muted" style="margin:0">${L.q === '*' ? 'Licença da empresa: vale em qualquer computador' : `Código deste computador: <b>${licFmtCod(licMaquina())}</b>`}${L.m ? ` · ${esc(L.m)}` : ''}${L.d ? ` · emitida em ${fd(L.d)}` : ''}</p>
    <div class="form-actions" style="justify-content:flex-start"><button type="button" class="btn ghost sm" id="licTrocar">Colocar outra chave (renovação)</button></div></div>`;
}
function wireLicenca() {
  $('#licTrocar')?.addEventListener('click', () => licAtivacao(licMaquina(), '', false).then(() => render()));
}
/* Aviso no painel quando a licença está perto de vencer */
function licAlerta() {
  if (IN_ARTIFACT || !LICENCA?.x) return null;
  const resta = Math.round((new Date(LICENCA.x + 'T12:00') - new Date(licHoje() + 'T12:00')) / 864e5);
  return resta <= 15 ? { lvl: 'amber', top: true, txt: '🔐 Renovar a licença do sistema', sub: `vence em ${LICENCA.x.split('-').reverse().join('/')} (${resta} dia${resta === 1 ? '' : 's'}) — Configurações → Licença`, go: 'config' } : null;
}
