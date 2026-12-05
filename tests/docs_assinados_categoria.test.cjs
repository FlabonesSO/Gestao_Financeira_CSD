/* Doc Assinados: a 4ª categoria "Controle N.D. e Aportes" (js/core/docs_assinados_dados.js · DOCA).
   Categorias na ordem das abas, validação antes de enviar, mensagem do banco em português, anexo gravado com a categoria certa e contagem por aba.
   O Supabase e o RDOC (regras de arquivo do REIDI) são simulados em memória. Dados 100% fictícios. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'js/core/docs_assinados_dados.js'), 'utf8');

function carga() {
  const log = { ins: [], up: [] }, db = { linhas: [] };
  const cli = {
    from: () => { let op = 'sel', val = null; const b = { select() { return b }, order() { return b }, single() { return b }, insert(x) { op = 'ins'; val = x; return b },
      then(res, rej) { let out; if (op == 'ins') { log.ins.push(val); const r = { id: 'id-' + (db.linhas.length + 1), criado_por_nome: 'Ana Admin', criado_em: '2026-12-04T10:00:00Z', ...val }; db.linhas.push(r); out = { data: r, error: null } } else out = { data: db.linhas.map(r => ({ ...r })), error: null }; return Promise.resolve(out).then(res, rej) } }; return b },
    storage: { from: bk => ({ upload: async (p, f, o) => { log.up.push([bk, p, o.contentType]); return { error: null } }, remove: async () => ({ data: [], error: null }) }) }
  };
  const RDOC = { cli: () => cli, via: f => f(), faltaTabela: () => false, msg: e => 'RDOC:' + ((e && e.message) || e), validar: () => '', ext: n => String(n).split('.').pop().toLowerCase(), uid: () => 'a'.repeat(32), EXT: { pdf: 'application/pdf' }, nome: n => n, carregar: async () => [] };
  const ctx = { RDOC, saveAs: async () => { }, console }; vm.createContext(ctx);
  return { DOCA: vm.runInContext(src + '\n;DOCA', ctx), log, db }
}

test('as quatro categorias, na ordem das abas, com a nova no fim', () => {
  const { DOCA } = carga();
  assert.deepEqual([...DOCA.CATS.map(c => c.id)], ['reidi', 'fundo_reserva', 'fluxo_caixa', 'controle_aportes']);
  assert.deepEqual([...DOCA.CATS.map(c => c.nome)], ['REIDI', 'Fundo de Reserva', 'Programação Financeira Quadrimestral', 'Controle N.D. e Aportes']);
  assert.equal(DOCA.rotCat('controle_aportes'), 'Controle N.D. e Aportes'); assert.equal(DOCA.rotCat('xyz'), '');
});

test('validar: aceita Controle N.D. e Aportes e recusa categoria desconhecida citando as quatro', () => {
  const { DOCA } = carga(), f = { name: 'guia.pdf', size: 10 };
  assert.equal(DOCA.validar(f, 'controle_aportes', 'Guia AP-001 · Belov'), '');
  const e = DOCA.validar(f, 'xyz', ''); assert.match(e, /REIDI, Fundo de Reserva, Programação Financeira Quadrimestral ou Controle N.D. e Aportes/); assert.equal(DOCA.validar(f, '', ''), e);
});

test('a regra do banco (check de categoria) vira texto em português com as quatro categorias', () => {
  const { DOCA } = carga();
  assert.match(DOCA.msg({ message: 'new row for relation "docs_assinados" violates check constraint "docs_assinados_categoria_check"' }), /Controle N.D. e Aportes/);
});

test('anexar em Controle N.D. e Aportes grava categoria "controle_aportes"; a contagem por aba inclui a nova', async () => {
  const { DOCA, log } = carga();
  const d = await DOCA.anexar({ name: 'guia-ap-001.pdf', size: 1234 }, 'controle_aportes', '  Guia AP-001  ');
  assert.equal(log.ins.length, 1); assert.equal(log.ins[0].categoria, 'controle_aportes'); assert.equal(log.ins[0].referencia, 'Guia AP-001', 'referência sem espaços nas pontas');
  assert.equal(log.up[0][0], 'docs-assinados'); assert.equal(d.cat, 'controle_aportes');
  await DOCA.anexar({ name: 'termo.pdf', size: 99 }, 'reidi', ''); await DOCA.carregar();
  assert.deepEqual({ ...DOCA.conta() }, { todos: 2, reidi: 1, fundo_reserva: 0, fluxo_caixa: 0, controle_aportes: 1 });
});
