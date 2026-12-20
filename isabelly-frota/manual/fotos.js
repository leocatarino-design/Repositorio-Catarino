// Tira as fotos das telas usadas no manual (a partir da versão offline, com dados de exemplo).
// Uso: node manual/fotos.js   (depois de rodar python3 gerar-offline.py)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const RAIZ = path.resolve(__dirname, '..');
const CFG = JSON.parse(fs.readFileSync(path.join(__dirname, 'empresa.json'), 'utf8'));
const APP = path.join(RAIZ, 'offline', 'Isabelly-Frota.html');
const OUT = path.join(RAIZ, 'offline', 'manual', 'img');
fs.mkdirSync(OUT, { recursive: true });

// Licença de teste (assinada com a chave privada local) para as telas abrirem já ativadas.
const MAQ = 'WMANUAL2FT34';
const CHAVE = (() => {
  const jwk = JSON.parse(fs.readFileSync(path.join(RAIZ, 'offline', 'licenca', 'chave-privada.jwk'), 'utf8'));
  const priv = require('crypto').createPrivateKey({ key: jwk, format: 'jwk' });
  const dados = Buffer.from(JSON.stringify({ e: CFG.empresa, m: '', q: MAQ, d: '2026-01-01', x: '' })).toString('base64url');
  const sig = require('crypto').sign('sha256', Buffer.from(dados), { key: priv, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return `IFL1.${dados}.${sig}`;
})();

(async () => {
  const b = await chromium.launch({ args: ['--lang=pt-BR'], env: { ...process.env, LANG: 'pt_BR.UTF-8', LANGUAGE: 'pt_BR' } });
  const erros = [];
  async function abrir(viewport, scale) {
    const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport, deviceScaleFactor: scale, isMobile: viewport.width < 600, hasTouch: viewport.width < 600 });
    await ctx.route(/^https?:/, r => r.abort());
    const p = await ctx.newPage(); p.on('pageerror', e => erros.push(e.message));
    await ctx.addInitScript(k => { try { if (!localStorage.getItem('isabelly-frota-licenca')) localStorage.setItem('isabelly-frota-licenca', k); } catch (e) { } }, CHAVE);
    await p.goto('file://' + APP + '?maq=' + MAQ); await p.waitForTimeout(700);
    await p.evaluate(c => { Object.assign(DB.settings, { empresa: c.empresa, telefone: c.telefone, cidade: c.cidade, cor: c.cor }); save(); applyBrand(); render(); }, CFG);
    return p;
  }
  const foto = async (p, nome, opt = {}) => { await p.waitForTimeout(opt.espera || 350); await p.evaluate(() => document.activeElement?.blur()); const vw = p.viewportSize().width, alt = await p.evaluate(() => Math.ceil(document.querySelector('#view').getBoundingClientRect().bottom) + 14); await p.screenshot({ ...(vw > 900 && !opt.inteira ? { clip: { x: 240, y: 0, width: vw - 240, height: Math.min(760, alt) } } : {}), path: path.join(OUT, nome + '.jpg'), type: 'jpeg', quality: 82 }); console.log('📸', nome); };
  const ir = async (p, k) => { await p.evaluate(k => { location.hash = k; }, k); await p.waitForTimeout(400); };
  const modal = p => p.locator('#modal .modal-box');
  const fotoModal = async (p, nome) => { await p.waitForTimeout(400); await p.evaluate(() => document.activeElement?.blur()); await modal(p).screenshot({ path: path.join(OUT, nome + '.jpg'), type: 'jpeg', quality: 82 }); console.log('📸', nome); };
  const fechar = p => p.evaluate(() => closeModal());

  /* ---------- Tela de ativação (computador ainda sem licença) ---------- */
  {
    const ctx = await b.newContext({ locale: 'pt-BR', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
    await ctx.route(/^https?:/, r => r.abort());
    await ctx.addInitScript(() => Object.defineProperty(window, 'LIC_EMBUTIDA', { value: '', writable: false }));   // ignora licença embutida
    const q = await ctx.newPage(); q.on('pageerror', e => erros.push(e.message));
    await q.goto('file://' + APP + '?maq=WBTBYNBUL8GT'); await q.waitForTimeout(900);
    await q.locator('.lic-box').screenshot({ path: path.join(OUT, 'a31-ativar.jpg'), type: 'jpeg', quality: 82 }); console.log('📸 a31-ativar');
    await ctx.close();
  }

  /* ---------- Primeira vez (sem dados) ---------- */
  let p = await abrir({ width: 1280, height: 800 }, 1.5);
  await p.locator('.onboard').screenshot({ path: path.join(OUT, 'a01-boasvindas.jpg'), type: 'jpeg', quality: 82 }); console.log('📸 a01-boasvindas');

  /* ---------- Administrador com dados de exemplo ---------- */
  await p.evaluate(() => loadDemo()); await p.waitForTimeout(1800);
  await p.evaluate(c => { Object.assign(DB.settings, { empresa: c.empresa, setupOk: true }); save(); render(); }, CFG);
  await ir(p, 'painel'); await foto(p, 'a02-painel', { inteira: true });
  // menu lateral com Frota aberto
  await p.evaluate(() => { navSetAberto('frota', true); render(); });
  await p.locator('#sidebar').screenshot({ path: path.join(OUT, 'a03-menu.jpg'), type: 'jpeg', quality: 82 }); console.log('📸 a03-menu');
  await p.evaluate(() => { navSetAberto('frota', false); render(); });
  // busca
  await p.fill('#gsearch', 'joão'); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(OUT, 'a04-busca.jpg'), type: 'jpeg', quality: 82, clip: { x: 240, y: 0, width: 1040, height: 420 } }); console.log('📸 a04-busca');
  await p.fill('#gsearch', ''); await p.keyboard.press('Escape');

  await ir(p, 'orcamentos'); await foto(p, 'a05-orcamentos');
  await p.setViewportSize({ width: 1280, height: 1500 }); await p.click('#addBtn'); await fotoModal(p, 'a06-orcamento-novo'); await fechar(p);
  await p.setViewportSize({ width: 1280, height: 800 }); await p.evaluate(() => sendQuote(DB.quotes.find(q => q.status === 'rascunho'))); await fotoModal(p, 'a07-orcamento-enviar'); await fechar(p);
  await p.evaluate(() => approveQuote(DB.quotes.find(q => q.status === 'enviado'))); await fotoModal(p, 'a08-orcamento-aprovado'); await fechar(p);

  await ir(p, 'agenda'); await foto(p, 'a09-agenda');
  await p.evaluate(() => agendaAcoes(DB.agenda.filter(a => a.status !== 'concluido' && a.status !== 'cancelado').sort((a, b) => a.data.localeCompare(b.data)).find(a => a.data >= today()))); await fotoModal(p, 'a10-agenda-acoes'); await fechar(p);

  await ir(p, 'servicos'); await foto(p, 'a11-servicos');
  await p.setViewportSize({ width: 1280, height: 1500 }); await p.click('#addBtn'); await fotoModal(p, 'a12-servico-novo'); await fechar(p); await p.setViewportSize({ width: 1280, height: 800 });
  await p.evaluate(() => marcarPago([DB.services.find(s => s.situacao !== 'pago')])); await fotoModal(p, 'a13-recebi'); await fechar(p);
  await p.evaluate(() => recibo(DB.services.find(s => s.situacao === 'pago'))); await fotoModal(p, 'a14-recibo'); await fechar(p);

  await ir(p, 'receber'); await foto(p, 'a15-receber');
  await ir(p, 'contratos'); await foto(p, 'a16-contratos');
  await ir(p, 'frota'); await foto(p, 'a17-frota');
  await ir(p, 'caminhoes'); await foto(p, 'a18-caminhoes');
  await ir(p, 'documentos'); await foto(p, 'a19-documentos');
  await ir(p, 'diesel'); await foto(p, 'a20-diesel');
  await p.evaluate(() => openForm('fuel', { ...DB.fuel[0], anexos: [{ id: 'loc-exemplo', nome: 'cupom-posto.jpg', tipo: 'image/jpeg' }, { id: 'loc-exemplo2', nome: 'painel-km.jpg', tipo: 'image/jpeg' }] }));
  await p.setViewportSize({ width: 1280, height: 1500 }); await fotoModal(p, 'a38-diesel-anexo'); await fechar(p); await p.setViewportSize({ width: 1280, height: 800 });
  await ir(p, 'manutencao'); await foto(p, 'a21-manutencao');
  await ir(p, 'contas'); await foto(p, 'a22-contas');
  await ir(p, 'pagmot'); await foto(p, 'a23-pagmot');
  await ir(p, 'relatorios'); await foto(p, 'a24-relatorios');
  await ir(p, 'clientes'); await foto(p, 'a25-clientes');
  await ir(p, 'config'); await foto(p, 'a26-config');
  // cartão de backup
  const bk = p.locator('#bkExport').locator('xpath=ancestor::div[contains(@class,"card")][1]');
  await bk.scrollIntoViewIfNeeded(); await bk.screenshot({ path: path.join(OUT, 'a27-backup.jpg'), type: 'jpeg', quality: 82 }); console.log('📸 a27-backup');
  await p.locator('.sidebar-foot').screenshot({ path: path.join(OUT, 'a28-rodape.jpg'), type: 'jpeg', quality: 82 }); console.log('📸 a28-rodape');
  const em = p.locator('#autoForm').locator('xpath=ancestor::div[contains(@class,"card")][1]');
  await em.scrollIntoViewIfNeeded(); await em.screenshot({ path: path.join(OUT, 'a30-email.jpg'), type: 'jpeg', quality: 82 }); console.log('📸 a30-email');
  const lc = p.locator('.card', { has: p.locator('#licTrocar') });
  await lc.scrollIntoViewIfNeeded(); await lc.screenshot({ path: path.join(OUT, 'a32-licenca.jpg'), type: 'jpeg', quality: 82 }); console.log('📸 a32-licenca');
  await p.evaluate(() => trocarPerfil()); await fotoModal(p, 'a29-perfis'); await fechar(p);
  /* Senha do administrador e chave de recuperação */
  await ir(p, 'config');
  const ac = () => p.locator('.card', { hasText: 'Acesso e perfis' });
  await ac().scrollIntoViewIfNeeded(); await p.evaluate(() => document.activeElement?.blur());
  await ac().screenshot({ path: path.join(OUT, 'a33-senha-criar.jpg'), type: 'jpeg', quality: 82 }); console.log('📸 a33-senha-criar');
  await p.fill('input[name=pin1]', '2580'); await p.fill('input[name=pin2]', '2580');
  await p.locator('#pinForm .btn.primary').click(); await p.waitForSelector('#recCod'); await fotoModal(p, 'a34-chave-recuperacao');
  const codRec = (await p.locator('#recCod').innerText()).trim(); await fechar(p);
  await ac().scrollIntoViewIfNeeded(); await p.evaluate(() => document.activeElement?.blur());
  await ac().screenshot({ path: path.join(OUT, 'a35-senha-ok.jpg'), type: 'jpeg', quality: 82 }); console.log('📸 a35-senha-ok');
  await p.evaluate(() => { UI.perfil = 'escritorio'; saveUI(); render(); trocarPerfil(); });
  await p.locator('[data-perfil=admin]').click(); await fotoModal(p, 'a36-pedir-senha');
  await p.click('#pinEsqueci'); await p.fill('#recIn', codRec); await p.fill('#recP1', '1470'); await p.fill('#recP2', '1470');
  await fotoModal(p, 'a37-esqueci');
  await p.click('#recOk'); await p.waitForSelector('#recCod'); await fechar(p);
  await p.evaluate(() => { delete DB.settings.pinHash; delete DB.settings.recHash; save(); render(); });
  await p.context().close();

  /* ---------- Motorista / operador (celular) ---------- */
  p = await abrir({ width: 390, height: 844 }, 2);
  await p.evaluate(() => loadDemo()); await p.waitForTimeout(1800);
  await p.evaluate(() => { DB.settings.setupOk = true; save(); UI.perfil = 'operador'; saveUI(); render(); });
  await ir(p, 'painel'); await foto(p, 'o01-painel');
  await p.click('#menuBtn'); await foto(p, 'o02-menu'); await p.click('#menuClose');
  await ir(p, 'agenda');
  await p.evaluate(() => agendaAcoes(DB.agenda.filter(a => !['concluido', 'cancelado'].includes(a.status)).sort((a, b) => a.data.localeCompare(b.data)).find(a => a.data >= today()))); await foto(p, 'o03-concluir'); await fechar(p);
  await ir(p, 'diesel'); await foto(p, 'o04-diesel');
  await p.click('#addBtn'); await foto(p, 'o05-diesel-novo'); await fechar(p);
  await ir(p, 'manutencao'); await p.click('#addBtn'); await foto(p, 'o06-manutencao-nova'); await fechar(p);
  await ir(p, 'documentos'); await foto(p, 'o07-documentos');
  await ir(p, 'caminhoes'); await foto(p, 'o08-caminhoes');
  await b.close();
  console.log(erros.length ? 'ERROS: ' + erros.join(' | ') : 'sem erros');
})();
