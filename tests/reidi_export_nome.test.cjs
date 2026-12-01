/* Pedido BV · REIDI: a "⬇ Planilha (modelo)" do relatório sai SÓ com o saldo a pagar (pagas e quitadas ficam de fora), só com as compras da DATA PREVISTA escolhida,
   com o "Documento nº" digitado e no arquivo "<documento>_Proj. REIDI_<dd-mm-aa> a <dd-mm-aa>.xlsx". */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), JSZip = require('../js/vendor/jszip.min.js');

function carga() {
  const ctx = { window: {}, document: { hidden: true, getElementById: () => null }, localStorage: { getItem: () => null, setItem() { } }, setInterval() { }, clearInterval() { }, setTimeout() { }, clearTimeout() { }, JSZip, BASE: { ler: async () => null }, f: n => String(n) };
  vm.createContext(ctx);
  for (const a of ['js/core/reidi_dados.js']) vm.runInContext(fs.readFileSync(path.join(root, a), 'utf8') + '\nwindow.RDB=RDB;', ctx);
  const rdb = ctx.window.RDB; ctx.RDB = rdb;
  for (const a of ['js/core/reidi_modelo.js', 'js/core/reidi_xlsx.js']) vm.runInContext(fs.readFileSync(path.join(root, a), 'utf8'), ctx);
  return rdb;
}
const cp = (id, dt, vo, vn) => ({ id, fornecedor: 'Forn ' + id, item: 'Item ' + id, categoria: 'Previsão', pedido: 'P' + id, data_prevista: dt, data_base: '2026-11-01', responsavel: 'Ana', valor_original: vo, valor_negociado: vn, status: 'A pagar' });
const pg = (id, cid, v, tipo) => ({ id, compra_id: cid, data_pagamento: '2026-11-10', valor: v, tipo: tipo || 'pagamento', obs: '' });
/* A: 1º dia do período, sem pagamento · B: último dia, 40% pago · C: quitada · D: quitada (pagamento + retenção) · E: um dia ANTES · F: um dia DEPOIS · G: sobrou 1 centavo */
function base() {
  const rdb = carga(); rdb.PGok = true; rdb.TPok = true;
  const L = [cp('A', '2026-11-16', 110000, 100000), cp('B', '2026-12-15', 110000, 100000), cp('C', '2026-11-20', 110000, 100000), cp('D', '2026-11-25', 110000, 100000), cp('E', '2026-11-15', 110000, 100000), cp('F', '2026-12-16', 110000, 100000), cp('G', '2026-12-01', 110000, 100000)].map(r => rdb.de(r));
  rdb.L = rdb.anexar(L, [pg('p1', 'B', 40000), pg('p2', 'C', 100000), pg('p3', 'D', 70000), pg('p4', 'D', 30000, 'retencao'), pg('p5', 'G', 99999.99), pg('p6', 'E', 100000)].map(r => rdb.dePag(r)).map(p => ({ id: p.id, compra_id: p.cid, data_pagamento: p.d, valor: p.v, tipo: p.t, obs: '' })));
  return rdb;
}
const sheet = async (bts, n) => (await JSZip.loadAsync(bts)).file('xl/worksheets/sheet' + n + '.xml').async('string');
const num = (x, ref) => { const m = x.match(new RegExp('<c r="' + ref + '"[^>]*>(?:<f>[^<]*</f>)?<v>([^<]*)</v>')); return m ? +m[1] : null };
const txt = (x, ref) => { const m = x.match(new RegExp('<c r="' + ref + '"[^>]*t="inlineStr"><is><t[^>]*>([^<]*)</t></is></c>')); return m ? m[1] : null };
const PER = { doc: '004-2026', ref: '2026-11-16', hor: 30, inclusivo: true, apagar: true, periodo: true, arquivo: 'x.xlsx' };

test('BV · nome do arquivo: <documento>_Proj. REIDI_<dd-mm-aa> a <dd-mm-aa>.xlsx', () => {
  const rdb = carga(), n = (d, a, b) => rdb.nomeExport(d, a, b);
  assert.equal(n('004-2026', '2026-11-16', '2026-12-15'), '004-2026_Proj. REIDI_16-11-26 a 15-12-26.xlsx');
  assert.equal(n('005-2027', '2027-01-02', '2027-02-01'), '005-2027_Proj. REIDI_02-01-27 a 01-02-27.xlsx');
  assert.equal(n('  004/2026 ', '2026-11-16', '2026-12-15'), '004-2026_Proj. REIDI_16-11-26 a 15-12-26.xlsx', 'a barra vira hífen (não é aceita em nome de arquivo) e os espaços das pontas saem');
  assert.equal(n('a\\b:c*d?e"f<g>h|i', '2026-11-16', '2026-12-15'), 'a-b-c-d-e-f-g-h-i_Proj. REIDI_16-11-26 a 15-12-26.xlsx');
  assert.equal(n('Doc  004   2026', '2026-11-16', '2026-12-15'), 'Doc 004 2026_Proj. REIDI_16-11-26 a 15-12-26.xlsx', 'espaços repetidos viram um');
  assert.equal(n('..004..', '2026-11-16', '2026-12-15'), '004_Proj. REIDI_16-11-26 a 15-12-26.xlsx', 'sem ponto nas pontas');
  assert.equal(n('', '2026-11-16', '2026-12-15'), 'Proj. REIDI_16-11-26 a 15-12-26.xlsx');
  assert.equal(n(null, '2026-11-16', '2026-12-15'), 'Proj. REIDI_16-11-26 a 15-12-26.xlsx');
  assert.ok(n('x'.repeat(200), '2026-11-16', '2026-12-15').length < 130, 'documento enorme não estoura o nome do arquivo');
  assert.equal(n('Ç-ã é', '2026-11-16', '2026-12-15'), 'Ç-ã é_Proj. REIDI_16-11-26 a 15-12-26.xlsx', 'acentos ficam');
});

test('BV · a planilha sai SÓ com o saldo a pagar das compras do período (pagas e quitadas ficam de fora)', async () => {
  const rdb = base(); let nome = null, bts = null; await rdb.exportar(async (n, d) => { nome = n; bts = d }, PER);
  assert.equal(nome, 'x.xlsx'); const s1 = await sheet(bts, 1);
  /* ordem por data prevista: A (16/11) · G (01/12) · B (15/12); E (15/11) e F (16/12) ficam de fora pelo período; C e D, quitadas */
  assert.deepEqual(['B4', 'B5', 'B6'].map(r => txt(s1, r)), ['Forn A', 'Forn G', 'Forn B']); assert.equal(txt(s1, 'B7'), null, 'só 3 compras');
  assert.deepEqual([4, 5, 6].map(r => num(s1, 'F' + r)), [rdb.serial('2026-11-16'), rdb.serial('2026-12-01'), rdb.serial('2026-12-15')]);
  assert.deepEqual([4, 5, 6].map(r => num(s1, 'J' + r)), [100000, 0.01, 60000], 'valor negociado = o que FALTA pagar (A inteira · G um centavo · B 60%)');
  assert.deepEqual([4, 5, 6].map(r => num(s1, 'I' + r)), [110000, 0.01, 66000], 'valor original na mesma proporção (G: 110000 − 109999,99 = 0,01)');
  assert.equal(rdb.expInfo.n, 3); assert.equal(rdb.expInfo.parc, 2); assert.equal(rdb.expInfo.quit, 2, 'C e D (quitadas) ficam de fora; E (quitada) fica fora do período e nem é contada');
});

test('BV · o total da planilha = saldo a pagar do período, ao centavo; nada do que já foi pago volta', async () => {
  const rdb = base(); let bts; await rdb.exportar(async (n, d) => { bts = d }, PER); const s1 = await sheet(bts, 1);
  assert.equal(txt(s1, 'B7'), null); assert.equal(txt(s1, 'B8'), 'TOTAL', 'uma linha em branco e depois o TOTAL');
  const J = [4, 5, 6].reduce((t, r) => t + Math.round(num(s1, 'J' + r) * 100), 0); assert.equal(num(s1, 'J8'), J / 100); assert.equal(J, 10000000 + 1 + 6000000);
  const nomes = [...s1.matchAll(/<t xml:space="preserve">(Forn [A-Z])<\/t>/g)].map(m => m[1]); assert.deepEqual(nomes, ['Forn A', 'Forn G', 'Forn B'], 'C, D, E e F não aparecem em nenhuma linha');
});

test('BV · o documento digitado vai para o "Documento nº" do Resumo e o período vira o da planilha', async () => {
  const rdb = base(); let bts; await rdb.exportar(async (n, d) => { bts = d }, PER); const s2 = await sheet(bts, 2);
  assert.equal(txt(s2, 'B3'), '004-2026'); assert.equal(num(s2, 'B5'), rdb.serial('2026-11-16')); assert.equal(txt(s2, 'E5'), '30 dias');
  assert.equal(num(s2, 'B11'), 3, 'o Resumo conta as 3 compras do período'); assert.equal(Math.round(num(s2, 'B9') * 100), 10000000 + 1 + 6000000);
});

test('BV · sem "arquivo" (Exportar planilha (modelo) da Projeção REIDI) o nome e o conteúdo são os de sempre', async () => {
  const rdb = base(); let nome = null, bts = null; await rdb.exportar(async (n, d) => { nome = n; bts = d }, { doc: 'X', ref: '2026-11-16', hor: 30, inclusivo: true, apagar: true, periodo: true });
  assert.equal(nome, 'Projecao Mensal de Compras REIDI - saldo a pagar.xlsx');
  const r2 = base(); let n2 = null, b2 = null; await r2.exportar(async (n, d) => { n2 = n; b2 = d }); assert.equal(n2, 'Projecao Mensal de Compras REIDI.xlsx');
  const s = await sheet(b2, 1); assert.equal([...s.matchAll(/<t xml:space="preserve">(Forn [A-Z])<\/t>/g)].length, 7, 'a base completa (sem apagar/periodo) segue com as 7 compras'); assert.ok(bts)
});

test('BV · período sem saldo a pagar (só quitadas) sai sem compras e conta as quitadas', async () => {
  const rdb = base(); await rdb.exportar(async () => { }, { ...PER, ref: '2026-11-20', hor: 1 });
  assert.equal(rdb.expInfo.n, 0); assert.equal(rdb.expInfo.quit, 1); assert.equal(rdb.expInfo.saldo, true);
});
