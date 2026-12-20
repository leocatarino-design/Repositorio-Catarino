// Tira as fotos das telas usadas no manual (a partir da versão offline, com dados de exemplo).
// Uso: node manual/fotos.js   (depois de rodar python3 gerar-offline.py)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const RAIZ = path.resolve(__dirname, '..');
const CFG = JSON.parse(fs.readFileSync(path.join(__dirname, 'empresa.json'), 'utf8'));
const APP = path.join(RAIZ, 'offline', 'Isabelly-Frota.html');
const OUT = path.join(RAIZ, 'offline', 'manual', 'img');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch({ args: ['--lang=pt-BR'], env: { ...process.env, LANG: 'pt_BR.UTF-8', LANGUAGE: 'pt_BR' } });
  const erros = [];
  async function abrir(viewport, scale) {
    const ctx = await b.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport, deviceScaleFactor: scale, isMobile: viewport.width < 600, hasTouch: viewport.width < 600 });
    await ctx.route(/^https?:/, r => r.abort());
    const p = await ctx.newPage(); p.on('pageerror', e => erros.push(e.message));
    await p.goto('file://' + APP); await p.waitForTimeout(700);
    await p.evaluate(c => { Object.assign(DB.settings, { empresa: c.empresa, telefone: c.telefone, cidade: c.cidade, cor: c.cor }); save(); applyBrand(); render(); }, CFG);
    return p;
  }
  const foto = async (p, nome, opt = {}) => { await p.waitForTimeout(opt.espera || 350); await p.evaluate(() => document.activeElement?.blur()); const vw = p.viewportSize().width, alt = await p.evaluate(() => Math.ceil(document.querySelector('#view').getBoundingClientRect().bottom) + 14); await p.screenshot({ ...(vw > 900 && !opt.inteira ? { clip: { x: 240, y: 0, width: vw - 240, height: Math.min(760, alt) } } : {}), path: path.join(OUT, nome + '.jpg'), type: 'jpeg', quality: 82 }); console.log('📸', nome); };
  const ir = async (p, k) => { await p.evaluate(k => { location.hash = k; }, k); await p.waitForTimeout(400); };
  const modal = p => p.locator('#modal .modal-box');
  const fotoModal = async (p, nome) => { await p.waitForTimeout(400); await p.evaluate(() => document.activeElement?.blur()); await modal(p).screenshot({ path: path.join(OUT, nome + '.jpg'), type: 'jpeg', quality: 82 }); console.log('📸', nome); };
  const fechar = p => p.evaluate(() => closeModal());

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
  await p.evaluate(() => trocarPerfil()); await fotoModal(p, 'a29-perfis'); await fechar(p);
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
