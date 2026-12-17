/* Pedido DD (V89) · Programação Financeira Quadrimestral: nova aba “Lançamentos” (js/modulos/fluxo_caixa.js).
   Confere: (1) a aba existe, é a terceira e só mostra o que é dela; (2) a tabela (colunas, ordem, 15 linhas à vista com rolagem, ordenação pelo ⇅); (3) o filtro por período (datas, mês, cabeçalho) e por origem;
   (4) o gráfico de colunas na vertical das SAÍDAS POR MÊS (inclui meses sem saída; bate com o total do fluxo); (5) a curva ABC (fornecedor e categoria, limites 80/95, estornos fora; sem gráfico: pedido DE);
   (6) a ND de setembro paga em dezembro conta em DEZEMBRO (data de pagamento) e NÃO em setembro; (7) segurança (texto escapado, sem gravar nada) e versão.
   Pedido DE (V90): o gráfico de Pareto saiu da curva ABC e os cartões Classe A/B/C passaram a FILTRAR a tabela ABC abaixo e, acima, a tabela de lançamentos e o gráfico de saídas por mês (testes “DE”).
   TODOS OS DADOS SÃO FICTÍCIOS (fornecedores, valores e históricos inventados). */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8'), arr = a => Array.from(a);
const N = v => String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const dt = s => new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)));

/* ---------- planilha sintética (mesma estrutura da Fluxo_de_Caixa_Quadrimestral.xlsm) ---------- */
const HP = ['FORNECEDOR', 'LOJA', 'RAZÃO SOCIAL', 'BANCO', 'TÍTULO', 'PARCELA', 'TP', 'FILIAL', 'DATA DE EMISSÃO', 'VENCIMENTO REAL', 'VALOR ORIGINAL', 'TÍTULOS A VENCER\nVALOR NOMINAL', 'Primeiro Aprovador', 'APROVADOR FINAL', 'DATA LIBERAÇÃO', 'Incluido por', 'REB  (S/N)?', 'HISTÓRICO', 'Natureza', 'Desc Natureza', 'Por tipo', 'Por tipo 2', 'CATEGORIA'];
const HO = ['FORNECEDOR', 'SETOR RESPONSÁVEL', 'COLABORADOR RESPONSÁVEL', 'PERIODO DE MEDIÇÃO', 'EMISSÃO DA NF', 'VENCIMENTO', 'DATA PREVISTA DE PAGAMENTO', 'VALOR', 'HISTÓRICO', 'CATEGORIA'];
const rowP = (r, x) => { const a = Array(23).fill(''); a[0] = String(100 + x); a[1] = '01'; a[2] = r[0]; a[4] = r[1]; a[6] = r[2]; a[7] = '01'; a[9] = dt(r[3]); a[10] = r[4]; a[11] = r[4]; a[17] = r[6]; a[22] = r[5]; return a };
const rowO = r => { const a = Array(10).fill(''); a[0] = r[0]; a[1] = r[1]; a[2] = r[2]; a[6] = dt(r[3]); a[7] = r[4]; a[8] = r[6]; a[9] = r[5]; return a };
function wbk(P, O) {
  const ap = [['', '', 'PROGRAMAÇÃO FINANCEIRA QUADRIMESTRAL'], [], [], HP]; P.forEach((r, i) => ap.push(rowP(r, i)));
  const ao = [['PROGRAMAÇÃO FINANCEIRA QUADRIMESTRAL'], [], [], HO]; O.forEach(r => ao.push(rowO(r)));
  const sheets = { 'Prog. Financeira (Protheus)': ap, 'Prog. Fin. (Outras Fontes)': ao, 'Memorial de Calculo': [['x']] }, wb = { SheetNames: Object.keys(sheets), Sheets: {} };
  wb.SheetNames.forEach(n => wb.Sheets[n] = { '!ref': 'A1', __a: sheets[n] }); return wb;
}
/* TOTVS: [fornecedor, título, tp, vencimento, valor, categoria, histórico] · Outras Fontes: [fornecedor, setor, colaborador, data prevista, valor, categoria, histórico]
   Total 10.000,00 · TOTVS 9.200,00 + Outras Fontes 800,00 · por mês: set 1.000 · out 2.250 · nov 5.500 · dez 1.250
   Por fornecedor: ALFA 5.000 (50%) · BETA 2.000 (20%) · GAMA 1.500 (15%) · DELTA 700 (7%) · OF UM 400 (4%) · OF DOIS 250 (2,5%) · CONSORCIADA X 150 (1,5%) */
const PROT = [['FORN ALFA', 'T100', 'NF', '2026-09-15', 1000, 'Serviços de Terceiros', 'Manutenção de setembro'], ['FORN ALFA', 'T101', 'NF', '2026-10-10', 2000, 'Serviços de Terceiros', 'Manutenção de outubro'],
  ['FORN ALFA', 'T102', 'NF', '2026-11-12', 2000, 'Serviços de Terceiros', 'Manutenção de novembro'], ['FORN BETA', 'T103', 'NF', '2026-11-05', 2000, 'Seguros', 'Apólice da frota'],
  ['FORN GAMA', 'T104', 'NF', '2026-11-20', 1500, 'Serviços de Terceiros', 'Consultoria'], ['FORN DELTA', 'T105', 'NF', '2026-12-10', 700, 'Folha e Benefícios', 'Folha de dezembro']];
const OUTR = [['OF UM', 'TI', 'ANA', '2026-12-02', 400, 'Serviços de Terceiros', 'Licenças anuais'], ['OF DOIS', 'OBRAS', 'CARLA', '2026-10-15', 250, 'Alimentação', 'Lanches da obra'],
  ['CONSORCIADA X', 'FINANCEIRO', 'BRUNO', '2026-12-05', 150, 'Nota de Débito', 'ND de setembro paga em dezembro']];

/* ---------- Programação numa VM: guarda o HTML da tela, os gráficos (Chart.js falso) e os ouvintes de evento; setTimeout roda na hora ---------- */
function load({ tab, semLanc, ordt } = {}) {
  const els = { 'fx-c1': {}, 'fx-c2': {}, 'fx-l1': {}, 'fx-l2': {} }, charts = [], ouv = {}, gravado = [], view = { dataset: {}, classList: { contains: () => false, add() { }, remove() { } } };
  /* a tela tem um #fx-dyn de verdade: render() troca o HTML todo; refresh() (filtros, ordenar, ABC) troca só o conteúdo do #fx-dyn — como no navegador */
  let cur = ''; const TG = '<div id="fx-dyn" class="space-y-4">', FIM = '</div></div>';
  Object.defineProperty(view, 'innerHTML', { get: () => cur, set: s => { cur = String(s); const i = cur.indexOf(TG); if (i >= 0 && cur.endsWith(FIM)) { const pre = cur.slice(0, i + TG.length); els['fx-dyn'] = { set innerHTML(v) { cur = pre + v + FIM }, get innerHTML() { return cur.slice(pre.length, -FIM.length) } } } else delete els['fx-dyn'] } });
  view.innerHTML = '';
  const Chart = Object.assign(function (el, cfg) { this.destroy = () => { Chart.destruidos++ }; charts.push({ el, cfg }) }, { defaults: { color: '#000' }, destruidos: 0 });
  const ctx = { document: { querySelector: s => s == '[data-view="fluxo"]' ? view : null, documentElement: { classList: { contains: () => false } }, getElementById: id => els[id] || null, addEventListener: (t, fn) => { (ouv[t] = ouv[t] || []).push(fn) }, hidden: false, activeElement: null },
    localStorage: { getItem: () => tab ? JSON.stringify({ tab }) : null, setItem: (k, v) => { gravado.push([k, v]) }, removeItem() { } }, setInterval() { }, setTimeout: fn => { if (typeof fn == 'function') fn() }, N, PERM: { tem: () => true }, CRT: { kpi: o => '<kpi>' + o.t + '</kpi>', titulo: () => '' },
    f: v => 'R$ ' + (+v || 0).toFixed(2), br: i => String(i).split('-').reverse().join('/'), $: () => null, Chart, saveAs: async () => { }, uLog() { }, mo() { }, closeMd() { }, dlg() { }, CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail },
    XLSX: { read: r => r.wb, utils: { decode_range: () => ({ s: { c: 0, r: 0 }, e: { c: 0, r: 0 } }), encode_range: () => 'A1', sheet_to_json: ws => ws.__a } }, FileReader: function () { },
    BASE: { ler: async () => null, gravar: async (...a) => { gravado.push(['BASE.gravar', a[0]]); return { atualizado_em: '2026-12-12T10:00:00Z' } }, cli: () => null, fdh: s => String(s) }, FXLS: { serial: (y, m) => y * 100 + m, exportar: async () => 'x' } };
  if (ordt) ctx.ORDT = ordt;
  ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx); if (!semLanc) vm.runInContext(ler('js/core/lancamentos_origem.js'), ctx); vm.runInContext(ler('js/modulos/fluxo_caixa.js'), ctx);
  return { fx: ctx.window.fluxo, view, charts, els, ouv, gravado, Chart, ctx };
}
function tela(P = PROT, O = OUTR, opt = {}) {
  const T = load(opt), x = T.fx.parse(wbk(P, O)); T.fx._.B = { ...x, par: { ...x.par, sal: { '2026-09': { inv: 1000, cmx: 500 } }, ok: true, man: true } }; T.fx.show(); return T;
}
/* Desde o pedido DF a curva ABC abre POR CATEGORIA. Os testes DD/DE foram escritos com a ABC por fornecedor, então a aba de teste (aba) já abre em fornecedor; o padrão (categoria) e a ordem das seções têm testes próprios (DF). */
const abaPadrao = (P, O, opt) => { const T = tela(P, O, opt); T.fx.t('l'); return T };
const aba = (P, O, opt) => { const T = abaPadrao(P, O, opt); T.fx.lb('f'); return T };
/* último gráfico da tela: l1 = saídas por mês (a curva ABC não tem mais gráfico; l2 fica só para provar que não existe) */
const gr = T => { const u = arr(T.charts).slice(-3), l1 = u.filter(c => c.el === T.els['fx-l1']).pop(), l2 = u.filter(c => c.el === T.els['fx-l2']).pop(); return { l1, l2 } };
const linhas = h => { const t = (h.match(/<table[^>]*data-tab="lc"[\s\S]*?<\/table>/) || [''])[0]; return arr(t.matchAll(/<tr class="border-t[^"]*">([\s\S]*?)<\/tr>/g)).map(m => arr(m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)).map(c => c[1].replace(/<[^>]+>/g, '').trim())) };
const hd = x => JSON.parse(JSON.stringify(x)); /* objetos criados dentro da VM têm outro “Array”: o deepEqual só aceita depois de passar para o mundo do teste */
const pn = t => +String(t).replace(/\./g, '').replace(',', '.'); /* “2.000,00” → 2000 (a célula da tabela usa o formato do sistema, sem “R$”) */
const abcLin = h => { const t = (h.match(/<table[^>]*data-tab="abc"[\s\S]*?<\/table>/) || [''])[0]; return arr(t.matchAll(/<tr class="border-t[^"]*">([\s\S]*?)<\/tr>/g)).map(m => arr(m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)).map(c => c[1].replace(/<[^>]+>/g, '').trim())) };

/* ---------- (1) a aba ---------- */
test('DD (1) · a aba “Lançamentos” é a TERCEIRA aba, depois do Fluxo do Mês e do Fluxo Quadrimestral', () => {
  const T = tela(), h = T.view.innerHTML, nomes = arr(h.matchAll(/onclick="fluxo\.t\('([mql])'\)">([^<]+)<\/button>/g)).map(m => [m[1], m[2]]);
  assert.deepEqual(nomes, [['m', 'Fluxo do Mês (4 semanas)'], ['q', 'Fluxo Quadrimestral'], ['l', 'Lançamentos']]);
});
test('DD (1) · abrir a aba mostra o que é dela (a ordem das seções mudou no pedido DF: ver testes DF) e some o que é do fluxo (cartões, tabela do fluxo, gráficos antigos)', () => {
  const T = aba(), h = T.view.innerHTML, ix = s => { const i = h.indexOf(s); assert.ok(i >= 0, 'falta: ' + s); return i };
  assert.ok(ix('id="fx-lf"') < ix('id="fx-lcw"') && ix('id="fx-lf"') < ix('id="fx-l1"') && ix('id="fx-lf"') < ix('Curva ABC'), 'o filtro de período fica no alto');
  assert.ok(!/id="fx-c1"|id="fx-c2"|<kpi>|Fluxo de Caixa · |id="fx-conc"|id="fx-tw"|Período do fluxo:/.test(h), 'nada do Fluxo Quadrimestral na aba Lançamentos');
  assert.ok(/id="fx-per"/.test(h), 'o cabeçalho de período (De/Até em meses) continua no alto');
  assert.equal((h.match(/id="fx-l1"/g) || []).length, 1); assert.equal((h.match(/<canvas/g) || []).length, 1, 'um gráfico só na aba: saídas por mês');
});
test('DD (1) · a aba escolhida fica lembrada (localStorage) e abre direto nela; as outras abas seguem funcionando e destroem os gráficos da aba que saiu', () => {
  const T = aba(); assert.ok(T.gravado.some(g => g[0] == 'csd_fluxo_v1' && JSON.parse(g[1]).tab == 'l'), 'a aba “l” foi guardada');
  const T2 = tela(PROT, OUTR, { tab: 'l' }); assert.ok(/id="fx-lcw"/.test(T2.view.innerHTML), 'abre na aba Lançamentos');
  const d0 = T.Chart.destruidos; T.fx.t('q'); const h = T.view.innerHTML; assert.ok(/id="fx-c1"/.test(h) && /id="fx-c2"/.test(h) && !/id="fx-l1"/.test(h), 'voltou ao fluxo'); assert.ok(T.Chart.destruidos > d0, 'gráficos da aba anterior destruídos');
  T.fx.t('m'); assert.ok(/id="fx-c1"/.test(T.view.innerHTML) && /Semana 1/.test(T.view.innerHTML), 'aba mensal intacta'); T.fx.t('l'); assert.ok(/id="fx-lcw"/.test(T.view.innerHTML));
});
test('DD (1) · página antiga em cache (sem o arquivo lancamentos_origem.js): a aba avisa em vez de quebrar', () => {
  const T = load({ semLanc: true }), x = T.fx.parse(wbk(PROT, OUTR)); T.fx._.B = { ...x, par: { ...x.par, sal: {}, ok: true, man: true } }; T.fx.show(); T.fx.t('l'); const h = T.view.innerHTML;
  assert.match(h, /Não abri os lançamentos/); assert.ok(!/id="fx-l1"|id="fx-lcw"/.test(h)); assert.equal(T.charts.filter(c => c.el === T.els['fx-l1']).length, 0, 'nenhum gráfico criado');
});

/* ---------- (2) a tabela ---------- */
test('DD (2) · a tabela tem as mesmas colunas da tabela de lançamentos do sistema (com Categoria) e os 9 lançamentos do período, em ordem de data', () => {
  const T = aba(), h = T.view.innerHTML, th = arr((h.match(/data-tab="lc"[\s\S]*?<\/thead>/) || [''])[0].matchAll(/<th[^>]*>([^<]*)<\/th>/g)).map(m => m[1]);
  assert.deepEqual(th, ['Data prevista', 'Fornecedor', 'Título', 'Setor', 'Responsável', 'Histórico', 'Categoria', 'Valor (R$)', 'Origem']);
  const L = linhas(h); assert.equal(L.length, 9); assert.deepEqual(L.map(r => r[0]), ['15/09/2026', '10/10/2026', '15/10/2026', '05/11/2026', '12/11/2026', '20/11/2026', '02/12/2026', '05/12/2026', '10/12/2026']);
  assert.deepEqual(L.map(r => r[1]), ['FORN ALFA', 'FORN ALFA', 'OF DOIS', 'FORN BETA', 'FORN ALFA', 'FORN GAMA', 'OF UM', 'CONSORCIADA X', 'FORN DELTA']);
  assert.equal(L[0][8], 'TOTVS'); assert.equal(L[2][8], 'Outras Fontes'); assert.match(h, /data-sort-key="fluxo-lc"/, 'ganha os botões ⇅ do ordenador (um por coluna)');
  assert.match(h, /Exibindo <b>9<\/b> lançamentos · soma <b>R\$ 10000\.00<\/b>/);
});
test('DD (2) · 15 linhas à vista e o resto por rolagem: a janela da tabela rola (overflow-auto), tem altura máxima e o cabeçalho fica fixo', () => {
  const muitos = Array.from({ length: 40 }, (_, i) => ['FORN ' + String(i + 1).padStart(2, '0'), 'T' + i, 'NF', '2026-10-' + String((i % 28) + 1).padStart(2, '0'), 100 + i, 'Seguros', 'h' + i]), T = aba(muitos, []), h = T.view.innerHTML;
  assert.equal(linhas(h).length, 40, 'as 40 linhas estão na tabela (a rolagem mostra todas)'); const w = (h.match(/<div id="fx-lcw"[^>]*>/) || [''])[0];
  assert.match(w, /overflow-auto/); assert.match(w, /style="max-height:\d+px"/); assert.match(h, /data-tab="lc"[^>]*><colgroup>(?:<col[^>]*>)+<\/colgroup><thead class="sticky top-0/, 'cabeçalho fixo na tabela de lançamentos'); assert.match(h, /15 linhas à vista: role a tabela para ver as demais/);
  const poucos = aba(PROT.slice(0, 3), []).view.innerHTML; assert.ok(!/linhas à vista/.test(poucos), 'com 15 linhas ou menos não fala em rolagem');
});
test('DD (2) · a altura da janela é MEDIDA para caber exatamente 15 linhas + cabeçalho (a 16ª fica para a rolagem); com 15 ou menos, sem limite', () => {
  const muitos = Array.from({ length: 40 }, (_, i) => ['FORN ' + i, 'T' + i, 'NF', '2026-10-10', 100, 'Seguros', 'h']), T = tela(muitos, []);
  const rows = Array.from({ length: 40 }, (_, i) => ({ getBoundingClientRect: () => ({ bottom: 100 + 36 + (i + 1) * 29 }) })), w = { style: { maxHeight: '471px' }, querySelector: () => ({ tBodies: [{ rows }], getBoundingClientRect: () => ({ top: 100 }) }) };
  T.els['fx-lcw'] = w; T.fx.t('l'); assert.equal(w.style.maxHeight, (36 + 15 * 29 + 1) + 'px', 'altura = fim da 15ª linha − topo da tabela (+1)');
  const w2 = { style: { maxHeight: '471px' }, querySelector: () => ({ tBodies: [{ rows: rows.slice(0, 15) }], getBoundingClientRect: () => ({ top: 100 }) }) }; T.els['fx-lcw'] = w2; T.fx.lo('T'); assert.equal(w2.style.maxHeight, '', '15 linhas: sem teto');
});
test('DD (2) · ordenar pelo ⇅ refaz só a tabela, usa a chave “fluxo-lc”, mantém a rolagem; sem ordenação vale data crescente', () => {
  const chamadas = [], ordt = { order: (lista, id, g) => { chamadas.push(id); return lista.slice().sort((a, b) => g[7](b) - g[7](a) || (g[0](a) < g[0](b) ? -1 : 1)) } }, T = aba(PROT, OUTR, { ordt }), w = { _h: '', scrollTop: 123, set innerHTML(v) { this._h = v; this.scrollTop = 0 /* trocar o conteúdo zera a rolagem, se ninguém a restaurar */ }, get innerHTML() { return this._h }, style: {}, querySelector: () => null }; T.els['fx-lcw'] = w;
  T.ouv['report-sort'].forEach(fn => fn({ detail: { key: 'fluxo-lc' } })); assert.ok(chamadas.includes('fluxo-lc')); assert.equal(w.scrollTop, 123, 'rolagem mantida');
  const L = linhas(w.innerHTML); assert.equal(L.length, 9); assert.deepEqual(L.slice(0, 3).map(r => r[7]), ['2.000,00', '2.000,00', '2.000,00'], 'maiores valores primeiro'); assert.equal(L[8][7], '150,00');
  const w2 = { innerHTML: 'x', scrollTop: 0, style: {} }; T.els['fx-lcw'] = w2; T.ouv['report-sort'].forEach(fn => fn({ detail: { key: 'outra-tabela' } })); assert.equal(w2.innerHTML, 'x', 'evento de outra tabela não mexe nesta');
  const sem = linhas(aba().view.innerHTML); assert.equal(sem[0][0], '15/09/2026'); assert.equal(sem[8][0], '10/12/2026');
});

/* ---------- (3) filtro por período e por origem ---------- */
test('DD (3) · sem filtro de datas o período é o do cabeçalho (1º dia do 1º mês ao último dia do último mês) e a soma bate com as SAÍDAS do fluxo', () => {
  const T = aba(), h = T.view.innerHTML; assert.match(h, /id="fx-ld"[^>]*value="2026-09-01"/); assert.match(h, /id="fx-la"[^>]*value="2026-12-31"/);
  assert.match(h, /id="fx-lfi"[^>]*>01\/09\/2026 a 31\/12\/2026 · o período do cabeçalho \(set\/26 a dez\/26\) · <b>9<\/b> lançamentos · R\$ 10000\.00/); assert.match(h, /id="fx-lt" aria-pressed="true"/);
  const R = T.fx._.flow(T.fx._.colsPer(arr(T.fx._.ML))); assert.equal(R.T.sai, 10000, 'o total de SAÍDAS do fluxo é o mesmo da aba'); assert.equal(T.fx._.lcDados().res.T.s, R.T.sai);
});
test('DD (3) · os controles chamam as funções certas (datas, mês, origem, agrupamento da ABC)', () => {
  const h = aba().view.innerHTML; assert.match(h, /id="fx-ld"[^>]*onchange="fluxo\.lper\('ld',this\.value\)"/); assert.match(h, /id="fx-la"[^>]*onchange="fluxo\.lper\('la',this\.value\)"/); assert.match(h, /id="fx-lt"[^>]*onclick="fluxo\.ltela\(\)"/);
  for (const o of ['T', 'P', 'O']) assert.match(h, new RegExp('id="fx-lo-' + o + '"[^>]*onclick="fluxo\\.lo\\(\'' + o + '\'\\)"')); for (const d of ['f', 'c']) assert.match(h, new RegExp('id="fx-lb-' + d + '"[^>]*onclick="fluxo\\.lb\\(\'' + d + '\'\\)"'));
});
test('DD (3) · filtrar por período (De/Até): só os lançamentos com data prevista no intervalo (inclusive as duas pontas)', () => {
  const T = aba(); T.fx.lper('ld', '2026-10-10'); T.fx.lper('la', '2026-11-12'); const h = T.view.innerHTML, L = linhas(h);
  assert.deepEqual(L.map(r => r[0]), ['10/10/2026', '15/10/2026', '05/11/2026', '12/11/2026'], 'o dia 10/10 e o dia 12/11 entram'); assert.match(h, /id="fx-lfi"[^>]*>10\/10\/2026 a 12\/11\/2026 · datas escolhidas · <b>4<\/b> lançamentos · R\$ 6250\.00/);
  assert.match(h, /id="fx-lt" aria-pressed="false"/); assert.match(h, /Lançamentos · 10\/10\/2026 a 12\/11\/2026/);
});
test('DD (3) · botões de mês (set/26 … dez/26) e “Período da tela” (volta ao cabeçalho)', () => {
  const T = aba(); T.fx.lm('2026-11'); let h = T.view.innerHTML; assert.deepEqual(linhas(h).map(r => r[1]), ['FORN BETA', 'FORN ALFA', 'FORN GAMA']); assert.match(h, /onclick="fluxo\.lm\('2026-11'\)"/); assert.match(h, /aria-pressed="true" class="[^"]*bg-indigo-600[^"]*" onclick="fluxo\.lm\('2026-11'\)"/);
  assert.match(h, /id="fx-ld"[^>]*value="2026-11-01"/); assert.match(h, /id="fx-la"[^>]*value="2026-11-30"/);
  T.fx.ltela(); h = T.view.innerHTML; assert.equal(linhas(h).length, 9); assert.match(h, /id="fx-lt" aria-pressed="true"/); T.fx.lm('2026-13'); T.fx.lm('x'); assert.equal(linhas(T.view.innerHTML).length, 9, 'mês inválido é ignorado');
});
test('DD (3) · data inválida volta a seguir o cabeçalho; De maior que Até corrige o outro lado; limpar um campo volta ao período da tela', () => {
  const T = aba(); T.fx.lper('ld', '2026-02-30'); assert.equal(linhas(T.view.innerHTML).length, 9, '30/02 não existe: ignorada'); T.fx.lper('ld', 'abc'); T.fx.lper('la', '<script>'); assert.equal(linhas(T.view.innerHTML).length, 9);
  T.fx.lper('la', '2026-11-30'); T.fx.lper('ld', '2026-12-01'); const h = T.view.innerHTML; let h2; assert.match(h, /id="fx-ld"[^>]*value="2026-12-01"/); assert.match(h, /id="fx-la"[^>]*value="2026-12-01"/, 'Até acompanha o De'); assert.equal(linhas(h).length, 0, 'o intervalo vira 01/12 a 01/12: nenhum lançamento nesse dia'); assert.match(h, /Nenhum lançamento neste período\./);
  T.fx.lper('ld', '2026-11-20'); T.fx.lper('la', '2026-11-05'); h2 = T.view.innerHTML; assert.match(h2, /id="fx-ld"[^>]*value="2026-11-05"/, 'Até antes do De: o De acompanha'); assert.match(h2, /id="fx-la"[^>]*value="2026-11-05"/);
  T.fx.lper('ld', ''); T.fx.lper('la', ''); T.fx.lper('ld', '2027-02-10'); h2 = T.view.innerHTML; assert.match(h2, /id="fx-la"[^>]*value="2027-02-10"/, 'De depois do fim do cabeçalho (sem Até): o período é só esse dia'); assert.match(h2, /10\/02\/2027 a 10\/02\/2027/);
  T.fx.lper('ld', ''); T.fx.lper('la', ''); assert.match(T.view.innerHTML, /id="fx-lt" aria-pressed="true"/); T.fx.lper('xx', '2026-10-01'); T.fx.lper('ld', '2026-10-01'); assert.match(T.view.innerHTML, /id="fx-ld"[^>]*value="2026-10-01"/);
});
test('DD (3) · mudar o período do cabeçalho (De/Até em meses ou atalhos) limpa as datas escolhidas: a aba volta a seguir o cabeçalho', () => {
  const T = aba(); T.fx.lm('2026-12'); assert.equal(linhas(T.view.innerHTML).length, 3); T.fx.per('ate', '2026-11'); let h = T.view.innerHTML; assert.equal(linhas(h).length, 6, 'set a nov: 6 lançamentos'); assert.match(h, /o período do cabeçalho \(set\/26 a nov\/26\)/);
  T.fx.lm('2026-10'); assert.equal(linhas(T.view.innerHTML).length, 2); T.fx.pre('all'); assert.equal(linhas(T.view.innerHTML).length, 9); assert.match(T.view.innerHTML, /id="fx-lt" aria-pressed="true"/);
});
test('DD (3) · período novo publicado pelo administrador: a aba volta a seguir o cabeçalho (datas escolhidas são limpas)', () => {
  const T = aba(); T.fx.lm('2026-11'); assert.equal(linhas(T.view.innerHTML).length, 3); const B = T.fx._.B; T.fx._.B = { ...B, par: { ...B.par, per: { de: '2026-10', ate: '2026-12', em: 'pub1' } } }; T.fx.t('l'); const h = T.view.innerHTML;
  assert.match(h, /o período do cabeçalho \(out\/26 a dez\/26\)/); assert.equal(linhas(h).length, 8, 'out a dez: 8 lançamentos'); assert.match(h, /id="fx-lt" aria-pressed="true"/);
});
test('DD (3) · a cada filtro os gráficos antigos são destruídos antes de criar os novos (nada acumula)', () => {
  const T = aba(); const d0 = T.Chart.destruidos, c0 = T.charts.length; T.fx.lo('P'); assert.ok(T.Chart.destruidos >= d0 + 1, 'o gráfico de saídas por mês foi destruído'); assert.equal(T.charts.length - c0, 1, 'e recriado: 1 novo');
});
test('DD (3) · filtro de origem (Todas · TOTVS · Outras Fontes): vale para a tabela, o gráfico e a curva ABC; o resumo do alto não muda', () => {
  const T = aba(); T.fx.lo('P'); let h = T.view.innerHTML, L = linhas(h); assert.equal(L.length, 6); assert.ok(L.every(r => r[8] == 'TOTVS')); assert.match(h, /Exibindo <b>6<\/b> lançamentos · TOTVS · soma <b>R\$ 9200\.00<\/b>/); assert.match(h, /id="fx-lo-P"[^>]*aria-pressed="true"/);
  assert.match(h, /id="fx-lfi"[^>]*>[^<]*<b>9<\/b> lançamentos · R\$ 10000\.00/, 'o resumo do período continua com todas as origens'); assert.deepEqual(arr(gr(T).l1.cfg.data.datasets[0].data), [1000, 2000, 5500, 700]); assert.equal(T.fx._.lcDados().abc.tot, 9200);
  T.fx.lo('O'); h = T.view.innerHTML; L = linhas(h); assert.equal(L.length, 3); assert.ok(L.every(r => r[8] == 'Outras Fontes')); assert.deepEqual(arr(gr(T).l1.cfg.data.datasets[0].data), [0, 250, 0, 550], 'meses sem saída continuam no gráfico, com zero'); assert.equal(T.fx._.lcDados().abc.tot, 800, 'a curva ABC também vale só para Outras Fontes (a legenda “Base: …” saiu na V93)');
  T.fx.lo('xyz'); assert.equal(linhas(T.view.innerHTML).length, 9, 'valor desconhecido = todas'); assert.match(T.view.innerHTML, /id="fx-lo-T"[^>]*aria-pressed="true"/); assert.ok(!/undefined/.test(T.view.innerHTML), 'sem “undefined” no rodapé'); T.fx.lo('P'); T.fx.lm('2026-09'); T.fx.lo('O'); assert.match(T.view.innerHTML, /Nenhum lançamento de Outras Fontes neste período\./);
});
test('DD (3) · período sem nenhum lançamento: tabela vazia com aviso, gráfico com o mês em zero e a ABC avisa', () => {
  const T = aba(); T.fx.lper('ld', '2027-01-01'); T.fx.lper('la', '2027-01-31'); const h = T.view.innerHTML;
  assert.match(h, /Nenhum lançamento neste período\./); assert.match(h, /Exibindo <b>0<\/b> lançamentos/); assert.match(h, /Sem valores positivos neste período para classificar\./); assert.ok(!/id="fx-lk-/.test(h), 'sem cartões quando não há o que classificar');
  const g = gr(T); assert.deepEqual(arr(g.l1.cfg.data.labels), ['jan/27']); assert.deepEqual(arr(g.l1.cfg.data.datasets[0].data), [0]);
});

/* ---------- (4) gráfico de colunas: saídas por mês ---------- */
test('DD (4) · gráfico “Saídas por mês”: colunas na VERTICAL, uma série (vermelho das saídas), sem legenda, um valor por mês; a soma é o total de saídas', () => {
  const T = aba(), { l1 } = gr(T); assert.ok(l1, 'gráfico criado'); const c = l1.cfg; assert.equal(c.type, 'bar'); assert.notEqual(c.options.indexAxis, 'y', 'vertical'); assert.deepEqual(arr(c.data.labels), ['set/26', 'out/26', 'nov/26', 'dez/26']);
  assert.equal(c.data.datasets.length, 1); assert.deepEqual(arr(c.data.datasets[0].data), [1000, 2250, 5500, 1250]); assert.equal(arr(c.data.datasets[0].data).reduce((s, v) => s + v, 0), 10000);
  assert.equal(c.data.datasets[0].backgroundColor, '#c62828', 'vermelho das saídas (o do tema claro; no escuro é #ef4444, como nos outros gráficos do fluxo)'); assert.equal(c.options.plugins.legend.display, false); assert.equal(Object.keys(c.options.scales).sort().join(), 'x,y', 'uma escala só'); assert.equal(c.options.plugins.datalabels.display, true, 'valor em cima de cada coluna (até 18 meses)');
  const T24 = aba(); T24.fx.lper('ld', '2025-01-01'); const c24 = gr(T24).l1.cfg; assert.equal(c24.data.labels.length, 24); assert.equal(c24.options.plugins.datalabels.display, false, 'com mais de 18 meses, sem rótulo (não encavala)');
  assert.equal(c.options.plugins.datalabels.formatter(5500), '6 mil'); assert.equal(c.options.plugins.datalabels.formatter(1250000), '1,25 mi'); assert.equal(c.options.plugins.tooltip.callbacks.label({ parsed: { y: 5500 } }), ' Saídas: R$ 5500.00');
});
test('DD (4) · o gráfico segue o filtro: período de datas e meses sem saída entram com zero; a soma do gráfico = soma da tabela', () => {
  const T = aba(); T.fx.lper('ld', '2026-10-11'); T.fx.lper('la', '2026-12-04'); const g = gr(T).l1.cfg, L = linhas(T.view.innerHTML);
  assert.deepEqual(arr(g.data.labels), ['out/26', 'nov/26', 'dez/26']); assert.deepEqual(arr(g.data.datasets[0].data), [250, 5500, 400]); assert.equal(arr(g.data.datasets[0].data).reduce((s, v) => s + v, 0), L.reduce((s, r) => s + pn(r[7]), 0));
  const T2 = aba(PROT.filter(r => r[3] != '2026-10-10'), OUTR.filter(r => r[3] != '2026-10-15')); T2.fx.lper('ld', '2026-09-01'); T2.fx.lper('la', '2026-12-31'); assert.deepEqual(arr(gr(T2).l1.cfg.data.datasets[0].data), [1000, 0, 5500, 1250], 'outubro sem lançamento: coluna zero');
});

/* ---------- (5) a ND de setembro paga em dezembro ---------- */
test('DD (6) · ND de setembro paga em dezembro: entra em DEZEMBRO (data prevista de pagamento), não em setembro', () => {
  const T = aba(); T.fx.lm('2026-09'); let L = linhas(T.view.innerHTML); assert.deepEqual(L.map(r => r[1]), ['FORN ALFA']); assert.ok(!L.some(r => r[6] == 'Nota de Débito'), 'setembro não tem a ND');
  T.fx.lm('2026-12'); L = linhas(T.view.innerHTML); const nd = L.find(r => r[6] == 'Nota de Débito'); assert.ok(nd, 'dezembro tem a ND'); assert.equal(nd[0], '05/12/2026'); assert.equal(nd[5], 'ND de setembro paga em dezembro'); assert.equal(nd[7], '150,00');
  const g = gr(T).l1.cfg; assert.deepEqual(arr(g.data.labels), ['dez/26']); assert.deepEqual(arr(g.data.datasets[0].data), [1250]);
  T.fx.ltela(); const v = arr(gr(T).l1.cfg.data.datasets[0].data); assert.equal(v[0], 1000, 'setembro: só o que vence em setembro'); assert.equal(v[3], 1250, 'dezembro: inclui os 150 da ND');
});

/* ---------- (6) curva ABC ---------- */
test('DD (5) · curva ABC por fornecedor: ordem, % do total, % acumulado e classe A/B/C (80% / 95%)', () => {
  const T = aba(), A = abcLin(T.view.innerHTML); assert.deepEqual(A.map(r => r[1]), ['FORN ALFA', 'FORN BETA', 'FORN GAMA', 'FORN DELTA', 'OF UM', 'OF DOIS', 'CONSORCIADA X']);
  assert.deepEqual(A.map(r => r[0]), ['1', '2', '3', '4', '5', '6', '7']); assert.deepEqual(A.map(r => r[2]), ['3', '1', '1', '1', '1', '1', '1'], 'quantidade de lançamentos de cada um');
  assert.deepEqual(A.map(r => r[4]), ['50,0%', '20,0%', '15,0%', '7,0%', '4,0%', '2,5%', '1,5%']); assert.deepEqual(A.map(r => r[5]), ['50,0%', '70,0%', '85,0%', '92,0%', '96,0%', '98,5%', '100,0%']); assert.deepEqual(A.map(r => r[6]), ['A', 'A', 'A', 'B', 'B', 'C', 'C']);
  assert.match(T.view.innerHTML, /Curva ABC · fornecedores/); assert.ok(!/ em 7 fornecedores/.test(T.view.innerHTML), 'a legenda “Base: … em N fornecedores” saiu na V93'); const a = T.fx._.lcDados().abc; assert.deepEqual([a.cls.A.n, a.cls.B.n, a.cls.C.n], [3, 2, 2]); assert.deepEqual([a.cls.A.v, a.cls.B.v, a.cls.C.v], [8500, 1100, 400]);
  assert.deepEqual([a.cls.A.pv, a.cls.B.pv, a.cls.C.pv], [85, 11, 4]); assert.ok(/data-tab="abc" data-no-report-sort/.test(T.view.innerHTML), 'ranking fixo: a tabela ABC não ganha o ⇅');
});
test('DD (5) · resumo A/B/C: três cartões — a V93 deixou só a faixa (A até 80%, B até 15%, C até 5%) e o valor em R$', () => {
  const h = aba().view.innerHTML, cart = k => (h.match(new RegExp('id="fx-lk-' + k + '"[\\s\\S]*?</button>')) || [''])[0];
  assert.match(h, /Classe A<\/span><span class="text-xs text-slate-500">até 80%<\/span>/); assert.match(h, /Classe B<\/span><span class="text-xs text-slate-500">até 15%<\/span>/); assert.match(h, /Classe C<\/span><span class="text-xs text-slate-500">até 5%<\/span>/);
  assert.match(cart('A'), /tabular-nums">R\$ 8500\.00<\/div><\/button>/); assert.match(cart('B'), /tabular-nums">R\$ 1100\.00<\/div><\/button>/); assert.match(cart('C'), /tabular-nums">R\$ 400\.00<\/div><\/button>/);
});
test('DD (5) · limites exatos: quem fecha exatamente 80% ainda é A e o próximo já é B; quem fecha 95% é B e o próximo é C; o que cruza 80% continua A', () => {
  const T = aba(), abc = (l, d) => hd(T.fx._.abc(l, d)), mk = l => l.map(([f, v]) => ({ f, v, c: 'X', s: 'P', d: '2026-10-10' }));
  let r = abc(mk([['U', 8000], ['V', 1500], ['W', 500]]), 'f'); assert.deepEqual(r.it.map(o => o.cl), ['A', 'B', 'C'], '80 → A; o seguinte (acumulado antes = 80) → B; o seguinte (antes = 95) → C');
  r = abc(mk([['U', 7000], ['V', 2000], ['W', 1000]]), 'f'); assert.deepEqual(r.it.map(o => o.cl), ['A', 'A', 'B'], 'o que cruza 80% (70 → 90) ainda é A'); r = abc(mk([['U', 10000]]), 'f'); assert.deepEqual(r.it.map(o => o.cl), ['A'], 'um só = A');
  r = abc(mk([['U', 100], ['V', 100], ['W', 100], ['X', 100], ['Y', 100]]), 'f'); assert.deepEqual(r.it.map(o => o.cl), ['A', 'A', 'A', 'A', 'B'], '20% cada: o 4º fecha exatamente 80% e é A; o 5º (acumulado antes = 80) já é B');
  assert.deepEqual(abc([], 'f').it, []); assert.equal(abc([], 'f').tot, 0); assert.equal(abc(null, 'c').it.length, 0);
});
test('DD (5) · a mesma pessoa escrita de jeitos diferentes soma junta; estorno que zera ou deixa negativo fica fora (e é contado); fornecedor em branco vira “Sem fornecedor”', () => {
  const T = aba(), abc = (l, d) => hd(T.fx._.abc(l, d)), mk = l => l.map(([f, v, c]) => ({ f, v, c, s: 'P', d: '2026-10-10' }));
  const r = abc(mk([['Forn Zeta', 600, 'A'], ['  FORN ZETA ', 400, 'A'], ['Forn Êta', 300, 'B'], ['FORN ETA', -300, 'B'], ['Forn Teta', -50, 'B'], ['', 200, 'C'], [null, 100, 'C']]), 'f');
  assert.deepEqual(r.it.map(o => [o.nome, o.v, o.n]), [['Forn Zeta', 1000, 2], ['Sem fornecedor', 300, 2]], 'zeta junto; em branco junto'); assert.equal(r.tot, 1300); assert.equal(r.ex, 2, 'Êta (zero) e Teta (negativo) ficam fora'); assert.equal(r.exv, -50);
  const c = abc(mk([['a', 10, 'Seguros'], ['b', 5, 'seguros'], ['c', 5, ''], ['d', 1, undefined]]), 'c'); assert.deepEqual(c.it.map(o => [o.nome, o.v]), [['Seguros', 15], ['Sem categoria', 6]]);
});
test('DD (5) · curva ABC por categoria (botão): mesma base, outro agrupamento — título, coluna e classes mudam', () => {
  const T = aba(); T.fx.lb('c'); const h = T.view.innerHTML, A = abcLin(h); assert.match(h, /Curva ABC · categorias/); assert.match(h, /<th class="px-2 py-1 text-left">Categoria<\/th>/); assert.match(h, /id="fx-lb-c" aria-pressed="true"/); assert.match(h, /id="fx-lb-f" aria-pressed="false"/);
  assert.deepEqual(A.map(r => r[1]), ['Serviços de Terceiros', 'Seguros', 'Folha e Benefícios', 'Alimentação', 'Nota de Débito']); assert.deepEqual(A.map(r => r[4]), ['69,0%', '20,0%', '7,0%', '2,5%', '1,5%']); assert.deepEqual(A.map(r => r[6]), ['A', 'A', 'B', 'C', 'C']);
  assert.ok(!/ em 5 categorias/.test(h), 'a legenda “Base: … em N categorias” saiu na V93'); T.fx.lb('f'); assert.match(T.view.innerHTML, /Curva ABC · fornecedores/); T.fx.lb('qualquer'); assert.match(T.view.innerHTML, /Curva ABC · categorias/, 'valor desconhecido = categoria (o padrão)'); assert.match(T.view.innerHTML, /id="fx-lb-c" aria-pressed="true"/);
});
test('DD (5) · a ABC segue o filtro de período: só os lançamentos do período entram na base', () => {
  const T = aba(); T.fx.lm('2026-11'); const A = abcLin(T.view.innerHTML); assert.deepEqual(A.map(r => [r[1], r[4], r[5], r[6]]), [['FORN ALFA', '36,4%', '36,4%', 'A'], ['FORN BETA', '36,4%', '72,7%', 'A'], ['FORN GAMA', '27,3%', '100,0%', 'A']]);
  assert.equal(T.fx._.lcDados().abc.tot, 5500); assert.deepEqual(A.map(r => r[1]).sort(), ['FORN ALFA', 'FORN BETA', 'FORN GAMA']); assert.equal(A.reduce((s, r) => s + parseFloat(r[4].replace(',', '.')), 0).toFixed(0), '100');
});
/* ---------- (7) segurança, leitura e versão ---------- */
test('DD (7) · texto vindo da planilha vai escapado na tabela, na curva ABC e nos gráficos (nada de HTML solto)', () => {
  const ruim = '<img src=x onerror=alert(1)>', T = aba([['F ' + ruim, 'T1', 'NF', '2026-10-10', 900, 'Cat ' + ruim, 'h ' + ruim], ['F2', 'T2', 'NF', '2026-10-11', 100, 'Seguros', 'ok']], []); T.fx.lb('f'); let h = T.view.innerHTML;
  assert.ok(!/<img/.test(h), 'sem tag solta (fornecedor, categoria e histórico escapados)'); assert.ok(/F &lt;img src=x/.test(h)); T.fx.lb('c'); assert.ok(!/<img/.test(T.view.innerHTML));
});
test('DD (7) · só leitura: usar a aba (filtros, ordenação, ABC) não grava nada (nem base, nem parâmetros) e não precisa de SQL', () => {
  const T = aba(); const antes = T.gravado.length; T.fx.lper('ld', '2026-10-01'); T.fx.lm('2026-11'); T.fx.lo('P'); T.fx.lb('c'); T.fx.lper('ld', '2026-10-01'); T.ouv['report-sort'].forEach(fn => fn({ detail: { key: 'fluxo-lc' } })); T.fx.t('l'); /* t() grava a aba no localStorage: o que vai junto precisa ser só a aba, o período em meses e o mês */
  assert.ok(T.gravado.slice(antes).some(g => g[0] == 'csd_fluxo_v1'), 'houve gravação do localStorage para conferir'); T.fx.ltela();
  assert.ok(!T.gravado.slice(antes).some(g => g[0] == 'BASE.gravar'), 'nenhuma gravação na base'); assert.ok(T.gravado.slice(antes).filter(g => g[0] == 'csd_fluxo_v1').every(g => Object.keys(JSON.parse(g[1])).every(k => ['tab', 'de', 'ate', 'mes', 'pub'].includes(k))), 'datas, origem e agrupamento da ABC não vão para o localStorage (só a aba, o período em meses e o mês)');
  const src = ler('js/modulos/fluxo_caixa.js'); assert.ok(!/<\/?script|innerHTML\s*=\s*['"`][^'"`]*\$\{x\.f\}/.test(src.slice(src.indexOf('aba LANÇAMENTOS'), src.indexOf('function corpo()'))), 'nada de HTML cru com o fornecedor');
  assert.ok(!/\.(from|rpc|storage)\(|BASE\.|fetch\(/.test(src.slice(src.indexOf('aba LANÇAMENTOS'), src.indexOf('function corpo()'))), 'o código novo não fala com o Supabase: sem SQL novo');
});
test('DD (7) · versão: index.html marca v97 (a V89 criou a aba; a V90 à V94 só mexeram na curva ABC, na ordem, na largura da tabela, nos cartões e nos filtros; a V95 só mexeu no Contas a Receber; a V96, na aba Valor a transferir do REIDI; a V97, na planilha do REIDI) e o cache-bust dos scripts do grupo foi trocado junto', () => {
  const h = ler('index.html'); assert.match(h, /name="csd-build" content="[^"]*v97/); const tk = (h.match(/js\/modulos\/fluxo_caixa\.js\?v=([\w-]+)/) || [])[1]; assert.equal(tk, '20261216-dp', 'fluxo_caixa.js com o token novo');
  assert.ok(!/20261215-do/.test(h), 'nenhum script do grupo ficou com o token antigo');
});
test('DD (8) · documentação: README e ALTERACOES_PEDIDO_DD_V89.txt descrevem a aba (15 linhas, período, gráfico vertical, ABC 80/95, só leitura, sem SQL) e o que fica de fora (Excel)', () => {
  const rd = ler('README.md'), al = ler('ALTERACOES_PEDIDO_DD_V89.txt');
  assert.match(rd, /pedido DD · V89/); assert.match(rd, /15 linhas à vista/); assert.match(rd, /curva ABC/); assert.match(rd, /80%/); assert.match(rd, /não há SQL/); assert.ok(rd.indexOf('pedido DD · V89') < rd.indexOf('pedido DC · V88'), 'o mais novo primeiro');
  assert.match(al, /V89/); assert.match(al, /COMO EU ENTENDI/); assert.match(al, /FORNECEDOR/); assert.match(al, /80%/); assert.match(al, /95%/); assert.match(al, /Nenhum SQL novo/); assert.match(al, /não entra nele/);
});

/* ---------- pedido DE (V90): sem gráfico na curva ABC · os cartões A/B/C filtram a tabela ABC (abaixo) e a tabela de lançamentos + o gráfico de saídas por mês (acima) ---------- */
const dados = T => hd(T.fx._.lcDados()), somaCol = r => r.reduce((s, x) => s + pn(x[7]), 0);
test('DE (1) · a curva ABC NÃO tem mais gráfico: nenhum canvas dentro do card (só o gráfico de saídas por mês, logo abaixo do card) e nenhum segundo gráfico é criado', () => {
  const T = aba(), h = T.view.innerHTML, abc = h.slice(h.indexOf('Curva ABC ·'), h.indexOf('Saídas por mês')); assert.ok(!/<canvas|fx-l2/.test(abc), 'sem canvas no card da ABC'); assert.equal((h.match(/<canvas/g) || []).length, 1);
  assert.equal(T.charts.filter(c => c.el === T.els['fx-l2']).length, 0, 'o gráfico de Pareto nem é criado'); T.fx.lb('c'); T.fx.lk('A'); assert.equal(T.charts.filter(c => c.el === T.els['fx-l2']).length, 0);
  assert.ok(!/Pareto|% acumulado<\/th>/.test(h.replace(/<th[^>]*>% acumulado<\/th>/, '')), 'nada de Pareto na tela; a tabela continua com a coluna % acumulado');
});
test('DE (1) · os três cartões são botões (Classe A, B, C) que chamam fluxo.lk; começam desmarcados e sem a faixa “Classe:”', () => {
  const h = aba().view.innerHTML; for (const k of ['A', 'B', 'C']) { assert.match(h, new RegExp('<button type="button" id="fx-lk-' + k + '" aria-pressed="false"[^>]*onclick="fluxo\\.lk\\(\'' + k + '\'\\)"')); assert.ok(!new RegExp('id="fx-lk-' + k + '"[^>]*disabled').test(h), 'com itens, o cartão é clicável'); }
  assert.ok(!/id="fx-lkf"/.test(h), 'sem filtro de classe, sem a faixa'); assert.ok(!/Clique num cartão/.test(h), 'a legenda com a explicação saiu na V93'); assert.match(h, /id="fx-lk-A"[^>]*title="Filtrar esta tabela, o gráfico de saídas por mês e a tabela de lançamentos \(abaixo\) só pela classe A"/, 'a dica de clicar ficou no cartão (ao passar o mouse)'); assert.ok(!/ acima[;.]/.test(h.slice(h.indexOf('Curva ABC ·'), h.indexOf('Saídas por mês'))), 'o texto não diz mais “acima”: a ABC agora é a primeira parte da aba'); assert.equal(abcLin(h).length, 7);
});
test('DE (2) · clicar no cartão da Classe A filtra a TABELA ABC abaixo: só os itens A, com a posição (#) e os % da curva inteira; o cartão fica marcado', () => {
  const T = aba(); T.fx.lk('A'); const h = T.view.innerHTML, A = abcLin(h);
  assert.deepEqual(A.map(r => [r[0], r[1], r[4], r[5], r[6]]), [['1', 'FORN ALFA', '50,0%', '50,0%', 'A'], ['2', 'FORN BETA', '20,0%', '70,0%', 'A'], ['3', 'FORN GAMA', '15,0%', '85,0%', 'A']]);
  assert.match(h, /id="fx-lk-A" aria-pressed="true"/); assert.match(h, /id="fx-lk-B" aria-pressed="false"/); assert.match(h, /id="fx-lkf"[^>]*>[\s\S]*?Classe:<\/span> A · 3 fornecedores/); assert.match(h, /aria-label="Limpar o filtro de classe" onclick="fluxo\.lk\('A'\)"/);
  T.fx.lk('B'); assert.deepEqual(abcLin(T.view.innerHTML).map(r => r[1]), ['FORN DELTA', 'OF UM'], 'clicar em outro cartão troca a classe'); T.fx.lk('C'); assert.deepEqual(abcLin(T.view.innerHTML).map(r => r[1]), ['OF DOIS', 'CONSORCIADA X']);
});
test('DE (2) · os cartões continuam com os números da curva inteira (o filtro de classe não recalcula a ABC)', () => {
  const T = aba(), antes = dados(T).abc.cls, cartoes = h => arr(h.matchAll(/id="fx-lk-([ABC])"[\s\S]*?<\/button>/g)).map(m => m[0].replace(/id="fx-lk-[ABC]"[^>]*>/, '>').replace(/<[^>]+>/g, '|'));
  const h0 = T.view.innerHTML; T.fx.lk('A'); assert.deepEqual(dados(T).abc.cls, antes); assert.equal(dados(T).abc.tot, 10000); const c0 = cartoes(h0); assert.equal(c0.length, 3); assert.ok(/Classe A/.test(c0[0]) && /R\$ 8500\.00/.test(c0[0]), 'os cartões têm conteúdo'); assert.deepEqual(cartoes(T.view.innerHTML), c0, 'texto dos três cartões idêntico com e sem filtro');
});
test('DE (3) · a TABELA DE LANÇAMENTOS acima passa a mostrar só os lançamentos dos itens da classe; rodapé e título dizem qual classe', () => {
  const T = aba(); T.fx.lk('A'); const h = T.view.innerHTML, L = linhas(h);
  assert.deepEqual(L.map(r => [r[0], r[1]]), [['15/09/2026', 'FORN ALFA'], ['10/10/2026', 'FORN ALFA'], ['05/11/2026', 'FORN BETA'], ['12/11/2026', 'FORN ALFA'], ['20/11/2026', 'FORN GAMA']], 'em ordem de data');
  assert.match(h, /Exibindo <b>5<\/b> lançamentos · Classe A \(fornecedores\) · soma <b>R\$ 8500\.00<\/b>/); assert.match(h, /Lançamentos · 01\/09\/2026 a 31\/12\/2026 <span[^>]*>· Classe A \(fornecedores\)<\/span>/);
  assert.match(h, /id="fx-lfi"[^>]*>[^<]*<b>9<\/b> lançamentos · R\$ 10000\.00/, 'o resumo do período (alto) continua com tudo'); assert.match(h, /id="fx-lo-T"[^>]*>[\s\S]*?9 lançamentos/, 'os contadores de origem também');
  T.fx.lk('C'); assert.deepEqual(linhas(T.view.innerHTML).map(r => r[1]), ['OF DOIS', 'CONSORCIADA X']); assert.equal(somaCol(linhas(T.view.innerHTML)), 400);
});
test('DE (4) · o GRÁFICO de saídas por mês acima mostra só a classe escolhida (mesmos meses; soma = soma da classe); o título diz qual', () => {
  const T = aba(), tot = () => arr(gr(T).l1.cfg.data.datasets[0].data); assert.deepEqual(tot(), [1000, 2250, 5500, 1250]);
  T.fx.lk('A'); assert.deepEqual(tot(), [1000, 2000, 5500, 0], 'A: ALFA, BETA e GAMA'); assert.deepEqual(arr(gr(T).l1.cfg.data.labels), ['set/26', 'out/26', 'nov/26', 'dez/26']); assert.match(T.view.innerHTML, /Saídas por mês <span[^>]*>· Classe A \(fornecedores\)<\/span>/);
  T.fx.lk('B'); assert.deepEqual(tot(), [0, 0, 0, 1100], 'B: DELTA e OF UM, ambas em dezembro'); T.fx.lk('C'); assert.deepEqual(tot(), [0, 250, 0, 150], 'C: OF DOIS (outubro) e a ND de setembro paga em dezembro (150, em DEZEMBRO)');
  assert.equal(tot().reduce((s, v) => s + v, 0), dados(T).abc.cls.C.v, 'soma do gráfico = valor da classe no cartão'); assert.equal(somaCol(linhas(T.view.innerHTML)), 400);
});
test('DE (5) · clicar de novo no mesmo cartão LIMPA o filtro (tabela ABC, lançamentos e gráfico voltam a mostrar tudo); a faixa “Classe:” e o ✕ também limpam', () => {
  const T = aba(); T.fx.lk('A'); T.fx.lk('A'); let h = T.view.innerHTML; assert.equal(abcLin(h).length, 7); assert.equal(linhas(h).length, 9); assert.deepEqual(arr(gr(T).l1.cfg.data.datasets[0].data), [1000, 2250, 5500, 1250]); assert.ok(!/id="fx-lkf"|aria-pressed="true"[^>]*onclick="fluxo\.lk/.test(h));
  T.fx.lk('B'); T.fx.lk('B'); assert.equal(linhas(T.view.innerHTML).length, 9); T.fx.lk('A'); T.fx.lk('xyz'); assert.equal(linhas(T.view.innerHTML).length, 9, 'classe desconhecida limpa'); T.fx.lk(undefined); assert.equal(abcLin(T.view.innerHTML).length, 7);
  T.fx.t('q'); T.fx.lk('A'); T.fx.t('l'); assert.equal(linhas(T.view.innerHTML).length, 9, 'clique em cartão chamado fora da aba Lançamentos é ignorado');
});
test('DE (6) · o filtro de classe vale junto com o período, a origem e o agrupamento: a classe é recalculada sobre o que está filtrado', () => {
  const T = aba(); T.fx.lo('P'); T.fx.lk('B'); assert.deepEqual(abcLin(T.view.innerHTML).map(r => [r[1], r[4]]), [['FORN DELTA', '7,6%']], 'só TOTVS: o total é 9.200 e a DELTA (700) passa a ser a única B'); assert.deepEqual(arr(gr(T).l1.cfg.data.datasets[0].data), [0, 0, 0, 700]); assert.deepEqual(linhas(T.view.innerHTML).map(r => r[1]), ['FORN DELTA']);
  T.fx.lo('T'); T.fx.lk('B'); T.fx.lb('c'); T.fx.lk('A'); const h = T.view.innerHTML; assert.deepEqual(abcLin(h).map(r => r[1]), ['Serviços de Terceiros', 'Seguros'], 'por categoria: a classe A são as duas maiores'); assert.equal(linhas(h).length, 6); assert.match(h, /Exibindo <b>6<\/b> lançamentos · Classe A \(categorias\) · soma <b>R\$ 8900\.00<\/b>/);
  assert.deepEqual(arr(gr(T).l1.cfg.data.datasets[0].data), [1000, 2000, 5500, 400]); T.fx.lb('f'); T.fx.lm('2026-12'); assert.equal(dados(T).lk, 'A', 'a classe A continua existindo em dezembro e fica escolhida'); assert.deepEqual(abcLin(T.view.innerHTML).map(r => r[1]), ['FORN DELTA', 'OF UM'], 'em dezembro (1.250) a classe A é recalculada: DELTA 56% e OF UM'); assert.deepEqual(arr(gr(T).l1.cfg.data.datasets[0].data), [1100]);
});
test('DE (7) · classe que deixa de existir (período ou origem mudou) volta sozinha a “todas” — a tela não fica vazia sem o cartão para limpar; cartão de classe vazia fica desativado', () => {
  const T = aba(); T.fx.lk('C'); assert.equal(linhas(T.view.innerHTML).length, 2); T.fx.lo('P'); const h = T.view.innerHTML; assert.equal(dados(T).lk, '', 'classe C não existe só com TOTVS: filtro limpo'); assert.equal(linhas(h).length, 6); assert.ok(!/id="fx-lkf"/.test(h));
  assert.match(h, /id="fx-lk-C"[^>]*disabled/, 'o cartão da classe vazia fica desativado'); assert.match(h, /title="Nenhum item nesta classe"/); assert.ok(!/id="fx-lk-A"[^>]*disabled/.test(h));
  T.fx.lk('C'); assert.equal(linhas(T.view.innerHTML).length, 6, 'mesmo chamado por código, classe vazia não esvazia a tela'); T.fx.lper('ld', '2027-01-01'); T.fx.lper('la', '2027-01-31'); assert.match(T.view.innerHTML, /Nenhum lançamento TOTVS neste período\./);
});
test('DE (8) · ordenar a tabela de lançamentos (⇅) com uma classe escolhida mantém o filtro da classe', () => {
  const ordt = { order: (lista, id, g) => lista.slice().sort((a, b) => g[7](b) - g[7](a) || (g[0](a) < g[0](b) ? -1 : 1)) }, T = aba(PROT, OUTR, { ordt }); T.fx.lk('A'); const w = { _h: '', scrollTop: 40, set innerHTML(v) { this._h = v; this.scrollTop = 0 }, get innerHTML() { return this._h }, style: {}, querySelector: () => null }; T.els['fx-lcw'] = w;
  T.ouv['report-sort'].forEach(fn => fn({ detail: { key: 'fluxo-lc' } })); const L = linhas(w.innerHTML); assert.equal(L.length, 5, 'só os 5 lançamentos da classe A, ordenados'); assert.deepEqual(L.map(r => r[7]), ['2.000,00', '2.000,00', '2.000,00', '1.500,00', '1.000,00']); assert.equal(w.scrollTop, 40);
});
test('DE (9) · só leitura: escolher a classe não grava nada (nem base nem localStorage) e o estado fica só na tela', () => {
  const T = aba(), antes = T.gravado.length; T.fx.lk('A'); T.fx.lk('B'); T.fx.t('l'); assert.ok(!T.gravado.slice(antes).some(g => g[0] == 'BASE.gravar')); assert.ok(T.gravado.slice(antes).filter(g => g[0] == 'csd_fluxo_v1').every(g => Object.keys(JSON.parse(g[1])).every(k => ['tab', 'de', 'ate', 'mes', 'pub'].includes(k))));
  const src = ler('js/modulos/fluxo_caixa.js'); assert.ok(!/\.(from|rpc|storage)\(|BASE\.|fetch\(/.test(src.slice(src.indexOf('aba LANÇAMENTOS'), src.indexOf('function corpo()'))), 'sem acesso ao Supabase');
});
test('DE (10) · documentação: README e ALTERACOES_PEDIDO_DE_V90.txt descrevem o que saiu (gráfico) e o que entrou (cartões que filtram), sem SQL', () => {
  const rd = ler('README.md'), al = ler('ALTERACOES_PEDIDO_DE_V90.txt');
  assert.match(rd, /pedido DE · V90/); assert.ok(rd.indexOf('pedido DE · V90') < rd.indexOf('pedido DD · V89'), 'o mais novo primeiro'); assert.match(rd, /cartões[^\n]*filtram/); assert.match(rd, /sem o gráfico/);
  assert.match(al, /V90/); assert.match(al, /COMO EU ENTENDI/); assert.match(al, /gráfico de Pareto/); assert.match(al, /tabela de lançamentos/); assert.match(al, /Nenhum SQL novo/); assert.match(al, /clicar de novo/);
});

/* ---------- pedido DF (V91): Curva ABC em 1º (por categoria), Saídas por mês em 2º, Lançamentos em 3º ---------- */
test('DF (1) · ordem das seções da aba: barra de período → 1º Curva ABC → 2º Saídas por mês → 3º Lançamentos', () => {
  const T = abaPadrao(), h = T.view.innerHTML, ix = s => { const i = h.indexOf(s); assert.ok(i >= 0, 'falta: ' + s); return i };
  const secoes = arr(h.matchAll(/<h2 class="font-semibold[^"]*">([^<]*)/g)).map(m => m[1].trim()); assert.deepEqual(secoes, ['Curva ABC · categorias', 'Saídas por mês', 'Lançamentos · 01/09/2026 a 31/12/2026'], 'três seções, nesta ordem');
  const ordem = [ix('id="fx-lf"'), ix('Curva ABC ·'), ix('id="fx-lk-A"'), ix('data-tab="abc"'), ix('Saídas por mês'), ix('id="fx-l1"'), ix('Lançamentos · 01/09/2026'), ix('id="fx-lcw"'), ix('data-tab="lc"'), ix('id="fx-lcf"')];
  assert.deepEqual(ordem, ordem.slice().sort((a, b) => a - b)); assert.equal((h.match(/id="fx-lf"/g) || []).length, 1, 'a barra de período continua uma só, no alto'); assert.equal((h.match(/id="fx-lcw"/g) || []).length, 1); assert.equal((h.match(/data-tab="abc"/g) || []).length, 1);
  assert.deepEqual(arr(h.matchAll(/onclick="fluxo\.t\('([mql])'\)"/g)).map(m => m[1]), ['m', 'q', 'l'], 'a aba Lançamentos segue sendo a 3ª aba do relatório');
});
test('DF (2) · a curva ABC abre POR CATEGORIA (botão “Por categoria” antes de “Por fornecedor”, já marcado), com a tabela e os cartões de categorias', () => {
  const T = abaPadrao(), h = T.view.innerHTML, A = abcLin(h);
  assert.match(h, /Curva ABC · categorias/); assert.ok(h.indexOf('id="fx-lb-c"') < h.indexOf('id="fx-lb-f"'), 'Por categoria vem primeiro'); assert.match(h, /id="fx-lb-c" aria-pressed="true"/); assert.match(h, /id="fx-lb-f" aria-pressed="false"/);
  assert.match(h, /id="fx-lb-c"[^>]*>Por categoria<\/button>/); assert.match(h, /id="fx-lb-f"[^>]*>Por fornecedor<\/button>/); assert.match(h, /<th class="px-2 py-1 text-left">Categoria<\/th>/); assert.ok(!/ em 5 categorias/.test(h));
  assert.deepEqual(A.map(r => [r[1], r[4], r[6]]), [['Serviços de Terceiros', '69,0%', 'A'], ['Seguros', '20,0%', 'A'], ['Folha e Benefícios', '7,0%', 'B'], ['Alimentação', '2,5%', 'C'], ['Nota de Débito', '1,5%', 'C']]);
  assert.equal(dados(T).abc.d, 'c'); assert.match(h, /Classe A<\/span><span class="text-xs text-slate-500">até 80%<\/span><\/div>\s*<div class="mt-1 text-lg font-bold leading-tight tabular-nums">R\$ 8900\.00<\/div>/, 'cartão da classe A (por categoria): Serviços de Terceiros 6.900 + Seguros 2.000');
});
test('DF (3) · fornecedor continua disponível pelo botão e volta ao abrir de novo (a escolha não é gravada); agrupamento desconhecido = categoria', () => {
  const T = abaPadrao(); T.fx.lb('f'); assert.match(T.view.innerHTML, /Curva ABC · fornecedores/); assert.equal(abcLin(T.view.innerHTML).length, 7); T.fx.lb('xyz'); assert.match(T.view.innerHTML, /Curva ABC · categorias/); T.fx.lb('f'); T.fx.lb(undefined); assert.match(T.view.innerHTML, /Curva ABC · categorias/);
  T.fx.lb('f'); assert.ok(T.gravado.filter(g => g[0] == 'csd_fluxo_v1').every(g => Object.keys(JSON.parse(g[1])).every(k => ['tab', 'de', 'ate', 'mes', 'pub'].includes(k))), 'o agrupamento não vai para o localStorage');
  assert.match(abaPadrao().view.innerHTML, /Curva ABC · categorias/, 'tela aberta de novo: categoria'); const a = abaPadrao().fx._.abc; assert.equal(hd(a([{ f: 'X', c: 'K', v: 1 }])).d, 'c'); assert.equal(hd(a([{ f: 'X', c: 'K', v: 1 }], 'qualquer')).d, 'c'); assert.equal(hd(a([{ f: 'X', c: 'K', v: 1 }], 'f')).d, 'f'); assert.equal(hd(a(null)).d, 'c');
});
test('DF (4) · com a curva ABC em 1º, o cartão de classe filtra o que vem ABAIXO: gráfico de saídas por mês e tabela de lançamentos (por categoria)', () => {
  const T = abaPadrao(); T.fx.lk('A'); const h = T.view.innerHTML, L = linhas(h);
  assert.deepEqual(abcLin(h).map(r => r[1]), ['Serviços de Terceiros', 'Seguros']); assert.equal(L.length, 6, 'Serviços de Terceiros (5) + Seguros (1)'); assert.deepEqual(L.map(r => r[1]).sort(), ['FORN ALFA', 'FORN ALFA', 'FORN ALFA', 'FORN BETA', 'FORN GAMA', 'OF UM']); assert.equal(somaCol(L), 8900);
  assert.deepEqual(arr(gr(T).l1.cfg.data.datasets[0].data), [1000, 2000, 5500, 400]); assert.match(h, /Exibindo <b>6<\/b> lançamentos · Classe A \(categorias\) · soma <b>R\$ 8900\.00<\/b>/);
  assert.ok(h.indexOf('id="fx-lkf"') < h.indexOf('id="fx-l1"') && h.indexOf('id="fx-l1"') < h.indexOf('id="fx-lcw"'), 'faixa da classe (na ABC) → gráfico → tabela de lançamentos'); assert.match(h, /O gráfico de saídas por mês e a tabela de lançamentos abaixo mostram só esta classe\./);
  T.fx.lk('C'); assert.deepEqual(arr(gr(T).l1.cfg.data.datasets[0].data), [0, 250, 0, 150], 'classe C: Alimentação (out) e a ND de setembro paga em dezembro (150, em DEZEMBRO)'); assert.deepEqual(linhas(T.view.innerHTML).map(r => r[6]), ['Alimentação', 'Nota de Débito']);
  T.fx.lk('C'); assert.equal(linhas(T.view.innerHTML).length, 9); assert.deepEqual(arr(gr(T).l1.cfg.data.datasets[0].data), [1000, 2250, 5500, 1250]);
});
test('DF (5) · a tabela de Lançamentos, agora a última parte, mantém as 15 linhas à vista com rolagem, o filtro de origem e a ordenação', () => {
  const muitos = Array.from({ length: 40 }, (_, i) => ['FORN ' + String(i + 1).padStart(2, '0'), 'T' + i, 'NF', '2026-10-' + String((i % 28) + 1).padStart(2, '0'), 100 + i, 'Seguros', 'h' + i]), T = abaPadrao(muitos, []), h = T.view.innerHTML;
  assert.equal(linhas(h).length, 40); assert.match(h, /<div id="fx-lcw"[^>]*overflow-auto[^>]*style="max-height:\d+px"/); assert.match(h, /15 linhas à vista: role a tabela para ver as demais/); assert.ok(h.indexOf('id="fx-lcw"') > h.indexOf('data-tab="abc"'), 'depois da curva ABC');
  const rows = Array.from({ length: 40 }, (_, i) => ({ getBoundingClientRect: () => ({ bottom: 100 + 36 + (i + 1) * 29 }) })), w = { style: { maxHeight: '' }, querySelector: () => ({ tBodies: [{ rows }], getBoundingClientRect: () => ({ top: 100 }) }) }; T.els['fx-lcw'] = w; T.fx.lo('T'); assert.equal(w.style.maxHeight, (36 + 15 * 29 + 1) + 'px');
  T.fx.lo('P'); assert.match(T.view.innerHTML, /id="fx-lo-P"[^>]*aria-pressed="true"/); assert.equal(linhas(T.view.innerHTML).length, 40);
});
test('DF (6) · documentação: README e ALTERACOES_PEDIDO_DF_V91.txt descrevem a nova ordem (Curva ABC por categoria em 1º, Lançamentos em 3º), sem SQL', () => {
  const rd = ler('README.md'), al = ler('ALTERACOES_PEDIDO_DF_V91.txt');
  assert.match(rd, /pedido DF · V91/); assert.ok(rd.indexOf('pedido DF · V91') < rd.indexOf('pedido DE · V90'), 'o mais novo primeiro'); assert.match(rd, /1º Curva ABC/); assert.match(rd, /por categoria/); assert.match(rd, /3º Lançamentos/);
  assert.match(al, /V91/); assert.match(al, /COMO EU ENTENDI/); assert.match(al, /1º {2}Curva ABC/); assert.match(al, /3º {2}Lançamentos/); assert.match(al, /POR CATEGORIA/); assert.match(al, /Saídas por mês/); assert.match(al, /Nenhum SQL novo/);
});

/* ---------- pedido DG (V92): a tabela de Lançamentos cabe na tela — Valor e Origem à vista, sem rolar para o lado ---------- */
const lcT = h => (h.match(/<table[^>]*data-tab="lc"[\s\S]*?<\/table>/) || [''])[0];
const lcCols = h => { const t = lcT(h), g = (t.match(/<colgroup>([\s\S]*?)<\/colgroup>/) || [, ''])[1], ths = arr(t.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)).map(m => m[1].replace(/<[^>]+>/g, '').trim());
  return { ths, cols: arr(g.matchAll(/<col([^>]*)>/g)).map(m => { const w = /width:(\d+)px/.exec(m[1]); return w ? +w[1] : null }), tag: (t.match(/<table[^>]*>/) || [''])[0], g } };
const LCW_ESP = { 'Data prevista': 108, 'Título': 100, 'Setor': 96, 'Responsável': 112, 'Valor (R$)': 112, 'Origem': 112 };
test('DG (1) · colunas de largura controlada: um <col> por coluna, na ordem; as seis curtas têm largura fixa em px e Fornecedor, Histórico e Categoria dividem o que sobra', () => {
  const c = lcCols(abaPadrao().view.innerHTML);
  assert.deepEqual(c.ths, ['Data prevista', 'Fornecedor', 'Título', 'Setor', 'Responsável', 'Histórico', 'Categoria', 'Valor (R$)', 'Origem']); assert.equal(c.cols.length, 9, 'um <col> para cada uma das 9 colunas');
  c.ths.forEach((t, i) => { if (t in LCW_ESP) assert.equal(c.cols[i], LCW_ESP[t], 'largura fixa de ' + t); else assert.equal(c.cols[i], null, t + ' fica flexível (divide o que sobra)') });
  assert.deepEqual(c.ths.filter((t, i) => c.cols[i] == null), ['Fornecedor', 'Histórico', 'Categoria']); const fixo = c.cols.reduce((s, w) => s + (w || 0), 0); assert.ok(fixo <= 700, 'as colunas fixas somam pouco (' + fixo + 'px): sobra espaço para os três textos');
});
test('DG (2) · a tabela usa layout FIXO (a largura vem das colunas, não do texto) com largura mínima; sem “nowrap” na tabela inteira, para o cabeçalho poder quebrar linha', () => {
  const t = lcCols(abaPadrao().view.innerHTML).tag;
  assert.match(t, /style="[^"]*table-layout:fixed/); assert.match(t, /style="[^"]*min-width:920px/); assert.match(t, /class="w-full text-xs"/); assert.ok(!/whitespace-nowrap/.test(t), 'a tabela não é mais nowrap'); assert.match(t, /data-sort-key="fluxo-lc"/);
  const h = abaPadrao().view.innerHTML; assert.match(h, /<div id="fx-lcw" class="overflow-auto /, 'a janela continua rolando (para baixo, e para o lado só em tela estreita)');
});
test('DG (3) · Valor e Origem são as duas últimas colunas, com largura garantida; as células de Valor e Origem não quebram linha e as de texto continuam cortadas com “…” e título completo', () => {
  const T = abaPadrao(), h = T.view.innerHTML, c = lcCols(h); assert.deepEqual(c.ths.slice(-2), ['Valor (R$)', 'Origem']); assert.ok(c.cols[7] >= 100 && c.cols[8] >= 100, 'Valor e Origem com pelo menos 100px');
  const l1 = (lcT(h).match(/<tbody>[\s\S]*?<tr class="border-t[^"]*">([\s\S]*?)<\/tr>/) || [, ''])[1], tds = arr(l1.matchAll(/<td([^>]*)>/g)).map(m => m[1]);
  assert.equal(tds.length, 9); assert.match(tds[7], /whitespace-nowrap/); assert.match(tds[8], /whitespace-nowrap/); assert.match(tds[0], /whitespace-nowrap/);
  [1, 2, 3, 4, 5, 6].forEach(i => { assert.match(tds[i], /truncate/, 'coluna ' + c.ths[i] + ' corta com reticências'); assert.match(tds[i], /title="/, 'e mostra o texto inteiro ao passar o mouse') }); assert.match(lcT(h), /<th class="px-2 py-1 text-right">Valor \(R\$\)<\/th>/, 'Valor alinhado à direita');
});
test('DG (4) · a largura não depende do texto: textos longos da planilha geram as MESMAS colunas (e continuam escapados); nenhuma coluna ganha largura de conteúdo', () => {
  const longo = 'ABCDEFGHIJ '.repeat(40), curto = abaPadrao().view.innerHTML, T = abaPadrao([[longo, 'T1', 'NF', '2026-10-05', 500, longo, longo]], [['<b>x</b>', 'S', 'R', '2026-10-06', 300, longo, longo]]), h = T.view.innerHTML;
  assert.equal(lcCols(h).g, lcCols(curto).g, 'o <colgroup> é o mesmo com texto curto ou longo'); assert.equal(lcCols(h).tag, lcCols(curto).tag); assert.ok(!/<b>x<\/b>/.test(lcT(h)), 'HTML da planilha continua escapado'); assert.ok(linhas(h).length == 2);
});
test('DG (5) · o <colgroup> acompanha todas as telas da tabela: ordenar (⇅), filtrar por origem, por classe e período sem lançamento (mensagem ocupa as 9 colunas)', () => {
  const T = abaPadrao(), base = lcCols(T.view.innerHTML).g; assert.match(base, /<col/);
  T.fx.lo('P'); assert.equal(lcCols(T.view.innerHTML).g, base, 'filtro de origem'); T.fx.lo('O'); assert.equal(lcCols(T.view.innerHTML).g, base); T.fx.lo('T'); T.fx.lk('A'); assert.equal(lcCols(T.view.innerHTML).g, base, 'filtro de classe');
  const ordt = { order: (lista, id, g) => lista.slice().sort((a, b) => g[7](b) - g[7](a)) }, T2 = aba(PROT, OUTR, { ordt }), w = { _h: '', scrollTop: 50, set innerHTML(v) { this._h = v; this.scrollTop = 0 }, get innerHTML() { return this._h }, style: {}, querySelector: () => null }; T2.els['fx-lcw'] = w;
  T2.ouv['report-sort'].forEach(f => f({ detail: { key: 'fluxo-lc' } })); assert.equal(lcCols(w.innerHTML).g, base, 'depois de ordenar (⇅)'); assert.equal(linhas(w.innerHTML)[0][7], '2.000,00', 'e a ordenação valeu');
  T.fx.lper('ld', '2027-01-01'); T.fx.lper('la', '2027-01-31'); const h = T.view.innerHTML; assert.match(h, /Nenhum lançamento[^<]* neste período\./); assert.equal(lcCols(h).g, base, 'tabela vazia: mesmas colunas'); assert.match(lcT(h), /colspan="9"/);
});
test('DG (6) · só a tabela de Lançamentos mudou: a curva ABC continua com o layout de antes (sem layout fixo) e a rolagem de 15 linhas e o cabeçalho fixo continuam', () => {
  const T = abaPadrao(), h = T.view.innerHTML, abcT = (h.match(/<table[^>]*data-tab="abc"[^>]*>/) || [''])[0];
  assert.ok(abcT && !/table-layout/.test(abcT) && !/<colgroup/.test((h.match(/<table[^>]*data-tab="abc"[\s\S]*?<\/table>/) || [''])[0]), 'tabela ABC intacta'); assert.match(lcT(h), /<thead class="sticky top-0 z-\[1\]/);
  assert.match(h, /<div id="fx-lcw"[^>]*style="max-height:\d+px"/); assert.match(h, /<h2[^>]*>[^<]*Lançamentos ·/); assert.ok(h.indexOf('data-tab="abc"') < h.indexOf('id="fx-l1"') && h.indexOf('id="fx-l1"') < h.indexOf('data-tab="lc"'), 'ordem ABC → gráfico → lançamentos mantida');
});
test('DG (7) · só leitura: a mudança de largura não grava nada e não mexe na tabela compartilhada (o modal de lançamentos e o Realizado x Projetado continuam com as colunas de sempre)', () => {
  const T = abaPadrao(); T.fx.lo('P'); T.fx.lk('A'); assert.ok(T.gravado.filter(g => g[0] == 'csd_fluxo_v1').every(g => Object.keys(JSON.parse(g[1])).every(k => ['tab', 'de', 'ate', 'mes', 'pub'].includes(k))));
  const o = ler('js/core/lancamentos_origem.js'); assert.ok(!/table-layout|colgroup/.test(o), 'lancamentos_origem.js não ganhou largura fixa'); const mw = k => (o.match(new RegExp('max-w-\\[' + k + 'px\\]', 'g')) || []).length; assert.deepEqual([mw(220), mw(140), mw(200)], [2, 3, 1], 'as larguras máximas do módulo compartilhado ficaram como eram (Fornecedor e Histórico 220, Título/Setor/Responsável 140, Categoria 200)');
  const m = ler('js/modulos/fluxo_caixa.js'); assert.equal((m.match(/table-layout:fixed/g) || []).length, 1, 'layout fixo só na tabela de Lançamentos da aba');
});
test('DG (8) · documentação: README e ALTERACOES_PEDIDO_DG_V92.txt descrevem a tabela sem rolagem lateral (colunas, “…” com texto completo ao passar o mouse, tela estreita), sem SQL', () => {
  const rd = ler('README.md'), al = ler('ALTERACOES_PEDIDO_DG_V92.txt');
  assert.match(rd, /pedido DG · V92/); assert.ok(rd.indexOf('pedido DG · V92') < rd.indexOf('pedido DF · V91'), 'o mais novo primeiro'); assert.match(rd, /sem rolar para o lado/);
  assert.match(al, /V92/); assert.match(al, /COMO EU ENTENDI/); assert.match(al, /Valor/); assert.match(al, /Origem/); assert.match(al, /…/); assert.match(al, /ao passar o mouse/); assert.match(al, /tela estreita/); assert.match(al, /Nenhum SQL novo/);
});

/* ---------- pedido DH (V93): cartões da Curva ABC resumidos (A até 80% · B até 15% · C até 5%, só o valor) e a legenda “Base: …” removida ---------- */
const cartTxt = h => arr(h.matchAll(/id="fx-lk-([ABC])"[\s\S]*?<\/button>/g)).map(m => m[0].replace(/id="fx-lk-[ABC]"[^>]*>/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
const abcSec = h => h.slice(h.indexOf('Curva ABC ·'), h.indexOf('Saídas por mês'));
test('DH (1) · a legenda “Base: … Clique num cartão … A = … B = … C = …” saiu da Curva ABC (por categoria, por fornecedor e com filtro de origem)', () => {
  const T = abaPadrao(); const velhos = [/Base: os lançamentos/, /projetados do período/, /Clique num cartão/, /para filtrar esta tabela, o gráfico/, /clique de novo para limpar/, /os que somam os primeiros/, /<b>A<\/b> =/, /<b>C<\/b> = o restante/, /em 5 categorias/, /em 7 fornecedores/, /primeiros 80% do valor/, /os 5% finais/, /do valor<\/div>/];
  const confere = (h, quem) => velhos.forEach(r => assert.ok(!r.test(abcSec(h)), quem + ': não pode restar ' + r));
  confere(T.view.innerHTML, 'categoria'); T.fx.lb('f'); confere(T.view.innerHTML, 'fornecedor'); T.fx.lo('P'); confere(T.view.innerHTML, 'só TOTVS'); T.fx.lo('O'); confere(T.view.innerHTML, 'só Outras Fontes'); T.fx.lk('A'); confere(T.view.innerHTML, 'com a classe A marcada');
  assert.ok(!/ABCP|Base:/.test(abcSec(abaPadrao().view.innerHTML)), 'nenhum parágrafo entre o título e os cartões');
});
test('DH (2) · cada cartão mostra só a classe, a faixa (A até 80% · B até 15% · C até 5%) e o valor em R$ — sem quantidade, sem % dos itens e sem “% do valor”', () => {
  assert.deepEqual(cartTxt(aba().view.innerHTML), ['Classe A até 80% R$ 8500.00', 'Classe B até 15% R$ 1100.00', 'Classe C até 5% R$ 400.00'], 'por fornecedor');
  assert.deepEqual(cartTxt(abaPadrao().view.innerHTML), ['Classe A até 80% R$ 8900.00', 'Classe B até 15% R$ 700.00', 'Classe C até 5% R$ 400.00'], 'por categoria (a que abre)');
  const h = abaPadrao().view.innerHTML, c = cartTxt(h).join(' '); assert.ok(!/categorias|fornecedores|%.*do valor|42,9|40,0/.test(c), 'nada de contagem nem de % dos itens nos cartões');
  [8900, 700, 400].forEach((v, i) => assert.match(h, new RegExp('Classe ' + 'ABC'[i] + '</span><span class="text-xs text-slate-500">até \\d+%</span></div>\\s*<div class="mt-1 text-lg font-bold leading-tight tabular-nums">R\\$ ' + v + '\\.00</div></button>')));
});
test('DH (3) · as faixas dos cartões vêm dos cortes da curva (80/95): 80 + 15 + 5 = 100, e batem com a classificação (A fecha em 80%, B em 95%)', () => {
  const h = abaPadrao().view.innerHTML, f = arr(h.matchAll(/até (\d+)%<\/span><\/div>\s*<div class="mt-1 text-lg/g)).map(m => +m[1]); assert.deepEqual(f, [80, 15, 5]); assert.equal(f.reduce((s, x) => s + x, 0), 100);
  const a = abaPadrao().fx._.abc; const r = hd(a([{ f: 'X', c: 'K1', v: 80 }, { f: 'Y', c: 'K2', v: 15 }, { f: 'Z', c: 'K3', v: 5 }], 'c')); assert.deepEqual(r.it.map(o => o.cl), ['A', 'B', 'C'], 'um item que fecha exatamente 80% é A; o seguinte, até 95%, é B; o resto é C');
  assert.deepEqual([r.cls.A.v, r.cls.B.v, r.cls.C.v], [80, 15, 5]);
});
test('DH (4) · os cartões continuam sendo botões que filtram (dica ao passar o mouse no lugar da legenda); classe sem item fica desativada e mostra R$ 0,00', () => {
  const T = abaPadrao(); const h = T.view.innerHTML; ['A', 'B', 'C'].forEach(k => assert.match(h, new RegExp('<button type="button" id="fx-lk-' + k + '" aria-pressed="false"[^>]*title="Filtrar esta tabela, o gráfico de saídas por mês e a tabela de lançamentos \\(abaixo\\) só pela classe ' + k + '"[^>]*onclick="fluxo\\.lk\\(\'' + k + '\'\\)"')));
  T.fx.lk('B'); const h2 = T.view.innerHTML; assert.match(h2, /id="fx-lk-B" aria-pressed="true"[^>]*title="Clique para voltar a mostrar todas as classes"/); assert.deepEqual(abcLin(h2).map(r => r[1]), ['Folha e Benefícios']); assert.deepEqual(cartTxt(h2), cartTxt(h), 'os cartões não mudam ao filtrar');
  assert.match(h2, /id="fx-lkf"/, 'a faixa “Classe: B” (aparece só com filtro) continua');
  const U = abaPadrao([['UNICO', 'T1', 'NF', '2026-10-05', 1000, 'Seguros', 'h']], []), hu = U.view.innerHTML; assert.deepEqual(cartTxt(hu), ['Classe A até 80% R$ 1000.00', 'Classe B até 15% R$ 0.00', 'Classe C até 5% R$ 0.00']);
  assert.match(hu, /id="fx-lk-B"[^>]*disabled/); assert.match(hu, /id="fx-lk-C"[^>]*disabled/); assert.ok(!/id="fx-lk-A"[^>]*disabled/.test(hu)); assert.match(hu, /id="fx-lk-B"[^>]*title="Nenhum item nesta classe"/);
});
test('DH (5) · sem a legenda, o título da Curva ABC fica a um espaço normal (mb-3) dos cartões, e as colunas da tabela ABC não mudaram', () => {
  const h = abaPadrao().view.innerHTML; assert.match(h, /<div class="flex flex-wrap items-center gap-2 mb-3"><h2 class="font-semibold mr-auto">Curva ABC · categorias<\/h2>/); assert.match(abcSec(h), /<\/div><\/div>\s*<div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">/, 'os cartões vêm logo depois dos botões de agrupamento');
  assert.deepEqual(arr((h.match(/<table[^>]*data-tab="abc"[\s\S]*?<\/thead>/) || [''])[0].matchAll(/<th class="[^"]*"[^>]*>([\s\S]*?)<\/th>/g)).map(m => m[1]), ['#', 'Categoria', 'Lanç.', 'Valor (R$)', '% do total', '% acumulado', 'Classe']);
});
test('DH (6) · o aviso dos grupos que ficaram de fora (soma zero ou negativa) continua, mas só aparece quando existe — agora num aviso curto próprio, não dentro da legenda', () => {
  const sem = abaPadrao().view.innerHTML; assert.ok(!/id="fx-abcx"/.test(sem) && !/ficaram fora|ficou fora/.test(sem), 'sem exclusões, sem aviso');
  const um = abaPadrao([...PROT, ['FORN ESTORNO', 'T900', 'NF', '2026-10-20', -50, 'Estornos', 'h']], OUTR).view.innerHTML; assert.match(um, /<p id="fx-abcx"[^>]*>1 grupo ficou fora por somar zero ou valor negativo \(R\$ -50\.00\)\.<\/p>/); assert.ok(um.indexOf('id="fx-abcx"') < um.indexOf('id="fx-lk-A"'), 'o aviso vem antes dos cartões');
  const dois = abaPadrao([...PROT, ['FORN ESTORNO', 'T900', 'NF', '2026-10-20', -50, 'Estornos', 'h'], ['FORN DEVOL', 'T901', 'NF', '2026-10-21', -30, 'Devoluções', 'h']], OUTR).view.innerHTML; assert.match(dois, /2 grupos ficaram fora por somar zero ou valor negativo \(R\$ -80\.00\)/);
  assert.match(dois, /Classe A<\/span><span class="text-xs text-slate-500">até 80%<\/span><\/div>\s*<div[^>]*>R\$ 8900\.00<\/div>/, 'os cartões não contam o que ficou de fora');
});
test('DH (7) · só a apresentação mudou: a classificação (A/B/C, % acumulado), o filtro por classe e o que é gravado são os mesmos; nada vai para o localStorage', () => {
  const T = aba(), a = T.fx._.lcDados().abc; assert.deepEqual([a.cls.A.n, a.cls.B.n, a.cls.C.n], [3, 2, 2]); assert.deepEqual([a.cls.A.v, a.cls.B.v, a.cls.C.v], [8500, 1100, 400]); assert.deepEqual([a.cls.A.pv, a.cls.B.pv, a.cls.C.pv], [85, 11, 4]); assert.equal(a.tot, 10000);
  T.fx.lk('A'); assert.equal(linhas(T.view.innerHTML).length, 5); T.fx.lk('A'); assert.ok(T.gravado.filter(g => g[0] == 'csd_fluxo_v1').every(g => Object.keys(JSON.parse(g[1])).every(k => ['tab', 'de', 'ate', 'mes', 'pub'].includes(k))));
  assert.deepEqual(abcLin(T.view.innerHTML).map(r => r[6]), ['A', 'A', 'A', 'B', 'B', 'C', 'C']);
});
test('DH (8) · documentação: README e ALTERACOES_PEDIDO_DH_V93.txt descrevem os cartões resumidos (A até 80% · B até 15% · C até 5%, só o valor) e a legenda removida, sem SQL', () => {
  const rd = ler('README.md'), al = ler('ALTERACOES_PEDIDO_DH_V93.txt');
  assert.match(rd, /pedido DH · V93/); assert.ok(rd.indexOf('pedido DH · V93') < rd.indexOf('pedido DG · V92'), 'o mais novo primeiro'); assert.match(rd, /A até 80%/); assert.match(rd, /B até 15%/); assert.match(rd, /C até 5%/);
  assert.match(al, /V93/); assert.match(al, /COMO EU ENTENDI/); assert.match(al, /Base:/); assert.match(al, /só o valor/); assert.match(al, /ficaram fora/); assert.match(al, /dica/); assert.match(al, /Nenhum SQL novo/);
});

/* ---------- pedido DI (V94): botão “Limpar filtros” e lista suspensa de Setor na aba Lançamentos ---------- */
const stSel = h => (h.match(/<select id="fx-lse"[\s\S]*?<\/select>/) || [''])[0];
const stOpc = h => arr(stSel(h).matchAll(/<option value="([^"]*)"( selected)?>([\s\S]*?)<\/option>/g)).map(m => [m[1], m[3], !!m[2]]);
const barraL = h => (h.match(/<div id="fx-lf"[\s\S]*?<div id="fx-lfi"[\s\S]*?<\/div><\/div>/) || [''])[0];
test('DI (1) · lista suspensa “Setor” na barra de filtros: Todos os setores (marcado) + os setores do período em ordem alfabética + “Sem setor” por último', () => {
  const h = abaPadrao().view.innerHTML, b = barraL(h);
  assert.match(b, /<label[^>]*>Setor<span[^>]*><select id="fx-lse"[^>]*onchange="fluxo\.ls\(this\.value\)"/); assert.ok(b.indexOf('Período da tela') < b.indexOf('id="fx-lse"'), 'a lista vem depois dos atalhos de período');
  assert.deepEqual(stOpc(h), [['', 'Todos os setores', true], ['financeiro', 'FINANCEIRO', false], ['obras', 'OBRAS', false], ['ti', 'TI', false], ['@@sem', 'Sem setor', false]]);
  assert.deepEqual(hd(dados(abaPadrao()).st.map(o => [o.nome, o.n])), [['FINANCEIRO', 1], ['OBRAS', 1], ['TI', 1], ['Sem setor', 6]], 'quantidade de lançamentos de cada opção: os 6 TOTVS ficam em Sem setor');
  const so = abaPadrao(PROT, []).view.innerHTML; assert.deepEqual(stOpc(so), [['', 'Todos os setores', true], ['@@sem', 'Sem setor', false]], 'só TOTVS: não há setor para escolher'); const sf = abaPadrao([], OUTR).view.innerHTML; assert.deepEqual(stOpc(sf).map(o => o[1]), ['Todos os setores', 'FINANCEIRO', 'OBRAS', 'TI'], 'sem lançamento sem setor, a opção “Sem setor” não aparece');
  const mx = abaPadrao(PROT, [['A', 'Obras', 'R', '2026-10-01', 1, 'Seguros', 'h'], ['B', 'Ação social', 'R', '2026-10-02', 1, 'Seguros', 'h'], ['C', 'barragem', 'R', '2026-10-03', 1, 'Seguros', 'h'], ['D', 'Zeladoria', 'R', '2026-10-04', 1, 'Seguros', 'h'], ['E', 'Éticas', 'R', '2026-10-05', 1, 'Seguros', 'h']]).view.innerHTML;
  assert.deepEqual(stOpc(mx).map(o => o[1]).slice(1, -1), ['Ação social', 'barragem', 'Éticas', 'Obras', 'Zeladoria'], 'ordem alfabética do português: sem separar maiúscula de minúscula nem acento');
});
test('DI (2) · escolher um setor filtra a curva ABC, o gráfico “Saídas por mês”, a tabela de lançamentos, o rodapé e as quantidades por origem; os títulos dizem o setor', () => {
  const T = abaPadrao(); T.fx.ls('ti'); let h = T.view.innerHTML; const L = linhas(h);
  assert.deepEqual(L.map(r => [r[1], r[3], r[4], r[7], r[8]]), [['OF UM', 'TI', 'ANA', '400,00', 'Outras Fontes']], 'só o lançamento do setor TI'); assert.deepEqual(stOpc(h).filter(o => o[2]).map(o => o[0]), ['ti'], 'a opção escolhida fica marcada');
  assert.deepEqual(arr(gr(T).l1.cfg.data.datasets[0].data), [0, 0, 0, 400], 'gráfico: só o setor TI (dezembro)'); assert.deepEqual(abcLin(h).map(r => r[1]), ['Serviços de Terceiros'], 'ABC só com o que é do setor'); assert.equal(dados(T).abc.tot, 400);
  assert.match(h, /Exibindo <b>1<\/b> lançamento · Setor TI · soma <b>R\$ 400\.00<\/b>/); assert.match(h, /Curva ABC · categorias <span[^>]*>· Setor TI<\/span>/); assert.match(h, /Saídas por mês <span[^>]*>· Setor TI<\/span>/); assert.match(h, /Lançamentos · 01\/09\/2026 a 31\/12\/2026 <span[^>]*>· Setor TI<\/span>/);
  assert.match((h.match(/id="fx-lfi"[\s\S]*?<\/div>/) || [''])[0], /<b>1<\/b> lançamento · R\$ 400\.00 · Setor TI/); const r = dados(T).res; assert.deepEqual([r.T.n, r.P.n, r.O.n], [1, 0, 1], 'os botões de origem contam dentro do setor');
  T.fx.ls(''); h = T.view.innerHTML; assert.equal(linhas(h).length, 9); assert.ok(!/· Setor TI/.test(h), 'voltou a todos'); assert.deepEqual(arr(gr(T).l1.cfg.data.datasets[0].data), [1000, 2250, 5500, 1250]);
});
test('DI (3) · “Sem setor” mostra os lançamentos sem setor (todos os TOTVS e os de Outras Fontes sem setor preenchido)', () => {
  const T = abaPadrao(); T.fx.ls('@@sem'); const h = T.view.innerHTML, L = linhas(h); assert.equal(L.length, 6); assert.ok(L.every(r => r[8] == 'TOTVS')); assert.equal(somaCol(L), 9200); assert.deepEqual(arr(gr(T).l1.cfg.data.datasets[0].data), [1000, 2000, 5500, 700]);
  assert.match(h, /Exibindo <b>6<\/b> lançamentos · Sem setor · soma <b>R\$ 9200\.00<\/b>/); assert.match(h, /Saídas por mês <span[^>]*>· Sem setor<\/span>/); assert.ok(!/· Setor Sem setor/.test(h), 'o texto é “Sem setor”, não “Setor Sem setor”');
  const U = abaPadrao(PROT, [['OF SEM', '', 'ANA', '2026-12-02', 90, 'Alimentação', 'x'], ['OF NULO', undefined, 'ANA', '2026-12-03', 10, 'Alimentação', 'x'], ['OF ESP', '   ', 'ANA', '2026-12-04', 5, 'Alimentação', 'x']]); U.fx.ls('@@sem'); assert.equal(linhas(U.view.innerHTML).length, 9, '6 TOTVS + 3 de Outras Fontes com setor em branco');
});
test('DI (4) · o mesmo setor escrito de jeitos diferentes (maiúscula, acento, espaços) é uma opção só e filtra todos os lançamentos dele', () => {
  const T = abaPadrao(PROT, [['A', 'Engenharia', 'R', '2026-10-01', 100, 'Seguros', 'h'], ['B', 'ENGENHARIA', 'R', '2026-10-02', 200, 'Seguros', 'h'], ['C', ' engenharía ', 'R', '2026-10-03', 300, 'Seguros', 'h'], ['D', 'Obras  Civis', 'R', '2026-10-04', 50, 'Seguros', 'h'], ['E', 'obras civis', 'R', '2026-10-05', 60, 'Seguros', 'h']]);
  const o = stOpc(T.view.innerHTML); assert.equal(o.length, 1 + 2 + 1, 'Todos + Engenharia + Obras Civis + Sem setor'); assert.equal(o.filter(x => /^engenhar/i.test(x[1].trim())).length, 1); T.fx.ls(o[1][0]); assert.equal(linhas(T.view.innerHTML).length, 3); assert.equal(somaCol(linhas(T.view.innerHTML)), 600);
  T.fx.ls(o[2][0]); assert.equal(linhas(T.view.innerHTML).length, 2); assert.equal(somaCol(linhas(T.view.innerHTML)), 110);
});
test('DI (5) · o setor vale junto com a origem, o período e a classe da curva ABC; mensagem de tabela vazia diz o setor', () => {
  const T = abaPadrao(); T.fx.ls('ti'); T.fx.lo('P'); let h = T.view.innerHTML; assert.equal(linhas(h).length, 0); assert.match(h, /Nenhum lançamento TOTVS do setor TI neste período\./); assert.match(h, /Exibindo <b>0<\/b> lançamentos/); T.fx.lo('O'); assert.equal(linhas(T.view.innerHTML).length, 1); T.fx.lo('T');
  T.fx.ls('@@sem'); T.fx.lo('O'); assert.match(T.view.innerHTML, /Nenhum lançamento de Outras Fontes sem setor neste período\./); T.fx.lo('T'); T.fx.ls('');
  T.fx.ls('ti'); T.fx.lk('A'); assert.deepEqual(linhas(T.view.innerHTML).map(r => r[1]), ['OF UM'], 'classe A recalculada sobre o setor'); assert.match(T.view.innerHTML, /Exibindo <b>1<\/b> lançamento · Setor TI · Classe A \(categorias\)/); T.fx.lk('A'); T.fx.ls('');
  T.fx.ls('obras'); assert.equal(linhas(T.view.innerHTML).length, 1); T.fx.lm('2026-12'); h = T.view.innerHTML; assert.deepEqual(stOpc(h).map(o => o[0]), ['', 'financeiro', 'ti', '@@sem'], 'em dezembro não há OBRAS'); assert.equal(stOpc(h).find(o => o[2])[0], '', 'o setor que não existe mais no período volta para “todos”'); assert.equal(linhas(h).length, 3, 'dezembro inteiro: 700 + 400 + 150');
});
test('DI (6) · valor inesperado da lista (setor que não existe, vazio, nulo, fora da aba) nunca deixa a tela vazia: vale “todos”', () => {
  const T = abaPadrao(); for (const v of ['xyz', '', null, undefined, 'TI', '@@SEM', '<b>']) { T.fx.ls(v); assert.equal(linhas(T.view.innerHTML).length, 9, 'valor ' + String(v)); assert.equal(stOpc(T.view.innerHTML).find(o => o[2])[0], '') }
  T.fx.t('q'); T.fx.ls('ti'); T.fx.t('l'); assert.equal(linhas(T.view.innerHTML).length, 9, 'fora da aba Lançamentos o setor não é aplicado'); T.fx.ls('ti'); assert.equal(linhas(T.view.innerHTML).length, 1); T.fx.t('q'); T.fx.lx(); T.fx.t('l'); assert.equal(linhas(T.view.innerHTML).length, 1, 'limpar fora da aba também não faz nada');
});
test('DI (7) · botão “✕ Limpar filtros”: só aparece quando há algum filtro (mês/datas, origem, setor ou classe) e fica dentro da barra de filtros', () => {
  const T = abaPadrao(); assert.ok(!/id="fx-lx"/.test(T.view.innerHTML), 'sem filtro, sem botão');
  const caso = (nome, liga, desliga) => { liga(); const h = T.view.innerHTML; assert.match(barraL(h), /<button type="button" id="fx-lx"[^>]*onclick="fluxo\.lx\(\)">✕ Limpar filtros<\/button>/, nome + ': aparece'); desliga(); assert.ok(!/id="fx-lx"/.test(T.view.innerHTML), nome + ': some quando o filtro é desfeito') };
  caso('mês', () => T.fx.lm('2026-10'), () => T.fx.ltela()); caso('data inicial', () => T.fx.lper('ld', '2026-10-01'), () => T.fx.ltela()); caso('data final', () => T.fx.lper('la', '2026-11-30'), () => T.fx.ltela());
  caso('origem', () => T.fx.lo('P'), () => T.fx.lo('T')); caso('setor', () => T.fx.ls('ti'), () => T.fx.ls('')); caso('classe', () => T.fx.lk('A'), () => T.fx.lk('A'));
  const h = (T.fx.lm('2026-10'), T.view.innerHTML); assert.match((h.match(/id="fx-lx"[^>]*>/) || [''])[0], /title="[^"]*período do cabeçalho[^"]*origens[^"]*setores[^"]*classes/); assert.match(h, /id="fx-lx"[^>]*>✕ Limpar filtros<\/button><\/div>\s*<div id="fx-lfi"/, 'o botão fecha a mesma linha dos filtros (junto da lista de Setor), antes da linha com o resumo do período');
});
test('DI (8) · “Limpar filtros” volta ao padrão: período da tela, todas as origens, todos os setores e todas as classes; o agrupamento da curva ABC não é filtro e fica', () => {
  const T = abaPadrao(); T.fx.lb('f'); T.fx.lm('2026-12'); T.fx.lo('O'); T.fx.ls('ti'); T.fx.lk('A'); let h = T.view.innerHTML; assert.equal(linhas(h).length, 1); assert.match(h, /id="fx-lx"/);
  T.fx.lx(); h = T.view.innerHTML; assert.ok(!/id="fx-lx"/.test(h), 'o botão some'); assert.equal(linhas(h).length, 9, 'tudo de novo'); assert.match(h, /id="fx-lt" aria-pressed="true"/, 'Período da tela marcado'); assert.match(h, /o período do cabeçalho/); assert.match(h, /id="fx-lo-T"[^>]*aria-pressed="true"/); assert.equal(stOpc(h).find(o => o[2])[0], ''); assert.ok(!/id="fx-lkf"/.test(h), 'sem classe marcada');
  assert.match(h, /id="fx-lb-f" aria-pressed="true"/, 'continua por fornecedor'); assert.deepEqual(arr(gr(T).l1.cfg.data.datasets[0].data), [1000, 2250, 5500, 1250]); assert.equal(dados(T).abc.tot, 10000);
  T.fx.lx(); assert.equal(linhas(T.view.innerHTML).length, 9, 'limpar sem filtro não muda nada');
});
test('DI (9) · só leitura: setor e limpeza não gravam nada (nem base, nem localStorage); abrir a aba de novo começa em “Todos os setores”', () => {
  const T = abaPadrao(), antes = T.gravado.length; T.fx.ls('ti'); T.fx.lx(); T.fx.ls('obras'); T.fx.ls('@@sem'); T.fx.lm('2026-12'); T.fx.lx(); assert.ok(!T.gravado.slice(antes).some(g => g[0] == 'BASE.gravar'), 'nenhuma gravação na base'); assert.ok(T.gravado.filter(g => g[0] == 'csd_fluxo_v1').every(g => Object.keys(JSON.parse(g[1])).every(k => ['tab', 'de', 'ate', 'mes', 'pub'].includes(k))), 'setor fora do localStorage'); assert.ok(!T.gravado.some(g => /ti|obras|@@sem/.test(String(g[1] || ''))));
  assert.equal(stOpc(abaPadrao().view.innerHTML).find(o => o[2])[0], '', 'tela aberta de novo: todos'); const f = ler('js/modulos/fluxo_caixa.js'); assert.ok(!/localStorage\.setItem\([^)]*LT\b/.test(f));
});
test('DI (10) · texto de setor vindo da planilha vai escapado (lista, títulos e mensagem de vazio)', () => {
  const T = abaPadrao(PROT, [['OF X', '<img src=x onerror=alert(1)>', 'R', '2026-10-01', 70, 'Seguros', 'h']]), h0 = T.view.innerHTML; assert.ok(!/<img src=x/.test(h0), 'a lista não solta HTML'); assert.match(stSel(h0), /&lt;img src=x onerror=alert\(1\)&gt;/);
  const k = stOpc(h0)[1][0].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&') /* o navegador devolve o valor já sem os escapes */; T.fx.ls(k); const h = T.view.innerHTML; assert.match(stOpc(h).find(o => o[2])[1], /^&lt;img/, 'a opção escolhida continua marcada'); assert.ok(!/<img src=x/.test(h)); assert.match(h, /· Setor &lt;img/); T.fx.lo('P'); assert.ok(!/<img src=x/.test(T.view.innerHTML)); assert.match(T.view.innerHTML, /do setor &lt;img/);
});
test('DI (11) · documentação: README e ALTERACOES_PEDIDO_DI_V94.txt descrevem o botão Limpar filtros e a lista de Setor (e o que ela faz com os TOTVS), sem SQL', () => {
  const rd = ler('README.md'), al = ler('ALTERACOES_PEDIDO_DI_V94.txt');
  assert.match(rd, /pedido DI · V94/); assert.ok(rd.indexOf('pedido DI · V94') < rd.indexOf('pedido DH · V93'), 'o mais novo primeiro'); assert.match(rd, /Limpar filtros/); assert.match(rd, /lista suspensa de Setor/); assert.match(rd, /Sem setor/);
  assert.match(al, /V94/); assert.match(al, /COMO EU ENTENDI/); assert.match(al, /Limpar filtros/); assert.match(al, /Sem setor/); assert.match(al, /TOTVS/); assert.match(al, /Outras Fontes/); assert.match(al, /agrupamento/); assert.match(al, /Nenhum SQL novo/);
});
