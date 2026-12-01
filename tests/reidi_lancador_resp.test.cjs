/* Pedido BU · REIDI: quem lança (Lançador) VÊ e EDITA só os lançamentos em que o RESPONSÁVEL é o nome do cadastro dele; administrador e quem só lê o relatório não mudam. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');

/* papel: 'admin' | 'lancador' (tem lanc.lancar) | 'leitor' (só reidi.ver) · nome = nome do cadastro (PF.nome) · linhas/pgs = o que o banco devolveria SEM a regra nova (o site também filtra) */
function carga({ papel = 'lancador', nome = 'Fernanda Sodré', login = 'fernanda', linhas = [], pgs = [], semNome = false } = {}) {
  const ctx = {
    window: {}, document: { hidden: true, getElementById: () => null }, localStorage: { getItem: () => null, setItem() { } }, setInterval() { }, clearInterval() { }, setTimeout() { }, clearTimeout() { },
    ROLE: papel == 'admin' ? 'admin' : papel, PERM: { tem: k => papel == 'admin' || (papel == 'lancador' && ['lanc.lancar', 'reidi.ver'].includes(k)) || (papel == 'leitor' && k == 'reidi.ver') },
    PF: { id: 'u9', nome: semNome ? '' : nome, login }, BASE: { ler: async () => null }, f: n => String(n)
  };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'js/core/reidi_dados.js'), 'utf8') + '\nwindow.RDB=RDB;', ctx);
  const rdb = ctx.window.RDB;
  const ch = () => { const c = { on() { return c }, subscribe() { return c } }; return c };
  rdb.cli = () => ({ channel: ch, from: t => { const b = { select: () => b, order: () => b, limit: () => b, then: (res, rej) => Promise.resolve({ data: t == 'reidi_compras' ? linhas : pgs, error: null }).then(res, rej) }; return b } });
  return { rdb, ctx };
}
const lin = (id, rp, o = {}) => ({ id, fornecedor: 'F' + id, item: 'I' + id, categoria: 'Previsão', pedido: 'P' + id, data_prevista: '2026-12-15', responsavel: rp, valor_original: 110000, valor_negociado: 100000, data_base: '2026-11-30', status: 'A pagar', criado_por: 'admin-1', criado_por_nome: 'Admin', criado_em: '2026-11-01T10:00:00Z', ...o });
const pg = (id, cid, v, o = {}) => ({ id, compra_id: cid, data_pagamento: '2026-12-01', valor: v, tipo: 'pagamento', obs: '', criado_em: '2026-12-01T10:00:00Z', ...o });
const LINHAS = [lin('c1', 'Fernanda Sodré'), lin('c2', 'Danilo Souza'), lin('c3', 'FERNANDA SODRE '), lin('c4', 'Ana Paula Ribeiro'), lin('c5', ''), lin('c6', '  fernanda   sodré')];
const PGS = [pg('p1', 'c1', 90000), pg('p2', 'c2', 50000), pg('p3', 'c3', 20000, { tipo: 'retencao' }), pg('p4', 'c4', 10000)];

test('BU · nome: sem maiúsculas, acentos e espaços repetidos', () => {
  const { rdb } = carga();
  assert.equal(rdb.nome('  FERNANDA   Sodré '), 'fernanda sodre'); assert.equal(rdb.nome('João Conceição'), 'joao conceicao'); assert.equal(rdb.nome(null), ''); assert.equal(rdb.nome(undefined), '')
});
test('BU · Lançador: a carga traz só as compras em que ele é o Responsável (nome com outra grafia também vale) e só os pagamentos/retenções delas', async () => {
  const { rdb } = carga({ linhas: LINHAS, pgs: PGS }); assert.equal(rdb.restrito(), true);
  await rdb._carga();
  assert.deepEqual(Array.from(rdb.L, x => x.id), ['c1', 'c3', 'c6']);
  assert.deepEqual(Array.from(rdb.PG, p => p.id), ['p1', 'p3'], 'pagamentos de outras compras não ficam na memória');
  assert.equal(rdb.L.find(x => x.id == 'c1').pago, 90000); assert.equal(rdb.L.find(x => x.id == 'c3').ret, 20000, 'a retenção da compra dele continua somando no saldo')
});
test('BU · Lançador sem nenhuma compra no nome dele: lista vazia (e não o contrário)', async () => {
  const { rdb } = carga({ nome: 'Maria Souza', linhas: LINHAS, pgs: PGS }); await rdb._carga(); assert.equal(rdb.L.length, 0); assert.equal(rdb.PG.length, 0)
});
test('BU · cadastro sem nome: vale o login (igual ao banco) · nome parecido NÃO vale (Fernanda ≠ Fernanda Sodré)', async () => {
  const a = carga({ semNome: true, login: 'fernanda.sodre', linhas: [lin('c1', 'fernanda.sodre'), lin('c2', 'Fernanda Sodré')] }); await a.rdb._carga(); assert.deepEqual(Array.from(a.rdb.L, x => x.id), ['c1']);
  const b = carga({ nome: 'Fernanda', linhas: LINHAS }); await b.rdb._carga(); assert.equal(b.rdb.L.length, 0)
});
test('BU · cadastro sem nome E sem login: nenhuma compra sem responsável vira “dele” (vazio nunca é igual a vazio)', async () => {
  const { rdb } = carga({ semNome: true, login: '', linhas: [lin('c5', ''), lin('c7', '   '), lin('c1', 'Fernanda Sodré')], pgs: [pg('p9', 'c5', 100)] }); assert.equal(rdb.doResp(''), false); assert.equal(rdb.doResp('   '), false);
  await rdb._carga(); assert.equal(rdb.L.length, 0); assert.equal(rdb.PG.length, 0)
});
test('BU · administrador e quem só lê o relatório continuam vendo todas as compras e pagamentos', async () => {
  for (const papel of ['admin', 'leitor']) {
    const { rdb } = carga({ papel, linhas: LINHAS, pgs: PGS }); assert.equal(rdb.restrito(), false, papel); await rdb._carga();
    assert.equal(rdb.L.length, 6, papel); assert.equal(rdb.PG.length, 4, papel)
  }
});
test('BU · Lançador: pode() libera Editar/Excluir em toda compra dele (mesmo lançada pelo administrador) e em nenhuma de outro responsável', async () => {
  const { rdb, ctx } = carga({ linhas: LINHAS, pgs: PGS }); await rdb._carga();
  /* o módulo da Projeção REIDI usa esta mesma conta (RDB.doResp) */
  const src = fs.readFileSync(path.join(root, 'js/modulos/reidi_lanc.js'), 'utf8');
  assert.match(src, /meu = x => !!x && RDB\.doResp\(x\.rp\)/); assert.doesNotMatch(src, /x\.cp == PF\.id/);
  assert.equal(rdb.doResp('Fernanda Sodré'), true); assert.equal(rdb.doResp('Danilo Souza'), false); assert.equal(rdb.doResp(''), false); assert.equal(rdb.doResp(undefined), false)
});
test('BU · se o SQL ainda não foi rodado, a mensagem de “sem permissão” diz qual arquivo rodar', async () => {
  const { rdb } = carga({ linhas: LINHAS });
  rdb.cli = () => ({ from: () => ({ update: () => ({ eq: () => ({ select: async () => ({ data: [], error: null }) }) }), delete: () => ({ eq: () => ({ select: async () => ({ data: [], error: null }) }) }) }) });
  rdb.para = x => x;
  await assert.rejects(() => rdb.editar('c2', { f: 'x' }), /reidi-lancador-responsavel\.sql/); await assert.rejects(() => rdb.excluir('c2'), /reidi-lancador-responsavel\.sql/)
});
