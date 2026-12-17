const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const unesc = s => String(s).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const brlTxt = n => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function load() {
  const view = { innerHTML: '', classList: { contains: () => true, toggle() { } }, dataset: {} }, els = {}, ctx = { window: {}, document: { querySelector: () => view, documentElement: { classList: { contains: () => false } }, getElementById: id => els[id] || null, addEventListener() { } }, localStorage: { getItem() { return null }, setItem() { } }, PERM: { tem: () => true }, ROLE: 'viewer', f: n => brlTxt(n), p: n => String(n * 100) + '%', br: s => s, N: s => String(s || '').toLowerCase(), CRT: { kpi: o => `<div>${o.t}: ${o.v}</div>` }, Chart: function () { this.destroy = () => { } }, BASE: { fdh: s => s }, mo: s => { els.mdb = { innerHTML: s } }, closeMd() { }, setTimeout() { }, clearTimeout() { }, setInterval() { }, clearInterval() { } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'js/core/reidi_dados.js'), 'utf8') + '\nwindow.RDB=RDB;', ctx);
  return { ctx, rdb: ctx.window.RDB, els, view }
}
const NF = () => [{ id: 'a', f: 'Fornecedor Alfa', i: 'Cabo', dt: '2026-11-15', vo: 110000, vn: 100000, ce: '2026-11-01' }];
const pg = (id, d, v, tipo) => ({ id, compra_id: 'a', data_pagamento: d, valor: v, ...(tipo === undefined ? {} : { tipo }) });

/* Pedido DA · RETENÇÃO CONTRATUAL no REIDI: quarto tipo de lançamento ('retencao_contratual'), ao lado de 'pagamento', 'retencao' e 'desconto'. A parte da NF retida em garantia do contrato QUITA o saldo (como a retenção de impostos e o desconto), mas não é pagamento ao fornecedor.
   Camada de dados (RDB), REIDI Realizado, a janela e a lista de lançamentos da Projeção de Compras e os arquivos SQL. Contas em centavos, sempre exatas. Dados fictícios. */
const D = (rdb, rc = true, ds = true) => { rdb.PGok = true; rdb.TPok = true; rdb.DSok = ds; rdb.RCok = rc; rdb.hoje = () => '2026-11-30'; return rdb };

test('DA · retenção contratual conta como quitação: 80.000 pagos + 20.000 retidos em contrato fecham a NF de 100.000 (status Pago, saldo 0) e não é retenção de impostos nem desconto', () => {
  const { rdb } = load(); D(rdb);
  const [x] = rdb.anexar(NF(), [pg('p1', '2026-11-03', 80000, 'pagamento'), pg('p2', '2026-11-10', 20000, 'retencao_contratual')]);
  assert.equal(x.pago, 100000); assert.equal(x.rc, 20000); assert.equal(x.ret, 0); assert.equal(x.dsc, 0); assert.equal(x.sd, 0); assert.equal(x.st, 'Pago'); assert.equal(x.pf, 1);
  assert.deepEqual(Array.from(x.pgs, p => p.t), ['pagamento', 'retencao_contratual'])
});
test('DA · os quatro tipos somam no saldo, cada um no seu total; parcial deixa Parcial; só retenção contratual também quita; sem ela x.rc é 0', () => {
  const { rdb } = load(); D(rdb);
  let [x] = rdb.anexar(NF(), [pg('p1', '2026-11-03', 50000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'retencao'), pg('p3', '2026-11-05', 5000, 'desconto'), pg('p4', '2026-11-06', 15000, 'retencao_contratual')]);
  assert.equal(x.pago, 80000); assert.equal(x.ret, 10000); assert.equal(x.dsc, 5000); assert.equal(x.rc, 15000); assert.equal(x.sd, 20000); assert.equal(x.st, 'Parcial');
  [x] = rdb.anexar(NF(), [pg('p1', '2026-11-03', 50000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'retencao'), pg('p3', '2026-11-05', 10000, 'desconto'), pg('p4', '2026-11-06', 30000, 'retencao_contratual')]); assert.equal(x.sd, 0); assert.equal(x.st, 'Pago');
  [x] = rdb.anexar(NF(), [pg('p4', '2026-11-06', 100000, 'retencao_contratual')]); assert.equal(x.sd, 0); assert.equal(x.st, 'Pago', 'só retenção contratual também quita'); assert.equal(x.rc, 100000);
  [x] = rdb.anexar(NF(), [pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'desconto')]); assert.equal(x.rc, 0, 'sem retenção contratual o campo é 0'); assert.equal(x.sd, 0);
  [x] = rdb.anexar(NF(), []); assert.equal(x.rc, 0)
});
test('DA · centavos exatos: 33,33 + 33,33 + 33,34 (a última de retenção contratual) fecham 100,00 sem resíduo de ponto flutuante', () => {
  const { rdb } = load(); D(rdb);
  const [x] = rdb.anexar([{ id: 'a', f: 'F', i: '', dt: '2026-11-15', vo: 110, vn: 100 }], [pg('p1', '2026-11-01', 33.33, 'pagamento'), pg('p2', '2026-11-02', 33.33, 'pagamento'), pg('p3', '2026-11-03', 33.34, 'retencao_contratual')]);
  assert.equal(x.pago, 100); assert.equal(x.rc, 33.34); assert.equal(x.sd, 0); assert.equal(x.st, 'Pago')
});
test('DA · o tipo vem do banco: "retencao_contratual" é retenção contratual; ausente, nulo, outra grafia ou desconhecido continua pagamento; ehRC/semPag/temSP', () => {
  const { rdb } = load();
  const t = r => rdb.dePag({ id: 'x', compra_id: 'a', data_pagamento: '2026-11-01', valor: 1, ...r }).t;
  assert.equal(t({ tipo: 'retencao_contratual' }), 'retencao_contratual'); assert.equal(t({ tipo: 'retencao' }), 'retencao'); assert.equal(t({ tipo: 'desconto' }), 'desconto'); assert.equal(t({ tipo: 'pagamento' }), 'pagamento');
  assert.equal(t({ tipo: null }), 'pagamento'); assert.equal(t({}), 'pagamento'); assert.equal(t({ tipo: 'Retencao_Contratual' }), 'pagamento', 'só o texto exato do banco vale'); assert.equal(t({ tipo: 'retencao contratual' }), 'pagamento'); assert.equal(t({ tipo: 'retencao_contrato' }), 'pagamento');
  assert.equal(rdb.ehRC({ t: 'retencao_contratual' }), true); for (const o of ['retencao', 'desconto', 'pagamento']) assert.equal(rdb.ehRC({ t: o }), false, o); assert.equal(rdb.ehRC(null), false); assert.equal(rdb.ehRC(undefined), false);
  assert.equal(rdb.ehRet({ t: 'retencao_contratual' }), false, 'retenção contratual não é retenção de impostos'); assert.equal(rdb.ehDesc({ t: 'retencao_contratual' }), false);
  assert.equal(rdb.semPag({ t: 'retencao_contratual' }), true); assert.equal(rdb.semPag({ t: 'retencao' }), true); assert.equal(rdb.semPag({ t: 'desconto' }), true); assert.equal(rdb.semPag({ t: 'pagamento' }), false); assert.equal(rdb.semPag(null), false);
  assert.equal(rdb.temSP({ ret: 0, dsc: 0, rc: 5 }), true); assert.equal(rdb.temSP({ ret: 5, dsc: 0, rc: 0 }), true); assert.equal(rdb.temSP({ ret: 0, dsc: 5, rc: 0 }), true); assert.equal(rdb.temSP({ ret: 0, dsc: 0, rc: 0 }), false); assert.equal(rdb.temSP({}), false); assert.equal(rdb.temSP(null), false)
});
test('DA · valida: o limite é o SALDO (soma dos quatro tipos); editar desconta o próprio lançamento; um centavo acima é recusado com o texto da retenção contratual', () => {
  const { rdb } = load(); D(rdb);
  rdb.L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 70000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'retencao'), pg('p3', '2026-11-05', 10000, 'desconto')]);
  assert.equal(rdb.valida({ d: '2026-11-10', v: 10000, t: 'retencao_contratual', obs: '' }, 'a'), '', 'retenção contratual de 10.000 fecha o saldo');
  assert.match(rdb.valida({ d: '2026-11-10', v: 10000.01, t: 'retencao_contratual', obs: '' }, 'a'), /^O valor da retenção contratual \(10\.000,01\) passa do saldo da compra \(10\.000,00\)\. Total negociado 100\.000,00, já quitado 90\.000,00\. Se o valor combinado mudou/);
  assert.match(rdb.valida({ d: '2026-11-10', v: 10000.01, t: 'desconto', obs: '' }, 'a'), /^O valor do desconto .*já quitado /, 'a mensagem do desconto segue igual');
  assert.match(rdb.valida({ d: '2026-11-10', v: 10000.01, t: 'retencao', obs: '' }, 'a'), /O valor retido .*quitado \(pago \+ retido\)/, 'a da retenção de impostos segue igual');
  assert.match(rdb.valida({ d: '2026-11-10', v: 10000.01, t: 'pagamento', obs: '' }, 'a'), /O valor pago .*já pago /, 'a do pagamento segue igual');
  rdb.L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 70000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'retencao'), pg('p3', '2026-11-05', 10000, 'desconto'), pg('p4', '2026-11-06', 10000, 'retencao_contratual')]);
  assert.match(rdb.valida({ d: '2026-11-11', v: 0.01, t: 'retencao_contratual', obs: '' }, 'a'), /passa do saldo/, 'compra quitada não aceita mais nada');
  assert.equal(rdb.valida({ d: '2026-11-06', v: 10000, t: 'retencao_contratual', obs: '' }, 'a', 'p4'), '', 'editar a retenção contratual: ela mesma não conta como já quitada');
  for (const tp of ['pagamento', 'retencao', 'desconto']) assert.equal(rdb.valida({ d: '2026-11-06', v: 10000, t: tp, obs: '' }, 'a', 'p4'), '', 'trocar o tipo dela para ' + tp + ' mantém o valor');
  assert.match(rdb.valida({ d: '2026-11-06', v: 10000.01, t: 'retencao_contratual', obs: '' }, 'a', 'p4'), /passa do saldo/)
});
test('DA · valida: textos próprios da retenção contratual (valor, data) e os do pagamento, da retenção de impostos e do desconto seguem iguais', () => {
  const { rdb } = load(); D(rdb); rdb.L = rdb.anexar(NF(), []);
  assert.equal(rdb.valida({ d: '2026-12-01', v: 1, t: 'retencao_contratual' }, 'a'), 'A data da retenção contratual não pode ser futura.');
  assert.equal(rdb.valida({ d: '', v: 1, t: 'retencao_contratual' }, 'a'), 'Informe a data da retenção contratual.');
  assert.equal(rdb.valida({ d: '2026-11-01', v: 0, t: 'retencao_contratual' }, 'a'), 'Informe o valor da retenção contratual (maior que zero).');
  assert.equal(rdb.valida({ d: '2026-11-01', v: NaN, t: 'retencao_contratual' }, 'a'), 'Informe o valor da retenção contratual (maior que zero).');
  assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'retencao_contratual', obs: 'x'.repeat(301) }, 'a'), 'A observação passa de 300 caracteres.');
  assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'retencao_contratual', obs: 'x'.repeat(300) }, 'a'), '', '300 caracteres ainda passa');
  assert.equal(rdb.valida({ d: '2026-12-01', v: 1, t: 'retencao' }, 'a'), 'A data da retenção não pode ser futura.'); assert.equal(rdb.valida({ d: '2026-12-01', v: 1, t: 'desconto' }, 'a'), 'A data do desconto não pode ser futura.');
  assert.equal(rdb.valida({ d: '2026-11-01', v: 0, t: 'pagamento' }, 'a'), 'Informe o valor pago (maior que zero).')
});
test('DA · sem o SQL da retenção contratual (RCok falso), sem o desconto ativo ou sem a coluna tipo: ela é recusada com o aviso do reidi-retencao-contratual.sql; pagamento, retenção e desconto seguem', () => {
  const { rdb } = load(); D(rdb, false); rdb.L = rdb.anexar(NF(), []);
  assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'retencao_contratual' }, 'a'), rdb.MSG_RC); assert.match(rdb.MSG_RC, /^A retenção contratual ainda não foi ativada no banco: execute supabase\/reidi-retencao-contratual\.sql no Supabase\.$/);
  for (const tp of ['pagamento', 'retencao', 'desconto']) assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: tp }, 'a'), '', tp + ' segue valendo');
  rdb.RCok = true; rdb.DSok = false; assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'retencao_contratual' }, 'a'), rdb.MSG_RC, 'RCok sozinho não basta: precisa do desconto ativo');
  rdb.DSok = true; rdb.TPok = false; assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'retencao_contratual' }, 'a'), rdb.MSG_RC, 'sem a coluna tipo nada vale');
  assert.equal(rdb.valida({ d: '2026-11-01', v: 1, t: 'retencao' }, 'a'), rdb.MSG_RET)
});
test('DA · campos: o tipo "retencao_contratual" vai na gravação só com a coluna tipo; os outros como antes', () => {
  const { rdb } = load(); D(rdb);
  assert.equal(rdb.campos({ d: '2026-11-01', v: 1, t: 'retencao_contratual', obs: ' ok ' }).tipo, 'retencao_contratual'); assert.equal(rdb.campos({ d: '2026-11-01', v: 1, t: 'retencao_contratual', obs: ' ok ' }).obs, 'OK');
  for (const tp of ['retencao', 'desconto', 'pagamento']) assert.equal(rdb.campos({ d: '2026-11-01', v: 1, t: tp, obs: '' }).tipo, tp); assert.equal(rdb.campos({ d: '2026-11-01', v: 1, obs: '' }).tipo, 'pagamento');
  assert.equal(rdb.campos({ d: '2026-11-01', v: 0.1 + 0.2, t: 'retencao_contratual' }).valor, 0.3, 'valor arredondado em centavos');
  rdb.TPok = false; assert.deepEqual(Object.keys(rdb.campos({ d: '2026-11-01', v: 1, t: 'retencao_contratual', obs: '' })), ['data_pagamento', 'valor', 'obs'], 'sem a coluna tipo, nada novo no corpo')
});
test('DA · mensagens do banco: a trava do tipo recusando → aviso do desconto (se ele ainda não está ativo) ou da retenção contratual (já com o desconto); coluna tipo ausente continua com o da retenção de impostos', () => {
  const { rdb } = load(); const trava = { code: '23514', message: 'new row for relation "reidi_pagamentos" violates check constraint "reidi_pagamentos_tipo_check"' };
  rdb.DSok = false; rdb.RCok = false; assert.equal(rdb.msg(trava), rdb.MSG_DESC, 'sem o desconto o aviso é o do desconto (como no pedido CC)');
  rdb.DSok = true; rdb.RCok = false; assert.equal(rdb.msg(trava), rdb.MSG_RC); assert.equal(rdb.msg({ message: 'violates check constraint "reidi_pagamentos_tipo_check"' }), rdb.MSG_RC);
  rdb.DSok = true; rdb.RCok = true; assert.equal(rdb.msg(trava), rdb.MSG_DESC, 'tudo ativo e ainda recusado: cai no aviso de sempre');
  assert.equal(rdb.msg({ code: 'PGRST204', message: "Could not find the 'tipo' column of 'reidi_pagamentos' in the schema cache" }), rdb.MSG_RET);
  assert.match(rdb.msg({ code: '23514', message: 'O valor da retenção contratual (R$ 1,00) passa do saldo da compra (R$ 0,50).' }), /^O valor da retenção contratual/);
  assert.match(rdb.msg({ code: 'PGRST205', message: "Could not find the table 'public.reidi_pagamentos' in the schema cache" }), /reidi-pagamentos\.sql/)
});
test('DA · realizados: a retenção contratual entra na economia REIDI por rateio e a soma da compra quitada fecha no centavo (valor original e economia)', () => {
  const { rdb } = load(); D(rdb);
  const L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 33333.33, 'pagamento'), pg('p2', '2026-11-04', 56666.67, 'pagamento'), pg('p3', '2026-11-10', 10000, 'retencao_contratual')]);
  const R = rdb.realizados(L), s = k => R.reduce((t, y) => t + rdb.c(y[k]), 0);
  assert.equal(R.length, 3); assert.deepEqual(Array.from(R, y => y.t), ['pagamento', 'pagamento', 'retencao_contratual']);
  assert.equal(R.reduce((t, y) => t + rdb.c(y.v), 0), rdb.c(100000), 'pagamentos + retenção contratual = negociado');
  assert.equal(s('vo'), rdb.c(110000)); assert.equal(s('ec'), rdb.c(10000)); assert.equal(R[2].vo, 11000, 'a retenção de 10% do negociado leva 10% do valor original'); assert.equal(R[2].ec, 1000)
});
test('DA · fusão: a retenção contratual soma no pagamento mais próximo (empate: o mais recente) e não é linha; sem pagamento continua linha com valor pago 0,00', () => {
  const { rdb } = load(); D(rdb);
  const alvo = (dd, ...dPag) => { const L = rdb.anexar(NF(), [...dPag.map((d, i) => pg('p' + i, d, 40000, 'pagamento')), pg('r', dd, 20000, 'retencao_contratual')]); const F = rdb.realizadosFundidos(L); return [Array.from(F).sort((x, y) => y.vo - x.vo)[0].d] };
  assert.deepEqual(alvo('2026-11-18', '2026-11-01', '2026-11-20'), ['2026-11-20']); assert.deepEqual(alvo('2026-11-10', '2026-11-01', '2026-11-20'), ['2026-11-01']);
  assert.deepEqual(alvo('2026-11-05', '2026-11-01', '2026-11-09'), ['2026-11-09'], 'empate: o mais recente'); assert.deepEqual(alvo('2026-12-05', '2026-11-01', '2026-11-20'), ['2026-11-20']);
  const L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 80000, 'pagamento'), pg('p2', '2026-11-04', 20000, 'retencao_contratual')]), F = rdb.realizadosFundidos(L);
  assert.equal(F.length, 1); assert.equal(F[0].t, 'pagamento'); assert.equal(F[0].v, 80000, 'valor pago sem a retenção contratual'); assert.equal(F[0].vo, 110000); assert.equal(F[0].ec, 10000, 'a economia da retenção contratual soma no pagamento');
  const L2 = rdb.anexar(NF(), [pg('r', '2026-11-10', 100000, 'retencao_contratual')]), F2 = rdb.realizadosFundidos(L2);
  assert.equal(F2.length, 1); assert.equal(F2[0].t, 'retencao_contratual'); assert.equal(F2[0].v, 0); assert.equal(F2[0].vo, 110000); assert.equal(F2[0].ec, 10000, 'a economia não se perde')
});
test('DA · fusão com os quatro tipos juntos: cada um soma no pagamento mais próximo da própria data; só pagamento da PRÓPRIA compra recebe; sem pagamento cada um vira uma linha', () => {
  const { rdb } = load(); D(rdb);
  const L = rdb.anexar(NF(), [pg('p1', '2026-11-01', 30000, 'pagamento'), pg('p2', '2026-11-20', 30000, 'pagamento'), pg('r', '2026-11-18', 10000, 'retencao'), pg('d', '2026-11-05', 10000, 'desconto'), pg('c', '2026-11-19', 20000, 'retencao_contratual')]), F = rdb.realizadosFundidos(L), por = id => F.find(y => y.id == id);
  assert.equal(F.length, 2); assert.equal(por('p1').ec, 3000 + 1000, 'desconto de 05/11 → pagamento de 01/11 (3.000 + 1.000)'); assert.equal(por('p2').ec, 3000 + 1000 + 2000, 'retenção de 18/11 e retenção contratual de 19/11 → pagamento de 20/11 (3.000 + 1.000 + 2.000)');
  const F2 = rdb.realizadosFundidos(rdb.anexar(NF(), [pg('r', '2026-11-12', 20000, 'retencao'), pg('c', '2026-11-13', 30000, 'retencao_contratual'), pg('d', '2026-11-14', 50000, 'desconto')]));
  assert.deepEqual(Array.from(F2, y => y.t).sort(), ['desconto', 'retencao', 'retencao_contratual']); assert.equal(F2.reduce((t, y) => t + rdb.c(y.ec), 0), rdb.c(10000), 'a economia da compra fecha: 100.000 quitados = 10.000 de economia');
  const dois = [{ id: 'a', f: 'Alfa', i: 'Cabo', dt: '2026-11-15', vo: 110000, vn: 100000, ce: '2026-11-01' }, { id: 'b', f: 'Beta', i: 'Painel', dt: '2026-11-15', vo: 55000, vn: 50000, ce: '2026-11-01' }];
  const P = [{ id: 'a1', compra_id: 'a', data_pagamento: '2026-11-01', valor: 80000, tipo: 'pagamento' }, { id: 'ac', compra_id: 'a', data_pagamento: '2026-11-20', valor: 20000, tipo: 'retencao_contratual' }, { id: 'b1', compra_id: 'b', data_pagamento: '2026-11-19', valor: 50000, tipo: 'pagamento' }];
  const F3 = rdb.realizadosFundidos(rdb.anexar(dois, P)), p3 = id => F3.find(y => y.id == id);
  assert.equal(F3.length, 2); assert.equal(p3('a1').vo, 110000, 'a retenção contratual de A soma no pagamento de A (01/11), não no de B (19/11)'); assert.equal(p3('a1').ec, 10000); assert.equal(p3('b1').ec, 5000)
});
test('DA · compra quitada com retenção contratual sai do que falta pagar (Resumo Executivo e planilha modelo); só com pagamento parcial continua com o saldo', () => {
  const { rdb } = load(); D(rdb);
  let L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 80000, 'pagamento'), pg('p2', '2026-11-10', 20000, 'retencao_contratual')]);
  assert.deepEqual(Object.values(rdb.restante(L[0])), [0, 0, 0, 0]); const s = rdb.saldoLista(L); assert.equal(s.rows.length, 0); assert.equal(s.quit, 1);
  L = rdb.anexar(NF(), [pg('p1', '2026-11-03', 80000, 'pagamento')]); const s2 = rdb.saldoLista(L); assert.equal(s2.rows.length, 1); assert.equal(s2.rows[0].vn, 20000)
});
test('DA · sondaRC: a função do banco responde true/false; função inexistente = não; falha de rede mantém o que se sabia; pergunta no máximo 1×/minuto; já sabendo que sim, não pergunta', async () => {
  const { rdb, ctx } = load(); let n = 0, resp; rdb.cli = () => ({ rpc: async nome => { n++; assert.equal(nome, 'reidi_retencao_contratual_ativa'); if (resp instanceof Error) throw resp; return resp } });
  ctx.__agora = 1e12; vm.runInContext('Date.now = () => __agora', ctx); const agora = { get v() { return ctx.__agora }, set v(x) { ctx.__agora = x } };
  resp = { data: true, error: null }; assert.equal(await rdb.sondaRC(), true); assert.equal(n, 1);
  rdb.RCok = false; rdb._rcT = 0; n = 0;
  resp = { data: false, error: null }; assert.equal(await rdb.sondaRC(), false); assert.equal(n, 1);
  resp = { data: true, error: null }; assert.equal(await rdb.sondaRC(), false, 'dentro de 60 s não pergunta de novo'); assert.equal(n, 1);
  agora.v += 59999; assert.equal(await rdb.sondaRC(), false); assert.equal(n, 1); agora.v += 1; assert.equal(await rdb.sondaRC(), true, 'passado 1 minuto pergunta de novo'); assert.equal(n, 2);
  rdb.RCok = true; assert.equal(await rdb.sondaRC(), true); assert.equal(n, 2, 'com RCok ligado nem pergunta');
  rdb.RCok = false; rdb._rcT = 0;
  for (const e of [{ code: 'PGRST202', message: 'Could not find the function public.reidi_retencao_contratual_ativa without parameters in the schema cache' }, { code: '42883', message: 'function reidi_retencao_contratual_ativa() does not exist' }, { code: '404', message: 'Not Found' }]) { resp = { data: null, error: e }; rdb._rcT = 0; assert.equal(await rdb.sondaRC(), false, e.code) }
  resp = { data: null, error: { code: 'XX000', message: 'falha interna' } }; rdb._rcT = 0; rdb.RCok = false; assert.equal(await rdb.sondaRC(), false, 'erro qualquer: mantém (falso)');
  rdb.RCok = true; resp = { data: null, error: { code: 'XX000', message: 'falha interna' } }; rdb._rcT = 0; rdb.RCok = true; assert.equal(await rdb.sondaRC(), true, 'já sabendo que sim, nem pergunta');
  rdb.RCok = false; resp = new Error('Failed to fetch'); rdb._rcT = 0; assert.equal(await rdb.sondaRC(), false, 'rede: mantém (falso)');
  resp = { data: 'true', error: null }; rdb._rcT = 0; assert.equal(await rdb.sondaRC(), false, 'só o booleano true vale'); resp = { data: null, error: null }; rdb._rcT = 0; assert.equal(await rdb.sondaRC(), false)
});

/* ---------- carga do banco: RCok ---------- */
function carga({ pgs = [], rpcDesc = true, rpcRC = true } = {}) {
  const { ctx, rdb } = load(), chamadas = [];
  ctx.document.hidden = true; ctx.PERM = { tem: () => true }; ctx.ROLE = 'admin'; ctx.PF = { id: 'u1', nome: 'Admin', login: 'admin' }; ctx.BASE = { ler: async () => null };
  const ch = () => { const c = { on() { return c }, subscribe() { return c } }; return c };
  const linhas = [{ id: 'a', fornecedor: 'F', item: 'I', categoria: 'Previsão', pedido: 'P', data_prevista: '2026-12-15', responsavel: 'Admin', valor_original: 110000, valor_negociado: 100000, data_base: '2026-11-30', status: 'A pagar', criado_por: 'u1', criado_em: '2026-11-01T10:00:00Z' }];
  rdb.cli = () => ({ channel: ch, rpc: async n => { chamadas.push(n); return { data: n == 'reidi_desconto_ativo' ? rpcDesc : rpcRC, error: null } }, from: t => { const b = { select: () => b, order: () => b, limit: () => b, then: (res, rej) => Promise.resolve({ data: t == 'reidi_compras' ? linhas : pgs, error: null }).then(res, rej) }; return b } });
  return { rdb, chamadas }
}
test('DA · carga: RCok vem da função do banco (ou de já haver lançamento desse tipo) e só é perguntado com o desconto ativo; sem a coluna tipo / sem desconto fica falso', async () => {
  const mk = (tipo, extra) => ({ id: 'p' + Math.random(), compra_id: 'a', data_pagamento: '2026-12-01', valor: 10, criado_em: '2026-12-01T10:00:00Z', ...(tipo === undefined ? {} : { tipo }), ...extra });
  let c = carga({ pgs: [mk('pagamento')], rpcDesc: true, rpcRC: true }); await c.rdb.carregar(); assert.equal(c.rdb.TPok, true); assert.equal(c.rdb.DSok, true); assert.equal(c.rdb.RCok, true); assert.deepEqual(c.chamadas, ['reidi_desconto_ativo', 'reidi_retencao_contratual_ativa']);
  c = carga({ pgs: [mk('pagamento')], rpcDesc: true, rpcRC: false }); await c.rdb.carregar(); assert.equal(c.rdb.DSok, true); assert.equal(c.rdb.RCok, false, 'o banco responde que ainda não');
  c = carga({ pgs: [mk('pagamento')], rpcDesc: false, rpcRC: true }); await c.rdb.carregar(); assert.equal(c.rdb.DSok, false); assert.equal(c.rdb.RCok, false, 'sem o desconto não vale (e nem pergunta)'); assert.deepEqual(c.chamadas, ['reidi_desconto_ativo']);
  c = carga({ pgs: [mk('desconto'), mk('retencao_contratual')], rpcDesc: false, rpcRC: false }); await c.rdb.carregar(); assert.equal(c.rdb.DSok, true, 'já há desconto lançado'); assert.equal(c.rdb.RCok, true, 'já há retenção contratual lançada'); assert.deepEqual(c.chamadas, [], 'nem pergunta ao banco');
  c = carga({ pgs: [mk(undefined)], rpcDesc: true, rpcRC: true }); await c.rdb.carregar(); assert.equal(c.rdb.TPok, false, 'sem a coluna tipo'); assert.equal(c.rdb.DSok, false); assert.equal(c.rdb.RCok, false); assert.deepEqual(c.chamadas, []);
  c = carga({ pgs: [mk('retencao_contratual')] }); const [x] = (await c.rdb.carregar(), c.rdb.L); assert.equal(x.rc, 10); assert.equal(x.pgs[0].t, 'retencao_contratual')
});

/* ---------- SQL ---------- */
test('DA · SQL: os quatro scripts trazem as MESMAS funções de gatilho (todas conhecem a retenção contratual); o novo acrescenta a trava de 4 tipos e a função de detecção, e exige o desconto antes', () => {
  const rd = f => fs.readFileSync(path.join(root, 'supabase', f), 'utf8'), a = rd('reidi-retencao-contratual.sql'), b = rd('reidi-desconto.sql'), c = rd('reidi-pagamentos.sql'), d = rd('reidi-retencao.sql');
  const fn = (s, n) => { const i = s.indexOf('create or replace function public.' + n); assert.ok(i >= 0, n); const j = s.indexOf('$$;', s.indexOf('$$', i + 40)); return s.slice(i, j + 3) };
  for (const n of ['reidi_pagamentos_antes', 'reidi_pagamentos_depois']) for (const [nome, s] of [['desconto', b], ['pagamentos', c], ['retenção', d]]) { assert.equal(fn(a, n), fn(s, n), n + ' igual em retenção contratual e ' + nome); assert.match(fn(a, n), /retencao_contratual/) }
  assert.match(fn(a, 'reidi_pagamentos_antes'), /'valor da retenção contratual'/); assert.match(fn(a, 'reidi_pagamentos_depois'), /'retenção contratual '/); assert.match(fn(a, 'reidi_pagamentos_depois'), /'retenção contratual' else 'pagamento'/);
  assert.match(a, /check \(tipo in \('pagamento', ?'retencao', ?'desconto', ?'retencao_contratual'\)\)/i); assert.match(a, /reidi_pagamentos_tipo_check/);
  assert.match(a, /create or replace function public\.reidi_retencao_contratual_ativa\(\)/i); assert.match(a, /grant execute on function public\.reidi_retencao_contratual_ativa\(\) to authenticated/i); assert.match(a, /revoke all on function public\.reidi_retencao_contratual_ativa\(\) from public, anon/i);
  assert.match(a, /like '%retencao_contratual%'/); assert.match(a, /Rode antes o reidi-desconto\.sql/); assert.match(a, /like '%desconto%'/);
  assert.match(b, /v_rc boolean := false/, 'reidi-desconto.sql rodado de novo mantém a retenção contratual'); assert.match(b, /check \(tipo in \('pagamento', ?'retencao', ?'desconto', ?'retencao_contratual'\)\)/i); assert.match(b, /check \(tipo in \('pagamento', ?'retencao', ?'desconto'\)\)/i);
  for (const s of [c, d]) assert.match(s, /check \(tipo in \('pagamento', ?'retencao'\)\)/i, 'os scripts antigos mantêm a trava de 2 tipos (quem ativa cada tipo é só o script dele)')
});

/* ---------- telas: REIDI Realizado ---------- */
function tela(pgs) {
  const { ctx, rdb, els, view } = load();
  vm.runInContext(fs.readFileSync(path.join(root, 'js/modulos/reidi.js'), 'utf8'), ctx);
  D(rdb); rdb.ok = true; rdb.C = { ref: '2026-11-01', hor: 30 };
  rdb.L = rdb.anexar(NF(), pgs); ctx.window.reidi.montar(); return { r: ctx.window.reidi, rdb, els, view }
}
const rcompra = h => h.split('data-tab="rcompra"')[1].split('<tbody>')[1].split('</tbody>')[0].split('<tr ').slice(1);
test('DA · REIDI Realizado: a retenção contratual NÃO vira linha; a economia soma na linha do pagamento e o valor pago fica só com o que foi pago', () => {
  const { r, els } = tela([pg('p1', '2026-11-03', 80000, 'pagamento'), pg('p2', '2026-11-10', 20000, 'retencao_contratual')]); els['reidi-rt'] = {}; els['reidi-rk'] = {}; r.t('real');
  const h = els['reidi-rt'].innerHTML, linhas = rcompra(h);
  assert.equal(linhas.length, 1); assert.equal(h.includes('data-rc'), false, 'sem selo'); assert.equal(h.includes('data-ret'), false); assert.equal(h.includes('data-desc'), false);
  assert.match(linhas[0], /data-c="pago">80\.000,00</); assert.match(h, /data-t="pago">80\.000,00</, 'total pago sem a retenção contratual');
  assert.match(linhas[0], /10\.000,00<\/td><td class="px-3 py-1\.5">/, 'economia da linha = a do pagamento (8.000) + a da retenção contratual (2.000)');
  assert.equal(els['reidi-rk'].innerHTML.includes('Economia REIDI: 10.000,00'), true); assert.equal(els['reidi-rk'].innerHTML.includes('Valor pago: 80.000,00'), true)
});
test('DA · REIDI Realizado: compra só com retenção contratual aparece como linha com valor pago 0,00 e o selo "retenção contratual" (a economia não some); o selo é diferente do da retenção de impostos e do desconto', () => {
  const { r, els } = tela([pg('p2', '2026-11-10', 100000, 'retencao_contratual')]); els['reidi-rt'] = {}; els['reidi-rk'] = {}; r.t('real');
  const h = els['reidi-rt'].innerHTML, linhas = rcompra(h);
  assert.equal(linhas.length, 1); assert.ok(linhas[0].includes('data-rc')); assert.equal(linhas[0].includes('data-ret'), false); assert.equal(linhas[0].includes('data-desc'), false); assert.match(linhas[0], />retenção contratual<\/span>/); assert.match(linhas[0], /teal/); assert.match(linhas[0], /data-c="pago">0,00</);
  assert.equal(els['reidi-rk'].innerHTML.includes('Economia REIDI: 10.000,00'), true); assert.equal(els['reidi-rk'].innerHTML.includes('Valor pago: 0,00'), true);
  const o = tela([pg('p2', '2026-11-10', 100000, 'retencao')]); o.els['reidi-rt'] = {}; o.els['reidi-rk'] = {}; o.r.t('real'); const l2 = rcompra(o.els['reidi-rt'].innerHTML); assert.ok(l2[0].includes('data-ret')); assert.equal(l2[0].includes('data-rc'), false);
  const q = tela([pg('p2', '2026-11-10', 100000, 'desconto')]); q.els['reidi-rt'] = {}; q.els['reidi-rk'] = {}; q.r.t('real'); const l3 = rcompra(q.els['reidi-rt'].innerHTML); assert.ok(l3[0].includes('data-desc')); assert.equal(l3[0].includes('data-rc'), false)
});
test('DA · REIDI Realizado: a retenção contratual entra no MÊS do pagamento e sem ela a tela é a de sempre', () => {
  const { r, els } = tela([pg('p1', '2026-10-28', 80000, 'pagamento'), pg('p2', '2026-11-10', 20000, 'retencao_contratual')]); els['reidi-rt'] = {}; els['reidi-rk'] = {}; r.t('real');
  r.rf('m', '2026-10'); assert.equal(els['reidi-rk'].innerHTML.includes('Economia REIDI: 10.000,00'), true); assert.match(els['reidi-rt'].innerHTML, /data-t="pago">80\.000,00</);
  r.rf('m', '2026-11'); assert.match(els['reidi-rt'].innerHTML, /Nenhum pagamento com esse filtro|Nenhuma compra com pagamento encontrada/);
  const o = tela([pg('p1', '2026-11-03', 90000, 'pagamento')]); o.els['reidi-rt'] = {}; o.els['reidi-rk'] = {}; o.r.t('real'); assert.equal(o.els['reidi-rt'].innerHTML.includes('data-rc'), false); assert.equal(o.els['reidi-rt'].innerHTML.includes('retenção contratual'), false)
});
test('DA · REIDI Realizado · Excel: a coluna TIPO ganha "Retenção contratual" (só aparece quando há retenção, desconto ou retenção contratual entre os lançamentos)', () => {
  const src = fs.readFileSync(path.join(root, 'js/modulos/reidi.js'), 'utf8');
  assert.match(src, /RDB\.ehRet\(y\) \? 'Retenção de impostos' : RDB\.ehDesc\(y\) \? 'Desconto' : RDB\.ehRC\(y\) \? 'Retenção contratual' : 'Pagamento'/);
  assert.match(src, /ps\.some\(y => RDB\.semPag\(y\)\) \? \[\{ h: 'TIPO'/)
});

/* ---------- telas: Projeção de Compras (janela e lista de lançamentos) ---------- */
function lanc({ admin = true, pgs = [], rc = true, ds = true, tp = true } = {}) {
  const els = {}, view = { innerHTML: '', classList: { contains: () => true, toggle() { } }, dataset: {} }, ins = [], dlgs = [];
  const El = function (v) { this.value = v || ''; this.dataset = {}; this.innerHTML = ''; this.textContent = ''; this.disabled = false; this.className = ''; this.style = {}; this.classList = { add() { }, remove() { } }; this.focus = () => { }; this.select = () => { } };
  const ctx = { window: {}, document: { querySelector: () => view, documentElement: { classList: { contains: () => false } }, getElementById: id => els[id] || null, addEventListener() { }, activeElement: null }, localStorage: { getItem: () => null, setItem() { } },
    PERM: { tem: () => true }, ROLE: admin ? 'admin' : 'lanc', PF: { id: 'u1', nome: 'Fulano', login: 'fulano' }, f: n => String(n), br: s => s, N: s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(), uLog() { }, closeMd() { els.mdb = null }, setTimeout() { }, clearTimeout() { }, addEventListener() { }, removeEventListener() { },
    dlg: (t, h) => { dlgs.push([t, h]) },
    mo: h => { for (const k of Object.keys(els)) if (k.startsWith('pg-')) delete els[k];
      (h.match(/<(input|select|div|p|button)[^>]*\sid="pg-[a-z]+"[^>]*>/g) || []).forEach(t => { const id = t.match(/id="(pg-[a-z]+)"/)[1], v = t.match(/\svalue="([^"]*)"/); els[id] = new El(v ? unesc(v[1]) : '') }); els.mdb = new El(); els.mdb.innerHTML = h } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'js/core/reidi_dados.js'), 'utf8') + '\nwindow.RDB=RDB;', ctx);
  const rdb = ctx.window.RDB; rdb.PGok = true; rdb.TPok = tp; rdb.DSok = ds; rdb.RCok = rc; rdb.ok = true; rdb.C = { ref: '2026-11-01', hor: 30 }; rdb.hoje = () => '2026-11-30';
  rdb.carregar = async () => { }; rdb.cli = () => ({ from: () => ({ select: () => ({ order: async () => ({ data: [], error: null }) }), insert: body => { ins.push(body); return { select: () => ({ single: async () => ({ data: { id: 'n1', compra_id: 'a', data_pagamento: body.data_pagamento, valor: body.valor, tipo: body.tipo }, error: null }) }) } } }) });
  rdb.L = rdb.anexar([{ id: 'a', f: 'ALFA', i: 'Cabo', cat: 'Previsão', ped: 'P1', dt: '2026-11-15', vo: 110000, vn: 100000, rp: 'Fulano', cp: 'u1', ba: '2026-11-01', st: 'A pagar' }], pgs);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/modulos/reidi_lanc.js'), 'utf8'), ctx); els['lanc-t'] = new El(); ctx.window.lanc._r();
  return { lanc: ctx.window.lanc, rdb, els, ins, dlgs, view, get tab() { return els['lanc-t'].innerHTML }, get html() { return els.mdb ? els.mdb.innerHTML : '' } }
}
const tipos = h => Array.from(h.matchAll(/data-tp="([a-z_]+)"/g), m => m[1]);
const txt = h => h.replace(/<[^>]+>/g, ' ').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(), R = n => 'R$ ' + brlTxt(n); /* a tela mostra reais como R$ 1.234,56 (txt já troca o espaço sem quebra por espaço comum) */
test('DA · janela do lançamento: com tudo ativo o Tipo do lançamento tem 4 opções, a nova chamada "Retenção Contratual", em 2 colunas', () => {
  const T = lanc(); T.lanc.pf('a', null, 1); const h = T.html;
  assert.deepEqual(tipos(h), ['pagamento', 'retencao', 'desconto', 'retencao_contratual']); assert.match(h, /data-tp="retencao_contratual"[^>]*>Retenção Contratual<\/button>/); assert.match(h, /onclick="lanc\.ptipo\('retencao_contratual'\)"/);
  assert.match(h, /<div class="grid grid-cols-2 gap-2"><button/, '4 opções em 2 × 2'); assert.doesNotMatch(h, /<div class="grid grid-cols-3 gap-2"><button/); assert.match(h, /data-tipo="pagamento"/, 'abre em pagamento'); assert.match(h, /aria-label="Tipo do lançamento"/)
});
test('DA · janela do lançamento: sem o SQL da retenção contratual são 3 opções (3 colunas), sem o desconto 2, sem a coluna tipo nenhuma — a nova opção só aparece quando o banco aceita', () => {
  let T = lanc({ rc: false }); T.lanc.pf('a', null, 1); assert.deepEqual(tipos(T.html), ['pagamento', 'retencao', 'desconto']); assert.match(T.html, /<div class="grid grid-cols-3 gap-2"><button/, '3 opções em 3 colunas');
  T = lanc({ rc: true, ds: false }); T.lanc.pf('a', null, 1); assert.deepEqual(tipos(T.html), ['pagamento', 'retencao'], 'RCok sozinho não basta'); assert.match(T.html, /<div class="grid grid-cols-2 gap-2"><button/);
  T = lanc({ tp: false, rc: true, ds: true }); T.lanc.pf('a', null, 1); assert.deepEqual(tipos(T.html), []); assert.doesNotMatch(T.html, /Tipo do lançamento/);
  T = lanc({ rc: false }); T.lanc.pf('a', null, 1, 'retencao_contratual'); assert.match(T.html, /data-tipo="pagamento"/, 'tipo pedido sem o SQL cai em pagamento'); assert.match(T.html, /Registrar pagamento/)
});
test('DA · janela do lançamento aberta já em "Retenção Contratual": título, rótulos, data, observação, botão e o tipo marcado', () => {
  const T = lanc(); T.lanc.pf('a', null, 1, 'retencao_contratual'); const h = T.html;
  assert.match(h, /<h2[^>]*>Registrar retenção contratual<\/h2>/); assert.match(h, /data-tipo="retencao_contratual"/); assert.match(h, /aria-checked="true" data-tp="retencao_contratual"/); assert.match(h, /aria-checked="false" data-tp="pagamento"/);
  assert.match(h, />Valor da retenção contratual \*/); assert.match(h, />Data da retenção contratual \*/); assert.match(h, /garantia do contrato/); assert.match(h, /Registrar retenção contratual<\/button>/);
  assert.equal(T.els['pg-v'].value, '100.000,00', 'já vem com o saldo'); assert.equal(T.els['pg-d'].value, '2026-11-30');
  assert.match(h, /title="Parte da NF retida em garantia do contrato \(retenção contratual\): não é paga ao fornecedor e fecha o saldo"/)
});
test('DA · resumo ao vivo da janela: fecha o saldo (compra quitada → Pago), mostra a economia REIDI proporcional (diferente do desconto) e avisa o que passa do saldo', () => {
  const T = lanc({ pgs: [pg('p1', '2026-11-03', 80000, 'pagamento')] }); T.lanc.pf('a', null, 1, 'retencao_contratual'); const i = () => T.els['pg-i'].innerHTML;
  T.els['pg-v'].value = '20.000,00'; T.lanc.pi(); assert.match(i(), /Fecha o saldo<\/b>: com esta retenção contratual a compra fica quitada e o status passa para <b>Pago<\/b>/); assert.match(i(), /Economia REIDI desta retenção contratual: R\$\s2\.000,00/, 'economia proporcional: 10.000 × 20.000 ÷ 100.000');
  T.els['pg-v'].value = '5.000,00'; T.lanc.pi(); assert.match(i(), /Retenção contratual <b>parcial<\/b>: depois dela o saldo é <b>R\$\s15\.000,00/); assert.match(i(), /quitada\) e o status fica <b>Parcial/);
  T.els['pg-v'].value = '20.000,01'; T.lanc.pi(); assert.match(i(), /passa do saldo em <b>R\$\s0,01/); assert.match(i(), /máximo para esta retenção contratual é/);
  T.els['pg-v'].value = ''; T.lanc.pi(); assert.equal(i(), 'Informe o valor da retenção contratual.'); T.els['pg-v'].value = 'abc'; T.lanc.pi(); assert.match(i(), /^Valor da retenção contratual inválido/);
  const D2 = lanc({ pgs: [pg('p1', '2026-11-03', 80000, 'pagamento')] }); D2.lanc.pf('a', null, 1, 'desconto'); D2.els['pg-v'].value = '20.000,00'; D2.lanc.pi(); assert.doesNotMatch(D2.els['pg-i'].innerHTML, /Economia REIDI/, 'o desconto continua sem a frase da economia')
});
test('DA · aviso de duplicidade: mesma data, valor e tipo (retenção contratual) já lançados na compra', () => {
  const T = lanc({ pgs: [pg('p1', '2026-11-03', 10000, 'retencao_contratual')] }); T.lanc.pf('a', null, 1, 'retencao_contratual'); T.els['pg-v'].value = '10.000,00'; T.els['pg-d'].value = '2026-11-03'; T.lanc.pi();
  assert.match(T.els['pg-i'].innerHTML, /Já existe uma retenção contratual igual \(mesma data e valor\) nesta compra/);
  T.els['pg-d'].value = '2026-11-04'; T.lanc.pi(); assert.doesNotMatch(T.els['pg-i'].innerHTML, /Já existe/)
});
test('DA · trocar o tipo na janela para "Retenção Contratual" mantém o que foi digitado; sem o SQL a troca é ignorada', () => {
  const T = lanc(); T.lanc.pf('a', null, 1); T.els['pg-v'].value = '1.234,50'; T.els['pg-d'].value = '2026-11-20'; T.els['pg-o'].value = 'nf 99'; T.lanc.ptipo('retencao_contratual');
  assert.match(T.html, /data-tipo="retencao_contratual"/); assert.equal(T.els['pg-v'].value, '1.234,50'); assert.equal(T.els['pg-d'].value, '2026-11-20'); assert.equal(T.els['pg-o'].value, 'nf 99');
  const S = lanc({ rc: false }); S.lanc.pf('a', null, 1); S.lanc.ptipo('retencao_contratual'); assert.match(S.html, /data-tipo="pagamento"/)
});
test('DA · registrar: grava tipo "retencao_contratual" com valor em centavos e a observação em maiúsculas; a mensagem diz "Retenção contratual de … registrada"', async () => {
  const T = lanc({ pgs: [pg('p1', '2026-11-03', 80000, 'pagamento')] }); T.lanc.pf('a', null, 1, 'retencao_contratual'); T.els['pg-v'].value = '20.000,00'; T.els['pg-d'].value = '2026-11-10'; T.els['pg-o'].value = '5% em garantia';
  await T.lanc.ps();
  assert.equal(T.ins.length, 1); assert.deepEqual({ ...T.ins[0] }, { compra_id: 'a', data_pagamento: '2026-11-10', valor: 20000, obs: '5% EM GARANTIA', tipo: 'retencao_contratual' });
  assert.match(txt(T.view.innerHTML), /✔ Retenção contratual de R\$ 20\.000,00 registrada · ALFA · saldo R\$ 20\.000,00 \(Parcial\)/, 'mensagem de sucesso (a lista é recarregada do banco; aqui a carga é simulada)')
});
test('DA · registrar sem o SQL (RCok falso): a camada de dados recusa, não envia nada ao banco e mostra o aviso do reidi-retencao-contratual.sql', async () => {
  const T = lanc({ rc: false }); await assert.rejects(() => T.rdb.pagar('a', { d: '2026-11-10', v: 1, t: 'retencao_contratual', obs: '' }), /reidi-retencao-contratual\.sql/);
  assert.equal(T.ins.length, 0); await T.rdb.pagar('a', { d: '2026-11-10', v: 1, t: 'pagamento', obs: '' }); assert.equal(T.ins.length, 1, 'o pagamento comum segue valendo'); assert.equal(T.ins[0].tipo, 'pagamento')
});
test('DA · lista de lançamentos da compra: quadro "Retenção contratual", coluna Tipo, "Pago ao fornecedor" sem as retenções, total quitado e botão ＋ Retenção contratual', () => {
  const T = lanc({ pgs: [pg('p1', '2026-11-03', 40000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'retencao'), pg('p3', '2026-11-05', 10000, 'desconto'), pg('p4', '2026-11-06', 20000, 'retencao_contratual')] }); T.lanc.pl('a'); const h = T.html;
  assert.match(h, /Lançamentos da compra/); assert.match(h, /grid grid-cols-2 sm:grid-cols-3 gap-2 mb-1 text-center/, 'seis quadros em 2 linhas de 3 (em 6 colunas os valores de milhões não cabem)'); assert.match(h, /text-teal-700 dark:text-teal-400">R\$\s20\.000,00<\/div>/);
  const q = txt(h), qs = (r, v) => assert.ok(q.includes(r + ' ' + R(v)), r + ' ' + R(v) + ' em: ' + q.slice(0, 400));
  qs('Pago ao fornecedor', 40000); qs('Retenção de impostos', 10000); qs('Desconto', 10000); qs('Retenção contratual', 20000); qs('Saldo', 20000); /* pago ao fornecedor = quitado (80.000) − retenção de impostos − desconto − retenção contratual = 40.000 */
  assert.match(h, /data-t="retencao_contratual"/); assert.match(h, /<td class="px-2 py-1\.5 whitespace-nowrap text-teal-700 dark:text-teal-400">Retenção contratual<\/td>/); assert.match(q, /Total quitado \(4\)/);
  assert.match(h, /onclick="lanc\.pf\('a',null,1,'retencao_contratual'\)">＋ Retenção contratual<\/button>/); assert.match(h, /onclick="lanc\.pf\('a',null,1,'desconto'\)">＋ Desconto<\/button>/); assert.match(h, /flex flex-wrap justify-end gap-2 mt-4/)
});
test('DA · lista de lançamentos: sem retenção contratual lançada não há o quadro dela (4/5 quadros como antes); sem RCok não há o botão; o administrador vê a dica do SQL quando o desconto já está ativo', () => {
  let T = lanc({ pgs: [pg('p1', '2026-11-03', 60000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'desconto')], rc: false }); T.lanc.pl('a'); let h = T.html;
  assert.doesNotMatch(h, /Retenção contratual<\/div>/); assert.match(h, /sm:grid-cols-4/); assert.doesNotMatch(h, /＋ Retenção contratual/); assert.match(h, /data-rc-hint[^>]*>Para lançar <b>retenção contratual<\/b>, rode o arquivo <b>supabase\/reidi-retencao-contratual\.sql<\/b>/); assert.doesNotMatch(h, /data-desc-hint/);
  T = lanc({ pgs: [pg('p1', '2026-11-03', 60000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'desconto')], rc: false, admin: false }); T.lanc.pl('a'); assert.doesNotMatch(T.html, /data-rc-hint/, 'só o administrador vê a dica');
  T = lanc({ pgs: [pg('p1', '2026-11-03', 60000, 'pagamento')], rc: false, ds: false }); T.lanc.pl('a'); assert.match(T.html, /data-desc-hint/); assert.doesNotMatch(T.html, /data-rc-hint/, 'antes de ativar o desconto só a dica do desconto');
  T = lanc({ pgs: [pg('p1', '2026-11-03', 60000, 'pagamento')] }); T.lanc.pl('a'); assert.doesNotMatch(T.html, /data-rc-hint|data-desc-hint/); assert.match(T.html, /＋ Retenção contratual/);
  T = lanc({ pgs: [pg('p1', '2026-11-03', 100000, 'pagamento')] }); T.lanc.pl('a'); assert.doesNotMatch(T.html, /＋ Retenção contratual/, 'compra quitada não tem botões de lançar')
});
test('DA · tabela de compras: a coluna Pago diz "inclui R$ X de retenção contratual", o botão da linha conta os lançamentos e o título cita a retenção contratual', () => {
  const T = lanc({ pgs: [pg('p1', '2026-11-03', 80000, 'pagamento'), pg('p2', '2026-11-04', 20000, 'retencao_contratual')] }); const t = T.tab;
  assert.match(t, /data-rc>inclui R\$\s20\.000,00 de retenção contratual<\/div>/); assert.match(txt(t), /💰 1 pagamento \+ 1 retenção contratual/);
  assert.match(t, /title="Ver, editar ou excluir os pagamentos e a retenção contratual desta compra"/);
  const U = lanc({ pgs: [pg('p1', '2026-11-03', 50000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'retencao'), pg('p3', '2026-11-05', 10000, 'desconto'), pg('p4', '2026-11-06', 10000, 'retencao_contratual'), pg('p5', '2026-11-07', 10000, 'retencao_contratual')] });
  assert.match(U.tab, /title="Ver, editar ou excluir os pagamentos, a retenção de impostos, o desconto e a retenção contratual desta compra"/); assert.match(txt(U.tab), /💰 1 pagamento \+ 1 retenção \+ 1 desconto \+ 2 retenções contratuais/);
  const V = lanc({ pgs: [pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'retencao')] }); assert.match(V.tab, /title="Ver, editar ou excluir os pagamentos e a retenção de impostos desta compra"/); assert.doesNotMatch(V.tab, /data-rc/);
  const W = lanc({ pgs: [pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'desconto')] }); assert.match(W.tab, /title="Ver, editar ou excluir os pagamentos e o desconto desta compra"/)
});
test('DA · compra já quitada: a janela de lançar avisa quanto foi pago ao fornecedor e cita a retenção contratual; excluir lançamento usa o texto "a retenção contratual"', () => {
  const T = lanc({ pgs: [pg('p1', '2026-11-03', 70000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'retencao'), pg('p3', '2026-11-05', 10000, 'desconto'), pg('p4', '2026-11-06', 10000, 'retencao_contratual')] }); T.lanc.pf('a', null, 1);
  assert.equal(T.dlgs.length, 1); assert.equal(T.dlgs[0][0], 'Compra já quitada'); const m = txt(T.dlgs[0][1]); assert.ok(m.includes('já está quitada (' + R(100000) + ': ' + R(70000) + ' pagos ao fornecedor + ' + R(10000) + ' de retenção de impostos + ' + R(10000) + ' de desconto + ' + R(10000) + ' de retenção contratual)'), m); assert.match(m, /💰 1 pagamento \+ 1 retenção \+ 1 desconto \+ 1 retenção contratual/);
  const S = lanc({ pgs: [pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p2', '2026-11-06', 10000, 'retencao_contratual')] }); S.lanc.pf('a', null, 1); assert.ok(txt(S.dlgs[0][1]).includes(R(90000) + ' pagos ao fornecedor + ' + R(10000) + ' de retenção contratual)')); assert.doesNotMatch(S.dlgs[0][1], /de retenção de impostos|de desconto/)
});
test('DA · editar um lançamento de retenção contratual abre a janela no tipo dele (se o banco aceita) e a lista mostra os botões Editar/Excluir', () => {
  const T = lanc({ pgs: [pg('p1', '2026-11-03', 70000, 'pagamento'), pg('p4', '2026-11-06', 10000, 'retencao_contratual')] }); T.lanc.pf('a', 'p4', 1); const h = T.html;
  assert.match(h, /<h2[^>]*>Editar retenção contratual<\/h2>/); assert.match(h, /data-tipo="retencao_contratual"/); assert.equal(T.els['pg-v'].value, '10.000,00'); assert.equal(T.els['pg-d'].value, '2026-11-06'); assert.match(h, /Salvar alterações/);
  const S = lanc({ pgs: [pg('p1', '2026-11-03', 70000, 'pagamento'), pg('p4', '2026-11-06', 10000, 'retencao_contratual')], rc: false }); S.lanc.pf('a', 'p4', 1); assert.match(S.html, /data-tipo="pagamento"/, 'sem o SQL a janela não oferece o tipo (cai em pagamento)')
});
test('DA · versão: index.html marca v101 (a V87 acrescentou a Prestação de Contas; a V88, a V89, a V90, a V91, a V92, a V93 e a V94 só mexeram na Programação Financeira; a V95, só no Contas a Receber; a V96 mexeu na aba Valor a transferir do REIDI; a V97, na planilha do REIDI; a V98 à V101, nos Seguros) e os três scripts do REIDI que mudaram saem com o sufixo novo (o navegador não usa a cópia antiga em cache)', () => {
  const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(idx, /<meta name="csd-build" content="v101">/);
  for (const f of ['core/reidi_dados.js', 'modulos/reidi.js', 'modulos/reidi_lanc.js']) assert.ok(idx.includes('js/' + f + '?v=20261216-dq"'), f);
  assert.equal((idx.match(/\?v=20261216-dq"/g) || []).length, 3)
});
test('DA · excluir compra, excluir em lote e voltar para "A pagar": os textos contam a retenção contratual junto com os outros lançamentos', async () => {
  const pgs = [pg('p1', '2026-11-03', 50000, 'pagamento'), pg('p2', '2026-11-04', 10000, 'retencao'), pg('p3', '2026-11-05', 10000, 'desconto'), pg('p4', '2026-11-06', 10000, 'retencao_contratual'), pg('p5', '2026-11-07', 10000, 'retencao_contratual')];
  const tx = h => txt(h).replace(/\s+([,.)])/g, '$1').replace(/\(\s+/g, '('), T = lanc({ pgs }); T.lanc.del('a'); const d = tx(T.dlgs[0][1]);
  assert.match(d, /Os lançamentos já feitos nela \(1 pagamento, 1 retenção de impostos, 1 desconto e 2 retenções contratuais, R\$ 90\.000,00\) também serão excluídos/);
  const U = lanc({ pgs: [pg('p1', '2026-11-03', 90000, 'pagamento'), pg('p4', '2026-11-06', 10000, 'retencao_contratual')] }); U.lanc.del('a'); assert.match(tx(U.dlgs[0][1]), /\(1 pagamento e 1 retenção contratual, R\$ 100\.000,00\)/);
  const V = lanc({ pgs: [pg('p1', '2026-11-03', 60000, 'pagamento')] }); V.lanc.del('a'); assert.match(tx(V.dlgs[0][1]), /O 1 pagamento já registrado \(R\$ 60\.000,00\) também será excluído|1 pagamento já registrado/, 'sem retenções o texto antigo continua'); assert.doesNotMatch(tx(V.dlgs[0][1]), /retenção/);
  const W = lanc({ pgs }); W.lanc.sk('a', true); W.lanc.dx(); assert.match(tx(W.html), /Os lançamentos já feitos \(1 pagamento, 1 retenção de impostos, 1 desconto e 2 retenções contratuais\) nessa compra/);
  const X = lanc({ pgs: [pg('p1', '2026-11-03', 60000, 'pagamento'), pg('p4', '2026-11-06', 10000, 'retencao_contratual')] }); await X.lanc.st('a', 'A pagar'); assert.equal(X.dlgs[0][0], 'Voltar para “A pagar”?'); assert.match(tx(X.dlgs[0][1]), /1 pagamento e 1 retenção contratual/, 'voltar para “A pagar” cita os dois tipos')
});
test('DA · a carga detecta a mudança só do RCok (o relatório se atualiza quando o SQL é rodado); botões da janela quebram linha com 3 ou 4 opções e não com 2', async () => {
  const c = carga({ pgs: [{ id: 'p1', compra_id: 'a', data_pagamento: '2026-12-01', valor: 10, tipo: 'pagamento', criado_em: '2026-12-01T10:00:00Z' }], rpcDesc: true, rpcRC: false });
  assert.equal(await c.rdb.carregar(), true, 'primeira carga'); assert.equal(await c.rdb.carregar(), false, 'nada mudou'); assert.equal(c.rdb.RCok, false);
  c.rdb.cli = (o => () => ({ ...o(), rpc: async n => ({ data: true, error: null }) }))(c.rdb.cli); c.rdb._rcT = 0; c.rdb._dsT = 0; assert.equal(await c.rdb.carregar(), true, 'o SQL foi rodado: só o RCok mudou e a tela precisa saber'); assert.equal(c.rdb.RCok, true);
  const q = h => /<button type="button" role="radio"[^>]*!whitespace-normal !leading-tight/.test(h);
  let T = lanc(); T.lanc.pf('a', null, 1); assert.equal(q(T.html), true, '4 opções'); T = lanc({ rc: false }); T.lanc.pf('a', null, 1); assert.equal(q(T.html), true, '3 opções'); T = lanc({ ds: false, rc: false }); T.lanc.pf('a', null, 1); assert.equal(q(T.html), false, '2 opções')
});
test('DA · SQL: o reidi-desconto.sql lê a trava atual e preserva a retenção contratual (rodar de novo não a desfaz)', () => {
  const b = fs.readFileSync(path.join(root, 'supabase/reidi-desconto.sql'), 'utf8');
  assert.match(b, /if c\.def like '%retencao_contratual%' then v_rc := true; end if;/); assert.match(b, /select conname, pg_get_constraintdef\(oid\) as def from pg_constraint/); assert.match(b, /if v_rc then[\s\S]*'retencao_contratual'\)\);[\s\S]*else[\s\S]*check \(tipo in \('pagamento', 'retencao', 'desconto'\)\);/)
});
