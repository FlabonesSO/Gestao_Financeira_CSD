'use strict';
// Pedido CD · ícone na aba do navegador: o index.html aponta para arquivos que existem, com o formato e os tamanhos certos.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'));
const links = [...head.matchAll(/<link\b[^>]*>/g)].map(m => m[0]).filter(l => /rel="(icon|apple-touch-icon)"/.test(l));
const attr = (l, a) => (l.match(new RegExp('\\b' + a + '="([^"]*)"')) || [])[1];
const arq = l => path.join(R, attr(l, 'href').split('?')[0]);
const png = f => { const b = fs.readFileSync(f); assert.equal(b.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', f + ' não é PNG'); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), ct: b[25] }; };
test('o <head> declara os três ícones, com caminho relativo e versão (cache)', () => {
  assert.equal(links.length, 3);
  for (const l of links) { const h = attr(l, 'href'); assert.ok(h && !/^(\/|https?:)/.test(h), 'caminho deve ser relativo: ' + h); assert.match(h, /\?v=\d{8}-[a-z]+$/, 'sem número de versão: ' + h); assert.ok(fs.existsSync(arq(l)), 'arquivo não existe: ' + h); }
  assert.deepEqual(links.map(l => attr(l, 'rel')).sort(), ['apple-touch-icon', 'icon', 'icon']);
});
test('favicon.ico fica na raiz (é o que o navegador procura sozinho) e traz 16, 32 e 48 px em PNG', () => {
  const f = path.join(R, 'favicon.ico'), b = fs.readFileSync(f);
  assert.ok(links.some(l => attr(l, 'href').startsWith('favicon.ico')));
  assert.equal(b.readUInt16LE(0), 0); assert.equal(b.readUInt16LE(2), 1);
  const n = b.readUInt16LE(4), tam = [];
  for (let i = 0; i < n; i++) {
    const o = 6 + 16 * i, w = b[o] || 256, h = b[o + 1] || 256, len = b.readUInt32LE(o + 8), off = b.readUInt32LE(o + 12);
    assert.equal(w, h); assert.equal(b.readUInt16LE(o + 6), 32, 'bits por pixel');
    assert.equal(b.subarray(off, off + 8).toString('hex'), '89504e470d0a1a0a', 'imagem do ico não é PNG');
    assert.equal(b.readUInt32BE(off + 16), w); assert.ok(off + len <= b.length); tam.push(w);
  }
  assert.deepEqual(tam, [16, 32, 48]);
});
test('PNGs: favicon 32×32 e apple-touch-icon 180×180 sem transparência (o iOS pinta fundo preto onde há)', () => {
  const p32 = links.find(l => attr(l, 'sizes') === '32x32' && /png/.test(attr(l, 'type') || ''));
  assert.deepEqual(png(arq(p32)), { w: 32, h: 32, ct: 6 });
  const ap = links.find(l => attr(l, 'rel') === 'apple-touch-icon'); const i = png(arq(ap));
  assert.equal(i.w, 180); assert.equal(i.h, 180);
});
test('o apple-touch-icon é opaco em todos os pixels (descompacta o PNG e confere o canal alfa)', () => {
  const zlib = require('node:zlib'), ap = links.find(l => attr(l, 'rel') === 'apple-touch-icon'), b = fs.readFileSync(arq(ap));
  let o = 8, idat = []; while (o < b.length) { const len = b.readUInt32BE(o), t = b.subarray(o + 4, o + 8).toString(); if (t === 'IDAT') idat.push(b.subarray(o + 8, o + 8 + len)); o += 12 + len; }
  assert.equal(b[25], 6); const raw = zlib.inflateSync(Buffer.concat(idat)), W = 180, bpp = 4, st = W * bpp + 1, out = Buffer.alloc(W * 180 * bpp);
  for (let y = 0; y < 180; y++) { const ft = raw[y * st]; for (let x = 0; x < W * bpp; x++) { const a = x >= bpp ? out[y * W * bpp + x - bpp] : 0, u = y ? out[(y - 1) * W * bpp + x] : 0, c = x >= bpp && y ? out[(y - 1) * W * bpp + x - bpp] : 0, v = raw[y * st + 1 + x];
    out[y * W * bpp + x] = (ft === 0 ? v : ft === 1 ? v + a : ft === 2 ? v + u : ft === 3 ? v + ((a + u) >> 1) : (v + (() => { const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? u : c; })())) & 255; } }
  for (let i = 3; i < out.length; i += 4) assert.equal(out[i], 255, 'pixel transparente em ' + (i >> 2));
});
test('nenhum outro .html do projeto ficou sem ícone (só existe o index.html)', () => {
  const ach = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === 'node_modules' ? [] : e.isDirectory() ? ach(path.join(d, e.name)) : /\.html?$/i.test(e.name) ? [path.join(d, e.name)] : []);
  assert.deepEqual(ach(R).map(f => path.relative(R, f)), ['index.html']);
});
