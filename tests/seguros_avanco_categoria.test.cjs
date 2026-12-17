/* Pedido DO (V100) · Seguros: o gráfico "Avanço de pagamento por categoria de seguro" passa a ser de BARRAS HORIZONTAIS (modelo que você mandou): uma barra para cada categoria (tipo de seguro, com o fornecedor entre
   parênteses) que tem valor de contrato, com o % já pago do contrato; no lugar do gráfico de linhas da V99. A aba "Pagamentos realizados" continua sem gráfico.
   Cobre o cálculo (js/core/seguros_dados.js: SEG.avancoLinhas — centavos, teto de 100%, 2 casas arredondadas para baixo, categorias sem contrato) e a tela (js/modulos/seguros.js: configuração do Chart.js, rótulos "Tipo (Fornecedor)",
   cores, filtros, avisos). O banco e o Chart.js são simulados em memória. TODOS OS DADOS SÃO FICTÍCIOS (empresas, CNPJ, tipos, datas e valores inventados). Nenhum dado real, senha ou chave. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8'), arr = a => Array.from(a), dup = o => JSON.parse(JSON.stringify(o));
const sp = s => String(s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();   /* o formato de moeda do navegador usa espaço sem quebra */
const N = v => String(v == null ? '' : v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const SEG_SEM = '__sem__';

/* fornecedores FICTÍCIOS. Contratos (R$) e o que já foi pago:
   ALFA SEGUROS TESTE S.A.: Riscos de Engenharia 6.000.000 (pago 3.000.000 = 50%)
   BETA GLOBAL SEGUROS TESTE LTDA: RC Riscos Ambientais 3.000.000 (1.000.000 = 33,33%) · RC Profissional 3.000.000 (1.000.000 = 33,33%)
   GAMA CORPORATIVOS TESTE S.A.: RC Obra 10.000.000 (4.999.000 = 49,99%)
   DELTA GARANTIAS TESTE SA: Garantia para Execução 5.000.000 (2.000.000 = 40%) · Vida em Grupo 100.000 (pago 130.000 em 2 pagamentos = 100% e a maior) · Seguro Fiança (sem valor de contrato, 10.000 pagos) · e um pagamento sem tipo (5.000)
   SIGMA Companhia Nacional de Seguros Teste: Patrimonial (sem valor de contrato e sem pagamentos) */
const RE = 'Riscos de Engenharia', RA = 'RC Riscos Ambientais', RP = 'RC Profissional', RO = 'RC Obra', GE = 'Garantia para Execução', VG = 'Vida em Grupo', SF = 'Seguro Fiança', PA = 'Patrimonial';
const EMPS = [
  { id: 'e1', codigo: 'T01', razao_social: 'ALFA SEGUROS TESTE S.A.', cnpj: '11222333000181', tipos: [RE], ativo: true, valor_contrato_tipos: { [RE]: 6000000 } },
  { id: 'e2', codigo: 'T02', razao_social: 'BETA GLOBAL SEGUROS TESTE LTDA', cnpj: '44555666000199', tipos: [RA, RP], ativo: true, valor_contrato_tipos: { [RA]: 3000000, [RP]: 3000000 } },
  { id: 'e3', codigo: 'T03', razao_social: 'GAMA CORPORATIVOS TESTE S.A.', cnpj: '77888999000100', tipos: [RO], ativo: true, valor_contrato_tipos: { [RO]: 10000000 } },
  { id: 'e4', codigo: 'T04', razao_social: 'DELTA GARANTIAS TESTE SA', cnpj: '12345678000195', tipos: [GE, VG, SF], ativo: true, valor_contrato_tipos: { [GE]: 5000000, [VG]: 100000 } },
  { id: 'e5', codigo: 'T05', razao_social: 'SIGMA Companhia Nacional de Seguros Teste', cnpj: '98765432000198', tipos: [PA], ativo: false, valor_contrato_tipos: {} }];
const PAGS = [
  ['p1', 'e1', RE, '2026-02-10', 3000000], ['p2', 'e2', RA, '2026-03-10', 1000000], ['p3', 'e2', RP, '2026-03-10', 1000000], ['p4', 'e3', RO, '2026-04-10', 4999000], ['p5', 'e4', GE, '2026-05-10', 2000000],
  ['p6', 'e4', VG, '2026-05-12', 100000], ['p7', 'e4', VG, '2026-06-12', 30000], ['p8', 'e4', SF, '2026-06-20', 10000], ['p9', 'e4', '', '2026-06-21', 5000]]
  .map(([id, e, tipo, d, v], i) => ({ id, empresa_id: e, tipo, data_pagamento: d, valor: v, parcela: i + 1, obs: '', comprovante_path: i % 2 ? 'x/' + id + '.pdf' : '', comprovante_nome: i % 2 ? id + '.pdf' : '', criado_em: '2026-12-01T10:' + String(10 + i) + ':00Z' }));
const ROT = ['Riscos de Engenharia (ALFA)', 'RC Riscos Ambientais (BETA GLOBAL)', 'RC Profissional (BETA GLOBAL)', 'RC Obra (GAMA CORPORATIVOS TESTE)', 'Garantia para Execução (DELTA GARANTIAS TESTE)', 'Vida em Grupo (DELTA GARANTIAS TESTE)'];
const PCT = [50, 33.33, 33.33, 49.99, 40, 100];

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
const d0 = T => T.cfg().data.datasets[0];

test('DO(1) · SEG.avancoLinhas: uma barra por categoria (empresa × tipo) COM valor de contrato, na ordem da tela, com o % pago do contrato; os tipos sem valor não viram barra', () => {
  const T = mundo(), A = dup(T.seg.avancoLinhas(T.L()));
  assert.deepEqual(A.barras.map(b => [b.tipo, b.e.razao.split(' ')[0]]), [[RE, 'ALFA'], [RA, 'BETA'], [RP, 'BETA'], [RO, 'GAMA'], [GE, 'DELTA'], [VG, 'DELTA']], 'a ordem da tabela (empresa, depois os tipos dela)');
  assert.deepEqual(A.barras.map(b => b.pct), PCT); assert.deepEqual(A.barras.map(b => b.vcC / 100), [6000000, 3000000, 3000000, 10000000, 5000000, 100000]); assert.deepEqual(A.barras.map(b => b.c / 100), [3000000, 1000000, 1000000, 4999000, 2000000, 130000]);
  assert.deepEqual(A.barras.map(b => b.dentroC / 100), [3000000, 1000000, 1000000, 4999000, 2000000, 100000], 'o pago conta só até o contrato'); assert.deepEqual(A.barras.map(b => b.pendC / 100), [3000000, 2000000, 2000000, 5001000, 3000000, 0]); assert.deepEqual(A.barras.map(b => b.maisC / 100), [0, 0, 0, 0, 0, 30000], 'o excesso fica à parte');
  assert.deepEqual(A.barras.map(b => b.quitado), [false, false, false, false, false, true]); assert.deepEqual(A.barras.map(b => b.n), [1, 1, 1, 1, 1, 2]); assert.equal(A.barras[5].ult, '2026-06-12'); assert.equal(A.barras[0].e.razao, 'ALFA SEGUROS TESTE S.A.', 'cada barra traz a empresa');
  assert.deepEqual(Object.keys(A), ['barras'], 'só as barras: a lista dos tipos sem valor saiu junto com o aviso (pedido DP)'); assert.ok(!A.barras.some(b => b.tipo == SF || b.tipo == PA), 'tipos sem valor de contrato: não dá para medir o avanço, não viram barra');
  const R = T.seg.resumo(T.L()); assert.equal(A.barras.reduce((t, b) => t + b.dentroC, 0), R.dentroC, 'a soma das barras fecha com o resumo (cartão Saldo a pagar)'); assert.equal(A.barras.reduce((t, b) => t + b.vcC, 0), R.ctrC);
  assert.ok(!A.barras.some(b => !b.tipo), 'o pagamento sem tipo não é categoria');
});
test('DO(2) · o % tem 2 casas, em centavos inteiros e arredondado para BAIXO: 100,00% só quando nada falta', () => {
  const f = (ctr, ...v) => { const T = mundo({ E: [{ ...EMPS[0], valor_contrato_tipos: { [RE]: ctr } }], P: v.map((x, i) => ({ id: 'q' + i, empresa_id: 'e1', tipo: RE, data_pagamento: '2026-0' + (i + 1) + '-10', valor: x, parcela: i + 1, obs: '' })) }); return dup(T.seg.avancoLinhas(T.L()).barras[0]) };
  assert.equal(f(300, 100).pct, 33.33); assert.equal(f(300, 200).pct, 66.66); assert.equal(f(300, 299.99).pct, 99.99, '1 centavo a menos'); assert.equal(f(300, 299.99).quitado, false); assert.equal(f(300, 299.99).pendC, 1);
  assert.equal(f(300, 300).pct, 100); assert.equal(f(300, 300).quitado, true); assert.equal(f(300, 0.01).pct, 0, '0,0033%: fica 0,00'); assert.equal(f(300, 0.01).quitado, false);
  assert.equal(f(3000000, 2100000).pct, 70, '70% exato'); assert.equal(f(3000000, 1500000, 1000000).pct, 83.33); assert.equal(f(10000000, 4999000).pct, 49.99); assert.equal(f(300).pct, 0, 'sem pagamento: 0'); assert.equal(f(300).n, 0);
  const a = f(300, 250, 100); assert.deepEqual([a.pct, a.dentroC, a.maisC, a.pendC, a.quitado], [100, 30000, 5000, 0, true], 'pagou a maior: 100% e o excesso à parte');
});
test('DO(3) · sem linhas, sem contrato ou linhas que não são categoria: nada de barras e sem erro', () => {
  const T = mundo({ E: [{ ...EMPS[3], valor_contrato_tipos: {} }] }), A = dup(T.seg.avancoLinhas(T.L())); assert.equal(A.barras.length, 0);
  assert.deepEqual(dup(T.seg.avancoLinhas([])), { barras: [] }); assert.deepEqual(dup(T.seg.avancoLinhas(undefined)), { barras: [] });
  const V = mundo({ E: [{ ...EMPS[0], tipos: [], valor_contrato_tipos: {} }] }); assert.deepEqual(dup(V.seg.avancoLinhas(V.L())), { barras: [] }, 'empresa sem tipo: a linha “vazio” não é categoria');
  const Z = mundo(), z = dup(Z.seg.avancoLinhas([{ kind: 'tipo', tipo: 'X', e: { razao: 'Y' }, vcC: 0, c: 500, pags: [], n: 1, ult: '2026-01-01' }]).barras.map(b => [b.pct, b.quitado, b.maisC])); assert.deepEqual(z, [[0, false, 500]], 'contrato de valor zero: sem divisão por zero');
});
test('DO(4) · gráfico: barras horizontais, uma por categoria, com o rótulo “Tipo (Fornecedor)” e o % pago', () => {
  const T = mostra(mundo()), c = T.cfg(); assert.equal(c.type, 'bar'); assert.equal(c.options.indexAxis, 'y', 'barras na horizontal'); assert.equal(T.charts.length, 1); assert.equal(c.data.datasets.length, 1);
  assert.deepEqual(arr(c.data.labels), ROT); assert.deepEqual(arr(d0(T).data), PCT); assert.equal(d0(T).label, 'Percentual pago (%)'); assert.equal(c.options.plugins.legend.display, false, 'uma série só: sem legenda'); assert.equal(c.options.maintainAspectRatio, false);
  const x = c.options.scales.x, y = c.options.scales.y; assert.equal(x.min, 0); assert.equal(x.max, 100, 'a escala vai até 100%: dá para ver quanto falta'); assert.equal(x.title.display, true); assert.equal(x.title.text, 'Percentual pago (%)'); assert.equal(x.ticks.stepSize, 10);
  assert.deepEqual(arr(x.grid.borderDash), [4, 4], 'grade pontilhada'); assert.equal(y.grid.display, false); assert.equal(y.ticks.autoSkip, false, 'todos os nomes aparecem'); assert.equal(c.options.plugins.tooltip.callbacks.title([]), ''); assert.ok(c.options.layout.padding.right >= 70, 'espaço à direita para o % da barra de 100% não ser cortado');
});
test('DO(5) · cores (azul do CSD; verde quando quitou) e rótulos de % na ponta das barras, nos dois temas', () => {
  const T = mostra(mundo()), c = T.cfg(), d = d0(T); assert.deepEqual(arr(d.backgroundColor), ['#0F62AC', '#0F62AC', '#0F62AC', '#0F62AC', '#0F62AC', '#059669'], 'azul forte do CSD; a quitada em verde');
  const D = mostra(mundo({ dark: true })); assert.deepEqual(arr(d0(D).backgroundColor), ['#3987e5', '#3987e5', '#3987e5', '#3987e5', '#3987e5', '#34d399']);
  const dl = c.options.plugins.datalabels; assert.equal(dl.anchor, 'end'); assert.equal(dl.align, 'end'); assert.equal(dl.clamp, false); assert.deepEqual([50, 33.33, 49.99, 40, 0].map((v, i) => dl.formatter(v, { dataIndex: i })), ['50,00%', '33,33%', '49,99%', '40,00%', '0,00%'], '2 casas, vírgula decimal');
  assert.equal(dl.formatter(100, { dataIndex: 5 }), '100,00% ✔', 'quitou: ✔ (a cor não é o único sinal)'); assert.equal(dl.formatter(100, { dataIndex: 0 }), '100,00%', 'o ✔ vem da categoria, não do número');
  assert.equal(dl.color, '#334155'); assert.equal(D.cfg().options.plugins.datalabels.color, '#cbd5e1'); assert.equal(c.options.scales.x.grid.color, '#e2e8f0'); assert.equal(D.cfg().options.scales.x.grid.color, '#334155');
});
test('DO(6) · balão: tipo e razão social completa, pago de quanto, quanto falta, pagamento a maior e nº de pagamentos', () => {
  const T = mostra(mundo()), tt = T.cfg().options.plugins.tooltip.callbacks, i = n => [{ dataIndex: n }];
  assert.deepEqual(arr(tt.title(i(0))), [RE, 'ALFA SEGUROS TESTE S.A.']); assert.deepEqual(arr(tt.label({ dataIndex: 0 })).map(sp), ['Pago: R$ 3.000.000,00 de R$ 6.000.000,00 (50,00%)', 'Falta pagar: R$ 3.000.000,00', '1 pagamento · último em 10/02/2026']);
  assert.deepEqual(arr(tt.label({ dataIndex: 5 })).map(sp), ['Pago: R$ 100.000,00 de R$ 100.000,00 (100,00%)', '✔ total do contrato pago', 'Pago a maior: R$ 30.000,00', '2 pagamentos · último em 12/06/2026']); assert.deepEqual(arr(tt.title(i(3))), [RO, 'GAMA CORPORATIVOS TESTE S.A.']);
  assert.deepEqual(arr(tt.label({ dataIndex: 3 })).map(sp), ['Pago: R$ 4.999.000,00 de R$ 10.000.000,00 (49,99%)', 'Falta pagar: R$ 5.001.000,00', '1 pagamento · último em 10/04/2026']);
  const S = mostra(mundo({ P: [] })), t2 = S.cfg().options.plugins.tooltip.callbacks; assert.deepEqual(arr(t2.label({ dataIndex: 0 })).map(sp), ['Pago: R$ 0,00 de R$ 6.000.000,00 (0,00%)', 'Falta pagar: R$ 6.000.000,00', 'nenhum pagamento ainda']);
});
test('DO(7) · nome do fornecedor no rótulo: a razão social até a primeira palavra genérica (Seguros, S.A., Ltda, Companhia…); nomes compridos são cortados e o balão mostra tudo', () => {
  const mk = (razao, tipo = RE) => { const T = mostra(mundo({ E: [{ ...EMPS[0], razao_social: razao, tipos: [tipo], valor_contrato_tipos: { [tipo]: 1000 } }], P: [] })); return arr(T.cfg().data.labels)[0] };
  assert.equal(mk('ZETA MINAS BRASIL SEGUROS S.A.'), 'Riscos de Engenharia (ZETA MINAS BRASIL)'); assert.equal(mk('Sigma Companhia Nacional de Seguros'), 'Riscos de Engenharia (Sigma)'); assert.equal(mk('Ômega Corporativos, Seguros S/A'), 'Riscos de Engenharia (Ômega Corporativos)');
  assert.equal(mk('PI Garantias Ltda.'), 'Riscos de Engenharia (PI Garantias)'); assert.equal(mk('Zeta Seguros, S.A.'), 'Riscos de Engenharia (Zeta)', 'vírgula depois da palavra genérica'); assert.equal(mk('Seguradora Lambda'), 'Riscos de Engenharia (Seguradora Lambda)', 'a primeira palavra fica mesmo se for genérica'); assert.equal(mk('Delta'), 'Riscos de Engenharia (Delta)');
  const L = mk('NOME DE FORNECEDOR MUITO COMPRIDO PARA TESTAR O CORTE DO RÓTULO SEGUROS S.A.'); assert.ok(/\(NOME DE FORNECEDOR MUITO C…\)$/.test(L) || /…\)$/.test(L), 'razão curta cortada em 24 caracteres: ' + L); assert.equal(L.slice(L.indexOf('(') + 1, -1).length, 24);
  const tipo = 'TIPO DE SEGURO COM UM NOME ABSURDAMENTE COMPRIDO PARA TESTAR'; const M = mk('ALFA SEGUROS S.A.', tipo); assert.equal(M, tipo.slice(0, 37) + '… (ALFA)', 'tipo cortado em 38 caracteres'); assert.equal(M.split(' (')[0].length, 38);
  const T = mostra(mundo({ E: [{ ...EMPS[0], razao_social: 'NOME DE FORNECEDOR MUITO COMPRIDO PARA TESTAR O CORTE DO RÓTULO SEGUROS S.A.' }], P: [] })); assert.equal(arr(T.cfg().options.plugins.tooltip.callbacks.title([{ dataIndex: 0 }]))[1], 'NOME DE FORNECEDOR MUITO COMPRIDO PARA TESTAR O CORTE DO RÓTULO SEGUROS S.A.');
});
test('DO(8) · cartão-resumo: só o título e o % do total geral (sem legenda nem avisos — pedido DP); altura conforme o nº de barras', () => {
  const T = mostra(mundo()), b = T.box(), t = T.txt('sg-g'); assert.match(t, /Avanço de pagamento por categoria de seguro/);
  assert.match(b, /data-av-pct>44,6% pago</); assert.equal(t, 'Avanço de pagamento por categoria de seguro 44,6% pago', 'nada além do título e do resumo');
  assert.match(b, /<canvas id="sg-av" role="img" aria-label="Gráfico de barras do avanço de pagamento por categoria de seguro: 6 categorias, 44,6% do total a pagar já pago"/); assert.match(b, /style="height:330px"/, '6 barras: 40 px cada + 90'); assert.ok(!/text-emerald/.test(b.slice(b.indexOf('data-av-pct') - 140, b.indexOf('data-av-pct'))));
  T.s.fl('e', 'e2'); assert.match(T.box(), /style="height:220px"/, '2 barras: 40 × 2 + 90 = 170, mas o mínimo é 220 px'); T.s.lm(); T.s.fl('t', RE); assert.match(T.box(), /style="height:220px"/, 'mínimo de 220 px'); assert.equal(T.txt('sg-g'), 'Avanço de pagamento por categoria de seguro 50% pago', 'só o tipo RE: 3.000.000 de 6.000.000');
  T.s.lm(); T.s.fl('t', SF); assert.match(T.box(), /data-avanco="sem-contrato"/, 'só categoria sem valor: sem gráfico'); assert.equal(T.cfg(), undefined);
});
test('DO(9) · filtros: empresa, tipo, situação e busca refazem as barras; sem filtro (Limpar) voltam todas', () => {
  const T = mostra(mundo()); T.s.fl('e', 'e4'); assert.deepEqual(arr(T.cfg().data.labels), ['Garantia para Execução (DELTA GARANTIAS TESTE)', 'Vida em Grupo (DELTA GARANTIAS TESTE)']); assert.deepEqual(arr(d0(T).data), [40, 100]); assert.match(T.box(), /data-av-pct>41,1% pago</, '2.100.000 de 5.100.000: só o que está filtrado');
  T.s.lm(); T.s.fl('t', RP); assert.deepEqual(arr(T.cfg().data.labels), ['RC Profissional (BETA GLOBAL)']);
  T.s.lm(); T.s.q('chubb'); assert.equal(T.cfg(), undefined, 'busca sem resultado'); T.s.lm(); T.s.q('beta'); assert.deepEqual(arr(d0(T).data), [33.33, 33.33]); assert.equal(T.charts.filter(x => !x.destroyed).length, 1, 'um gráfico só na tela');
  T.s.lm(); T.s.fl('s', 'inativa'); assert.match(T.box(), /data-avanco="sem-contrato"/); T.s.lm(); T.s.fl('t', SEG_SEM); assert.equal(T.cfg(), undefined, 'só pagamento sem tipo: nenhuma categoria'); T.s.lm(); assert.equal(arr(T.cfg().data.labels).length, 6);
});
test('DO(10) · aba Pagamentos realizados: sem gráfico (e ao voltar para Empresas o gráfico volta, sem sobrar um gráfico antigo)', () => {
  const T = mostra(mundo()); assert.equal(T.charts.length, 1); T.s.tab('pag'); assert.equal(T.box(), '', 'nada no lugar do gráfico'); assert.equal(T.charts.filter(x => !x.destroyed).length, 0, 'o gráfico foi destruído'); assert.deepEqual(T.kpis(), ['total']); assert.match(T.els['sg-t'].innerHTML, /<table/);
  T.s.fl('e', 'e1'); assert.equal(T.box(), ''); T.s.lm(); T.s.q('a'); assert.equal(T.box(), ''); T.s.tab('emp'); assert.equal(T.charts.filter(x => !x.destroyed).length, 1); assert.match(T.box(), /Avanço de pagamento por categoria de seguro/);
  const S = mundo({ vcOk: false }); S.s._r(); S.s.tab('pag'); assert.equal(S.box(), ''); const V = mundo({ perms: ['seg.ver'] }); V.s.tab('pag'); assert.equal(V.box(), '');
});
test('DO(11) · avisos: sem o SQL do valor do contrato, sem contrato informado; contratos sem pagamento mostram as barras zeradas — sem erro', () => {
  const S = mostra(mundo({ vcOk: false })); assert.match(S.box(), /data-av-aviso>⚠ Para acompanhar o avanço em %, rode o arquivo supabase\/seguros-valor-contrato\.sql/); assert.equal(S.charts.length, 0);
  const V = mostra(mundo({ vcOk: false, perms: ['seg.ver'] })); assert.equal(V.box(), '', 'quem só vê não precisa do aviso de SQL'); assert.equal(V.charts.length, 0);
  const SC = mostra(mundo({ E: [{ ...EMPS[0], valor_contrato_tipos: {} }] })); assert.match(SC.txt('sg-g'), /Informe o valor total do contrato de pelo menos um tipo de seguro \(botão “informar” na linha do tipo, ou ao editar a empresa\)/); assert.equal(SC.charts.length, 0);
  const SV = mostra(mundo({ E: [{ ...EMPS[0], valor_contrato_tipos: {} }], perms: ['seg.ver'] })); assert.match(SV.txt('sg-g'), /Nenhum tipo de seguro com valor de contrato informado nos filtros atuais\./);
  const NP = mostra(mundo({ P: [] })); assert.deepEqual(arr(d0(NP).data), [0, 0, 0, 0, 0, 0]); assert.match(NP.box(), /data-av-pct>0% pago</); assert.equal(NP.txt('sg-g'), 'Avanço de pagamento por categoria de seguro 0% pago');
  const NE = mostra(mundo({ E: [], P: [] })); assert.match(NE.txt('sg-g'), /Informe o valor total do contrato/); assert.equal(NE.charts.length, 0);
  const C = mostra(mundo()); assert.equal(C.charts.length, 1); C.seg.ok = false; C.s.q('x'); assert.equal(C.box(), '', 'se os dados somem (recarregando), o gráfico some junto'); assert.equal(C.charts.filter(x => !x.destroyed).length, 0);
});
test('DO(12) · tudo pago: todas as barras verdes em 100,00% ✔ e o resumo em verde', () => {
  const E = [{ ...EMPS[0], valor_contrato_tipos: { [RE]: 1000 } }, { ...EMPS[2], valor_contrato_tipos: { [RO]: 500 } }], P = [['q1', 'e1', RE, 1000], ['q2', 'e3', RO, 500]].map(([id, e, tipo, v], i) => ({ id, empresa_id: e, tipo, data_pagamento: '2026-02-1' + i, valor: v, parcela: 1, obs: '' }));
  const T = mostra(mundo({ E, P })), d = d0(T); assert.deepEqual(arr(d.data), [100, 100]); assert.deepEqual(arr(d.backgroundColor), ['#059669', '#059669']); assert.match(T.box(), /data-av-pct>100% pago</); assert.match(T.box(), /text-emerald-600/); assert.equal(T.txt('sg-g'), 'Avanço de pagamento por categoria de seguro 100% pago', 'sem a linha “✔ total a pagar quitado”: o resumo em verde já diz');
  assert.equal(T.cfg().options.plugins.datalabels.formatter(100, { dataIndex: 1 }), '100,00% ✔');
});
test('DO(13) · ciclo de vida: o gráfico antigo é destruído a cada atualização; só o primeiro anima; sem Chart.js a tabela e o resumo continuam', () => {
  const T = mostra(mundo()); assert.equal(T.charts.length, 1); assert.equal(T.cfg().options.animation, undefined, 'primeira vez: animação do Chart.js'); T.s.q('a'); assert.equal(T.charts.length, 2); assert.equal(T.charts[0].destroyed, true); assert.equal(T.charts[1].destroyed, false);
  assert.equal(T.cfg().options.animation, false, 'ao digitar na busca não anima de novo (não pisca)'); const Q = mundo(); Q.ctx.Chart = function () { throw new Error('sem Chart.js') }; Q.s._r();
  assert.match(Q.box(), /Não consegui desenhar o gráfico agora/); assert.match(Q.els['sg-t'].innerHTML, /<table/, 'a tabela segue na tela'); assert.match(Q.box(), /data-av-pct>44,6% pago</, 'e o resumo também');
});
test('DO(14) · documentação e código: README, o gráfico de barras no lugar do de linhas da V99; (a versão e o sufixo dos scripts, desde o pedido DP, ficam no teste DP)', () => {
  const h = ler('index.html'), rd = ler('README.md'), ms = ler('js/modulos/seguros.js'), da = ler('js/core/seguros_dados.js');
  assert.ok(!/seguros(_dados)?\.js\?v=20261217-dt/.test(h), 'nenhum com o sufixo antigo da V99');
  assert.match(rd, /pedido DO · V100/); assert.ok(rd.indexOf('pedido DO · V100') < rd.indexOf('pedido DN · V99'), 'o mais novo primeiro'); assert.match(rd, /\*\*barras horizontais, uma por categoria de seguro — o tipo, com o fornecedor entre parênteses\*\*/);
  assert.match(ms, /\(pedidos DM, DN, DO e DP\): UMA BARRA HORIZONTAL PARA CADA CATEGORIA/); assert.match(ms, /a aba Pagamentos realizados não tem gráfico/); assert.match(da, /AVANÇO POR CATEGORIA DE SEGURO \(pedido DO\)/);
  assert.ok(!/avancoSeries/.test(ms + da) && !/FORMA = \[/.test(ms), 'o código do gráfico de linhas saiu');
});
