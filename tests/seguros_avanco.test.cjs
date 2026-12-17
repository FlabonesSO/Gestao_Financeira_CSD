/* Pedido DM (V98) · Seguros: (1) saem os cartões "Empresas", "Tipos de seguro" e "Pagamentos"; (2) novo GRÁFICO DE LINHA "Avanço dos pagamentos": a cada data de pagamento, quanto do TOTAL A PAGAR
   (soma do valor dos contratos) já foi pago, em %, até chegar a 100%.
   Cobre o cálculo (js/core/seguros_dados.js: SEG.avanco — centavos, teto de 100% por contrato, ordem por data, arredondamento em décimos) e os cartões (js/modulos/seguros.js). O gráfico em si (uma linha por fornecedor,
   pedido DN) é testado em tests/seguros_avanco_fornecedor.test.cjs. O banco e o Chart.js são simulados em memória.
   TODOS OS DADOS SÃO FICTÍCIOS (empresas, CNPJ, tipos, datas e valores inventados). Nenhum dado real, senha ou chave: o módulo só usa a chave pública do Supabase (não é carregada aqui). */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8'), arr = a => Array.from(a), dup = o => JSON.parse(JSON.stringify(o));
const sp = s => String(s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();   /* o formato de moeda do navegador usa espaço sem quebra */
const N = v => String(v == null ? '' : v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const SEG_SEM = '__sem__';

/* empresas e pagamentos FICTÍCIOS (valores em reais). Contratos: Riscos de Engenharia 1.000.000 + Vida em Grupo 200.000 + Garantia 500.000 = 1.700.000; Patrimonial não tem valor de contrato */
const RE = 'Riscos de Engenharia', VG = 'Vida em Grupo', GA = 'Garantia (Performance Bond)', PA = 'Patrimonial';
const EMPS = [
  { id: 'e1', codigo: 'T01', razao_social: 'ALFA SEGUROS TESTE LTDA', cnpj: '11222333000181', tipos: [RE, VG], ativo: true, valor_contrato_tipos: { [RE]: 1000000, [VG]: 200000 } },
  { id: 'e2', codigo: 'T02', razao_social: 'BETA GARANTIAS TESTE SA', cnpj: '44555666000199', tipos: [GA, PA], ativo: true, valor_contrato_tipos: { [GA]: 500000 } }];
const PAGS = [
  ['p1', 'e1', RE, '2026-03-10', 250000], ['p2', 'e1', VG, '2026-04-05', 50000], ['p3', 'e2', GA, '2026-05-15', 125000], ['p4', 'e1', RE, '2026-06-10', 250000], ['p5', 'e1', RE, '2026-06-10', 100000],
  ['p6', 'e2', PA, '2026-07-01', 30000], ['p7', 'e2', '', '2026-07-02', 10000], ['p8', 'e1', VG, '2026-08-05', 200000], ['p9', 'e1', RE, '2026-09-10', 300000]]
  .map(([id, e, tipo, d, v], i) => ({ id, empresa_id: e, tipo, data_pagamento: d, valor: v, parcela: i + 1, obs: '', comprovante_path: i % 2 ? 'x/' + id + '.pdf' : '', comprovante_nome: i % 2 ? id + '.pdf' : '', criado_em: '2026-12-01T10:' + String(10 + i) + ':00Z' }));
/* o que a conta deve dar (conferido à mão): data → [pagos no dia dentro dos contratos, acumulado, % pago, % que falta] — em reais */
const ESPERADO = [['2026-03-10', 250000, 250000, 14.7, 85.3], ['2026-04-05', 50000, 300000, 17.6, 82.4], ['2026-05-15', 125000, 425000, 25, 75], ['2026-06-10', 350000, 775000, 45.5, 54.5], ['2026-08-05', 150000, 925000, 54.4, 45.6], ['2026-09-10', 300000, 1225000, 72, 28]];

function mundo(opt = {}) {
  const els = {}, charts = [], mk = id => ({ id, innerHTML: '', value: '', textContent: '', className: '', style: {}, dataset: {}, tagName: 'DIV', classList: { contains: () => false, add() { }, remove() { } }, contains: () => false, addEventListener() { }, focus() { }, querySelector: () => null, querySelectorAll: () => [], insertAdjacentHTML(_, h) { this.innerHTML += h }, setAttribute() { } }), el = id => els[id] || (els[id] = mk(id));
  const VIEW = el('VIEW'), dark = !!opt.dark;
  const ctx = { document: { querySelector: s => /data-view="seguros"/.test(s) ? VIEW : null, querySelectorAll: () => [], getElementById: id => id == 'VIEW' ? null : el(id), activeElement: null, addEventListener() { }, createElement: () => mk('x'), body: el('body'), documentElement: { classList: { contains: c => c == 'dark' && dark } } },
    console, setTimeout: () => 0, clearTimeout() { }, localStorage: { getItem: () => null, setItem() { } }, Intl, Date, Math, JSON };
  ctx.window = ctx; ctx.self = ctx; ctx.N = N; ctx.$ = s => null; ctx.PERM = { tem: k => (opt.perms || ['seg.ver', 'seg.lancar', 'seg.excluir']).includes(k) };
  ctx.saveAs = async () => { }; ctx.mo = () => { }; ctx.closeMd = () => { }; ctx.dlg = () => { }; ctx.sb_ = null; ctx.NFV = {}; ctx.XR = {}; ctx.XP = {};
  ctx.Chart = function (cv, cfg) { const c = { cv, cfg, destroyed: false }; charts.push(c); this.destroy = () => { c.destroyed = true } };
  vm.createContext(ctx); vm.runInContext(ler('js/core/seguros_dados.js'), ctx, { filename: 'seguros_dados.js' });
  ctx.__E = opt.E || EMPS; ctx.__P = opt.P || PAGS; ctx.__VC = opt.vcOk !== false; ctx.__OK = opt.ok !== false;
  vm.runInContext("SEG.obsOk = true; SEG.vcOk = __VC; SEG.E = __E.map(r => SEG.deE(r)); SEG.P = __P.map(r => SEG.deP(r)); SEG.ok = __OK; SEG.catOk = false;", ctx);
  vm.runInContext(ler('js/modulos/seguros.js'), ctx, { filename: 'seguros.js' });
  const seg = vm.runInContext('SEG', ctx), s = ctx.seguros;
  const cfg = () => { const c = charts.filter(x => !x.destroyed).pop(); return c && c.cfg };
  return { ctx, els, seg, s, charts, cfg, kpis: () => arr(els['sg-k'].innerHTML.matchAll(/data-kpi="(\w+)"/g)).map(m => m[1]), box: () => els['sg-g'].innerHTML, txt: id => sp(els[id].innerHTML.replace(/<[^>]+>/g, ' ')),
    L: opt2 => seg.linhasTodas() };
}
const mostra = (T, fn) => { T.s._r(); if (fn) fn(T); return T };

test('DM(1) · SEG.avanco: pontos por data de pagamento, acumulado limitado ao contrato de cada tipo, % pago (para baixo) e % que falta (para cima) somam 100', () => {
  const T = mundo(), A = dup(T.seg.avanco(T.L())), R = T.seg.resumo(T.L());
  assert.equal(A.ctrC, 170000000, 'total a pagar = soma dos contratos: R$ 1.700.000,00'); assert.equal(A.dentroC, 122500000); assert.equal(A.pendC, 47500000);
  assert.equal(A.pct, 72); assert.equal(A.falta, 28); assert.deepEqual([A.dentroC, A.pendC], [R.dentroC, R.pendC], 'a mesma conta do resumo (cartão Saldo a pagar)');
  assert.deepEqual(A.pontos.map(p => [p.d, p.diaC / 100, p.c / 100, p.pct, p.falta]), ESPERADO, 'um ponto por data, na ordem das datas');
  assert.deepEqual(A.pontos.map(p => p.n), [1, 1, 1, 2, 1, 1], 'a data com dois pagamentos vira um ponto só'); assert.deepEqual(A.pontos.map(p => +(p.pct + p.falta).toFixed(1)), Array(6).fill(100));
  assert.deepEqual(A.pontos.map(p => p.pendC / 100), [1450000, 1400000, 1275000, 925000, 775000, 475000]);
  assert.deepEqual(A.fora, { n: 2, c: 4000000 }, 'Patrimonial (sem contrato) e o pagamento sem tipo ficam de fora: R$ 30.000 + R$ 10.000');
});
test('DM(2) · o pagamento a maior não passa de 100%: cada contrato conta só até o valor dele, na hora certa', () => {
  const T = mundo(), L = T.L().filter(l => l.tipo == VG), A = dup(T.seg.avanco(L));
  assert.equal(A.ctrC, 20000000); assert.deepEqual(A.pontos.map(p => [p.d, p.diaC / 100, p.c / 100, p.pct]), [['2026-04-05', 50000, 50000, 25], ['2026-08-05', 150000, 200000, 100]], 'R$ 250.000 pagos num contrato de R$ 200.000: o último ponto conta só R$ 150.000');
  assert.equal(A.pendC, 0); assert.equal(A.falta, 0); assert.equal(A.pct, 100); assert.equal(T.seg.resumo(L).nMais, 1, 'o resumo marca o tipo como pago a maior');
  const B = dup(T.seg.avanco(T.L().filter(l => l.tipo == RE))); assert.equal(B.pct, 90); assert.equal(B.falta, 10);
  const X = mundo({ P: PAGS.filter(p => p.tipo == VG).concat([{ ...PAGS[0], id: 'p20', tipo: VG, data_pagamento: '2026-10-01', valor: 20000, criado_em: '2026-12-02T10:00:00Z' }]) }), C = dup(X.seg.avanco(X.L().filter(l => l.tipo == VG)));
  assert.deepEqual(C.pontos.map(p => [p.d, p.diaC / 100, p.c / 100, p.pct]), [['2026-04-05', 50000, 50000, 25], ['2026-08-05', 150000, 200000, 100], ['2026-10-01', 0, 200000, 100]], 'pagamento depois de o contrato já estar quitado: não conta, e o % não volta atrás');
  assert.equal(C.dentroC, 20000000); assert.equal(C.pendC, 0);
});
test('DM(3) · arredondamento em décimos, em centavos inteiros: 100% só quando nada falta; 1 centavo a menos é 99,9%; metades exatas não viram 49,9', () => {
  const mk = (ctr, ...v) => mundo({ E: [{ ...EMPS[0], tipos: [RE], valor_contrato_tipos: { [RE]: ctr } }], P: v.map((x, i) => ({ id: 'q' + i, empresa_id: 'e1', tipo: RE, data_pagamento: '2026-0' + (i + 1) + '-10', valor: x, parcela: i + 1, obs: '' })) }),
    f = (ctr, ...v) => { const T = mk(ctr, ...v); return dup(T.seg.avanco(T.L())) };
  const a = f(300, 99.99); assert.equal(a.pct, 33.3); assert.equal(a.falta, 66.7); assert.equal(f(300, 299.99).pct, 99.9, 'falta 1 centavo'); assert.equal(f(300, 299.99).falta, 0.1); assert.equal(f(300, 300).pct, 100); assert.equal(f(300, 300).falta, 0);
  assert.equal(f(3000000, 2100000).pct, 70, '70% exato (sem o ruído de 70,00000000000001)'); assert.equal(f(3000000, 1500000).pct, 50); assert.equal(f(3000000, 1500000, 1000000).pct, 83.3); assert.equal(f(3000000, 1500000, 1000000).falta, 16.7);
  assert.equal(f(300, 0.01).pct, 0, 'um centavo de R$ 300 é 0,0003%: fica 0'); assert.equal(f(300, 0.01).falta, 100, 'e a falta arredonda para cima: 100 (o pct + falta = 100)'); assert.equal(f(300, 0.01).dentroC, 1);
});
test('DM(4) · a ordem dos pagamentos na lista não muda nada, e pagamento sem data não some da conta', () => {
  const T = mundo(), um = dup(T.seg.avanco(T.L())), T2 = mundo({ P: PAGS.slice().reverse() }), dois = dup(T2.seg.avanco(T2.L())); assert.deepEqual(dois, um, 'lista invertida: o mesmo gráfico');
  const T3 = mundo({ P: PAGS.slice().sort((a, b) => (a.id < b.id ? 1 : -1)) }); assert.deepEqual(dup(T3.seg.avanco(T3.L())), um);
  const sd = dup(T.seg.avanco([{ vcC: 100000, pags: [{ dp: '2026-05-01', v: 10 }, { v: 5 }] }])); assert.deepEqual(sd.pontos.map(p => p.d), ['', '2026-05-01'], 'pagamento sem data não some da conta: fica antes de todas as datas'); assert.equal(sd.dentroC, 1500);
  assert.equal(um.pontos[um.pontos.length - 1].c, um.dentroC, 'o último ponto fecha com o total pago dentro dos contratos'); assert.equal(um.pontos[um.pontos.length - 1].pct, um.pct);
});
test('DM(5) · sem contrato nenhum ou sem linhas: nada a pagar a acompanhar (zeros, sem pontos, nada dividido por zero)', () => {
  const T = mundo({ E: [{ ...EMPS[1], valor_contrato_tipos: {} }] }), A = dup(T.seg.avanco(T.L()));
  assert.deepEqual([A.ctrC, A.dentroC, A.pendC, A.pct, A.falta, A.pontos.length], [0, 0, 0, 0, 0, 0]); assert.equal(A.fora.n, 3, 'os pagamentos desta empresa ficam todos de fora'); assert.equal(A.fora.c, 16500000);
  const V = dup(T.seg.avanco([])); assert.deepEqual([V.ctrC, V.pct, V.falta, V.pontos.length, V.fora.n], [0, 0, 0, 0, 0]); const W = dup(T.seg.avanco(undefined)); assert.equal(W.ctrC, 0);
  const U = mundo({ P: [] }), B = dup(U.seg.avanco(U.L())); assert.equal(B.ctrC, 170000000, 'contratos sem nenhum pagamento'); assert.deepEqual([B.dentroC, B.pendC, B.pct, B.falta, B.pontos.length], [0, 170000000, 0, 100, 0]);
});

test('DM(6) · cartões: saem Empresas, Tipos de seguro e Pagamentos nas duas abas; ficam Valor dos contratos, Total pago e Saldo a pagar (Empresas) e só Total pago (Pagamentos)', () => {
  const T = mostra(mundo()); assert.deepEqual(T.kpis(), ['contrato', 'total', 'saldo'], 'aba Empresas com o valor do contrato no banco'); const k = T.txt('sg-k');
  for (const t of ['Empresas', 'Tipos de seguro']) assert.ok(!k.includes(t), 'sem o cartão ' + t); assert.ok(!/(^| )Pagamentos( |$)/.test(k), 'sem o cartão Pagamentos'); assert.match(k, /Valor dos contratos R\$ 1\.700\.000,00/); assert.match(k, /Total pago R\$ 1\.315\.000,00/); assert.match(k, /Saldo a pagar R\$ 425\.000,00/);
  assert.match(k, /72% do contrato já pago/, 'o cartão Saldo a pagar e o gráfico dizem o mesmo %'); assert.ok(/lg:grid-cols-3/.test(T.els['sg-k'].className));
  T.s.tab('pag'); assert.deepEqual(T.kpis(), ['total'], 'aba Pagamentos: só o Total pago'); assert.match(T.txt('sg-k'), /Total pago R\$ 1\.315\.000,00/);
  const S = mostra(mundo({ vcOk: false })); assert.deepEqual(S.kpis(), ['total'], 'sem o SQL do valor do contrato: só o Total pago');
  const C = mundo({ ok: false }); C.s._r(); assert.deepEqual(C.kpis(), ['total'], 'carregando: só o Total pago'); assert.equal(C.box(), '', 'e nenhum gráfico'); assert.equal(C.charts.length, 0);
  const R = mostra(mundo()); assert.equal(R.charts.length, 1); R.seg.ok = false; R.s.q('x'); assert.equal(R.box(), '', 'se os dados somem (recarregando), o gráfico some junto'); assert.equal(R.charts.filter(x => !x.destroyed).length, 0); assert.deepEqual(R.kpis(), ['total']);
});
test('DM(16) · a tabela, o Excel e as regras de dados não mudaram: as linhas da aba Empresas seguem as mesmas (empresa × tipo) e os totais batem com os cartões', () => {
  const T = mostra(mundo()), h = T.els['sg-t'].innerHTML; assert.equal(arr(h.matchAll(/ data-tipo>/g)).length, 4, 'quatro tipos cadastrados = quatro linhas de tipo'); for (const t of ['ALFA SEGUROS TESTE LTDA', 'BETA GARANTIAS TESTE SA', RE, VG, GA, PA]) assert.ok(h.includes(t), t);
  assert.equal(T.seg.resumo(T.L()).pagoC, 131500000); assert.match(T.txt('sg-k'), /último pagamento em 10\/09\/2026/);
});
test('DM(17) · documentação do pedido DM: README', () => {
  const rd = ler('README.md'), ms = ler('js/modulos/seguros.js');
  assert.match(rd, /pedido DM · V98/); assert.ok(rd.indexOf('pedido DM · V98') < rd.indexOf('pedido DL · V97'), 'o mais novo primeiro'); assert.match(rd, /Avanço dos pagamentos/);
  assert.match(ms, /pedido DM/, 'o módulo documenta o pedido'); assert.doesNotMatch(ms, /Cartões no topo \(Empresas · Tipos de seguro · Pagamentos/, 'a documentação do topo do módulo foi atualizada');
});
