// Gera uma chave de licença direto pela linha de comando (mesmo formato do Gerador).
// A chave privada fica em offline/licenca/chave-privada.jwk (fora do repositório).
// Uso: node licenca/assinar-chave.js "<Empresa>" [código do computador | *] [AAAA-MM-DD de validade]
//   "*" = licença da empresa: vale em qualquer computador e prende o nome da empresa no sistema.
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const [empresa, cod = '*', validade = ''] = process.argv.slice(2);
if (!empresa) { console.error('Informe o nome da empresa.'); process.exit(1); }
const jwk = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'offline', 'licenca', 'chave-privada.jwk'), 'utf8'));
const q = cod === '*' ? '*' : cod.toUpperCase().replace(/[^A-Z0-9]/g, '');
const dados = Buffer.from(JSON.stringify({ e: empresa, m: '', q, d: new Date().toLocaleDateString('sv-SE'), x: validade })).toString('base64url');
const sig = crypto.sign('sha256', Buffer.from(dados), { key: crypto.createPrivateKey({ key: jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }).toString('base64url');
console.log(`IFL1.${dados}.${sig}`);
