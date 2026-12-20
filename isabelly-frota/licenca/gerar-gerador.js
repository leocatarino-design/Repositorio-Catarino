// Monta o "Gerador de licenças" com a chave privada protegida por senha (PBKDF2 + AES-GCM).
// A chave privada NUNCA vai para o repositório: fica em offline/licenca/chave-privada.jwk (ignorado pelo git).
// Uso: node licenca/gerar-gerador.js "<senha>"   →  offline/licenca/Gerador de licencas - Isabelly Frota.html
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '..'), DIR = path.join(RAIZ, 'offline', 'licenca');
const senha = process.argv[2];
if (!senha || senha.length < 8) { console.error('Informe uma senha com pelo menos 8 caracteres.'); process.exit(1); }
const jwk = fs.readFileSync(path.join(DIR, 'chave-privada.jwk'), 'utf8');
const pub = JSON.parse(fs.readFileSync(path.join(DIR, 'chave-publica.json'), 'utf8'));
const b64u = b => Buffer.from(b).toString('base64url');
const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
const chave = crypto.pbkdf2Sync(senha, salt, 310000, 32, 'sha256');
const c = crypto.createCipheriv('aes-256-gcm', chave, iv);
const dados = Buffer.concat([c.update(jwk, 'utf8'), c.final(), c.getAuthTag()]);   // WebCrypto espera a tag no fim
const cofre = JSON.stringify({ salt: b64u(salt), iv: b64u(iv), dados: b64u(dados) });
const html = fs.readFileSync(path.join(__dirname, 'gerador.html'), 'utf8').replace('/*COFRE*/', cofre).replace('/*PUB*/', JSON.stringify(pub));
const out = path.join(DIR, 'Gerador de licencas - Isabelly Frota.html');
fs.writeFileSync(out, html);
console.log('Gerador pronto:', out);
