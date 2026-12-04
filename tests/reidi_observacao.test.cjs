/* Pedido CB · REIDI › planilha (modelo): coluna OBSERVAÇÃO. RDB.obsTexto(x) monta o texto da célula a partir do histórico que o banco grava (x.hi):
   "Novo lançamento" · "Alteração de valor" · "Alteração de data" · "Alteração de valor e data", com o dia (de Brasília), quem fez e o antes/depois. Sem dado nenhum, vazio.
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
test('CB · alteração de valor (original e/ou negociado): antes e depois com R$ e vírgula', () => {
  assert.equal(T([{ em: '2026-11-05T14:00:00+00:00', por: 'Lia Lançadora', tp: 'alt', vn: [100000, 95000.5] }]), '05/11/2026 · Alteração de valor (Lia Lançadora): Valor após negociação de R$ 100.000,00 para R$ 95.000,50');
  assert.equal(T([{ em: '2026-11-05T14:00:00+00:00', por: 'Lia', tp: 'alt', vo: [1050, 2000], vn: [1000, 1800.01] }]), '05/11/2026 · Alteração de valor (Lia): Valor original de R$ 1.050,00 para R$ 2.000,00; Valor após negociação de R$ 1.000,00 para R$ 1.800,01')
});
test('CB · alteração de data: de/para em dd/mm/aaaa', () => {
  assert.equal(T([{ em: '2026-11-05T14:00:00+00:00', por: 'Lia', tp: 'alt', dt: ['2026-11-10', '2026-12-02'] }]), '05/11/2026 · Alteração de data (Lia): Data prevista de pagamento de 10/11/2026 para 02/12/2026')
});
test('CB · valor e data na mesma edição: um evento só, rótulo "valor e data"', () => {
  assert.equal(T([{ em: '2026-11-05T14:00:00+00:00', por: 'Lia', tp: 'alt', vn: [10, 9], dt: ['2026-11-10', '2026-11-11'] }]), '05/11/2026 · Alteração de valor e data (Lia): Valor após negociação de R$ 10,00 para R$ 9,00; Data prevista de pagamento de 10/11/2026 para 11/11/2026')
});
test('CB · vários eventos: uma linha por evento, na ordem gravada (do mais antigo para o mais novo)', () => {
  const t = T([NOVO, { em: '2026-11-05T14:00:00+00:00', por: 'Lia', tp: 'alt', dt: ['2026-11-10', '2026-11-11'] }, { em: '2026-11-07T14:00:00+00:00', por: 'Ana Admin', tp: 'alt', vo: [5, 6] }]).split('\n');
  assert.equal(t.length, 3); assert.match(t[0], /^01\/10\/2026 · Novo lançamento/); assert.match(t[1], /^05\/11\/2026 · Alteração de data/); assert.match(t[2], /^07\/11\/2026 · Alteração de valor \(Ana Admin\): Valor original de R\$ 5,00 para R\$ 6,00$/)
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
test('CB · limite do Excel: a célula nunca passa de 32 000 caracteres', () => {
  const h = []; for (let i = 0; i < 2000; i++) h.push({ em: '2026-11-05T14:00:00+00:00', por: 'Lia Lançadora', tp: 'alt', vn: [i, i + 1], dt: ['2026-11-10', '2026-11-11'] });
  assert.ok(T(h).length <= 32000 && T(h).length > 31000)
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
