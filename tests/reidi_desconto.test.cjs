const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
function load() {
  const view = { innerHTML: '', classList: { contains: () => true, toggle() { } }, dataset: {} }, els = {}, ctx = { window: {}, document: { querySelector: () => view, documentElement: { classList: { contains: () => false } }, getElementById: id => els[id] || null, addEventListener() { } }, localStorage: { getItem() { return null }, setItem() { } }, PERM: { tem: () => true }, ROLE: 'viewer', f: n => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), p: n => String(n * 100) + '%', br: s => s, N: s => String(s || '').toLowerCase(), CRT: { kpi: o => `<div>${o.t}: ${o.v}</div>` }, Chart: function () { this.destroy = () => { } }, BASE: { fdh: s => s }, mo: s => { els.mdb = { innerHTML: s, style: {} } }, closeMd() { }, setTimeout() { } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'js/core/reidi_dados.js'), 'utf8') + '\nwindow.RDB=RDB;', ctx);
  return { ctx, rdb: ctx.window.RDB, els, view }
}
const NF = () => [{ id: 'a', f: 'Fornecedor Alfa', i: 'Cabo', dt: '2026-11-15', vo: 110000, vn: 100000, ce: '2026-11-01' }];
const pg = (id, d, v, tipo) => ({ id, compra_id: 'a', data_pagamento: d, valor: v, ...(tipo === undefined ? {} : { tipo }) });

/* Pedido CC · DESCONTO no REIDI: terceiro tipo de lançamento ('desconto'), ao lado de 'pagamento' e 'retencao'. A parte da NF abatida por desconto do fornecedor QUITA o saldo (como a retenção), mas não é pagamento ao fornecedor.
   Camada de dados (RDB), REIDI Realizado e os arquivos SQL. Contas em centavos, sempre exatas. */
const D = (rdb, sql = true) => { rdb.PGok = true; rdb.TPok = true; rdb.DSok = sql; rdb.hoje = () => '2026-11-30'; return rdb };

test('CC · desconto conta como quitação: 90.000 pagos + 10.000 de desconto fecham a NF de 100.000 (status Pago, saldo 0) e o desconto não é retenção', () => {
  const { rdb } = load(); D(rdb);
  const [x] = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-10', 10000, 'desconto')]);
  assert.equal(x.pago, 100000); assert.equal(x.dsc, 10000); assert.equal(x.ret, 0); assert.equal(x.sd, 0); assert.equal(x.st, 'Pago'); assert.equal(x.pf, 1);
  assert.deepEqual(Array.from(x.pgs, p => p.t), ['pagamento', 'desconto'])
});
test('CC · pagamento + retenção + desconto somam no saldo, cada um no seu total; parcial deixa Parcial; só desconto também quita', () => {
  const { rdb } = load(); D(rdb);
  let [x] = rdb.anexar(NF(), [pg('p1', '2026-11-03', 60000, 'pagamento'), pg('p2', '2026-11-04', 15000, 'retencao'), pg('p3', '2026-11-05', 20000, 'desconto')]);
  assert.equal(x.pago, 95000); assert.equal(x.ret, 15000); assert.equal(x.dsc, 20000); assert.equal(x.sd, 5000); assert.equal(x.st, 'Parcial');
  [x] = rdb.anexar(NF(), [pg('p1', '2026-11-03', 60000, 'pagamento'), pg('p2', '2026-11-04', 15000, 'retencao'), pg('p3', '2026-11-05', 25000, 'desconto')]); assert.equal(x.sd, 0); assert.equal(x.st, 'Pago');
  [x] = rdb.anexar(NF(), [pg('p3', '2026-11-05', 100000, 'desconto')]); assert.equal(x.sd, 0); assert.equal(x.st, 'Pago', 'só desconto também quita'); assert.equal(x.dsc, 100000);
  [x] = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento')]); assert.equal(x.dsc, 0, 'sem desconto o campo é 0'); assert.equal(x.sd, 10000)
});
test('CC · centavos exatos: 33,33 + 33,33 + 33,34 (a última de desconto) fecham 100,00 sem resíduo de ponto flutuante', () => {
  const { rdb } = load(); D(rdb);
  const [x] = rdb.anexar([{ id: 'a', f: 'F', i: '', dt: '2026-11-15', vo: 110, vn: 100 }], [pg('p1', '2026-11-01', 33.33, 'pagamento'), pg('p2', '2026-11-02', 33.33, 'pagamento'), pg('p3', '2026-11-03', 33.34, 'desconto')]);
  assert.equal(x.pago, 100); assert.equal(x.dsc, 33.34); assert.equal(x.sd, 0); assert.equal(x.st, 'Pago')
});
test('CC · o tipo vem do banco: "desconto" é desconto; ausente, nulo ou desconhecido continua pagamento; ehDesc/semPag/temSP', () => {
  const { rdb } = load();
  const t = r => rdb.dePag({ id: 'x', compra_id: 'a', data_pagamento: '2026-11-01', valor: 1, ...r }).t;
  assert.equal(t({ tipo: 'desconto' }), 'desconto'); assert.equal(t({ tipo: 'retencao' }), 'retencao'); assert.equal(t({ tipo: 'pagamento' }), 'pagamento'); assert.equal(t({ tipo: null }), 'pagamento'); assert.equal(t({}), 'pagamento'); assert.equal(t({ tipo: 'Desconto' }), 'pagamento', 'só o texto exato do banco vale');
  assert.equal(rdb.ehDesc({ t: 'desconto' }), true); assert.equal(rdb.ehDesc({ t: 'retencao' }), false); assert.equal(rdb.ehDesc({ t: 'pagamento' }), false); assert.equal(rdb.ehDesc(null), false); assert.equal(rdb.ehRet({ t: 'desconto' }), false, 'desconto não é retenção');
  assert.equal(rdb.semPag({ t: 'desconto' }), true); assert.equal(rdb.semPag({ t: 'retencao' }), true); assert.equal(rdb.semPag({ t: 'pagamento' }), false); assert.equal(rdb.semPag(null), false);
  assert.equal(rdb.temSP({ ret: 0, dsc: 5 }), true); assert.equal(rdb.temSP({ ret: 5, dsc: 0 }), true); assert.equal(rdb.temSP({ ret: 0, dsc: 0 }), false); assert.equal(rdb.temSP({}), false); assert.equal(rdb.temSP(null), false)
});
test('CC · valida: o limite é o SALDO (pagamento + retenção + desconto); editar desconta o próprio lançamento; um centavo acima é recusado', () => {
  const { rdb } = load(); D(rdb);
  rdb.L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 80000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'retencao')]);
  assert.equal(rdb.valida({ d: '2026-11-10', v: 10000, t: 'desconto', obs: '' }, 'a'), '', 'desconto de 10.000 fecha o saldo');
  assert.match(rdb.valida({ d: '2026-11-10', v: 10000.01, t: 'desconto', obs: '' }, 'a'), /^O valor do desconto \(10\.000,01\) passa do saldo da compra \(10\.000,00\)\. Total negociado 100\.000,00, já quitado 90\.000,00\. Se o valor combinado mudou/);
  assert.match(rdb.valida({ d: '2026-11-10', v: 10000.01, t: 'retencao', obs: '' }, 'a'), /O valor retido .*quitado \(pago \+ retido\)/, 'a mensagem da retenção segue igual');
  assert.match(rdb.valida({ d: '2026-11-10', v: 10000.01, t: 'pagamento', obs: '' }, 'a'), /O valor pago .*já pago /, 'a mensagem do pagamento segue igual');
  rdb.L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 80000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'retencao'), pg('p3', '2026-11-05', 10000, 'desconto')]);
  assert.match(rdb.valida({ d: '2026-11-11', v: 0.01, t: 'desconto', obs: '' }, 'a'), /passa do saldo/, 'compra quitada não aceita mais nada');
  assert.equal(rdb.valida({ d: '2026-11-05', v: 10000, t: 'desconto', obs: '' }, 'a', 'p3'), '', 'editar o desconto: ele mesmo não conta como já quitado');
  assert.equal(rdb.valida({ d: '2026-11-05', v: 10000, t: 'pagamento', obs: '' }, 'a', 'p3'), '', 'trocar o tipo do desconto para pagamento mantém o valor');
  assert.equal(rdb.valida({ d: '2026-11-05', v: 10000, t: 'retencao', obs: '' }, 'a', 'p3'), '', 'e para retenção');
  assert.match(rdb.valida({ d: '2026-11-05', v: 10000.01, t: 'desconto', obs: '' }, 'a', 'p3'), /passa do saldo/)
});
test('CC · valida: textos próprios do desconto (valor do desconto, data do desconto) e os do pagamento e da retenção seguem iguais', () => {
  const { rdb } = load(); D(rdb); rdb.L = rdb.anexar(NF(), []);
  assert.equal(rdb.valida({ d: '2026-12-01', v: 1, t: 'desconto' }, 'a'), 'A data do desconto não pode ser futura.');
  assert.equal(rdb.valida({ d: '', v: 1, t: 'desconto' }, 'a'), 'Informe a data do desconto.');
  assert.equal(rdb.valida({ d: '2026-11-01', v: 0, t: 'desconto' }, 'a'), 'Informe o valor do desconto (maior que zero).');
  assert.equal(rdb.valida({ d: '2026-11-01', v: NaN, t: 'desconto' }, 'a'), 'Informe o valor do desconto (maior que zero).');
  assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'desconto', obs: 'x'.repeat(301) }, 'a'), 'A observação passa de 300 caracteres.');
  assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'desconto', obs: 'x'.repeat(300) }, 'a'), '', '300 caracteres ainda passa');
  assert.equal(rdb.valida({ d: '2026-12-01', v: 1, t: 'retencao' }, 'a'), 'A data da retenção não pode ser futura.'); assert.equal(rdb.valida({ d: '2026-11-01', v: 0, t: 'pagamento' }, 'a'), 'Informe o valor pago (maior que zero).')
});
test('CC · sem o SQL do desconto (DSok falso) ou sem a coluna tipo: o desconto é recusado com o aviso do reidi-desconto.sql, pagamento e retenção seguem', () => {
  const { rdb } = load(); D(rdb, false); rdb.L = rdb.anexar(NF(), []);
  assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'desconto' }, 'a'), rdb.MSG_DESC); assert.match(rdb.MSG_DESC, /^O desconto ainda não foi ativado no banco: execute supabase\/reidi-desconto\.sql no Supabase\.$/);
  assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'retencao' }, 'a'), ''); assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'pagamento' }, 'a'), '');
  rdb.DSok = true; rdb.TPok = false; assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'desconto' }, 'a'), rdb.MSG_DESC, 'sem a coluna tipo nem o desconto vale (DSok sozinho não basta)');
  assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'retencao' }, 'a'), rdb.MSG_RET)
});
test('CC · campos: o tipo "desconto" vai na gravação só com a coluna tipo; pagamento e retenção como antes', () => {
  const { rdb } = load(); D(rdb);
  assert.equal(rdb.campos({ d: '2026-11-01', v: 1, t: 'desconto', obs: ' ok ' }).tipo, 'desconto'); assert.equal(rdb.campos({ d: '2026-11-01', v: 1, t: 'desconto', obs: ' ok ' }).obs, 'OK'); /* V65 (pedido CF): a observação é gravada sem espaços nas pontas e em MAIÚSCULAS */
  assert.equal(rdb.campos({ d: '2026-11-01', v: 1, t: 'retencao', obs: '' }).tipo, 'retencao'); assert.equal(rdb.campos({ d: '2026-11-01', v: 1, t: 'pagamento', obs: '' }).tipo, 'pagamento'); assert.equal(rdb.campos({ d: '2026-11-01', v: 1, obs: '' }).tipo, 'pagamento');
  assert.equal(rdb.campos({ d: '2026-11-01', v: 0.1 + 0.2, t: 'desconto' }).valor, 0.3, 'valor arredondado em centavos');
  rdb.TPok = false; assert.deepEqual(Object.keys(rdb.campos({ d: '2026-11-01', v: 1, t: 'pagamento', obs: '' })), ['data_pagamento', 'valor', 'obs'], 'sem a coluna tipo, nada novo no corpo')
});
test('CC · mensagens do banco: a trava do tipo recusando desconto → aviso do reidi-desconto.sql; coluna tipo ausente continua com o aviso da retenção', () => {
  const { rdb } = load();
  assert.equal(rdb.msg({ code: '23514', message: 'new row for relation "reidi_pagamentos" violates check constraint "reidi_pagamentos_tipo_check"' }), rdb.MSG_DESC);
  assert.equal(rdb.msg({ message: 'violates check constraint "reidi_pagamentos_tipo_check"' }), rdb.MSG_DESC);
  assert.equal(rdb.msg({ code: 'PGRST204', message: "Could not find the 'tipo' column of 'reidi_pagamentos' in the schema cache" }), rdb.MSG_RET);
  assert.equal(rdb.msg({ code: '42703', message: 'column "tipo" of relation "reidi_pagamentos" does not exist' }), rdb.MSG_RET);
  assert.match(rdb.msg({ code: '23514', message: 'O valor do desconto (R$ 1,00) passa do saldo da compra (R$ 0,50).' }), /^O valor do desconto/);
  assert.match(rdb.msg({ code: 'PGRST205', message: "Could not find the table 'public.reidi_pagamentos' in the schema cache" }), /reidi-pagamentos\.sql/);
  assert.match(rdb.msg({ message: 'new row violates check constraint "reidi_pagamentos_valor_check"' }), /maior que zero/)
});
test('CC · realizados: o desconto entra na economia REIDI por rateio e a soma da compra quitada fecha no centavo (valor original e economia)', () => {
  const { rdb } = load(); D(rdb);
  const L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 33333.33, 'pagamento'), pg('p2', '2026-11-04', 56666.67, 'pagamento'), pg('p3', '2026-11-10', 10000, 'desconto')]);
  const R = rdb.realizados(L), s = k => R.reduce((t, y) => t + rdb.c(y[k]), 0);
  assert.equal(R.length, 3); assert.deepEqual(Array.from(R, y => y.t), ['pagamento', 'pagamento', 'desconto']);
  assert.equal(R.reduce((t, y) => t + rdb.c(y.v), 0), rdb.c(100000), 'pagamentos + desconto = negociado');
  assert.equal(s('vo'), rdb.c(110000)); assert.equal(s('ec'), rdb.c(10000)); assert.equal(R[2].vo, 11000, 'o desconto de 10% do negociado leva 10% do valor original'); assert.equal(R[2].ec, 1000)
});
test('CC · fusão: o desconto soma no pagamento mais próximo (empate: o mais recente) e não é linha; sem pagamento continua linha com valor pago 0,00', () => {
  const { rdb } = load(); D(rdb);
  const alvo = (dd, ...dPag) => { const L = rdb.anexar(NF(), [...dPag.map((d, i) => pg('p' + i, d, 40000, 'pagamento')), pg('r', dd, 20000, 'desconto')]); const F = rdb.realizadosFundidos(L); return [Array.from(F).sort((x, y) => y.vo - x.vo)[0].d] };
  assert.deepEqual(alvo('2026-11-18', '2026-11-01', '2026-11-20'), ['2026-11-20']); assert.deepEqual(alvo('2026-11-10', '2026-11-01', '2026-11-20'), ['2026-11-01']);
  assert.deepEqual(alvo('2026-11-05', '2026-11-01', '2026-11-09'), ['2026-11-09'], 'empate: o mais recente'); assert.deepEqual(alvo('2026-12-05', '2026-11-01', '2026-11-20'), ['2026-11-20']);
  const L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'desconto')]), F = rdb.realizadosFundidos(L);
  assert.equal(F.length, 1); assert.equal(F[0].t, 'pagamento'); assert.equal(F[0].v, 90000, 'valor pago sem o desconto'); assert.equal(F[0].vo, 110000); assert.equal(F[0].ec, 10000, 'a economia do desconto soma no pagamento');
  const L2 = rdb.anexar(NF(), [pg('r', '2026-11-10', 100000, 'desconto')]), F2 = rdb.realizadosFundidos(L2);
  assert.equal(F2.length, 1); assert.equal(F2[0].t, 'desconto'); assert.equal(F2[0].v, 0); assert.equal(F2[0].vo, 110000); assert.equal(F2[0].ec, 10000, 'a economia do desconto não se perde')
});
test('CC · fusão com retenção E desconto juntos: cada um soma no pagamento mais próximo da própria data; sem pagamento cada um vira uma linha; só pagamento da PRÓPRIA compra recebe', () => {
  const { rdb } = load(); D(rdb);
  const L = rdb.anexar(NF(), [pg('p1', '2026-11-01', 40000, 'pagamento'), pg('p2', '2026-11-20', 40000, 'pagamento'), pg('r', '2026-11-18', 10000, 'retencao'), pg('d', '2026-11-05', 10000, 'desconto')]), F = rdb.realizadosFundidos(L), por = id => F.find(y => y.id == id);
  assert.equal(F.length, 2); assert.equal(por('p1').ec, 5000, 'desconto de 05/11 → pagamento de 01/11 (4.000 + 1.000)'); assert.equal(por('p2').ec, 5000, 'retenção de 18/11 → pagamento de 20/11 (4.000 + 1.000)');
  const F2 = rdb.realizadosFundidos(rdb.anexar(NF(), [pg('r', '2026-11-12', 20000, 'retencao'), pg('d', '2026-11-13', 30000, 'desconto')]));
  assert.deepEqual(Array.from(F2, y => y.t).sort(), ['desconto', 'retencao']); assert.equal(rdb.c(F2[0].ec) + rdb.c(F2[1].ec), rdb.c(5000), 'a economia da compra fecha: 20.000 retidos + 30.000 de desconto = 50% de 10.000 = 5.000');
  const dois = [{ id: 'a', f: 'Alfa', i: 'Cabo', dt: '2026-11-15', vo: 110000, vn: 100000, ce: '2026-11-01' }, { id: 'b', f: 'Beta', i: 'Painel', dt: '2026-11-15', vo: 55000, vn: 50000, ce: '2026-11-01' }];
  const P = [{ id: 'a1', compra_id: 'a', data_pagamento: '2026-11-01', valor: 90000, tipo: 'pagamento' }, { id: 'ad', compra_id: 'a', data_pagamento: '2026-11-20', valor: 10000, tipo: 'desconto' }, { id: 'b1', compra_id: 'b', data_pagamento: '2026-11-19', valor: 50000, tipo: 'pagamento' }];
  const F3 = rdb.realizadosFundidos(rdb.anexar(dois, P)), p3 = id => F3.find(y => y.id == id);
  assert.equal(F3.length, 2); assert.equal(p3('a1').vo, 110000, 'o desconto de A soma no pagamento de A (01/11), não no de B (19/11)'); assert.equal(p3('a1').ec, 10000); assert.equal(p3('b1').ec, 5000)
});
test('CC · compra quitada com desconto sai do que falta pagar (Resumo Executivo e planilha modelo); só com pagamento parcial continua com o saldo', () => {
  const { rdb } = load(); D(rdb);
  let L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-10', 10000, 'desconto')]);
  assert.deepEqual(Object.values(rdb.restante(L[0])), [0, 0, 0, 0]); const s = rdb.saldoLista(L); assert.equal(s.rows.length, 0); assert.equal(s.quit, 1);
  L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento')]); const s2 = rdb.saldoLista(L); assert.equal(s2.rows.length, 1); assert.equal(s2.rows[0].vn, 10000)
});
test('CC · sondaDesc: a função do banco responde true/false; função inexistente = não; falha de rede mantém o que se sabia; pergunta no máximo 1×/minuto; já sabendo que sim, não pergunta', async () => {
  const { rdb, ctx } = load(); let n = 0, resp; rdb.cli = () => ({ rpc: async nome => { n++; assert.equal(nome, 'reidi_desconto_ativo'); if (resp instanceof Error) throw resp; return resp } });
  ctx.__agora = 1e12; vm.runInContext('Date.now = () => __agora', ctx); const agora = { get v() { return ctx.__agora }, set v(x) { ctx.__agora = x } }; /* o relógio do ambiente de teste (vm) é o dele, não o do processo */
  try {
    resp = { data: true, error: null }; assert.equal(await rdb.sondaDesc(), true); assert.equal(n, 1);
    rdb.DSok = false; rdb._dsT = 0; n = 0;
    resp = { data: false, error: null }; assert.equal(await rdb.sondaDesc(), false); assert.equal(n, 1);
    resp = { data: true, error: null }; assert.equal(await rdb.sondaDesc(), false, 'dentro de 60 s não pergunta de novo'); assert.equal(n, 1);
    agora.v += 59999; assert.equal(await rdb.sondaDesc(), false); assert.equal(n, 1); agora.v += 1; assert.equal(await rdb.sondaDesc(), true, 'passado 1 minuto pergunta de novo'); assert.equal(n, 2);
    rdb.DSok = true; assert.equal(await rdb.sondaDesc(), true); assert.equal(n, 2, 'com DSok ligado nem pergunta');
    rdb.DSok = false; rdb._dsT = 0;
    for (const e of [{ code: 'PGRST202', message: 'Could not find the function public.reidi_desconto_ativo without parameters in the schema cache' }, { code: '42883', message: 'function reidi_desconto_ativo() does not exist' }, { code: '404', message: 'Not Found' }]) { resp = { data: null, error: e }; rdb._dsT = 0; assert.equal(await rdb.sondaDesc(), false, e.code) }
    resp = { data: null, error: { code: 'XX000', message: 'falha interna' } }; rdb._dsT = 0; rdb.DSok = false; assert.equal(await rdb.sondaDesc(), false, 'erro qualquer: mantém (falso)');
    resp = new Error('Failed to fetch'); rdb._dsT = 0; assert.equal(await rdb.sondaDesc(), false, 'rede: mantém (falso)');
    resp = { data: 'true', error: null }; rdb._dsT = 0; assert.equal(await rdb.sondaDesc(), false, 'só o booleano true vale'); resp = { data: null, error: null }; rdb._dsT = 0; assert.equal(await rdb.sondaDesc(), false)
  } finally { }
});
test('CC · SQL: reidi-desconto.sql, reidi-pagamentos.sql e reidi-retencao.sql trazem funções idênticas; o desconto acrescenta a trava e a função de detecção', () => {
  const a = fs.readFileSync(path.join(root, 'supabase/reidi-desconto.sql'), 'utf8'), b = fs.readFileSync(path.join(root, 'supabase/reidi-pagamentos.sql'), 'utf8'), c = fs.readFileSync(path.join(root, 'supabase/reidi-retencao.sql'), 'utf8');
  const fn = (s, n) => { const i = s.indexOf('create or replace function public.' + n); assert.ok(i >= 0, n); const j = s.indexOf('$$;', s.indexOf('$$', i + 40)); return s.slice(i, j + 3) };
  for (const n of ['reidi_pagamentos_antes', 'reidi_pagamentos_depois']) { assert.equal(fn(a, n), fn(b, n), n + ' igual em desconto e pagamentos'); assert.equal(fn(a, n), fn(c, n), n + ' igual em desconto e retenção'); assert.match(fn(a, n), /desconto/) }
  assert.match(a, /check \(tipo in \('pagamento', ?'retencao', ?'desconto'\)\)/i); assert.match(a, /reidi_pagamentos_tipo_check/);
  assert.match(a, /create or replace function public\.reidi_desconto_ativo\(\)/i); assert.match(a, /grant execute on function public\.reidi_desconto_ativo\(\) to authenticated/i); assert.match(a, /revoke all on function public\.reidi_desconto_ativo\(\) from public, anon/i);
  for (const s of [b, c]) assert.match(s, /check \(tipo in \('pagamento', ?'retencao'\)\)/i, 'os scripts antigos mantêm a trava de 2 tipos (quem ativa o desconto é só o reidi-desconto.sql)')
});

/* ---------- telas: REIDI Realizado ---------- */
function tela(pgs) {
  const { ctx, rdb, els, view } = load();
  vm.runInContext(fs.readFileSync(path.join(root, 'js/modulos/reidi.js'), 'utf8'), ctx);
  D(rdb); rdb.ok = true; rdb.C = { ref: '2026-11-01', hor: 30 };
  rdb.L = rdb.anexar(NF(), pgs); ctx.window.reidi.montar(); return { r: ctx.window.reidi, rdb, els, view }
}
const rcompra = h => h.split('data-tab="rcompra"')[1].split('<tbody>')[1].split('</tbody>')[0].split('<tr ').slice(1);
test('CC · REIDI Realizado: o desconto NÃO vira linha; a economia soma na linha do pagamento e o valor pago fica só com o que foi pago', () => {
  const { r, els } = tela([pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-10', 10000, 'desconto')]); els['reidi-rt'] = {}; els['reidi-rk'] = {}; r.t('real');
  const h = els['reidi-rt'].innerHTML, linhas = rcompra(h);
  assert.equal(linhas.length, 1); assert.equal(h.includes('data-desc'), false, 'sem selo de desconto'); assert.equal(h.includes('data-ret'), false);
  assert.match(linhas[0], /data-c="pago">90\.000,00</); assert.match(h, /data-t="pago">90\.000,00</, 'total pago sem o desconto');
  assert.match(linhas[0], /10\.000,00<\/td><td class="px-3 py-1\.5">/, 'economia da linha = a do pagamento (9.000) + a do desconto (1.000)');
  assert.equal(els['reidi-rk'].innerHTML.includes('Economia REIDI: 10.000,00'), true); assert.equal(els['reidi-rk'].innerHTML.includes('Valor pago: 90.000,00'), true)
});
test('CC · REIDI Realizado: compra só com desconto aparece como linha com valor pago 0,00 e o selo "desconto" (a economia não some); o selo é diferente do da retenção', () => {
  const { r, els } = tela([pg('p2', '2026-11-10', 100000, 'desconto')]); els['reidi-rt'] = {}; els['reidi-rk'] = {}; r.t('real');
  const h = els['reidi-rt'].innerHTML, linhas = rcompra(h);
  assert.equal(linhas.length, 1); assert.ok(linhas[0].includes('data-desc')); assert.equal(linhas[0].includes('data-ret'), false); assert.match(linhas[0], />desconto<\/span>/); assert.match(linhas[0], /violet/); assert.match(linhas[0], /data-c="pago">0,00</);
  assert.equal(els['reidi-rk'].innerHTML.includes('Economia REIDI: 10.000,00'), true); assert.equal(els['reidi-rk'].innerHTML.includes('Valor pago: 0,00'), true);
  const o = tela([pg('p2', '2026-11-10', 100000, 'retencao')]); o.els['reidi-rt'] = {}; o.els['reidi-rk'] = {}; o.r.t('real'); const l2 = rcompra(o.els['reidi-rt'].innerHTML); assert.ok(l2[0].includes('data-ret')); assert.equal(l2[0].includes('data-desc'), false); assert.match(l2[0], /retenção de impostos<\/span>/)
});
test('CC · REIDI Realizado: o desconto entra no MÊS do pagamento (não no mês em que foi lançado) e sem desconto a tela é a de sempre', () => {
  const { r, els } = tela([pg('p1', '2026-10-28', 90000, 'pagamento'), pg('p2', '2026-11-10', 10000, 'desconto')]); els['reidi-rt'] = {}; els['reidi-rk'] = {}; r.t('real');
  r.rf('m', '2026-10'); assert.equal(els['reidi-rk'].innerHTML.includes('Economia REIDI: 10.000,00'), true); assert.match(els['reidi-rt'].innerHTML, /data-t="pago">90\.000,00</);
  r.rf('m', '2026-11'); assert.match(els['reidi-rt'].innerHTML, /Nenhum pagamento com esse filtro|Nenhuma compra com pagamento encontrada/);
  const o = tela([pg('p1', '2026-11-03', 90000, 'pagamento')]); o.els['reidi-rt'] = {}; o.els['reidi-rk'] = {}; o.r.t('real'); assert.equal(o.els['reidi-rt'].innerHTML.includes('data-desc'), false); assert.equal(o.els['reidi-rt'].innerHTML.includes('desconto'), false)
});
