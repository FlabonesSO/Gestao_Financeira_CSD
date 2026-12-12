/* Pedido CW (V82) · coluna I da aba “Prog. Fin. (Outras Fontes)”: STATUS → HISTÓRICO · Programação Financeira Quadrimestral e Realizado x Projetado com UMA tabela de lançamentos e a coluna ORIGEM
   (TOTVS / Outras Fontes), definida uma vez só em js/core/lancamentos_origem.js (LANC).
   Confere as 9 validações do pedido:
     (1) a importação reconhece HISTÓRICO na coluna I (e ainda o nome antigo STATUS; sem cabeçalho vale a posição) e o conteúdo não se perde — é texto, nunca um status operacional;
     (2) os lançamentos da TOTVS aparecem na tabela consolidada;  (3) os de Outras Fontes aparecem na MESMA tabela;  (4) a ORIGEM de cada registro está certa (vem da aba de onde a linha foi importada);
     (5) nada é duplicado nem some (inclusive duas linhas iguais nas duas abas: continuam duas);  (6) o total é a soma das duas bases de origem, em centavos;
     (7) os filtros de período (todo o período, mês) e de origem funcionam;  (8) o Realizado x Projetado usa o MESMO critério de consolidação e as mesmas colunas, e a origem não decide o que é realizado/projetado;
     (9) o Excel exportado grava HISTÓRICO e nada mais mudou (outras abas e funções).
   TODOS OS DADOS SÃO FICTÍCIOS (fornecedores, valores e históricos inventados), inclusive uma ND de setembro paga em dezembro (no Realizado x Projetado, em tests/realizado_projetado.test.cjs). */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8'), dup = o => JSON.parse(JSON.stringify(o)), arr = a => Array.from(a);
const N = v => String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(), pad = n => String(n).padStart(2, '0'), cent = v => Math.round(v * 100);
const dt = s => new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)));

/* ---------- planilha sintética (estrutura da Fluxo_de_Caixa_Quadrimestral.xlsm; cabeçalho na linha 4) ---------- */
const HP = ['FORNECEDOR', 'LOJA', 'RAZÃO SOCIAL', 'BANCO', 'TÍTULO', 'PARCELA', 'TP', 'FILIAL', 'DATA DE EMISSÃO', 'VENCIMENTO REAL', 'VALOR ORIGINAL', 'TÍTULOS A VENCER\nVALOR NOMINAL', 'Primeiro Aprovador', 'APROVADOR FINAL', 'DATA LIBERAÇÃO', 'Incluido por', 'REB  (S/N)?', 'HISTÓRICO', 'Natureza', 'Desc Natureza', 'Porta- dor', 'C. de Custo', 'CATEGORIA'];
const HO = col9 => ['FORNECEDOR', 'SETOR RESPONSÁVEL', 'COLABORADOR RESPONSÁVEL', 'PERIODO DE MEDIÇÃO', 'EMISSÃO DA NF', 'VENCIMENTO', 'DATA PREVISTA DE PAGAMENTO', 'VALOR', col9, 'CATEGORIA'];
/* TOTVS: [fornecedor, título, tp, vencimento, valor, categoria, histórico] · Outras Fontes: [fornecedor, setor, colaborador, data prevista, valor, categoria, HISTÓRICO (coluna I)] */
const PROT = [['FORN ALFA', 'T100', 'NF', '2026-09-10', 1000.10, 'Seguros', 'Seguro da frota'], ['FORN BETA', 'T101', 'PA', '2026-10-05', 2500.55, 'Seguros', 'Parcela 2/12'], ['FORN GAMA', 'T102', 'NF', '2026-10-20', 4000, 'Serviços de Terceiros', 'Manutenção'],
  ['FORN DELTA', 'T103', 'NF', '2026-12-10', 3000.30, 'Folha e Benefícios', 'Folha de dezembro'],
  /* fronteiras de mês: último dia de setembro e primeiro de outubro (cada um só na coluna do seu mês) */
  ['FORN FIM', 'T104', 'NF', '2026-09-30', 10.01, 'Seguros', 'Último dia do mês'], ['FORN INI', 'T105', 'PA', '2026-10-01', 20.02, 'Seguros', 'Primeiro dia do mês']];
const OUTR = [['CONSORCIADA X', 'FINANCEIRO', 'ANA', '2026-09-20', 12345.67, 'Nota de Débito', 'ND de setembro paga em dezembro'], ['OF DOIS', 'OBRAS', 'BRUNO', '2026-10-05', 700.25, 'Seguros', 'Aditivo do contrato'],
  ['OF TRES', 'TI', 'CARLA', '2026-11-15', 1500, 'Serviços de Terceiros', 'Licenças anuais'],
  ['OF FIM', 'TI', 'ELZA', '2026-11-30', 30.03, 'Seguros', 'Último dia de novembro'], ['OF INI', 'TI', 'FABIO', '2026-12-01', 40.04, 'Seguros', 'Primeiro dia de dezembro'],
  /* mesma data, mesmo fornecedor e mesmo valor de um lançamento da TOTVS, mas de OUTRA aba: são dois lançamentos (nenhuma regra financeira deduplica entre origens) */
  ['FORN ALFA', 'OBRAS', 'DIOGO', '2026-09-10', 1000.10, 'Seguros', 'Mesmo valor e data, outra aba']];
const rowP = (r, x) => { const a = Array(23).fill(''); a[0] = String(100 + x); a[1] = '01'; a[2] = r[0]; a[4] = r[1]; a[6] = r[2]; a[7] = '01'; a[9] = dt(r[3]); a[10] = r[4]; a[11] = r[4]; a[17] = r[6]; a[22] = r[5]; return a };
const rowO = r => { const a = Array(10).fill(''); a[0] = r[0]; a[1] = r[1]; a[2] = r[2]; a[6] = dt(r[3]); a[7] = r[4]; a[8] = r[6]; a[9] = r[5]; return a };
function wbk({ P = PROT, O = OUTR, col9 = 'HISTÓRICO', semCab9 = false, mexe } = {}) {
  const ap = [['', '', 'PROGRAMAÇÃO FINANCEIRA QUADRIMESTRAL'], [], [], HP]; P.forEach((r, i) => ap.push(rowP(r, i)));
  const h = HO(col9); if (semCab9) h[8] = ''; const ao = [['PROGRAMAÇÃO FINANCEIRA QUADRIMESTRAL'], [], [], h]; O.forEach(r => ao.push(rowO(r)));
  if (mexe) mexe(ao);
  const sheets = { 'Prog. Financeira (Protheus)': ap, 'Prog. Fin. (Outras Fontes)': ao, 'Memorial de Calculo': [['x']] }, wb = { SheetNames: Object.keys(sheets), Sheets: {} };
  wb.SheetNames.forEach(n => wb.Sheets[n] = { '!ref': 'A1', __a: sheets[n] }); return wb;
}

/* ---------- Programação (js/modulos/fluxo_caixa.js) numa VM, com o JSZip e o modelo reais para o Excel ---------- */
const JSZip = require('../js/vendor/jszip.min.js');
function load({ excel = false, semLanc = false } = {}) {
  const L = { mo: [], saved: [] }, els = {}, view = { dataset: {}, classList: { contains: () => false, add() { }, remove() { } }, innerHTML: '' };
  const ctx = { document: { querySelector: s => s == '[data-view="fluxo"]' ? view : null, documentElement: { classList: { contains: () => false } }, getElementById: id => els[id] || null, addEventListener() { }, hidden: false, activeElement: null },
    localStorage: { getItem: () => null, setItem() { }, removeItem() { } }, setInterval() { }, setTimeout() { }, N, PERM: { tem: () => true }, CRT: { kpi: () => '', titulo: () => '' }, f: v => 'R$ ' + (+v || 0).toFixed(2), br: i => String(i).split('-').reverse().join('/'), $: () => null,
    Chart: Object.assign(function () { this.destroy = () => { } }, { defaults: { color: '#000' } }), saveAs: async (n, o) => { L.saved.push({ n, o }) }, uLog() { }, mo: h => { L.mo.push(h) }, closeMd() { }, dlg() { },
    XLSX: { read: r => r.wb, utils: { decode_range: () => ({ s: { c: 0, r: 0 }, e: { c: 0, r: 0 } }), encode_range: () => 'A1', sheet_to_json: ws => ws.__a } }, FileReader: function () { },
    BASE: { ler: async () => null, gravar: async () => ({ atualizado_em: '2026-12-12T10:00:00Z' }), cli: () => null, fdh: s => String(s) } };
  ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
  if (excel) { ctx.JSZip = JSZip; vm.runInContext(ler('js/core/fluxo_modelo.js'), ctx); vm.runInContext(ler('js/core/fluxo_xlsx.js'), ctx) } else ctx.FXLS = { serial: (y, m) => y * 100 + m, exportar: async () => 'x' };
  if (!semLanc) vm.runInContext(ler('js/core/lancamentos_origem.js'), ctx); vm.runInContext(ler('js/modulos/fluxo_caixa.js'), ctx);
  return { fx: ctx.window.fluxo, L, ctx, view };
}
/* base publicada a partir do que a importação leu (parse) + os parâmetros que o administrador lançaria no site */
function comBase(o = {}) { const T = load(o), x = T.fx.parse(wbk(o.wb)); T.fx._.B = { ...x, par: { ...x.par, sal: { '2026-09': { inv: 1000, cmx: 500 } }, ok: true, man: true } }; T.fx.show(); return { ...T, x } }
const cab = h => [...h.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map(m => m[1]), linhas = h => [...h.matchAll(/<tr class="border-t[^>]*>([\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => c[1].replace(/<[^>]+>/g, '')));
const soma = (L, f = () => true) => L.filter(f).reduce((t, r) => t + cent(r[4]), 0);

/* ---------- (1) importação: coluna I ---------- */
test('CW (1) · a importação reconhece HISTÓRICO na coluna I da aba Outras Fontes e guarda o conteúdo (texto, na mesma posição de antes); nada de status', () => {
  const x = dup(load().fx.parse(wbk())); assert.equal(x.O.length, OUTR.length);
  assert.deepEqual(x.O.map(r => r[6]), OUTR.map(r => r[6]), 'o conteúdo da coluna I entra inteiro, linha a linha'); assert.deepEqual(x.O.map(r => [r[0], r[1], r[2], r[3], r[4], r[5]]), OUTR.map(r => [r[0], r[1], r[2], r[3], r[4], r[5]]), 'e as demais colunas continuam as mesmas');
  assert.ok(x.RO.every(r => r.length == 10) && x.RO.map(r => r[8]).join('|') == OUTR.map(r => r[6]).join('|'), 'a linha completa (para o Excel) leva a coluna I como veio');
  assert.ok(!/status/i.test(JSON.stringify(x)), 'nenhum campo “status” na base: histórico é texto, não situação do lançamento');
});
test('CW (1) · o cabeçalho antigo STATUS ainda entra igual (planilha de antes não perde nada); “Histórico”, “HISTORICO ” e caixa/acento diferentes também; sem cabeçalho vale a coluna I', () => {
  const T = load(), ref = dup(T.fx.parse(wbk()));
  for (const nome of ['STATUS', 'Status', 'Histórico', 'HISTORICO ', ' histórico']) assert.deepEqual(dup(T.fx.parse(wbk({ col9: nome }))), ref, 'cabeçalho “' + nome + '”');
  assert.deepEqual(dup(T.fx.parse(wbk({ semCab9: true }))).O.map(r => r[6]), OUTR.map(r => r[6]), 'cabeçalho apagado: a posição (coluna I) preserva o conteúdo');
  const outro = dup(T.fx.parse(wbk({ col9: 'OBSERVAÇÃO INTERNA' }))); assert.deepEqual(outro.O.map(r => r[6]), OUTR.map(r => r[6]), 'nome desconhecido na coluna I: também pela posição');
});
test('CW (1) · o cabeçalho manda: HISTÓRICO (ou o STATUS antigo) é achado pelo NOME mesmo fora da coluna I — a posição só entra quando nenhum dos dois nomes existe', () => {
  const T = load(), o = dup(OUTR);
  for (const nome of ['HISTÓRICO', 'STATUS', 'Histórico do pagamento']) {
    const wb = wbk({ O: o, mexe: ao => { ao[3][8] = 'OBS INTERNA'; ao[3][10] = nome; ao.slice(4).forEach((r, i) => { r[8] = 'outra coisa ' + i; r[10] = o[i][6] }) } });
    assert.deepEqual(arr(T.fx.parse(wb).O.map(r => r[6])), o.map(r => r[6]), 'coluna “' + nome + '” fora da posição I, lida pelo nome (não a coluna I, que é outra)');
  }
});
test('CW (1) · a coluna I só vale por posição quando NÃO é uma coluna já reconhecida (VALOR, CATEGORIA…): nada é lido errado', () => {
  const T = load(), o = dup(OUTR);
  /* planilha com a categoria na coluna I (e nada na J): a categoria continua sendo a categoria; o histórico fica vazio em vez de virar categoria */
  const wb = wbk({ O: o, mexe: ao => { ao[3][8] = 'CATEGORIA'; ao[3][9] = 'OUTRA COLUNA'; ao.slice(4).forEach((r, i) => { r[8] = o[i][5]; r[9] = '' }) } }), x = dup(T.fx.parse(wb));
  assert.deepEqual(x.O.map(r => r[5]), o.map(r => r[5]), 'categoria lida da coluna certa'); assert.ok(x.O.every(r => r[6] === ''), 'histórico vazio: a coluna I já é a categoria');
});
test('CW (1) · o histórico segue com o limite de 90 caracteres de sempre (nas duas origens) e espaços nas pontas saem', () => {
  const longo = 'X'.repeat(120), x = dup(load().fx.parse(wbk({ O: [['OF', 'S', 'C', '2026-10-01', 10, 'Seguros', '  ' + longo + '  ']], P: [['FP', 'T1', 'NF', '2026-10-01', 10, 'Seguros', '  ' + longo + '  ']] })));
  assert.equal(x.O[0][6], 'X'.repeat(90)); assert.equal(x.P[0][6], 'X'.repeat(90)); assert.equal(x.RO[0][8], '  ' + longo + '  ', 'o texto completo continua na linha original, que vai para o Excel');
});

/* ---------- (2)(3)(4)(5)(6) tabela única da Programação ---------- */
test('CW (2)(3)(4) · Programação: UMA tabela com os lançamentos da TOTVS e de Outras Fontes juntos, cada um com a sua ORIGEM, e a coluna Origem por último', () => {
  const { fx, L } = comBase(); fx.sai(-1); assert.equal(L.mo.length, 1); const h = L.mo[0], ls = linhas(h);
  assert.deepEqual(cab(h), ['Data prevista', 'Fornecedor', 'Título', 'Setor', 'Responsável', 'Histórico', 'Categoria', 'Valor (R$)', 'Origem'], 'colunas únicas; Origem por último');
  assert.equal((h.match(/<table /g) || []).length, 1, 'uma tabela só'); assert.ok(!/Lançamentos TOTVS|Lançamentos \(Outras Fontes\)|role="tab"|fx-dt-|>Status</.test(h), 'sem as duas abas antigas e sem “Status”');
  assert.equal(ls.length, PROT.length + OUTR.length, 'todos os lançamentos do período, nem um a mais nem a menos');
  const por = (nome) => ls.filter(c => c[c.length - 1] == nome); assert.equal(por('TOTVS').length, PROT.length); assert.equal(por('Outras Fontes').length, OUTR.length);
  for (const r of PROT) { const c = ls.find(x => x[1] == r[0] && x[2] == 'NF T100'.replace('NF T100', (r[2] + ' ' + r[1])) && x[8] == 'TOTVS'); assert.ok(c, 'TOTVS: ' + r[1]); assert.equal(c[0], r[3].split('-').reverse().join('/')); assert.equal(c[3], '—', 'TOTVS não tem setor'); assert.equal(c[4], '—', 'nem responsável'); assert.equal(c[5], r[6], 'histórico da TOTVS'); assert.equal(c[6], r[5]) }
  for (const r of OUTR) { const c = ls.find(x => x[1] == r[0] && x[5] == r[6] && x[8] == 'Outras Fontes'); assert.ok(c, 'Outras Fontes: ' + r[6]); assert.equal(c[0], r[3].split('-').reverse().join('/')); assert.equal(c[2], '—', 'Outras Fontes não tem título'); assert.equal(c[3], r[1]); assert.equal(c[4], r[2]); assert.equal(c[6], r[5]) }
  assert.ok(/Histórico<\/th>/.test(h) && !/Status/.test(h), 'a coluna I de Outras Fontes aparece como Histórico, na mesma coluna do histórico da TOTVS');
});
test('CW (5)(6) · nada duplicado nem de fora: contagem e total = soma das duas bases de origem, em centavos; duas linhas iguais em abas diferentes continuam duas', () => {
  const { fx, L } = comBase(); fx.sai(-1); const h = L.mo[0], ls = linhas(h), total = soma(PROT) + soma(OUTR);
  assert.match(h, new RegExp(PROT.length + OUTR.length + ' lançamento\\(s\\) · total <b>R\\$ ' + (total / 100).toFixed(2).replace('.', '\\.') + '</b>')); assert.equal(ls.length, PROT.length + OUTR.length);
  const chaves = ls.map(c => c.join('¦')); assert.equal(new Set(chaves).size, ls.length, 'nenhuma linha repetida');
  const iguais = ls.filter(c => c[1] == 'FORN ALFA' && c[0] == '10/09/2026'); assert.equal(iguais.length, 2, 'mesmo fornecedor, data e valor em TOTVS e em Outras Fontes: duas linhas'); assert.deepEqual(iguais.map(c => c[8]).sort(), ['Outras Fontes', 'TOTVS']);
  const R = fx._.flow(fx._.colsPer(arr(fx._.ML))); assert.equal(cent(R.sai.reduce((t, v) => t + v, 0)), total, 'o total da janela é o das saídas do fluxo (soma das duas bases)');
  /* soma por origem (botões do filtro) = soma de cada base */
  assert.match(h, new RegExp('TOTVS<span[^>]*>' + PROT.length + ' lançamentos · R\\$ ' + (soma(PROT) / 100).toFixed(2).replace('.', '\\.'))); assert.match(h, new RegExp('Outras Fontes<span[^>]*>' + OUTR.length + ' lançamentos · R\\$ ' + (soma(OUTR) / 100).toFixed(2).replace('.', '\\.')));
});
test('CW (4)(5) · ordem cronológica na tabela única (data crescente; na mesma data, o maior valor primeiro) e o agrupamento por categoria continua: categoria única não repete a coluna Categoria', () => {
  const { fx, L } = comBase(); fx.sai(-1); const ls = linhas(L.mo[0]), ds = ls.map(c => c[0].split('/').reverse().join('-')); assert.deepEqual(ds, ds.slice().sort(), 'datas em ordem');
  const dia = ls.filter(c => c[0] == '05/10/2026'); assert.deepEqual(dia.map(c => c[1]), ['FORN BETA', 'OF DOIS'], 'mesma data: 2.500,55 (TOTVS) antes de 700,25 (Outras Fontes)'); assert.deepEqual(dia.map(c => c[8]), ['TOTVS', 'Outras Fontes']);
  fx.cel('Seguros', '', -1); const h = L.mo[L.mo.length - 1], seg = linhas(h); assert.ok(!cab(h).includes('Categoria'), 'categoria única: sem a coluna Categoria'); assert.equal(cab(h).at(-1), 'Origem');
  const esperado = PROT.concat(OUTR).filter(r => r[5] == 'Seguros'); assert.equal(seg.length, esperado.length); assert.match(h, new RegExp('<h2[^>]*>Seguros</h2>')); assert.ok(seg.some(c => c.at(-1) == 'TOTVS') && seg.some(c => c.at(-1) == 'Outras Fontes'), 'as duas origens na mesma lista');
  assert.match(h, new RegExp('total <b>R\\$ ' + (soma(esperado) / 100).toFixed(2).replace('.', '\\.') + '</b>'));
});

/* ---------- (7) filtros de período e de origem ---------- */
test('CW (7) · Programação: clicar numa coluna do período (mês) abre só os lançamentos daquele mês, em tabela única; “Todo o período” abre todos; a soma dos meses = a do período', () => {
  const { fx, L, ctx } = comBase(); const ML = arr(fx._.ML); assert.ok(ML.length >= 4, 'os meses das bases'); fx.sai(-1); const tudo = linhas(L.mo.at(-1)).length; let acum = 0;
  ML.forEach((m, i) => { /* a coluna i do período padrão = mês i (4 meses) */ });
  const meses = ['2026-09', '2026-10', '2026-11', '2026-12'];
  meses.forEach((m, i) => { fx.sai(i); const h = L.mo.at(-1), ls = linhas(h), esp = PROT.concat(OUTR).filter(r => r[3].startsWith(m)); assert.equal(ls.length, esp.length, 'lançamentos de ' + m); assert.ok(ls.every(c => c[0].split('/')[1] == m.slice(5)), 'só datas de ' + m); acum += ls.length;
    assert.match(h, new RegExp('total <b>R\\$ ' + (soma(esp) / 100).toFixed(2).replace('.', '\\.') + '</b>')) });
  assert.equal(acum, tudo, 'meses somados = todo o período');
});
test('CW (7) · filtro de origem: Todas · TOTVS · Outras Fontes mostram só as linhas da origem, com o total do alto sempre o de todas e a nota “Exibindo x de y”; a tabela segue única', () => {
  const { fx, L, ctx, view } = comBase(); fx.sai(-1); const els = {}; ctx.document.getElementById = id => id == 'fx-drw' ? (els.w ??= { innerHTML: '', focus() { } }) : id.startsWith('fx-do-') ? { focus() { } } : null;
  /* a janela é desenhada por mo(); o filtro redesenha dentro de #fx-drw */ els.w = { innerHTML: L.mo.at(-1) };
  fx.dra('O'); let h = els.w.innerHTML, ls = linhas(h); assert.equal(ls.length, OUTR.length); assert.ok(ls.every(c => c.at(-1) == 'Outras Fontes')); assert.match(h, /id="fx-do-O"[^>]*aria-pressed="true"/); assert.match(h, new RegExp('Exibindo ' + OUTR.length + ' de ' + (PROT.length + OUTR.length) + ' lançamento\\(s\\) · Outras Fontes · soma <b>R\\$ ' + (soma(OUTR) / 100).toFixed(2).replace('.', '\\.') + '</b>'));
  assert.match(h, new RegExp((PROT.length + OUTR.length) + ' lançamento\\(s\\) · total <b>R\\$ ' + ((soma(PROT) + soma(OUTR)) / 100).toFixed(2).replace('.', '\\.'))); assert.equal((h.match(/<table /g) || []).length, 1);
  fx.dra('P'); h = els.w.innerHTML; ls = linhas(h); assert.equal(ls.length, PROT.length); assert.ok(ls.every(c => c.at(-1) == 'TOTVS')); fx.dra('T'); h = els.w.innerHTML; assert.equal(linhas(h).length, PROT.length + OUTR.length); assert.ok(!/id="fx-drf"/.test(h), 'todas as origens: sem nota de filtro');
  fx.dra('X'); assert.equal(els.w.innerHTML, h, 'origem inexistente não muda nada');
});
test('CW (7) · clicar na linha de uma origem da tabela (TOTVS / Outras Fontes) abre já filtrado nela, para a lista bater com o valor clicado; as demais células abrem com todas as origens', () => {
  const { fx, L, view } = comBase(); fx.tg('Seguros'); const t = view.innerHTML; assert.ok(/>TOTVS<\/td>/.test(t) && />Outras Fontes<\/td>/.test(t) && !/>Protheus<\/td>/.test(t), 'a linha da origem na tabela se chama TOTVS, como a coluna Origem');
  fx.cel('Seguros', 'O', -1); let h = L.mo.at(-1); assert.match(h, /id="fx-do-O"[^>]*aria-pressed="true"/); assert.ok(linhas(h).every(c => c.at(-1) == 'Outras Fontes')); const so = OUTR.filter(r => r[5] == 'Seguros'); assert.equal(linhas(h).length, so.length);
  fx.cel('Seguros', 'P', -1); h = L.mo.at(-1); assert.match(h, /id="fx-do-P"[^>]*aria-pressed="true"/); assert.ok(linhas(h).every(c => c.at(-1) == 'TOTVS')); fx.cel('Seguros', '', -1); h = L.mo.at(-1); assert.match(h, /id="fx-do-T"[^>]*aria-pressed="true"/); assert.equal(linhas(h).length, PROT.concat(OUTR).filter(r => r[5] == 'Seguros').length);
});
test('CW · segurança e robustez da janela: texto vindo da planilha é escapado (histórico de Outras Fontes inclusive); o limite é de 1200 linhas na tabela única, com aviso; sem o arquivo compartilhado a janela avisa em vez de quebrar a tela', () => {
  const evil = '<img src=x onerror=alert(1)>'; const T = load(), x = T.fx.parse(wbk({ O: [['OF', 'S', 'C', '2026-09-10', 10, 'Seguros', evil]] })); T.fx._.B = { ...x, par: { ...x.par, sal: { '2026-09': { inv: 1, cmx: 1 } }, ok: true } }; T.fx.show(); T.fx.sai(-1);
  assert.ok(!T.L.mo[0].includes('<img src=x') && T.L.mo[0].includes('&lt;img src=x onerror=alert(1)&gt;'));
  const grande = Array.from({ length: 1300 }, (_, i) => ['F' + i, 'T' + i, 'NF', '2026-09-' + pad(1 + i % 28), 1, 'Seguros', 'h' + i]), G = load(), y = G.fx.parse(wbk({ P: grande, O: [] })); G.fx._.B = { ...y, par: { ...y.par, sal: { '2026-09': { inv: 1, cmx: 1 } }, ok: true } }; G.fx.show(); G.fx.sai(-1);
  assert.equal(linhas(G.L.mo[0]).length, 1200); assert.match(G.L.mo[0], /Mostrando os 1200 primeiros de 1300 lançamentos/); assert.match(G.L.mo[0], /1300 lançamento\(s\) · total/);
  const S = load({ semLanc: true }); const z = S.fx.parse(wbk()); S.fx._.B = { ...z, par: { ...z.par, sal: { '2026-09': { inv: 1, cmx: 1 } }, ok: true } }; S.fx.show(); assert.doesNotThrow(() => S.fx.sai(-1), 'a tela não quebra'); assert.equal(S.L.mo.length, 0); assert.match(S.view.innerHTML, /falta carregar o arquivo js\/core\/lancamentos_origem\.js/);
});

/* ---------- (9) Excel exportado e o resto do site ---------- */
test('CW (9) · Excel exportado: a aba “Prog. Fin. (Outras Fontes)” sai com HISTÓRICO na coluna I (cabeçalho e tabela) e o conteúdo; a aba Protheus e as demais não mudam', async () => {
  const T = load({ excel: true }), x = T.fx.parse(wbk()); T.fx._.B = { ...x, par: { ...x.par, sal: { '2026-09': { inv: 1000, cmx: 500 } }, ok: true, man: true } }; T.fx.show(); await T.fx.xl(); assert.equal(T.L.saved.length, 1, 'gerou o arquivo'); assert.match(T.L.saved[0].n, /^fluxo_de_caixa_.*\.xlsx$/);
  const z = await JSZip.loadAsync(T.L.saved[0].o), wbx = await z.file('xl/workbook.xml').async('string'), nomes = [...wbx.matchAll(/<sheet name="([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&'));
  assert.ok(nomes.includes('Prog. Fin. (Outras Fontes)') && nomes.includes('Prog. Financeira (Protheus)') && nomes.includes('Fluxo de Caixa - Quadrimestral') && nomes.includes('Fluxo de Caixa - Mensal') && nomes.includes('NATUREZA_CATEGORIA'), 'as mesmas abas de sempre: ' + nomes.join(' | '));
  const tabs = {}; for (const f of Object.keys(z.files).filter(f => /^xl\/tables\/table\d+\.xml$/.test(f))) { const t = await z.file(f).async('string'); tabs[/displayName="([^"]+)"/.exec(t)[1]] = t }
  assert.ok(tabs.Outras_Fontes && tabs.Protheus, 'as duas tabelas do Excel'); assert.ok(/<tableColumn [^>]*name="HISTÓRICO"/.test(tabs.Outras_Fontes) && !/name="STATUS"/.test(tabs.Outras_Fontes), 'coluna da tabela Outras_Fontes = HISTÓRICO');
  assert.equal((tabs.Outras_Fontes.match(/<tableColumn /g) || []).length, 10, 'continuam 10 colunas'); assert.ok(/name="HISTÓRICO"/.test(tabs.Protheus), 'a TOTVS sempre teve HISTÓRICO'); assert.ok(!/STATUS/.test(tabs.Protheus));
  let achou = 0; for (const f of Object.keys(z.files).filter(f => /^xl\/worksheets\/sheet\d+\.xml$/.test(f))) { const s = await z.file(f).async('string'); if (/<t>FORNECEDOR<\/t>[\s\S]*<t>SETOR RESPONSÁVEL<\/t>/.test(s) || /SETOR RESPONS/.test(s)) { achou++; assert.ok(/<t[^>]*>HISTÓRICO<\/t>/.test(s) && !/<t[^>]*>STATUS<\/t>/.test(s), 'cabeçalho I4 da aba Outras Fontes'); OUTR.forEach(r => assert.ok(s.includes(r[6]), 'conteúdo da coluna I: ' + r[6])) } }
  assert.equal(achou, 1, 'a aba Outras Fontes foi conferida'); for (const f of Object.keys(z.files).filter(f => /\.xml$/.test(f) && !/tables\//.test(f))) { const s = await z.file(f).async('string'); assert.ok(!/<t[^>]*>STATUS<\/t>|"STATUS"/.test(s), 'nenhum STATUS em ' + f) }
});
test('CW (9) · escopo: o modelo do Excel não tem mais STATUS; os módulos tocados são só a Programação, o Realizado x Projetado, o modelo do Excel e o arquivo compartilhado; index com o arquivo novo antes dos dois módulos', () => {
  const idx = ler('index.html'), pos = f => { const i = idx.indexOf('js/' + f + '?v='); assert.ok(i > 0, f); return i };
  assert.ok(pos('core/lancamentos_origem.js') < pos('modulos/fluxo_caixa.js') && pos('core/lancamentos_origem.js') < pos('modulos/realizado_projetado.js'));
  const v = f => new RegExp('js/' + f.replace(/\./g, '\\.') + '\\?v=([\\w-]+)"').exec(idx)[1]; assert.equal(v('core/lancamentos_origem.js'), v('modulos/fluxo_caixa.js')); assert.equal(v('core/fluxo_modelo.js'), v('modulos/fluxo_caixa.js'), 'o modelo novo não fica preso no cache');
  const l = ler('js/core/lancamentos_origem.js').replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(!/service_role|eyJ[A-Za-z0-9_-]{20,}|apikey|password|senha|createClient|fetch\(|XMLHttpRequest|localStorage/i.test(l), 'o arquivo compartilhado só desenha: sem rede, sem armazenamento, sem segredo');
  assert.ok(!/\b\d{1,3}(\.\d{3})+,\d{2}\b/.test(l), 'nenhum valor em R$ no código');
  for (const f of ['js/modulos/fluxo_caixa.js', 'js/modulos/realizado_projetado.js']) { const s = ler(f).replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(!/['"]Status['"]|>Status</.test(s), f + ': a coluna I não se chama mais Status na tela'); assert.ok(/window\.LANC/.test(s), f + ' usa a definição única') }
});

/* ---------- LANC (a definição única) ---------- */
test('CW · LANC: nomes e ordem de origem, ordem cronológica, resumo e filtro puros; item sem origem conhecida fica sem rótulo mas entra no total', () => {
  const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(ler('js/core/lancamentos_origem.js'), ctx); const LANC = ctx.window.LANC;
  assert.deepEqual(dup(LANC.ORIGEM), { P: 'TOTVS', O: 'Outras Fontes' }); assert.equal(LANC.origem({ s: 'P' }), 'TOTVS'); assert.equal(LANC.origem({ s: 'O' }), 'Outras Fontes'); assert.equal(LANC.origem({ s: 'Z' }), ''); assert.equal(LANC.origem(null), '');
  const L = [{ s: 'O', d: '2026-10-05', v: 10 }, { s: 'P', d: '2026-10-05', v: 30 }, { s: 'P', d: '2026-09-01', v: 1 }, { s: 'O', d: '2026-10-05', v: -50 }].sort(LANC.ordem); assert.deepEqual(L.map(x => x.v), [1, -50, 30, 10], 'data; na mesma data o maior valor em módulo');
  const r = dup(LANC.resumo([{ s: 'P', v: 1.1 }, { s: 'P', v: 2.2 }, { s: 'O', v: 3.3 }, { s: 'Z', v: 4 }])); assert.deepEqual(r, { T: { n: 4, s: 10.6 }, P: { n: 2, s: 3.3 }, O: { n: 1, s: 3.3 } }); assert.deepEqual(dup(LANC.resumo(null).T), { n: 0, s: 0 });
  const A = [{ s: 'P' }, { s: 'O' }, { s: 'P' }]; assert.equal(LANC.filtra(A, 'P').length, 2); assert.equal(LANC.filtra(A, 'O').length, 1); assert.equal(LANC.filtra(A, 'T').length, 3); assert.equal(LANC.filtra(A, undefined).length, 3); assert.notEqual(LANC.filtra(A, 'T'), A, 'devolve cópia');
  const C = LANC.colunas({ esc: s => String(s), brd: s => s, fn: v => String(v), cat: false }); assert.deepEqual(arr(C.map(c => c.t)), ['Data prevista', 'Fornecedor', 'Título', 'Setor', 'Responsável', 'Histórico', 'Valor (R$)', 'Origem']); assert.deepEqual(arr(LANC.colunas({ esc: s => s, brd: s => s, fn: String, cat: true }).map(c => c.t)).slice(-3), ['Categoria', 'Valor (R$)', 'Origem']);
});
