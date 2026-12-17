/* Pedido DP (V101) · Seguros: o gráfico "Avanço de pagamento por categoria de seguro" fica SÓ com o título, o % pago e as barras — saem a legenda de baixo (as categorias não incluídas e os pagamentos fora da conta),
   o texto explicativo embaixo do título e a linha "falta X% · R$ … de R$ …". E, nos pacotes ZIP do site, saem os blocos de nota das versões (ALTERACOES_*.txt): a documentação fica só no README.md.
   O banco e o Chart.js são simulados em memória. TODOS OS DADOS SÃO FICTÍCIOS (empresas, CNPJ, tipos, datas e valores inventados). Nenhum dado real, senha ou chave. */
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

const TITULO = 'Avanço de pagamento por categoria de seguro';
const SOBRAS = [/não incluídas?/, /valor total do contrato não informado/, /não entram na conta/, /sem valor de contrato/, /pago a maior/, /a barra para em 100%/, /segue os filtros/, /fornecedor entre parênteses/, /% já pago do valor total/, /falta \d/, /quitado/, /⚠/];

test('DP(1) · o cartão do gráfico não leva legenda, aviso nem linha "falta": só o título e o % pago (mesmo com categorias sem valor, pagamento sem tipo e pagamento a maior na tela)', () => {
  const T = mostra(mundo()), b = T.box(), t = T.txt('sg-g');   /* a massa de teste TEM tipo sem valor (Seguro Fiança, Patrimonial), pagamento sem tipo e Vida em Grupo pago a maior: antes da V101 isso virava aviso */
  assert.equal(t, TITULO + ' 44,6% pago', 'nada além do título e do resumo');
  for (const re of SOBRAS) assert.ok(!re.test(t), 'sobrou texto que o pedido DP tirou: ' + re);
  assert.ok(!/data-av-nota|data-av-sub/.test(b), 'sem o parágrafo de aviso nem a linha de baixo do resumo'); assert.ok(!/<p[ >]/.test(b), 'nenhum parágrafo no cartão: nem o texto explicativo do título nem o aviso');
  assert.match(b, /<h2 class="font-semibold">Avanço de pagamento por categoria de seguro<\/h2>/); assert.match(b, /data-av-pct>44,6% pago</); assert.match(b, /data-avanco="ok"/); assert.match(b, /<canvas id="sg-av" role="img"/);
  const fim = b.slice(b.indexOf('</canvas>')); assert.ok(b.indexOf('</canvas>') > 0 && fim.replace(/<\/?(canvas|div)>/g, '').trim() === '', 'depois do gráfico não vem mais nada: o cartão termina nele (resto: ' + fim + ')');
});
test('DP(2) · o mesmo em todos os estados da tela: filtros, tudo pago (verde), nenhum pagamento, o gráfico ainda desenha as barras, os rótulos e o balão', () => {
  const T = mostra(mundo()); T.s.fl('e', 'e4'); assert.equal(T.txt('sg-g'), TITULO + ' 41,1% pago'); assert.deepEqual(arr(d0(T).data), [40, 100]);
  T.s.lm(); T.s.fl('t', RP); assert.equal(T.txt('sg-g'), TITULO + ' 33,3% pago'); T.s.lm(); T.s.q('beta'); assert.equal(T.txt('sg-g'), TITULO + ' 33,3% pago'); assert.deepEqual(arr(d0(T).data), [33.33, 33.33]);
  const NP = mostra(mundo({ P: [] })); assert.equal(NP.txt('sg-g'), TITULO + ' 0% pago'); assert.deepEqual(arr(d0(NP).data), [0, 0, 0, 0, 0, 0]);
  const E = [{ ...EMPS[0], valor_contrato_tipos: { [RE]: 1000 } }], P = [{ id: 'q1', empresa_id: 'e1', tipo: RE, data_pagamento: '2026-02-10', valor: 1000, parcela: 1, obs: '' }];
  const Q = mostra(mundo({ E, P })); assert.equal(Q.txt('sg-g'), TITULO + ' 100% pago', 'quitado: sem a linha “✔ total a pagar quitado”'); assert.match(Q.box(), /text-emerald-600[^"]*"[^>]*data-av-pct>100% pago</, 'o % continua verde'); assert.equal(Q.cfg().options.plugins.datalabels.formatter(100, { dataIndex: 0 }), '100,00% ✔');
  const C = mostra(mundo()), c = C.cfg(); assert.deepEqual(arr(c.data.labels), ROT); assert.deepEqual(arr(d0(C).data), PCT); assert.equal(c.options.indexAxis, 'y'); assert.equal(c.options.scales.x.max, 100);
  assert.equal(sp(arr(c.options.plugins.tooltip.callbacks.label({ dataIndex: 0 }))[1]), 'Falta pagar: R$ 3.000.000,00', 'o balão de cada barra segue mostrando quanto falta (a retirada foi só do texto do cartão)');
});
test('DP(3) · as outras situações do cartão seguem como estavam: sem o SQL do valor do contrato, sem contrato informado e aba Pagamentos realizados sem gráfico', () => {
  const S = mostra(mundo({ vcOk: false })); assert.match(S.box(), /data-av-aviso>⚠ Para acompanhar o avanço em %, rode o arquivo supabase\/seguros-valor-contrato\.sql/); assert.ok(!/<canvas/.test(S.box()));
  const SC = mostra(mundo({ E: [{ ...EMPS[0], valor_contrato_tipos: {} }] })); assert.match(SC.box(), /data-avanco="sem-contrato"/); assert.match(SC.txt('sg-g'), /Informe o valor total do contrato de pelo menos um tipo de seguro/); assert.ok(!/<canvas/.test(SC.box()));
  const P = mostra(mundo()); P.s.tab('pag'); assert.equal(P.box(), '', 'Pagamentos realizados: sem gráfico'); P.s.tab('emp'); assert.equal(P.txt('sg-g'), TITULO + ' 44,6% pago', 'e ao voltar para Empresas o gráfico volta, ainda sem legenda');
});
test('DP(4) · o acesso por leitor de tela continua descrevendo o gráfico (categorias e % do total), sem a linha "falta"', () => {
  const T = mostra(mundo()), m = T.box().match(/<canvas id="sg-av" role="img" aria-label="([^"]*)"/); assert.ok(m, 'o gráfico tem aria-label'); assert.equal(m[1], 'Gráfico de barras do avanço de pagamento por categoria de seguro: 6 categorias, 44,6% do total a pagar já pago');
  const U = mostra(mundo({ E: [{ ...EMPS[0], valor_contrato_tipos: { [RE]: 6000000 } }] })); assert.match(U.box(), /aria-label="Gráfico de barras do avanço de pagamento por categoria de seguro: 1 categoria, 50% do total a pagar já pago"/);
});
test('DP(5) · SEG.avancoLinhas devolve só as barras: a lista de tipos sem valor (que alimentava o aviso) saiu', () => {
  const T = mundo(), A = dup(T.seg.avancoLinhas(T.L())); assert.deepEqual(Object.keys(A), ['barras']); assert.equal(A.barras.length, 6);
  const cod = ler('js/modulos/seguros.js'); assert.ok(!/avancoLinhas\([^)]*\)\.sem|\bAL\b|notas\.join|data-av-nota|data-av-sub/.test(cod), 'a tela não monta mais o aviso nem a linha “falta”'); assert.ok(!/fora\.n|R\.nMais/.test(cod.slice(cod.indexOf('function avanco()'), cod.indexOf("const cv = el('sg-av')"))), 'nem usa os números só do aviso');
});
test('DP(5b) · só linha de categoria (empresa × tipo) vira barra: linhas “vazio”, “sem” e “velho” não entram, mesmo que tragam valor de contrato', () => {
  const T = mundo(), l = (kind, tipo) => ({ kind, tipo, e: { razao: 'Y' }, vcC: 1000, c: 500, pags: [], n: 1, ult: '2026-01-01' });
  assert.deepEqual(dup(T.seg.avancoLinhas([l('vazio', ''), l('sem', ''), l('velho', 'Z')]).barras), []); assert.deepEqual(dup(T.seg.avancoLinhas([l('velho', 'Z'), l('tipo', 'X')]).barras.map(b => b.tipo)), ['X']);
  assert.deepEqual(dup(T.seg.avancoLinhas([{ kind: 'tipo', tipo: 'S', e: { razao: 'Y' }, vcC: null, c: 500, pags: [], n: 1, ult: '2026-01-01' }]).barras), [], 'tipo sem valor de contrato não vira barra'); assert.deepEqual(dup(T.seg.avancoLinhas([])), { barras: [] });
});
test('DP(6) · pacote: os blocos de nota das versões (ALTERACOES_*.txt) saíram da raiz do site e ninguém mais os cita', () => {
  const raiz = fs.readdirSync(root); assert.deepEqual(raiz.filter(f => /^ALTERACO?ES?_.*\.txt$/i.test(f) || /^ALTERACAO/i.test(f)), [], 'nenhum bloco de nota na raiz'); assert.deepEqual(raiz.filter(f => /\.txt$/i.test(f)), [], 'nenhum .txt solto na raiz do site');
  const todos = []; (function varre(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (f.name == 'node_modules' || f.name.startsWith('.')) continue; const p = path.join(d, f.name); if (f.isDirectory()) varre(p); else todos.push(p) } })(root);
  assert.deepEqual(todos.filter(p => /ALTERACO?ES?_/i.test(path.basename(p))), [], 'em nenhuma pasta'); const citam = todos.filter(p => /\.(md|html|js|cjs|sql|json|css)$/i.test(p) && /ALTERACO?ES?_/.test(fs.readFileSync(p, 'utf8')) && !p.endsWith('seguros_sem_legendas.test.cjs')).map(p => path.relative(root, p));
  assert.deepEqual(citam, [], 'README, código e testes não apontam mais para os blocos de nota');
});
test('DP(7) · versão e documentação: v101, scripts de Seguros com sufixo novo, README (o pedido DP primeiro e sem apontar para bloco de nota)', () => {
  const h = ler('index.html'), rd = ler('README.md');
  assert.match(h, /<meta name="csd-build" content="v101">/); assert.ok(h.includes('js/core/seguros_dados.js?v=20261217-dv"') && h.includes('js/modulos/seguros.js?v=20261217-dv"'), 'os dois scripts de Seguros com o sufixo novo'); assert.ok(!/seguros(_dados)?\.js\?v=20261217-du/.test(h), 'nenhum com o sufixo antigo');
  assert.match(rd, /pedido DP · V101/); assert.ok(rd.indexOf('pedido DP · V101') < rd.indexOf('pedido DO · V100'), 'o mais novo primeiro'); const dp = rd.slice(rd.indexOf('pedido DP · V101') - 300, rd.indexOf('pedido DO · V100'));
  const item = rd.split('\n').find(l => l.includes('pedido DP · V101')); assert.match(item, /^- \*\*Seguros › gráfico “Avanço de pagamento” sem legenda e pacote sem os blocos de nota das versões \(pedido DP · V101\):\*\*/, 'o título do item diz o que mudou'); assert.match(item, /texto explicativo embaixo do título/); assert.match(item, /falta X%/);
  assert.ok(!/\.txt/.test(dp), 'o texto do pedido DP não cita arquivo .txt');
});
