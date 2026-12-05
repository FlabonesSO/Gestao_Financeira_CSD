/* Pedido BS · RETENÇÃO DE IMPOSTOS no REIDI: a parte da NF que o consórcio não pagou ao fornecedor porque reteve os impostos fecha o saldo da compra.
   Camada de dados (RDB) e telas (REIDI Realizado) com os dois tipos de lançamento: 'pagamento' e 'retencao'. Contas em centavos, sempre exatas. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
function load() {
  const view = { innerHTML: '', classList: { contains: () => true, toggle() { } }, dataset: {} }, els = {}, ctx = { window: {}, document: { querySelector: () => view, documentElement: { classList: { contains: () => false } }, getElementById: id => els[id] || null, addEventListener() { } }, localStorage: { getItem() { return null }, setItem() { } }, PERM: { tem: () => true }, ROLE: 'viewer', f: n => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), p: n => String(n * 100) + '%', br: s => s, N: s => String(s || '').toLowerCase(), CRT: { kpi: o => `<div>${o.t}: ${o.v}</div>` }, Chart: function () { this.destroy = () => { } }, BASE: { fdh: s => s }, mo: s => { els.mdb = { innerHTML: s, style: {} } }, closeMd() { }, setTimeout() { } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'js/core/reidi_dados.js'), 'utf8') + '\nwindow.RDB=RDB;', ctx);
  return { ctx, rdb: ctx.window.RDB, els, view }
}
const NF = () => [{ id: 'a', f: 'Fornecedor Alfa', i: 'Cabo', dt: '2026-11-15', vo: 110000, vn: 100000, ce: '2026-11-01' }];
const pg = (id, d, v, tipo) => ({ id, compra_id: 'a', data_pagamento: d, valor: v, ...(tipo === undefined ? {} : { tipo }) });

test('BS · retenção conta como quitação: 90.000 pagos + 10.000 retidos fecham a NF de 100.000 (status Pago, saldo 0)', () => {
  const { rdb } = load(); rdb.PGok = true; rdb.TPok = true;
  const [x] = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-10', 10000, 'retencao')]);
  assert.equal(x.pago, 100000); assert.equal(x.ret, 10000); assert.equal(x.sd, 0); assert.equal(x.st, 'Pago'); assert.equal(x.pf, 1);
  assert.deepEqual(Array.from(x.pgs, p => p.t), ['pagamento', 'retencao'])
});
test('BS · sem a retenção a compra segue Parcial com o saldo dos impostos; retenção parcial deixa saldo e status Parcial', () => {
  const { rdb } = load(); rdb.PGok = true; rdb.TPok = true;
  let [x] = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento')]); assert.equal(x.ret, 0); assert.equal(x.sd, 10000); assert.equal(x.st, 'Parcial');
  [x] = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-10', 4000.5, 'retencao')]); assert.equal(x.ret, 4000.5); assert.equal(x.sd, 5999.5); assert.equal(x.st, 'Parcial');
  [x] = rdb.anexar(NF(), [pg('p2', '2026-11-10', 100000, 'retencao')]); assert.equal(x.sd, 0); assert.equal(x.st, 'Pago', 'só retenção também quita')
});
test('BS · centavos exatos: 33,33 + 33,33 + 33,34 (a última retida) fecham 100,00 sem resíduo de ponto flutuante', () => {
  const { rdb } = load(); rdb.PGok = true; rdb.TPok = true;
  const [x] = rdb.anexar([{ id: 'a', f: 'F', i: '', dt: '2026-11-15', vo: 110, vn: 100 }], [pg('p1', '2026-11-01', 33.33, 'pagamento'), pg('p2', '2026-11-02', 33.33, 'pagamento'), pg('p3', '2026-11-03', 33.34, 'retencao')]);
  assert.equal(x.pago, 100); assert.equal(x.ret, 33.34); assert.equal(x.sd, 0); assert.equal(x.st, 'Pago')
});
test('BS · o tipo vem do banco: "retencao" é retenção; ausente, nulo ou desconhecido é pagamento (banco antigo = tudo pagamento)', () => {
  const { rdb } = load();
  const t = r => rdb.dePag({ id: 'x', compra_id: 'a', data_pagamento: '2026-11-01', valor: 1, ...r }).t;
  assert.equal(t({ tipo: 'retencao' }), 'retencao'); assert.equal(t({ tipo: 'pagamento' }), 'pagamento'); assert.equal(t({ tipo: null }), 'pagamento'); assert.equal(t({}), 'pagamento'); assert.equal(t({ tipo: 'outro' }), 'pagamento');
  assert.equal(rdb.ehRet({ t: 'retencao' }), true); assert.equal(rdb.ehRet({ t: 'pagamento' }), false); assert.equal(rdb.ehRet(null), false)
});
test('BS · valida: o limite é o SALDO da compra somando pagamentos e retenções; editar desconta o próprio lançamento', () => {
  const { rdb } = load(); rdb.PGok = true; rdb.TPok = true; rdb.hoje = () => '2026-11-30';
  rdb.L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento')]);
  assert.equal(rdb.valida({ d: '2026-11-10', v: 10000, t: 'retencao', obs: '' }, 'a'), '', 'retenção de 10.000 fecha o saldo');
  assert.match(rdb.valida({ d: '2026-11-10', v: 10000.01, t: 'retencao', obs: '' }, 'a'), /O valor retido .* passa do saldo da compra .*quitado \(pago \+ retido\)/, 'um centavo acima do saldo é recusado');
  assert.match(rdb.valida({ d: '2026-11-10', v: 10000.01, t: 'pagamento', obs: '' }, 'a'), /O valor pago .* passa do saldo da compra .*já pago /);
  rdb.L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-10', 10000, 'retencao')]);
  assert.match(rdb.valida({ d: '2026-11-11', v: 0.01, t: 'pagamento', obs: '' }, 'a'), /passa do saldo/, 'compra quitada não aceita mais nada');
  assert.equal(rdb.valida({ d: '2026-11-10', v: 10000, t: 'retencao', obs: '' }, 'a', 'p2'), '', 'editar a retenção: ela mesma não conta como já quitado');
  assert.equal(rdb.valida({ d: '2026-11-10', v: 10000, t: 'pagamento', obs: '' }, 'a', 'p2'), '', 'trocar o tipo da retenção para pagamento mantém o mesmo valor');
  assert.match(rdb.valida({ d: '2026-11-10', v: 10000.01, t: 'retencao', obs: '' }, 'a', 'p2'), /passa do saldo/)
});
test('BS · valida: textos próprios da retenção (valor retido, data da retenção) e os do pagamento seguem iguais', () => {
  const { rdb } = load(); rdb.PGok = true; rdb.TPok = true; rdb.hoje = () => '2026-11-30'; rdb.L = rdb.anexar(NF(), []);
  assert.equal(rdb.valida({ d: '2026-12-01', v: 1, t: 'retencao' }, 'a'), 'A data da retenção não pode ser futura.');
  assert.equal(rdb.valida({ d: '2026-12-01', v: 1, t: 'pagamento' }, 'a'), 'A data do pagamento não pode ser futura.');
  assert.equal(rdb.valida({ d: '', v: 1, t: 'retencao' }, 'a'), 'Informe a data da retenção.');
  assert.equal(rdb.valida({ d: '2026-11-01', v: 0, t: 'retencao' }, 'a'), 'Informe o valor retido (maior que zero).');
  assert.equal(rdb.valida({ d: '2026-11-01', v: 0, t: 'pagamento' }, 'a'), 'Informe o valor pago (maior que zero).');
  assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'retencao', obs: 'x'.repeat(301) }, 'a'), 'A observação passa de 300 caracteres.')
});
test('BS · sem a coluna tipo no banco (SQL não rodado): a retenção é recusada com o aviso do SQL e nada novo é enviado', () => {
  const { rdb } = load(); rdb.PGok = true; rdb.TPok = false; rdb.hoje = () => '2026-11-30'; rdb.L = rdb.anexar(NF(), []);
  assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'retencao' }, 'a'), rdb.MSG_RET); assert.match(rdb.MSG_RET, /supabase\/reidi-retencao\.sql/);
  assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'pagamento' }, 'a'), '');
  assert.deepEqual(Object.keys(rdb.campos({ d: '2026-11-01', v: 1, t: 'pagamento', obs: '' })), ['data_pagamento', 'valor', 'obs'], 'sem tipo no corpo da gravação');
  rdb.TPok = true;
  assert.equal(rdb.campos({ d: '2026-11-01', v: 1, t: 'retencao', obs: ' ok ' }).tipo, 'retencao'); assert.equal(rdb.campos({ d: '2026-11-01', v: 1, obs: '' }).tipo, 'pagamento'); assert.equal(rdb.campos({ d: '2026-11-01', v: 1, t: 'retencao', obs: ' ok ' }).obs, 'OK') /* V65 (pedido CF): observação em MAIÚSCULAS */
});
test('BS · mensagens do banco: coluna tipo ausente → aviso do reidi-retencao.sql; tabela ausente continua com o aviso do reidi-pagamentos.sql', () => {
  const { rdb } = load();
  assert.equal(rdb.msg({ code: 'PGRST204', message: "Could not find the 'tipo' column of 'reidi_pagamentos' in the schema cache" }), rdb.MSG_RET);
  assert.equal(rdb.msg({ code: '42703', message: 'column "tipo" of relation "reidi_pagamentos" does not exist' }), rdb.MSG_RET);
  assert.match(rdb.msg({ code: 'PGRST205', message: "Could not find the table 'public.reidi_pagamentos' in the schema cache" }), /reidi-pagamentos\.sql/);
  assert.match(rdb.msg({ code: '23514', message: 'O valor retido (R$ 1,00) passa do saldo da compra (R$ 0,50).' }), /^O valor retido/)
});
test('BS · realizados: a retenção entra na economia REIDI por rateio e a soma da compra quitada fecha no centavo (valor original e economia)', () => {
  const { rdb } = load(); rdb.PGok = true; rdb.TPok = true;
  const L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 33333.33, 'pagamento'), pg('p2', '2026-11-04', 56666.67, 'pagamento'), pg('p3', '2026-11-10', 10000, 'retencao')]);
  const R = rdb.realizados(L), s = k => R.reduce((t, y) => t + rdb.c(y[k]), 0);
  assert.equal(R.length, 3); assert.deepEqual(Array.from(R, y => y.t), ['pagamento', 'pagamento', 'retencao']);
  assert.equal(R.reduce((t, y) => t + rdb.c(y.v), 0), rdb.c(100000), 'pagamentos + retenção = negociado');
  assert.equal(s('vo'), rdb.c(110000)); assert.equal(s('ec'), rdb.c(10000)); assert.equal(R[2].vo, 11000, 'a retenção de 10% do negociado leva 10% do valor original'); assert.equal(R[2].ec, 1000)
});
test('BS · compra quitada com retenção sai do que falta pagar (Resumo Executivo e planilha modelo); só com pagamento parcial continua com o saldo', () => {
  const { rdb } = load(); rdb.PGok = true; rdb.TPok = true;
  let L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-10', 10000, 'retencao')]);
  assert.deepEqual(Object.values(rdb.restante(L[0])), [0, 0, 0, 0]); const s = rdb.saldoLista(L); assert.equal(s.rows.length, 0); assert.equal(s.quit, 1);
  L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento')]); const s2 = rdb.saldoLista(L); assert.equal(s2.rows.length, 1); assert.equal(s2.parc, 1); assert.equal(s2.rows[0].vn, 10000); assert.equal(s2.rows[0].vo, 11000)
});
test('BS · modo antigo (sem a tabela de pagamentos): a compra "Pago" vale um pagamento integral e nunca uma retenção', () => {
  const { rdb } = load(); rdb.PGok = false; rdb.TPok = false;
  const [x] = rdb.anexar([{ id: 'a', f: 'F', i: '', dt: '2026-11-15', vo: 110000, vn: 100000, st: 'Pago' }], []);
  assert.equal(x.pgs.length, 1); assert.equal(x.pgs[0].t, 'pagamento'); assert.equal(x.ret, 0); assert.equal(x.pago, 100000); assert.equal(x.st, 'Pago')
});
test('BS · SQL: reidi-retencao.sql e reidi-pagamentos.sql trazem a mesma coluna, restrição e funções', () => {
  const a = fs.readFileSync(path.join(root, 'supabase/reidi-retencao.sql'), 'utf8'), b = fs.readFileSync(path.join(root, 'supabase/reidi-pagamentos.sql'), 'utf8');
  const fn = (s, n) => { const i = s.indexOf('create or replace function public.' + n); assert.ok(i >= 0, n); const j = s.indexOf('$$;', s.indexOf('$$', i + 40)); return s.slice(i, j + 3) };
  for (const n of ['reidi_pagamentos_antes', 'reidi_pagamentos_depois']) assert.equal(fn(a, n), fn(b, n), n + ' idêntica nos dois arquivos');
  for (const s of [a, b]) { assert.match(s, /add column if not exists tipo text not null default 'pagamento'/i); assert.match(s, /check \(tipo in \('pagamento', ?'retencao'\)\)/i); assert.match(s, /reidi_pagamentos_tipo_check/) }
});

/* ---------- telas: REIDI Realizado ---------- */
function tela(pgs) {
  const { ctx, rdb, els, view } = load();
  vm.runInContext(fs.readFileSync(path.join(root, 'js/modulos/reidi.js'), 'utf8'), ctx);
  rdb.PGok = true; rdb.TPok = true; rdb.ok = true; rdb.C = { ref: '2026-11-01', hor: 30 };
  rdb.L = rdb.anexar(NF(), pgs); ctx.window.reidi.montar(); return { r: ctx.window.reidi, rdb, els, view }
}
test('BT · REIDI Realizado: a retenção NÃO vira linha; a economia soma na linha do pagamento e o valor pago fica só com o que foi pago', () => {
  const { r, els } = tela([pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-10', 10000, 'retencao')]); els['reidi-rt'] = {}; els['reidi-rk'] = {}; r.t('real');
  const h = els['reidi-rt'].innerHTML, linhas = h.split('data-tab="rcompra"')[1].split('<tbody>')[1].split('</tbody>')[0].split('<tr ').slice(1);
  assert.equal(linhas.length, 1, 'uma linha só (a do pagamento)'); assert.equal(h.includes('data-ret'), false, 'sem selo de retenção');
  assert.match(linhas[0], /data-c="pago">90\.000,00</, 'valor pago = só o pago ao fornecedor'); assert.match(h, /data-t="pago">90\.000,00</, 'total pago sem a retenção');
  assert.match(linhas[0], /10\.000,00<\/td><td class="px-3 py-1\.5">/, 'economia da linha = economia do pagamento (9.000) + a da retenção (1.000)');
  assert.equal(els['reidi-rk'].innerHTML.includes('Economia REIDI: 10.000,00'), true, 'cartão de economia soma tudo'); assert.equal(els['reidi-rk'].innerHTML.includes('Valor pago: 90.000,00'), true);
  assert.equal(els['reidi-rk'].innerHTML.includes('processos'), false, 'cartão Nº de processos Compras não existe mais')
});
test('BT · fusão: valor original e economia da retenção somam no pagamento; o total da compra fecha no centavo; sem retenção nada muda', () => {
  const { rdb } = load(); rdb.PGok = true; rdb.TPok = true;
  const L = rdb.anexar(NF().map(x => ({ ...x, pc: 0.0365 })), [pg('p1', '2026-11-03', 33333.33, 'pagamento'), pg('p2', '2026-11-04', 56666.67, 'pagamento'), pg('p3', '2026-11-04', 10000, 'retencao')]);
  const F = rdb.realizadosFundidos(L), s = k => F.reduce((t, y) => t + rdb.c(y[k]), 0);
  assert.equal(F.length, 2); assert.ok(F.every(y => !rdb.ehRet(y))); const t0 = k => rdb.realizados(L).reduce((t, y) => t + rdb.c(y[k]), 0); assert.equal(s('et'), t0('et'), 'economia teórica também fecha'); assert.ok(t0('et') > 0);
  assert.equal(s('vo'), rdb.c(110000)); assert.equal(s('ec'), rdb.c(10000)); assert.equal(s('v'), rdb.c(90000), 'valor pago sem a retenção');
  assert.deepEqual(Array.from(F, y => y.id), ['p1', 'p2'], 'p3 (retenção) não é linha'); assert.equal(F[1].vo > 56666.67, true, 'a retenção de 4/11 foi para o pagamento de 4/11');
  F.forEach(y => ['vo', 'ec', 'et', 'v'].forEach(k => assert.equal(y[k], rdb.r2(rdb.c(y[k])), k + ' fica exato em centavos (sem resíduo de ponto flutuante)')));
  const L2 = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'pagamento')]);
  assert.deepEqual(JSON.parse(JSON.stringify(rdb.realizadosFundidos(L2))), JSON.parse(JSON.stringify(rdb.realizados(L2))), 'sem retenção = igual ao realizados')
});
test('BT · fusão: a soma é feita em centavos (0,01 + 0,05 dá exatamente 0,06, sem resíduo de ponto flutuante)', () => {
  const { rdb } = load(); rdb.PGok = true; rdb.TPok = true;
  const L = rdb.anexar([{ id: 'a', f: 'Fornecedor Alfa', i: 'Cabo', dt: '2026-11-15', vo: 1.1, vn: 1, ce: '2026-11-01' }], [pg('p1', '2026-11-03', 0.1, 'pagamento'), pg('p2', '2026-11-04', 0.5, 'retencao')]);
  const F = rdb.realizadosFundidos(L); assert.equal(F.length, 1); assert.equal(F[0].ec, 0.06); assert.equal(F[0].vo, 0.66); assert.equal(F[0].v, 0.1)
});
test('BT · fusão: a retenção só soma em pagamento da PRÓPRIA compra (outra compra com pagamento mais próximo não a recebe)', () => {
  const { rdb } = load(); rdb.PGok = true; rdb.TPok = true;
  const dois = [{ id: 'a', f: 'Fornecedor Alfa', i: 'Cabo', dt: '2026-11-15', vo: 110000, vn: 100000, ce: '2026-11-01' }, { id: 'b', f: 'Fornecedor Beta', i: 'Painel', dt: '2026-11-15', vo: 55000, vn: 50000, ce: '2026-11-01' }];
  const P = [{ id: 'a1', compra_id: 'a', data_pagamento: '2026-11-01', valor: 90000, tipo: 'pagamento' }, { id: 'ar', compra_id: 'a', data_pagamento: '2026-11-20', valor: 10000, tipo: 'retencao' }, { id: 'b1', compra_id: 'b', data_pagamento: '2026-11-19', valor: 50000, tipo: 'pagamento' }];
  const F = rdb.realizadosFundidos(rdb.anexar(dois, P)), por = id => F.find(y => y.id == id);
  assert.equal(F.length, 2); assert.equal(por('a1').vo, 110000, 'a retenção de A soma no pagamento de A (01/11), não no de B (19/11)'); assert.equal(por('a1').ec, 10000);
  assert.equal(por('b1').vo, 55000); assert.equal(por('b1').ec, 5000, 'B fica como estava')
});
test('BT · fusão: a retenção vai para o pagamento de data MAIS PRÓXIMA (empate: o mais recente); só retenção continua linha com valor pago 0,00', () => {
  const { rdb } = load(); rdb.PGok = true; rdb.TPok = true;
  const alvo = (dRet, ...dPag) => { const L = rdb.anexar(NF(), [...dPag.map((d, i) => pg('p' + i, d, 40000, 'pagamento')), pg('r', dRet, 20000, 'retencao')]); const F = rdb.realizadosFundidos(L); return [Array.from(F).sort((x, y) => y.vo - x.vo)[0].d] /* a linha que recebeu os 22.000 da retenção é a de maior valor original */ };
  assert.deepEqual(alvo('2026-11-18', '2026-11-01', '2026-11-20'), ['2026-11-20'], 'mais próxima: 20/11 (2 dias) e não 01/11 (17 dias)');
  assert.deepEqual(alvo('2026-11-10', '2026-11-01', '2026-11-20'), ['2026-11-01'], '9 dias × 10 dias: 01/11');
  assert.deepEqual(alvo('2026-11-05', '2026-11-01', '2026-11-09'), ['2026-11-09'], 'empate (4 e 4 dias): o mais recente');
  assert.deepEqual(alvo('2026-12-05', '2026-11-01', '2026-11-20'), ['2026-11-20'], 'retenção depois de todos os pagamentos: o último');
  const L = rdb.anexar(NF(), [pg('r', '2026-11-10', 100000, 'retencao')]), F = rdb.realizadosFundidos(L);
  assert.equal(F.length, 1); assert.equal(F[0].t, 'retencao'); assert.equal(F[0].v, 0, 'valor pago 0,00'); assert.equal(F[0].vo, 110000); assert.equal(F[0].ec, 10000, 'a economia da retenção não se perde')
});
test('BT · REIDI Realizado: a retenção entra no MÊS do pagamento (não no mês em que foi lançada)', () => {
  const { r, els } = tela([pg('p1', '2026-10-28', 90000, 'pagamento'), pg('p2', '2026-11-10', 10000, 'retencao')]); els['reidi-rt'] = {}; els['reidi-rk'] = {}; r.t('real');
  r.rf('m', '2026-10'); assert.equal(els['reidi-rk'].innerHTML.includes('Economia REIDI: 10.000,00'), true, 'outubro leva a economia toda'); assert.match(els['reidi-rt'].innerHTML, /data-t="pago">90\.000,00</);
  r.rf('m', '2026-11'); assert.match(els['reidi-rt'].innerHTML, /Nenhum pagamento com esse filtro|Nenhuma compra com pagamento encontrada/, 'novembro não tem linha (a retenção não é linha)')
});
test('BT · REIDI Realizado: compra só com retenção aparece como linha com valor pago 0,00 e o selo (a economia não some)', () => {
  const { r, els } = tela([pg('p2', '2026-11-10', 100000, 'retencao')]); els['reidi-rt'] = {}; els['reidi-rk'] = {}; r.t('real');
  const h = els['reidi-rt'].innerHTML, linhas = h.split('data-tab="rcompra"')[1].split('<tbody>')[1].split('</tbody>')[0].split('<tr ').slice(1);
  assert.equal(linhas.length, 1); assert.ok(linhas[0].includes('data-ret')); assert.match(linhas[0], /data-c="pago">0,00</); assert.equal(els['reidi-rk'].innerHTML.includes('Economia REIDI: 10.000,00'), true); assert.equal(els['reidi-rk'].innerHTML.includes('Valor pago: 0,00'), true)
});
test('BS · REIDI Realizado sem retenção: nenhum selo e a tela é a de sempre', () => {
  const { r, els } = tela([pg('p1', '2026-11-03', 90000, 'pagamento')]); els['reidi-rt'] = {}; els['reidi-rk'] = {}; r.t('real');
  assert.equal(els['reidi-rt'].innerHTML.includes('data-ret'), false); assert.equal(els['reidi-rt'].innerHTML.includes('retenção'), false)
});
