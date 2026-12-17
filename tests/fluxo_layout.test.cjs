/* Pedido DC (V88) · Programação Financeira Quadrimestral: a LEGENDA de concentração e o gráfico de barras horizontais “Saídas por categoria” ficam logo ABAIXO da tabela “Fluxo de Caixa”;
   os cartões ficam onde sempre estiveram (Saldo inicial → 4 cartões de totais → avisos → gráfico Entradas × saídas) e o gráfico Entradas × saídas passa a ocupar a largura toda.
   Confere: (1) a ordem das seções na tela;  (2) a legenda (texto exato, uma vez só, fora da caixa de avisos, mesma regra de 30% de antes);  (3) o gráfico de categorias (barra horizontal, da maior para a menor,
   mesma lista da tela; altura acompanha o número de categorias);  (4) o filtro por mês refaz o gráfico de categorias;  (5) nenhum outro aviso se perdeu.
   TODOS OS DADOS SÃO FICTÍCIOS (fornecedores, valores e históricos inventados), inclusive uma ND de setembro paga em dezembro. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8'), arr = a => Array.from(a);
const N = v => String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const dt = s => new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)));

/* ---------- planilha sintética (mesma estrutura da Fluxo_de_Caixa_Quadrimestral.xlsm) ---------- */
const HP = ['FORNECEDOR', 'LOJA', 'RAZÃO SOCIAL', 'BANCO', 'TÍTULO', 'PARCELA', 'TP', 'FILIAL', 'DATA DE EMISSÃO', 'VENCIMENTO REAL', 'VALOR ORIGINAL', 'TÍTULOS A VENCER\nVALOR NOMINAL', 'Primeiro Aprovador', 'APROVADOR FINAL', 'DATA LIBERAÇÃO', 'Incluido por', 'REB  (S/N)?', 'HISTÓRICO', 'Natureza', 'Desc Natureza', 'Porta- dor', 'C. de Custo', 'CATEGORIA'];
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
   Total 10.000,00: Serviços de Terceiros 4.550,00 (45,5%) · Folha 3.000,00 · Seguros 1.500,00 · ND 500,00 · Alimentação 450,00 */
const PROT = [['FORN ALFA', 'T100', 'NF', '2026-10-10', 2000, 'Serviços de Terceiros', 'Manutenção'], ['FORN BETA', 'T101', 'NF', '2026-11-05', 1500, 'Seguros', 'Apólice da frota'],
  ['FORN GAMA', 'T102', 'NF', '2026-11-20', 1550, 'Serviços de Terceiros', 'Consultoria'], ['FORN DELTA', 'T103', 'NF', '2026-12-10', 3000, 'Folha e Benefícios', 'Folha de dezembro']];
const OUTR = [['OF UM', 'TI', 'ANA', '2026-12-02', 1000, 'Serviços de Terceiros', 'Licenças anuais'], ['CONSORCIADA X', 'FINANCEIRO', 'BRUNO', '2026-12-05', 500, 'Nota de Débito', 'ND de setembro paga em dezembro'], ['OF DOIS', 'OBRAS', 'CARLA', '2026-10-15', 450, 'Alimentação', 'Lanches da obra']];
/* mesma soma (10.000,00), mas sem concentração: quatro categorias de 25% */
const PROT_IGUAL = [['FORN A', 'T1', 'NF', '2026-10-10', 2500, 'Seguros', 'a'], ['FORN B', 'T2', 'NF', '2026-11-05', 2500, 'Folha e Benefícios', 'b'], ['FORN C', 'T3', 'NF', '2026-11-20', 2500, 'Alimentação', 'c'], ['FORN D', 'T4', 'NF', '2026-12-10', 2500, 'Combustível e Lubrificantes', 'd']];

/* ---------- Programação numa VM: guarda o HTML da tela e as configurações dos gráficos (Chart.js falso) ---------- */
function load() {
  const els = { 'fx-c1': {}, 'fx-c2': {} }, charts = [], view = { dataset: {}, classList: { contains: () => false, add() { }, remove() { } }, innerHTML: '' };
  const Chart = Object.assign(function (el, cfg) { this.destroy = () => { }; charts.push({ el, cfg }) }, { defaults: { color: '#000' } });
  const ctx = { document: { querySelector: s => s == '[data-view="fluxo"]' ? view : null, documentElement: { classList: { contains: () => false } }, getElementById: id => els[id] || null, addEventListener() { }, hidden: false, activeElement: null },
    localStorage: { getItem: () => null, setItem() { }, removeItem() { } }, setInterval() { }, setTimeout() { }, N, PERM: { tem: () => true }, CRT: { kpi: o => '<kpi>' + o.t + '</kpi>', titulo: () => '' }, f: v => 'R$ ' + (+v || 0).toFixed(2), br: i => String(i).split('-').reverse().join('/'), $: () => null,
    Chart, saveAs: async () => { }, uLog() { }, mo() { }, closeMd() { }, dlg() { }, XLSX: { read: r => r.wb, utils: { decode_range: () => ({ s: { c: 0, r: 0 }, e: { c: 0, r: 0 } }), encode_range: () => 'A1', sheet_to_json: ws => ws.__a } }, FileReader: function () { },
    BASE: { ler: async () => null, gravar: async () => ({ atualizado_em: '2026-12-12T10:00:00Z' }), cli: () => null, fdh: s => String(s) }, FXLS: { serial: (y, m) => y * 100 + m, exportar: async () => 'x' } };
  ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx); vm.runInContext(ler('js/core/lancamentos_origem.js'), ctx); vm.runInContext(ler('js/modulos/fluxo_caixa.js'), ctx);
  return { fx: ctx.window.fluxo, view, charts };
}
function tela(P = PROT, O = OUTR, { sal = true } = {}) {
  const T = load(), x = T.fx.parse(wbk(P, O)); T.fx._.B = { ...x, par: { ...x.par, sal: sal ? { '2026-10': { inv: 1000, cmx: 500 } } : {}, ok: true, man: true } }; T.fx.show(); return T;
}
const cats = c => c.cfg.data.labels, vals = c => arr(c.cfg.data.datasets[0].data), ultimos = T => { const n = T.charts.length; return { a: T.charts[n - 2], b: T.charts[n - 1] } };

/* ---------- (1) ordem das seções ---------- */
test('DC (1) · ordem da tela: Saldo inicial → 4 cartões de totais → avisos → gráfico Entradas × saídas → título e tabela → legenda → gráfico Saídas por categoria', () => {
  const { view } = tela(), h = view.innerHTML, ix = s => { const i = h.indexOf(s); assert.ok(i >= 0, 'falta: ' + s); return i };
  const ordem = [ix('id="fx-sinv"'), ix('<kpi>Entradas'), ix('<kpi>Saídas'), ix('<kpi>Saldo do período'), ix('<kpi>Saldo final'), ix('<ul class="space-y-1.5'), ix('id="fx-c1"'), ix('Fluxo de Caixa · '), ix('<table'), ix('</table>'), ix('id="fx-conc"'), ix('id="fx-c2"')];
  assert.deepEqual(ordem, ordem.slice().sort((a, b) => a - b), 'cartões onde sempre estiveram; legenda e gráfico de categorias depois da tabela');
  assert.ok(h.indexOf('id="fx-c2"') > h.indexOf('</table>') && h.indexOf('id="fx-conc"') < h.indexOf('id="fx-c2"'), 'legenda ANTES do gráfico, os dois abaixo da tabela');
  assert.equal((h.match(/<table /g) || []).length, 1); assert.equal((h.match(/id="fx-c1"/g) || []).length, 1); assert.equal((h.match(/id="fx-c2"/g) || []).length, 1, 'cada gráfico aparece uma vez só');
});
test('DC (1) · o gráfico Entradas × saídas ocupa a largura toda: não há mais a grade de 5 colunas com o gráfico de categorias ao lado', () => {
  const h = tela().view.innerHTML, i = h.indexOf('id="fx-c1"'), ante = h.slice(Math.max(0, i - 400), i);
  assert.ok(!/lg:grid-cols-5|lg:col-span-[23]/.test(h), 'sem a grade 3/5 + 2/5'); assert.match(ante, /<div class="card"><h2 class="font-semibold mb-2">Entradas × saídas por mês e saldo acumulado<\/h2><div class="relative h-72">/);
});

/* ---------- (2) legenda de concentração ---------- */
test('DC (2) · legenda: “Concentração: Serviços de Terceiros responde por 45,5% das saídas do período.” — uma vez, logo abaixo da tabela', () => {
  const h = tela().view.innerHTML, re = /Concentração: <b>Serviços de Terceiros<\/b> responde por <b>45,5%<\/b> das saídas do período\./g;
  assert.equal((h.match(re) || []).length, 1, 'exatamente uma legenda'); assert.equal((h.match(/Concentração/g) || []).length, 1, 'e nenhum outro “Concentração” na tela');
  const t = h.indexOf('</table>'), l = h.indexOf('id="fx-conc"'), c2 = h.indexOf('id="fx-c2"'); assert.ok(t < l && l < c2, 'tabela → legenda → gráfico');
  assert.equal(h.slice(t + '</table>'.length, h.lastIndexOf('<div', l)).replace(/<\/div>|\s/g, ''), '', 'nada entre o fim da tabela e a legenda (só o fecho do cartão da tabela)');
});
test('DC (2) · a legenda saiu da caixa de avisos (que não a repete) e os outros avisos continuam lá', () => {
  const h = tela().view.innerHTML, ul = (h.match(/<ul class="space-y-1.5 text-sm">([\s\S]*?)<\/ul>/) || [])[1] || ''; assert.ok(ul, 'a caixa de avisos existe (há avisos de verdade)');
  assert.ok(!/Concentração/.test(ul), 'sem a concentração dentro da caixa de avisos');
  assert.match(ul, /Sem <b>entradas<\/b> informadas/, 'aviso de entradas continua'); assert.match(ul, /Saldo acumulado <b>negativo<\/b>/, 'aviso de saldo negativo continua');
});
test('DC (2) · regra de antes preservada: só aparece quando a maior categoria passa de 30% das saídas (25% → sem legenda; exatamente 30% → também sem)', () => {
  const h = tela(PROT_IGUAL, []).view.innerHTML; assert.ok(!/fx-conc|Concentração/.test(h), '25% por categoria: sem legenda'); assert.ok(/id="fx-c2"/.test(h), 'o gráfico de categorias aparece mesmo assim');
  const t30 = tela([['F1', 'T1', 'NF', '2026-10-10', 3000, 'Seguros', 'a'], ['F2', 'T2', 'NF', '2026-11-05', 2000, 'Folha e Benefícios', 'b'], ['F3', 'T3', 'NF', '2026-11-20', 2500, 'Alimentação', 'c'], ['F4', 'T4', 'NF', '2026-12-10', 2500, 'Viagens/Deslocamento', 'd']], []).view.innerHTML;
  assert.ok(!/fx-conc/.test(t30), 'exatamente 30%: não passa de 30%, sem legenda');
  const t31 = tela([['F1', 'T1', 'NF', '2026-10-10', 3100, 'Seguros', 'a'], ['F2', 'T2', 'NF', '2026-11-05', 2000, 'Folha e Benefícios', 'b'], ['F3', 'T3', 'NF', '2026-11-20', 2450, 'Alimentação', 'c'], ['F4', 'T4', 'NF', '2026-12-10', 2450, 'Viagens/Deslocamento', 'd']], []).view.innerHTML;
  assert.match(t31, /Concentração: <b>Seguros<\/b> responde por <b>31%<\/b> das saídas do período\./, '31%: aparece (sem casas decimais inúteis)');
});
test('DC (2) · o nome da categoria vai escapado na legenda (nada de HTML solto vindo da planilha)', () => {
  const h = tela([['F1', 'T1', 'NF', '2026-10-10', 9000, 'Cat <img src=x onerror=alert(1)>', 'a'], ['F2', 'T2', 'NF', '2026-11-05', 1000, 'Seguros', 'b']], []).view.innerHTML, l = h.slice(h.indexOf('id="fx-conc"'), h.indexOf('id="fx-c2"'));
  assert.ok(/Concentração: <b>Cat &lt;img/.test(l) && !/<img/.test(l), 'escapado');
});

/* ---------- (3) gráfico Saídas por categoria ---------- */
test('DC (3) · gráfico Saídas por categoria: barras HORIZONTAIS, da maior para a menor, só categorias com saída; total = saídas do período', () => {
  const T = tela(), { a, b } = ultimos(T); assert.equal(b.el, T.charts[T.charts.length - 1].el); assert.equal(b.cfg.type, 'bar'); assert.equal(b.cfg.options.indexAxis, 'y', 'barra horizontal');
  assert.deepEqual(arr(cats(b)), ['Serviços de Terceiros', 'Folha e Benefícios', 'Seguros', 'Nota de Débito', 'Alimentação']);
  assert.deepEqual(vals(b), [4550, 3000, 1500, 500, 450]); assert.equal(vals(b).reduce((s, v) => s + v, 0), 10000, 'soma = saídas do período');
  assert.equal(a.cfg.data.datasets[0].label, 'Entradas', 'o outro gráfico é o de Entradas × saídas'); assert.equal(a.cfg.options.indexAxis, undefined, 'esse continua vertical');
});
test('DC (3) · a ND de setembro paga em dezembro entra no gráfico e na legenda pelo critério de sempre (data de pagamento: dezembro)', () => {
  const { b } = ultimos(tela()); const i = arr(cats(b)).indexOf('Nota de Débito'); assert.ok(i >= 0 && vals(b)[i] == 500, 'a ND aparece com R$ 500,00, no mês do pagamento (dezembro)');
  const T = tela(), R = T.fx._.flow(T.fx._.colsPer(arr(T.fx._.ML))), nd = R.cat['Nota de Débito'], idx = R.cols.findIndex(c => c.m == '2026-12'); assert.ok(idx >= 0 && nd[idx] == 500 && nd.filter((v, k) => k != idx).every(v => v == 0), 'só a coluna de dezembro tem a ND');
});
test('DC (3) · a altura do gráfico acompanha o número de categorias (30 px por barra + folga; mínimo 180 px) e a lista da tela é a mesma do gráfico', () => {
  const T = tela(), h = T.view.innerHTML, m = h.match(/id="fx-c2w" class="relative" style="height:(\d+)px"/); assert.ok(m, 'contêiner com altura própria'); assert.equal(+m[1], Math.max(180, 5 * 30 + 24));
  const T2 = tela([['F1', 'T1', 'NF', '2026-10-10', 100, 'Seguros', 'a']], []), m2 = T2.view.innerHTML.match(/id="fx-c2w" class="relative" style="height:(\d+)px"/); assert.equal(+m2[1], 180, 'poucas categorias: altura mínima');
  const muitas = ['Alimentação', 'Combustível e Lubrificantes', 'Contas de Consumo', 'Equipamentos/Informática', 'Folha e Benefícios', 'Impostos/Tributos e Taxas', 'Locação de Equipamentos/Veículos', 'Locação de Imóveis', 'Materiais/Peças/Ferramentas', 'Reembolso/Prestação de Contas', 'Seguros', 'Serviços de Terceiros', 'Transporte/Logística', 'Viagens/Deslocamento'].map((c, i) => ['F' + i, 'T' + i, 'NF', '2026-11-10', 100 + i, c, 'x']);
  const T3 = tela(muitas, []), h3 = T3.view.innerHTML, m3 = h3.match(/id="fx-c2w" class="relative" style="height:(\d+)px"/), { b } = ultimos(T3); assert.equal(cats(b).length, 14); assert.equal(+m3[1], 14 * 30 + 24, '14 categorias: 444 px');
  assert.deepEqual(vals(b), vals(b).slice().sort((x, y) => y - x), 'da maior para a menor');
});

/* ---------- (4) filtros ---------- */
test('DC (4) · filtrar um mês refaz o gráfico de categorias (só o que saiu naquele mês) e a altura; a legenda segue a do período inteiro, como o aviso de antes', () => {
  const T = tela(), antes = T.view.innerHTML, R = T.fx._.flow(T.fx._.colsPer(arr(T.fx._.ML))), i = R.cols.findIndex(c => c.m == '2026-12'); assert.ok(i >= 0);
  T.fx.fp(i); const h = T.view.innerHTML, { b } = ultimos(T);
  assert.deepEqual(arr(cats(b)), ['Folha e Benefícios', 'Serviços de Terceiros', 'Nota de Débito'], 'dezembro: Folha 3.000 · Serviços 1.000 · ND 500'); assert.deepEqual(vals(b), [3000, 1000, 500]);
  assert.match(h, /Saídas por categoria <span class="text-xs font-normal text-slate-500">· [^<]+<\/span>/, 'o título diz o mês filtrado'); assert.equal(+h.match(/id="fx-c2w" class="relative" style="height:(\d+)px"/)[1], 180, '3 categorias: mínimo');
  assert.match(h, /Concentração: <b>Serviços de Terceiros<\/b> responde por <b>45,5%<\/b>/, 'legenda do período inteiro, igual à de antes do filtro'); assert.ok(antes.includes('Concentração: <b>Serviços de Terceiros</b>'));
  T.fx.fp(i); assert.deepEqual(arr(cats(ultimos(T).b)), ['Serviços de Terceiros', 'Folha e Benefícios', 'Seguros', 'Nota de Débito', 'Alimentação'], 'clicar de novo remove o filtro');
});
test('DC (4) · filtrar uma categoria mantém essa categoria no gráfico (cor cheia) mesmo sem saída no mês escolhido', () => {
  const T = tela(), R = T.fx._.flow(T.fx._.colsPer(arr(T.fx._.ML))), i = R.cols.findIndex(c => c.m == '2026-10'); T.fx.fp(i); T.fx.fcat('Folha e Benefícios');
  const { b } = ultimos(T); assert.ok(arr(cats(b)).includes('Folha e Benefícios'), 'a categoria filtrada continua à vista'); const k = arr(cats(b)).indexOf('Folha e Benefícios'); assert.equal(vals(b)[k], 0);
  const cor = b.cfg.data.datasets[0].backgroundColor; assert.equal(cor({ dataIndex: k }).length, 7, 'a filtrada em cor cheia (#rrggbb)'); const outra = arr(cats(b)).findIndex(c => c != 'Folha e Benefícios'); assert.equal(cor({ dataIndex: outra }).length, 9, 'as demais esmaecidas (#rrggbb4d)');
});

/* ---------- (5) a mudança é só de lugar ---------- */
test('DC (5) · o código mudou só de lugar: nenhuma regra de cálculo do fluxo foi tocada (módulo = V87 menos a caixa de aviso, mais legenda/gráfico abaixo da tabela)', () => {
  const src = ler('js/modulos/fluxo_caixa.js'); assert.ok(/pedido DC \(V88\)/.test(src)); assert.ok(!/A\.push\(\['info', 'Concentração/.test(src), 'o aviso antigo saiu');
  assert.equal((src.match(/function concentr\(R\)/g) || []).length, 1); assert.equal((src.match(/catSai\(R, sel, fc\)/g) || []).length, 2, 'o gráfico e a altura usam a mesma lista');
});
test('DC (6) · documentação: README e ALTERACOES_PEDIDO_DC_V88.txt descrevem a mudança (legenda e gráfico abaixo da tabela, só lugar, sem SQL) e o que NÃO foi aplicado do template; index em v97 (a V88 deu o layout; da V89 à V94 só mexeram na aba Lançamentos; a V95 só mexeu no Contas a Receber; a V96 e a V97, no REIDI)', () => {
  const rd = ler('README.md'), al = ler('ALTERACOES_PEDIDO_DC_V88.txt'), idx = ler('index.html');
  assert.match(rd, /pedido DC · V88/); assert.match(rd, /abaixo da tabela/); assert.match(rd, /30%/); assert.match(rd, /não há SQL/);
  assert.match(al, /V88/); assert.match(al, /NÃO apliquei/); assert.match(al, /% das saídas/); assert.match(al, /Nenhum SQL novo/); assert.match(al, /30%/);
  assert.match(idx, /<meta name="csd-build" content="v97">/); assert.ok(idx.includes('js/modulos/fluxo_caixa.js?v=20261216-dp"'));
});
