/* Pedido CB · REIDI › planilha (modelo): coluna OBSERVAÇÃO. RDB.obsTexto(x) monta o texto da célula a partir do histórico que o banco grava (x.hi):
   "Novo lançamento" · "Alteração de valor" · "Alteração de data" · "Alteração de valor e data", com o dia (de Brasília) e quem fez. Sem dado nenhum, vazio.
   Pedido DL (V97): o texto ficou RESUMIDO, como na planilha-modelo do usuário: uma linha só, com o ÚLTIMO evento e SEM o antes/depois (os testes abaixo seguem esse formato).
   RDB.de(r) leva o historico do banco para x.hi e RDB.expAviso avisa quando a coluna historico não existe no banco. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
function load() {
  const view = { innerHTML: '', classList: { contains: () => true, toggle() { } }, dataset: {} }, ctx = { window: {}, document: { querySelector: () => view, getElementById: () => null, documentElement: { classList: { contains: () => false } } }, console, Intl, Date, Math, String, Array, Object, JSON, Number, isFinite, isNaN, parseInt, parseFloat, RegExp, Promise, BigInt, Error, Set, Map, setTimeout, clearTimeout, N: s => String(s || '') };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'js/core/reidi_dados.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'js/core/reidi_xlsx.js'), 'utf8') + '\nwindow.RDB=RDB;', ctx);
  return ctx.window.RDB
}
const R = load(), T = h => R.obsTexto({ hi: h });
const NOVO = { em: '2026-10-01T15:00:00+00:00', por: 'Ana Admin', tp: 'novo' };

test('CB · sem histórico a célula fica vazia (compra antiga, sem a coluna, valor estranho)', () => {
  assert.equal(R.obsTexto({}), ''); assert.equal(R.obsTexto({ hi: [] }), ''); assert.equal(R.obsTexto({ hi: null }), ''); assert.equal(R.obsTexto({ hi: 'x' }), ''); assert.equal(R.obsTexto(null), ''); assert.equal(R.obsTexto(undefined), '')
});
test('CB · novo lançamento: dia, rótulo e quem lançou', () => {
  assert.equal(T([NOVO]), '01/10/2026 · Novo lançamento (Ana Admin)')
});
test('CB · alteração de valor (original e/ou negociado): só o rótulo, sem os valores de antes e depois (resumido, pedido DL)', () => {
  assert.equal(T([{ em: '2026-11-05T14:00:00+00:00', por: 'Lia Lançadora', tp: 'alt', vn: [100000, 95000.5] }]), '05/11/2026 · Alteração de valor (Lia Lançadora)');
  assert.equal(T([{ em: '2026-11-05T14:00:00+00:00', por: 'Lia', tp: 'alt', vo: [1050, 2000], vn: [1000, 1800.01] }]), '05/11/2026 · Alteração de valor (Lia)');
  assert.equal(T([{ em: '2026-11-05T14:00:00+00:00', por: 'Lia', tp: 'alt', vo: [1050, 2000] }]), '05/11/2026 · Alteração de valor (Lia)', 'só o valor original mudou')
});
test('CB · alteração de data: só o rótulo, sem as datas de antes e depois', () => {
  assert.equal(T([{ em: '2026-11-05T14:00:00+00:00', por: 'Lia', tp: 'alt', dt: ['2026-11-10', '2026-12-02'] }]), '05/11/2026 · Alteração de data (Lia)')
});
test('CB · valor e data na mesma edição: um evento só, rótulo "valor e data"', () => {
  assert.equal(T([{ em: '2026-11-05T14:00:00+00:00', por: 'Lia', tp: 'alt', vn: [10, 9], dt: ['2026-11-10', '2026-11-11'] }]), '05/11/2026 · Alteração de valor e data (Lia)')
});
test('CB · vários eventos: UMA linha só, com o último (o mais recente), como na planilha-modelo (pedido DL)', () => {
  const A = { em: '2026-11-05T14:00:00+00:00', por: 'Lia', tp: 'alt', dt: ['2026-11-10', '2026-11-11'] }, B = { em: '2026-11-07T14:00:00+00:00', por: 'Ana Admin', tp: 'alt', vo: [5, 6] };
  assert.equal(T([NOVO, A, B]), '07/11/2026 · Alteração de valor (Ana Admin)'); assert.ok(!T([NOVO, A, B]).includes('\n'));
  assert.equal(T([B, NOVO, A]), '07/11/2026 · Alteração de valor (Ana Admin)', 'o mais recente vale mesmo com a lista fora de ordem');
  assert.equal(T([NOVO, A]), '05/11/2026 · Alteração de data (Lia)'); assert.equal(T([NOVO]), '01/10/2026 · Novo lançamento (Ana Admin)', 'só o lançamento: continua "Novo lançamento"')
});
test('CB · empate ou evento sem data válida: vale o último da lista, e um evento sem data não esconde um com data', () => {
  const X = { em: '2026-11-05T14:00:00+00:00', por: 'Lia', tp: 'alt', vn: [1, 2] }, Y = { em: '2026-11-05T14:00:00+00:00', por: 'Ana Admin', tp: 'alt', dt: ['2026-11-10', '2026-11-11'] };
  assert.equal(T([X, Y]), '05/11/2026 · Alteração de data (Ana Admin)', 'mesmo instante: o último da lista');
  assert.equal(T([X, { tp: 'novo', por: 'Sem Data', em: 'lixo' }]), '05/11/2026 · Alteração de valor (Lia)', 'sem data válida não passa na frente de quem tem');
  assert.equal(T([{ tp: 'novo', por: 'A' }, { tp: 'novo', por: 'B', em: 'lixo' }]), 'Novo lançamento (B)', 'nenhum com data: o último')
});
test('CB · o dia é o de Brasília, não o do fuso do computador (01h30 UTC de 06/11 ainda é 05/11 em Brasília)', () => {
  assert.equal(T([{ em: '2026-11-06T01:30:00+00:00', por: 'X', tp: 'novo' }]), '05/11/2026 · Novo lançamento (X)');
  assert.equal(T([{ em: '2026-11-06T03:00:00+00:00', por: 'X', tp: 'novo' }]), '06/11/2026 · Novo lançamento (X)', '03h00 UTC = 00h00 de Brasília: já é 06/11')
});
test('CB · instante do Postgres com microssegundos e fuso é lido (…:00.123456+00:00)', () => {
  assert.equal(T([{ em: '2026-12-03T20:09:11.123456+00:00', por: 'X', tp: 'novo' }]), '03/12/2026 · Novo lançamento (X)')
});
test('CB · sem o nome de quem fez, sem parênteses; sem data válida, sem o "dia · "', () => {
  assert.equal(T([{ em: '2026-11-05T14:00:00+00:00', tp: 'novo' }]), '05/11/2026 · Novo lançamento'); assert.equal(T([{ em: '2026-11-05T14:00:00+00:00', por: '', tp: 'novo' }]), '05/11/2026 · Novo lançamento');
  assert.equal(T([{ por: 'X', tp: 'novo' }]), 'Novo lançamento (X)'); assert.equal(T([{ em: 'lixo', por: 'X', tp: 'novo' }]), 'Novo lançamento (X)')
});
test('CB · evento de tipo desconhecido ou lixo no histórico é ignorado, sem derrubar a planilha', () => {
  assert.equal(T([NOVO, { em: '2026-11-05T14:00:00+00:00', tp: 'zzz' }, null, 7, 'x', {}]), '01/10/2026 · Novo lançamento (Ana Admin)');
  assert.equal(T([{ em: '2026-11-05T14:00:00+00:00', por: 'Lia', tp: 'alt', vn: 'x', dt: [1] }]), '05/11/2026 · Alteração (Lia)', 'alteração sem antes/depois válidos: só o rótulo, sem inventar valor nem data')
});
test('CB · a célula é sempre curta, de uma linha só, por mais longo que seja o histórico (pedido DL)', () => {
  const h = []; for (let i = 0; i < 2000; i++) h.push({ em: '2026-11-05T14:00:00+00:00', por: 'Lia Lançadora', tp: 'alt', vn: [i, i + 1], dt: ['2026-11-10', '2026-11-11'] });
  const t = T(h); assert.equal(t, '05/11/2026 · Alteração de valor e data (Lia Lançadora)'); assert.ok(t.length < 80 && !/[\n\r]/.test(t))
});
test('CB · RDB.de leva o historico do banco para x.hi (e [] quando a coluna não existe ou não é lista)', () => {
  const base = { id: 'a', fornecedor: 'F', data_prevista: '2026-11-15', valor_original: 10, valor_negociado: 9 };
  assert.deepEqual(JSON.parse(JSON.stringify(R.de({ ...base, historico: [NOVO] }).hi)), [NOVO]); assert.deepEqual(Array.from(R.de(base).hi), []); assert.deepEqual(Array.from(R.de({ ...base, historico: 'x' }).hi), []); assert.deepEqual(Array.from(R.de({ ...base, historico: null }).hi), [])
});
test('CB · expAviso: avisa que a coluna OBSERVAÇÃO saiu vazia só quando o banco não tem a coluna historico', () => {
  const r = { de: '2026-11-16', ate: '2026-12-15' };
  assert.equal(R.expAviso(r, { saldo: false, n: 3, hi: true }), '', 'tudo certo: sem aviso, como sempre'); assert.equal(R.expAviso(r, { saldo: false, n: 3 }), '', 'info sem o campo hi (versões antigas): sem aviso');
  const w = R.expAviso(r, { saldo: false, n: 3, hi: false }); assert.match(w, /^✔ Planilha \(modelo\) gerada\. ⚠ A coluna OBSERVAÇÃO saiu vazia/); assert.match(w, /reidi-observacao\.sql/);
  assert.equal(R.expAviso(r, { saldo: false, n: 0, hi: false }), '✔ Planilha (modelo) gerada sem compras: não há compras no período de 16/11/2026 a 15/12/2026.', 'sem compras não há o que avisar da coluna');
  const s = R.expAviso(r, { saldo: true, n: 2, parc: 1, quit: 1, hi: false }); assert.match(s, /^✔ Planilha \(modelo\) gerada com o saldo a pagar: .*\. ⚠ A coluna OBSERVAÇÃO saiu vazia/, 'o aviso do saldo a pagar continua e o da coluna vem depois')
});
