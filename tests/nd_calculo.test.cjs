'use strict';
/* Controle N.D. e Aportes · js/core/nd_calculo.js contra um cálculo INDEPENDENTE (Python/Decimal, tests/fixtures/nd_oraculo.json, gerado por h/gera_fixture.py):
   Mês (3 blocos), Acumulado, rateio do aporte, dias úteis, status e o simulador. Tudo em centavos inteiros. Dados 100% fictícios (inclui a ND de SETEMBRO paga em DEZEMBRO). */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
const NDC = require(path.join(__dirname, '..', 'js/core/nd_calculo.js')), FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/nd_oraculo.json'), 'utf8'));
const E = v => FX.estados[v];
const limpa = o => JSON.parse(JSON.stringify(o));

test('Mês · os 3 blocos batem com o cálculo independente (6 meses × 4 filtros × com/sem aporte)', () => {
  let n = 0;
  for (const c of FX.mes) {
    const r = NDC.mes(E(c.v), c.m, c.f), x = c.esp, rot = `${c.v} ${c.m} ${c.f}`;
    assert.deepEqual(limpa({ total: r.b1.total, ant: r.b1.ant, proprio: r.b1.proprio, adiant: r.b1.adiant, por: r.b1.por }), limpa({ total: x.b1.total, ant: x.b1.ant, proprio: x.b1.proprio, adiant: x.b1.adiant, por: x.b1.por }), 'b1 ' + rot);
    assert.deepEqual(r.b1.lista.map(l => ({ num: l.num, cid: l.cid, comp: l.comp, data: l.data, v: l.v, dias: l.dias })), x.b1.lista, 'b1 lista ' + rot);
    assert.deepEqual(limpa({ emit: r.b2.emit, qtd: r.b2.qtd, pago: r.b2.pago, comp: r.b2.comp, apagar: r.b2.apagar, pctH: r.b2.pctH, por: r.b2.por }), limpa({ emit: x.b2.emit, qtd: x.b2.qtd, pago: x.b2.pago, comp: x.b2.comp, apagar: x.b2.apagar, pctH: x.b2.pctH, por: x.b2.por }), 'b2 ' + rot);
    assert.deepEqual(r.b2.lista.map(l => ({ num: l.num, cid: l.cid, nat: l.nat, v: l.v, pago: l.pago, comp: l.comp, ult: l.ult, saldo: l.saldo, status: l.status })), x.b2.lista, 'b2 lista ' + rot);
    assert.deepEqual(r.b3.map(l => ({ guia: l.guia, cid: l.cid, previsto: l.previsto, ndnum: l.ndnum, comp: l.comp, dep: l.dep, ddep: l.ddep || '', status: l.status })), x.b3, 'b3 ' + rot); n++
  }
  assert.equal(n, 48)
});

test('a ND de SETEMBRO paga em DEZEMBRO: dezembro (caixa) × setembro (competência) — os dois critérios sem se misturar', () => {
  const dez = NDC.mes(E('sem'), '2026-12-01'), set = NDC.mes(E('sem'), '2026-09-01');
  assert.equal(dez.b1.total, 52627140); assert.equal(dez.b1.ant, 41640115);   // 526.271,40 pagos em dezembro, 416.401,15 de competências anteriores
  assert.ok(dez.b1.lista.some(l => l.num == 'B-0102' && l.comp == '2026-09-01' && l.data == '2026-12-01' && l.ant), 'B-0102 (comp. set/2026) entra no caixa de dezembro, marcada como "anterior"');
  assert.equal(set.b2.emit, 38033050); assert.equal(set.b2.pago, 22555040); assert.equal(set.b2.apagar, 15478010); assert.equal(set.b2.pctH, 5930);   // 59,30% pagas
  assert.equal(set.b2.lista.find(l => l.num == 'B-0102').status, 'Paga');
  assert.equal(set.b1.total, NDC.mes(E('sem'), '2026-09-01').b1.total); assert.equal(set.b1.proprio + set.b1.ant + set.b1.adiant, set.b1.total, 'próprio + anteriores + adiantados = total do caixa');
  assert.equal(NDC.mes(E('sem'), '2026-12-01', 'Belov').b2.por.Belov.emit, 19025000, 'filtro de Consorciada');
});

test('Acumulado · posição, evolução, NDs em aberto e aportes batem com o cálculo independente (5 períodos × 4 filtros × com/sem aporte)', () => {
  for (const c of FX.acum) {
    const r = NDC.acumulado(E(c.v), c.de, c.ate, c.f), x = c.esp, rot = `${c.v} ${c.de}→${c.ate} ${c.f}`;
    for (const k of ['emi', 'pag', 'cmp', 'ant', 'sal', 'apo', 'part']) assert.deepEqual(limpa(r[k]), x[k], k + ' ' + rot);
    for (const k of ['totE', 'totP', 'totS', 'totA']) assert.equal(r[k], x[k], k + ' ' + rot);
    if (x.prazo == null) assert.equal(r.prazo, null); else assert.ok(Math.abs(r.prazo - x.prazo) < 1e-4, 'prazo ' + rot + ' ' + r.prazo + ' × ' + x.prazo);
    assert.deepEqual(r.meses.map(m => ({ m: m.m, emi: m.emi, pag: m.pag, saldo: m.saldo, e: m.e, p: m.p, s: m.s })), x.meses, 'meses ' + rot);
    assert.deepEqual(r.abertas.map(a => ({ num: a.num, cid: a.cid, comp: a.comp, v: a.v, saldo: a.saldo, dias: a.dias, faixa: a.faixa, status: a.status })), x.abertas, 'abertas ' + rot)
  }
});

test('a evolução mês a mês fecha com o total: soma dos meses = total do período e o saldo do último mês = saldo acumulado', () => {
  const a = NDC.acumulado(E('com'), '2026-07-01', '2026-12-01');
  assert.equal(a.meses.reduce((t, m) => t + m.emi, 0), a.totE); assert.equal(a.meses.reduce((t, m) => t + m.pag, 0), a.totP);
  assert.equal(a.meses[a.meses.length - 1].saldo, a.totS, 'saldo do fim do período = saldo a pagar acumulado');
  assert.equal(a.totS, a.totE - a.totP - Object.values(a.cmp).reduce((t, x) => t + x, 0), 'saldo = emitido − pago − compensado');
});

test('faixas de dias em aberto: até 30 · 31 a 60 · acima de 60 (a partir da emissão, "hoje" = 03/12/2026)', () => {
  const a = NDC.acumulado(E('sem'), '2026-07-01', '2026-12-01'), f = n => a.abertas.find(x => x.num == n);
  assert.equal(f('B-0105').dias, 2); assert.equal(f('B-0105').faixa, 'ate30'); assert.equal(f('C-2060').dias, 21); assert.equal(f('C-2060').faixa, 'ate30');
  assert.equal(f('C-2051').faixa, '31a60'); assert.equal(f('R-0510').dias, 80); assert.equal(f('R-0510').faixa, 'mais60', 'R-0510 (set/2026, 80 dias) está acima de 60');
  assert.equal(f('B-0101'), undefined, 'B-0101 (paga) não aparece'); assert.equal(f('B-0102'), undefined, 'B-0102 (set paga em dez) não aparece');
  const g = NDC.prep(E('sem')); assert.equal(g.faixa(30), 'ate30'); assert.equal(g.faixa(31), '31a60'); assert.equal(g.faixa(60), '31a60'); assert.equal(g.faixa(61), 'mais60');
  assert.ok(a.abertas.every(x => x.saldo > 0), 'só ND com saldo');
  assert.deepEqual(a.abertas.map(x => x.comp), a.abertas.map(x => x.comp).slice().sort(), 'da competência mais antiga para a mais nova');
});

test('rateio do aporte (nd_ratear em JS): 408 casos contra o cálculo independente; as 3 partes iguais com 33,33% × 3; sempre soma o total, sem perder centavo', () => {
  for (const c of FX.ratear) { const r = NDC.ratear(c.total, c.cons); assert.deepEqual(r, c.esp, JSON.stringify(c.cons.map(x => x.part)) + ' total ' + c.total); assert.equal(Object.values(r).reduce((t, x) => t + x, 0), c.total) }
  const tres = [{ id: 'Belov', part: 33.33, ordem: 1 }, { id: 'CTC', part: 33.33, ordem: 2 }, { id: 'Carioca', part: 33.33, ordem: 3 }];
  assert.deepEqual(NDC.ratear(60000000, tres), { Belov: 20000000, CTC: 20000000, Carioca: 20000000 });
  assert.deepEqual(NDC.ratear(10001, tres), { Belov: 3334, CTC: 3334, Carioca: 3333 }, 'sobra de centavo pela ordem do cadastro (Belov, CTC)');
  assert.deepEqual(NDC.ratear(60000000, [{ id: 'A', part: 40, ordem: 1 }, { id: 'B', part: 30, ordem: 2 }, { id: 'C', part: 30, ordem: 3 }]), { A: 24000000, B: 18000000, C: 18000000 });
  assert.deepEqual(NDC.ratear(100, []), {}); assert.deepEqual(NDC.ratear(0, tres), { Belov: 0, CTC: 0, Carioca: 0 });
});

test('dias úteis (segunda a sexta): prazo do aporte em atraso', () => {
  for (const c of FX.uteis) assert.equal(NDC.diasUteis(c.d, c.n), c.esp, c.d + ' + ' + c.n);
  const x = NDC.prep(E('com'));   // aporte AP-001: previsto 27/11/2026 (sexta) + 2 dias úteis = 01/12/2026 (terça); hoje 03/12
  const pcs = E('com').aps[0].pcs; assert.deepEqual(pcs.map(q => x.stParcela(Object.assign({ prev: '2026-11-27' }, q))), ['Depositado', 'Depositado', 'Em atraso']);
  const e2 = limpa(E('com')); e2.hoje = '2026-12-01'; assert.equal(NDC.prep(e2).stParcela(Object.assign({ prev: '2026-11-27' }, e2.aps[0].pcs[2])), 'Previsto', 'no último dia do prazo ainda é "Previsto"');
  e2.hoje = '2026-12-02'; assert.equal(NDC.prep(e2).stParcela(Object.assign({ prev: '2026-11-27' }, e2.aps[0].pcs[2])), 'Em atraso', 'passou do prazo');
  e2.par.dias = 5; assert.equal(NDC.prep(e2).stParcela(Object.assign({ prev: '2026-11-27' }, e2.aps[0].pcs[2])), 'Previsto', 'o prazo vem dos Parâmetros');
});

test('status das NDs: A pagar · Paga parcialmente · Paga · Compensada em aporte (a compensação só vale com depósito feito)', () => {
  const st = (v, n) => { const X = NDC.prep(E(v)); return X.status(X.ndById.get(n)) };
  assert.equal(st('sem', 'Belov/B-0101'), 'Paga'); assert.equal(st('sem', 'Belov/B-0103'), 'Paga parcialmente'); assert.equal(st('sem', 'CTC/C-2051'), 'A pagar');
  assert.equal(st('com', 'CTC/C-2051'), 'Compensada em aporte'); assert.equal(st('com', 'Belov/B-0103'), 'Compensada em aporte');
  const e = limpa(E('com')); e.aps[0].pcs[1].ddep = ''; e.aps[0].pcs[1].dep = 0;   // CTC ainda não depositou
  const X = NDC.prep(e); assert.equal(X.status(X.ndById.get('CTC/C-2051')), 'A pagar', 'antes do depósito a ND segue em aberto'); assert.equal(X.saldo(X.ndById.get('CTC/C-2051')), 6134055);
});

test('simulador: partes iguais, compensação limitada à parte e ao saldo da ND, depósito efetivo nunca negativo no que ele sugere', () => {
  const s = NDC.simular(E('sem'), 60000000, {}), L = Object.fromEntries(s.linhas.map(l => [l.cid, l]));
  assert.deepEqual(s.linhas.map(l => l.parte), [20000000, 20000000, 20000000]); assert.equal(s.novo, 60000000); assert.equal(s.compensado, 0); assert.ok(s.ok);
  const ab = L.Carioca.abertas.map(n => n.id); assert.ok(ab.length >= 1);
  const c2 = NDC.simular(E('sem'), 60000000, { Carioca: { nd: 'Carioca/R-0510' } }), l2 = c2.linhas.find(l => l.cid == 'Carioca');
  assert.equal(l2.comp, 15478010, 'compensa o saldo da ND (154.780,10), que é menor que a parte'); assert.equal(l2.efetivo, 20000000 - 15478010); assert.equal(c2.novo, 60000000 - 15478010); assert.equal(c2.compensado, 15478010);
  const c3 = NDC.simular(E('sem'), 1000000, { Carioca: { nd: 'Carioca/R-0510' } }), l3 = c3.linhas.find(l => l.cid == 'Carioca'); assert.equal(l3.comp, 333333, 'limitada à parte da Consorciada (3.333,33)'); assert.equal(l3.efetivo, 0);
  const c4 = NDC.simular(E('sem'), 60000000, { Carioca: { nd: 'Carioca/R-0510', v: 20000001 } }); assert.ok(!c4.ok && /passa/.test(c4.linhas[2].erro), 'valor digitado acima da parte → erro');
  const c5 = NDC.simular(E('sem'), 60000000, { Belov: { nd: 'Carioca/R-0510' } }); assert.ok(!c5.ok && /outra Consorciada/.test(c5.linhas[0].erro), 'ND de outra Consorciada → erro');
  const c6 = NDC.simular(E('sem'), 60000000, { CTC: { nd: 'CTC/C-2031' } }); assert.ok(!c6.ok || c6.linhas[1].comp == 0, 'ND já paga (sem saldo) não compensa nada');
  const c7 = NDC.simular(E('sem'), 60000000, { CTC: { nd: 'CTC/C-2051', v: 6134056 } }); assert.ok(!c7.ok && /saldo da ND/.test(c7.linhas[1].erro), 'passou 1 centavo do saldo da ND');
});

test('datas: início/fim do mês, mês seguinte e diferença em dias (inclusive ano bissexto e virada de ano)', () => {
  assert.equal(NDC.fimMes('2026-02-10'), '2026-02-28'); assert.equal(NDC.fimMes('2028-02-01'), '2028-02-29'); assert.equal(NDC.fimMes('2026-12-15'), '2026-12-31');
  assert.equal(NDC.proxMes('2026-12-01'), '2027-01-01'); assert.equal(NDC.mesIni('2026-09-30'), '2026-09-01'); assert.equal(NDC.diasEntre('2026-09-09', '2026-12-03'), 85);
  assert.equal(NDC.pctH(59, 100), 5900); assert.equal(NDC.pctH(1, 3), 3333); assert.equal(NDC.pctH(2, 3), 6667); assert.equal(NDC.pctH(1, 0), 0); assert.equal(NDC.fmtH(5930), '59,30%');
});
