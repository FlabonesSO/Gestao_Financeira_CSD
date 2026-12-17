/* Pedido CN (V73) e CO (V74) · módulo "Realizado x Projetado" (js/modulos/realizado_projetado.js).
   Confere: registro (menu logo abaixo do Dashboard, rota protegida, permissão rxp.ver no site e nos SQL, <main> e <script> no index), que NADA é duplicado (o realizado vem de dash.rxp() e o projetado de fluxo.rxp(),
   que usam as funções dos próprios módulos), o cruzamento mês + categoria (com o mapa de apelidos e o aviso em âmbar das categorias sem par), a regra da Var. % (▲ verde, ▼ vermelho, – cinza, projetado zero, mês sem realizado),
   a tabela (Projetado | Realizado | Var. % por mês e no Total acumulado; cabeçalho e 1ª coluna fixos; ordenação), os gráficos e o acesso (sem rxp.ver → "Acesso negado"; sem dash.ver/fluxo.ver → aviso, sem ler nada).
   TODOS OS DADOS SÃO FICTÍCIOS (empresas, categorias e valores inventados), inclusive uma ND de setembro PAGA EM DEZEMBRO (a Programação a prevê em setembro; o Dashboard a realiza em dezembro).
   V74 (pedido CO): a legenda do rodapé da tabela saiu; o REALIZADO deixou de ser o Caixa Total — entradas = só do cliente TECON SALVADOR S/A; saídas = só o que a aba Saída · Fornecedores conta, das contas Principal 13010565 e Beop 13010584;
   o saldo realizado parte do saldo inicial da Programação. Nos dados fictícios há outro cliente, outra conta, saída que não é de fornecedor e um nome parecido (filial) que NÃO podem entrar.
   V75 (pedido CP): o SALDO REALIZADO deixou de ser calculado: é o saldo de banco REAL que o administrador digita (Principal + Beop, fechamento de cada mês + o mês anterior ao período), guardado só no banco (BASE · rxp_saldos).
   Os saldos digitados nos testes são FICTÍCIOS e ficam só aqui; o código do site não carrega valor nenhum.
   O Excel e o PDF de verdade, os gráficos e a tela são conferidos no navegador (E2E run14). */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8'), arr = a => Array.from(a), dup = o => JSON.parse(JSON.stringify(o));
const N = v => String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const r2 = v => Math.round(v * 100) / 100, brl = n => (+n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/* ---------- 1) registro: catálogo, menu, index, SQL ---------- */
function permissoes() { const ctx = { document: { getElementById: () => null, createElement: () => ({}), head: { appendChild() { } } } }; vm.createContext(ctx); return vm.runInContext(ler('js/core/permissoes.js') + '\n;PERM', ctx) }
const chaves = (sql, fn) => { const i = sql.indexOf('function public.' + fn); assert.ok(i >= 0, fn + ' não existe'); const m = /array\s*\[([^\]]*)\]\s*::text\[\]/.exec(sql.slice(i)); assert.ok(m, fn + ': sem lista'); return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) };

test('CN · permissão: grupo "Realizado x Projetado" logo depois do Dashboard, só com rxp.ver, sem dependência e fora do padrão de todos os perfis', () => {
  const P = permissoes(), g = arr(P.GRUPOS.map(x => x.g));
  assert.equal(g[g.indexOf('dash') + 1], 'rxp', 'logo abaixo do Dashboard no catálogo');
  const gr = P.GRUPOS.find(x => x.g == 'rxp'); assert.equal(gr.t, 'Realizado x Projetado'); assert.deepEqual(arr(gr.p.map(x => x.k)), ['rxp.ver']); assert.equal(gr.p[0].t, 'Visualizar o relatório');
  assert.ok(!('rxp.ver' in P.DEP) && !Object.values(P.DEP).includes('rxp.ver'), 'sem dependência nem filhas');
  for (const papel of ['viewer', 'lancador', 'faturamento']) assert.ok(!arr(P.PADRAO[papel] || []).includes('rxp.ver'), papel + ' não nasce com rxp.ver'); assert.ok(P.PADRAO.admin.includes('rxp.ver'), 'o administrador tem tudo');
  assert.equal(P.TODAS.length, 30); assert.equal(P.MARCAR_TUDO.length, 29); assert.ok(P.TODAS.includes('rxp.ver'));
  assert.deepEqual(arr(P.efetivas({ papel: 'viewer', permissoes: ['rxp.ver', 'dash.ver'] })).sort(), ['dash.ver', 'rxp.ver']);
  assert.match(P.erro({ message: 'Permissão desconhecida: rxp.ver' }), /rxp-permissao\.sql/);
  assert.equal(P.rotulo('rxp.ver'), 'Visualizar o relatório');
});
test('CN · menu e rota: item logo abaixo do Dashboard, liberado por rxp.ver; rota protegida como as demais; first screen mantém o Dashboard à frente', () => {
  const m = ler('js/core/main.js');
  assert.match(m, /\{id:'dash',nome:'Dashboard Financeiro',ic:'📈',perm:\['dash\.ver','dash\.fornecedores'\]\},\{id:'rxp',nome:'Realizado x Projetado',ic:'⚖️',perm:'rxp\.ver'\},\{id:'fat'/);
  assert.ok(!/\{id:'rxp'[^}]*adm:true/.test(m));
  assert.match(m, /HOME_ORDEM=\['dash','rxp','fat'/);
  assert.match(m, /if\(id=='rxp'&&window\.rxp\)rxp\.show\(\)/, 'go() abre o módulo');
  assert.match(m, /if\(!vis\(m0\)\)return negado\(m0\)/, 'rota protegida (Acesso negado) para quem não tem a permissão');
  assert.match(m, /if\(ATUAL=='rxp'&&window\.rxp\)rxp\.show\(\)/, 'a tela acompanha uma mudança de permissão');
});
test('CN · index.html: <main data-view="rxp"> logo depois do dash; script depois de dashboard.js e fluxo_caixa.js e antes de main.js, com o mesmo ?v= dos outros; build v80', () => {
  const h = ler('index.html');
  assert.match(h, /<main data-view="dash"[^>]*><\/main>\s*<main data-view="rxp" class="hidden max-w-screen-2xl mx-auto px-4 py-6 space-y-6"><\/main>/);
  const pos = n => { const i = h.indexOf('js/' + n + '?v='); assert.ok(i > 0, n + ' no index'); return i };
  assert.ok(pos('modulos/fluxo_caixa.js') < pos('modulos/realizado_projetado.js')); assert.ok(pos('modulos/dashboard.js') < pos('modulos/realizado_projetado.js')); assert.ok(pos('modulos/realizado_projetado.js') < pos('core/main.js'));
  const v = n => new RegExp('js/' + n.replace(/\./g, '\\.') + '\\?v=([\\w-]+)"').exec(h)[1];
  assert.equal(v('modulos/realizado_projetado.js'), v('core/main.js')); assert.equal(v('modulos/dashboard.js'), v('core/main.js')); assert.equal(v('modulos/fluxo_caixa.js'), v('core/main.js')); assert.equal(v('core/permissoes.js'), v('core/main.js'));
  assert.match(h, /<meta name="csd-build" content="v101">/);
  for (const s of ['periodo.js', 'xlsx_pro.js', 'xlsx_rel.js']) assert.ok(h.includes('js/core/' + s), s + ' carregado');
});
test('CN · SQL: rxp.ver está nos 7 scripts com o MESMO catálogo do site; perfil Visualização continua igual; nada é criado (sem tabela, sem regra de leitura nova)', () => {
  const site = [...permissoes().TODAS].sort();
  for (const f of ['permissoes.sql', 'dashboard-fornecedores.sql', 'seguros.sql', 'nd-aportes.sql', 'nd-abas.sql', 'docs-permissao.sql', 'rxp-permissao.sql']) { const l = chaves(ler('supabase/' + f), 'permissoes_validas()'); assert.ok(l.includes('rxp.ver'), f + ' sem rxp.ver'); assert.deepEqual([...l].sort(), site, f + ': catálogo diferente do site') }
  for (const f of ['permissoes.sql', 'docs-permissao.sql']) assert.ok(!chaves(ler('supabase/' + f), 'perm_padrao(p_papel text)').includes('rxp.ver'), f + ': perfil com rxp.ver');
  const q = ler('supabase/rxp-permissao.sql').replace(/--.*$/gm, '');
  assert.ok(!/create\s+table|create\s+policy|drop\s+policy|alter\s+table|insert\s+into|update\s+public|delete\s+from/i.test(q), 'só redefine o catálogo');
  assert.match(q, /permissoes_validas\(\)/); assert.match(q, /Rode antes o permissoes\.sql/);
});
test('CN/CP · segurança: o módulo não tem cliente do banco, chave, senha nem valor copiado; a ÚNICA base que lê e grava é rxp_saldos (saldo digitado), e só chama os leitores dos módulos de origem para o resto', () => {
  const s = ler('js/modulos/realizado_projetado.js').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/sb_\b|createClient|service_role|eyJ[A-Za-z0-9_-]{20,}|apikey|password|senha/i.test(s), 'sem cliente nem segredo');
  assert.ok(!/\.from\(|\.rpc\(|\.storage\b|fetch\(/.test(s), 'sem consulta própria ao banco: só BASE.ler/gravar da chave dos saldos');
  assert.ok(!/supabase\.co|supabase-js|\.supabase\b/i.test(s), 'sem endereço nem biblioteca do Supabase'); assert.deepEqual([...s.matchAll(/supabase\/[^\s'"`<)]*/g)].map(m => m[0]).filter((x, k, a) => a.indexOf(x) == k), ['supabase/rxp-saldos.sql'], 'o único caminho citado é o do script a rodar');
  const bs = [...s.matchAll(/BASE\.(ler|gravar)\(([^,)]*)/g)]; assert.equal(bs.filter(m => m[1] == 'ler').length, 1); assert.equal(bs.filter(m => m[1] == 'gravar').length, 2, 'uma leitura e duas gravações: os saldos digitados e o período definido pelo administrador');
  assert.ok(bs.every(m => m[2].trim() == 'SDKEY'), 'sempre com a chave dos saldos'); assert.match(s, /SDKEY = 'rxp_saldos'/);
  assert.ok(!/localStorage[^;]*(SD\b|DRAFT|saldo|Saldo)/.test(s), 'o saldo digitado não vai para o armazenamento do navegador');
  assert.match(s, /window\.fluxo\.rxp\(/); assert.match(s, /window\.dash\.rxp\(/);
  for (const f of ['js/modulos/dashboard.js', 'js/modulos/fluxo_caixa.js']) { const t = ler(f); assert.match(t, /LEITOR do Realizado x Projetado \(pedido CN\) — SOMENTE LEITURA/, f + ' tem o leitor') }
  assert.ok(!/\b\d{1,3}(\.\d{3})+,\d{2}\b/.test(s.replace(/1\.234\.567,89/g, '')), 'nenhum valor em R$ escrito no código (só o exemplo 1.234.567,89 dos textos de ajuda)');
  assert.ok(!/\b\d{7,}\.\d{2}\b/.test(s), 'nenhum saldo escrito no código');
});

/* ---------- 2) dados fictícios: Programação (projetado) e Dashboard (realizado) ---------- */
const MS = ['2026-09', '2026-10', '2026-11', '2026-12'], HOJE = '2026-12-08';
/* projetado: lançamentos [fornecedor, título, tp, data, valor, categoria, histórico] (Protheus) e [fornecedor, setor, colaborador, data prevista, valor, categoria, histórico = coluna I (HISTÓRICO; até a V81 STATUS)] (Outras Fontes). A ND de setembro está PREVISTA em setembro. */
const PROT = [['FORN A', 'T1', 'NF', '2026-09-10', 100000.10, 'Folha e Benefícios', 'h'], ['FORN B', 'T2', 'NF', '2026-09-15', 30000.55, 'Seguros', 'h'], ['FORN C', 'T3', 'NF', '2026-09-20', 45000, 'Materiais/Peças/Ferramentas', 'h'],
  ['FORN A', 'T4', 'NF', '2026-10-10', 100000.10, 'Folha e Benefícios', 'h'], ['FORN B', 'T5', 'NF', '2026-10-15', 30000.55, 'Seguros', 'h'], ['FORN D', 'T6', 'NF', '2026-10-20', 20000, 'Locação de Imóveis', 'h'],
  ['FORN A', 'T7', 'NF', '2026-11-10', 100000.10, 'Folha e Benefícios', 'h'], ['FORN E', 'T8', 'NF', '2026-11-20', 60000, 'Serviços de Terceiros', 'h'],
  ['FORN A', 'T9', 'NF', '2026-12-10', 100000.10, 'Folha e Benefícios', 'h'], ['FORN B', 'T10', 'NF', '2026-12-15', 30000.55, 'Seguros', 'h']];
const OUTR = [['CONSORCIADA X', 'SETOR', 'COLAB', '2026-09-20', 12345.67, 'Nota de Débito', 'PREVISTO']];
const ENT_P = 900000, SAL0 = { inv: 2000000, cmx: 500000 };
const PUB = () => ({ v: 2, P: dup(PROT), O: dup(OUTR), RP: [], RO: [], par: { sal: { '2026-09': dup(SAL0) }, ent: Object.fromEntries(MS.map(m => [m, [0, 0, 0, ENT_P]])), apo: {}, inf: '', per: { de: '2026-09', ate: '2026-12', em: '2026-11-09T10:00:00Z' } } });
/* realizado (Dashboard): [origem R/P, data, nome, histórico, natureza, valor, tipo, título, parcela, conta, rótulo invest., (vazio), CLASSIFICACAO] — três contas; o painel abre na 1ª (Principal), o relatório lê só o que o pedido CO manda.
   Entram: entradas do cliente da configuração (inclusive pela grafia “Tecon Salvador S.A.” e em qualquer conta) e saídas com CLASSIFICACAO = FORNECEDORES das contas Principal e Beop.
   NÃO entram: outros clientes, o nome parecido “… FILIAL”, saída da conta “Outra”, saída com outra CLASSIFICACAO. */
const CLI = 'TECON SALVADOR S/A', CTAS = ['13010565', '13010584'], PRINC = CTAS[0], BEOP = CTAS[1], OUTRA = '555';
const row = (side, d, nat, v, conta = PRINC, o = {}) => [side, d, o.nome || (side == 'R' ? CLI : 'FORNECEDOR ' + nat), 'h', nat, v, '', '', '', conta, '', '', o.cl === undefined ? (side == 'P' ? 'FORNECEDORES' : '') : o.cl];
const PLANO = { '1.0001': 'Receita de Medição', '2.0001': 'Folha e Benefícios', '2.0002': 'Seguros', '2.0003': 'Materiais, Peças e Ferramentas', '2.0004': 'Aluguel de Imóveis', '2.0005': 'Serviços Terceiros', '2.0006': 'Notas de Débito', '2.0099': 'Consultoria Especial', '2.0100': 'Despesas Diversas' };
const REAL = [row('R', '2026-09-12', '1.0001', 850000), row('R', '2026-10-12', '1.0001', 920000), row('R', '2026-10-20', '1.0001', 10000, BEOP), row('R', '2026-11-12', '1.0001', 880000), row('R', '2026-11-25', '1.0001', 7000, PRINC, { nome: 'Tecon Salvador S.A.' }), row('R', '2026-12-08', '1.0001', 100000),
  /* fora: outro cliente, filial (nome só parecido) */
  row('R', '2026-09-14', '1.0001', 70000, PRINC, { nome: 'CLIENTE BETA LTDA' }), row('R', '2026-10-30', '1.0001', 5000, BEOP, { nome: 'CLIENTE GAMA S/A' }), row('R', '2026-12-01', '1.0001', 1000, PRINC, { nome: 'TECON SALVADOR S/A FILIAL' }),
  row('P', '2026-09-10', '2.0001', 98000.10), row('P', '2026-09-15', '2.0002', 30000.55), row('P', '2026-09-20', '2.0003', 44000, BEOP),
  row('P', '2026-10-10', '2.0001', 98000.10), row('P', '2026-10-15', '2.0002', 30000.55), row('P', '2026-10-20', '2.0004', 20000, BEOP), row('P', '2026-10-25', '2.0099', 5000.50, BEOP),
  row('P', '2026-11-10', '2.0001', 98000.10), row('P', '2026-11-20', '2.0005', 61000),
  row('P', '2026-12-03', '2.0006', 12345.67), row('P', '2026-12-05', '2.0001', 50000),
  /* fora: conta “Outra”; CLASSIFICACAO que não é fornecedor */
  row('P', '2026-09-25', '2.0001', 7777, OUTRA), row('P', '2026-11-15', '2.0100', 3333.33, PRINC, { cl: 'DESPESAS DIVERSAS' }), row('P', '2026-12-04', '2.0100', 999.99, BEOP, { cl: 'DESPESAS DIVERSAS' })];
const DADOS = (extra = {}) => ({ v: 2, r: dup(REAL), p: dup(PLANO), x: {}, c: [{ c: PRINC, n: 'Principal' }, { c: BEOP, n: 'Beop' }, { c: OUTRA, n: 'Outra' }], i: [], ...extra });

/* saldo de banco REAL digitado pelo administrador (valores FICTÍCIOS): mês anterior ao período (ago) + set, out e nov; dezembro (mês em andamento) ainda não digitado */
const SALDOS = { '2026-08': { [PRINC]: 1500000.4, [BEOP]: 400000.2 }, '2026-09': { [PRINC]: 1700000.1, [BEOP]: 450000.05 }, '2026-10': { [PRINC]: 1900000, [BEOP]: 480000.5 }, '2026-11': { [PRINC]: 1800000.25, [BEOP]: 470000.25 } };
/* esperado, calculado à parte direto dos dados acima (centavos inteiros), com filtros escritos aqui e não copiados do módulo */
const cents = v => Math.round(v * 100), kn = x => N(x).replace(/[^a-z0-9]/g, '');
const ehEnt = r => r[0] == 'R' && kn(r[2]) == kn(CLI), ehSai = r => r[0] == 'P' && /^fornecedor/.test(N(r[12])) && CTAS.includes(r[9]);
const somaR = (f, m) => REAL.filter(r => f(r) && r[1].startsWith(m)).reduce((t, r) => t + cents(r[5]), 0) / 100;
const projSai = m => (PROT.concat(OUTR).filter(x => x[3].startsWith(m)).reduce((t, x) => t + cents(x[4]), 0)) / 100;
const EXP = (() => {
  const o = { ent: {}, sai: {}, acc: {}, ini: {}, accP: {}, iniP: {} }; let op = SAL0.inv + SAL0.cmx;
  const fech = (m, S = SALDOS) => { const x = S[m]; return x && CTAS.every(c => typeof x[c] == 'number') ? Math.round(CTAS.reduce((t, c) => t + cents(x[c]), 0)) / 100 : null };
  const ant = m => { const [y, mo] = m.split('-').map(Number); return mo == 1 ? (y - 1) + '-12' : y + '-' + String(mo - 1).padStart(2, '0') };
  MS.forEach(m => { o.ent[m] = somaR(ehEnt, m); o.sai[m] = somaR(ehSai, m); o.iniP[m] = r2(op); const sal = r2(ENT_P - projSai(m)); o.accP[m] = r2(op + sal); op = r2(op + sal); o.acc[m] = fech(m); o.ini[m] = fech(ant(m)) });
  o.ant = fech('2026-08'); o.fech = fech; return o;
})();

/* ---------- cargas em VM ---------- */
function loadFluxo({ pub = PUB(), cliente = true, lerErro = false, carimbo = '2026-11-10T10:00:00Z' } = {}) {
  const L = { ler: 0, stamp: 0, mo: [] }, els = {}, view = { dataset: {}, classList: { contains: () => false, add() { }, remove() { } }, innerHTML: '' };
  const cli = { from: () => { const b = { select: () => b, eq: () => b, maybeSingle: async () => { L.stamp++; return { data: { atualizado_em: carimbo }, error: null } } }; return b } };
  const ctx = { window: {}, document: { querySelector: s => s == '[data-view="fluxo"]' ? view : null, documentElement: { classList: { contains: () => false } }, getElementById: id => els[id] || null, addEventListener() { }, hidden: false, activeElement: null },
    localStorage: { getItem: () => null, setItem() { }, removeItem() { } }, setInterval() { }, setTimeout() { }, N, PERM: { tem: () => true }, CRT: { kpi: () => '', titulo: () => '' }, f: v => 'R$ ' + v, br: s => s, $: () => null,
    Chart: Object.assign(function () { this.destroy = () => { } }, { defaults: { color: '#000' } }), FXLS: {}, saveAs: async () => { }, uLog() { }, mo: h => { L.mo.push(h) }, closeMd() { }, dlg() { }, XLSX: {},
    BASE: { T: 'bases', ler: async () => { L.ler++; if (lerErro) throw new Error('sem permissão'); return pub ? { dados: dup(pub), arquivo: 'pub.xlsm', atualizado_em: carimbo } : null }, gravar: async () => { throw new Error('não deve gravar') }, cli: () => cliente ? cli : null, fdh: s => '10/11/2026 10:00' } };
  vm.createContext(ctx); vm.runInContext(ler('js/core/lancamentos_origem.js'), ctx); vm.runInContext(ler('js/modulos/fluxo_caixa.js'), ctx); return { fx: ctx.window.fluxo, L, ctx, view };
}
function loadDash({ dados = DADOS() } = {}) {
  const view = { style: {}, classList: { contains: () => false }, innerHTML: '', querySelector: () => null }, calls = { sets: 0 };
  const ctx = { window: {}, document: { querySelector: () => view, documentElement: { classList: { contains: () => false } }, getElementById: () => null, addEventListener() { } }, localStorage: { getItem: () => JSON.stringify(dados), setItem() { calls.sets++ }, removeItem() { } },
    setInterval() { }, setTimeout() { }, N, PERM: { tem: k => k == 'dash.ver', admin: false } };
  vm.createContext(ctx); vm.runInContext(ler('js/core/periodo.js'), ctx); vm.runInContext(ler('js/modulos/dashboard.js'), ctx); return { dash: ctx.window.dash, view, calls, ctx };
}
/* V81: o período é PRÓPRIO do relatório. Nos testes antigos o administrador já "definiu" set–dez no registro dos saldos (rxp_saldos.per), como a Programação publicava; `perDef: null` = nada definido (vale o padrão automático, a partir de out) */
const PER_DEF = () => ({ de: '2026-09', ate: '2026-12', em: '2026-11-09T10:00:00Z' });
/* V83 (pedido CX): reg = campos extras do registro rxp_saldos (modo, iniM); saida = carrega o gerador de Excel de verdade (JSZip + xlsx_pro/xlsx_rel) e um jsPDF de mentira que só anota o que recebe */
function loadRxp({ perms = ['rxp.ver', 'dash.ver', 'fluxo.ver'], fx, dash, ls = {}, hoje, admin = false, saldos = SALDOS, perDef, lerErro = null, gravarErro = null, reg = {}, saida = false } = {}) {
  if (perDef === undefined) perDef = PER_DEF();
  const els = {}, charts = [], neg = [], modal = { h: '', n: 0 }, dl = { n: 0, t: '', x: '', fn: null }, store = { ...ls }, scroll = [], B = { ler: 0, gravadas: [], dados: saldos || perDef || Object.keys(reg).length ? { v: 1, s: dup(saldos || {}), ...(perDef ? { per: dup(perDef) } : {}), ...dup(reg) } : null }, campos = {},
    saved = [], pdfLog = { text: [], body: null, head: null };
  class PdfFalso { constructor() { this.internal = { pageSize: { getWidth: () => 842, getHeight: () => 595 } } } setFontSize() { return this } setTextColor() { return this } text(t) { pdfLog.text.push(String(t)); return this } addImage() { return this } addPage() { return this } autoTable(o) { pdfLog.body = o.body; pdfLog.head = o.head; return this } output() { return new ArrayBuffer(8) } }
  let html = ''; const view = { dataset: {}, classList: { contains: () => false, add() { }, remove() { } } };
  Object.defineProperty(view, 'innerHTML', { get: () => html, set: v => { html = v; for (const k of Object.keys(campos)) delete campos[k] } });   /* redesenhar a tela cria campos novos, como no navegador */
  const unesc = v => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const campo = id => { if (campos[id]) return campos[id]; const m = new RegExp('<input id="' + id + '" data-sd="1" data-m="([^"]+)" data-c="([^"]+)"[^>]*? value="([^"]*)"').exec(html); return m ? (campos[id] = { id, dataset: { m: m[1], c: m[2] }, value: unesc(m[3]) }) : null };
  view.querySelectorAll = sel => sel == 'input[data-sd]' ? [...html.matchAll(/<input id="([^"]+)" data-sd="1"/g)].map(m => campo(m[1])) : [];
  const El = id => campo(id) || (els[id] ??= { id, innerHTML: '', value: '', style: {}, classList: { add() { }, remove() { } }, textContent: '', setAttribute() { }, focus() { }, disabled: false });
  const ctx = { window: { fluxo: fx, dash, scrollY: 0, scrollTo: (x, y) => scroll.push(y) }, document: { querySelector: s => s == '[data-view="rxp"]' ? view : null, documentElement: { classList: { contains: () => false } }, getElementById: id => El(id), addEventListener() { }, hidden: false },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v } }, setInterval() { }, MutationObserver: function () { this.observe = () => { } }, N, PERM: { tem: k => perms.includes(k), admin }, f: brl,
    BASE: { ler: async k => { assert.equal(k, 'rxp_saldos', 'o módulo só lê a chave dos saldos'); B.ler++; if (lerErro) throw new Error(lerErro); return B.dados ? { dados: dup(B.dados), arquivo: 'x', atualizado_em: '2026-12-08T10:00:00Z' } : null },
      gravar: async (k, d, a) => { assert.equal(k, 'rxp_saldos', 'o módulo só grava a chave dos saldos'); if (gravarErro) throw new Error(gravarErro); B.gravadas.push({ k, d: dup(d), a }); B.dados = dup(d); return { atualizado_em: '2026-12-08T11:00:00Z' } } },
    Chart: Object.assign(function (el, cfg) { charts.push({ el, cfg }); this.destroy = () => { }; this.toBase64Image = () => 'data:image/png;base64,AAAA' }, { defaults: { color: '#000', font: { family: 'x' } } }),
    ...(hoje ? { Date: relogio(hoje) } : {}),
    ...(saida ? { JSZip: require('../js/vendor/jszip.min.js'), saveAs: async (n, b) => { saved.push({ n, b }) }, jspdf: { jsPDF: PdfFalso }, LOGO: '', LR: 1 } : {}),
    mo: h => { modal.h = h; modal.n++ }, closeMd() { }, dlg: (t, x, fn) => { dl.t = t; dl.x = x; dl.fn = fn; dl.n++ },   /* a janela de lançamentos (pedido CT): mo() do usuarios.js */
    negado: m => neg.push(m && m.id), MODS: [{ id: 'dash' }, { id: 'rxp', nome: 'Realizado x Projetado', perm: 'rxp.ver' }] };
  vm.createContext(ctx); vm.runInContext(ler('js/core/periodo.js'), ctx); vm.runInContext(ler('js/core/lancamentos_origem.js'), ctx); if (saida) { vm.runInContext(ler('js/core/xlsx_pro.js'), ctx); vm.runInContext(ler('js/core/xlsx_rel.js'), ctx) } vm.runInContext(ler('js/modulos/realizado_projetado.js'), ctx);
  return { rxp: ctx.window.rxp, view, charts, neg, modal, dl, store, ctx, els, B, campo, saved, pdfLog, campos: () => view.querySelectorAll('input[data-sd]') };
}
const relogio = d => class extends Date { constructor(...a) { if (a.length) super(...a); else super(d + 'T12:00:00') } static now() { return new Date(d + 'T12:00:00').getTime() } };

/* ---------- 3) leitores: usam os módulos de origem e devolvem os números certos ---------- */
test('CN · fluxo.rxp(): devolve o MESMO fluxo da Programação (flow sobre colsPer), o período padrão publicado e a lista de meses; só lê (nada é gravado)', async () => {
  const { fx, L } = loadFluxo(), s = await fx.rxp();
  assert.equal(s.ok, true); assert.equal(s.vazio, false); assert.deepEqual(arr(s.ML), MS); assert.deepEqual(arr(s.meses), MS); assert.equal(s.de, '2026-09'); assert.equal(s.ate, '2026-12');
  assert.deepEqual(dup(s.pub), { de: '2026-09', ate: '2026-12', em: '2026-11-09T10:00:00Z' }); assert.deepEqual(dup(s.padrao), { de: '2026-09', ate: '2026-12' });
  const R = s.R; MS.forEach((m, i) => { assert.equal(r2(R.sai[i]), projSai(m), 'saídas projetadas ' + m); assert.equal(r2(R.ent[i]), ENT_P); assert.equal(r2(R.acc[i]), EXP.accP[m], 'saldo acumulado projetado ' + m); assert.equal(r2(R.ini[i]), EXP.iniP[m]) });
  assert.equal(r2(R.cat['Nota de Débito'][0]), 12345.67, 'a ND está prevista em setembro'); assert.equal(R.cat['Nota de Débito'][3], 0);
  assert.equal(L.ler, 1, 'primeira leitura: uma consulta'); const c2 = await fx.rxp('2026-10', '2026-11', true); assert.deepEqual(arr(c2.meses), ['2026-10', '2026-11']); assert.equal(L.ler, 1, 'troca de período não consulta o banco'); assert.equal(L.stamp, 0);
  await fx.rxp(); assert.equal(L.ler, 1, 'com a base na memória só confere o carimbo'); assert.equal(L.stamp, 1);
  const ruim = await fx.rxp('1999-01', '2099-12', true); assert.equal(ruim.de, '2026-09'); assert.equal(ruim.ate, '2026-12', 'período fora da base cai no padrão');
});
test('CN · fluxo.rxp(): sem base publicada → vazio; erro de leitura (sem fluxo.ver no banco) → ok:false com a mensagem; sem cliente do banco não inventa dados', async () => {
  assert.deepEqual(dup(await loadFluxo({ pub: null }).fx.rxp()), { ok: true, vazio: true, rascunho: false });
  const e = await loadFluxo({ lerErro: true }).fx.rxp(); assert.equal(e.ok, false); assert.match(e.erro, /sem permissão/);
  assert.equal((await loadFluxo({ cliente: false }).fx.rxp()).vazio, true);
});
const FILTRO = { cliente: CLI, contas: CTAS };
test('CO · dash.rxp(): entradas só do cliente (qualquer conta, grafia livre, sem filial) e saídas só da aba Saída · Fornecedores das contas Principal e Beop; categoria do Plano; não muda a conta do painel', async () => {
  const { dash } = loadDash(), antes = dash.calc.rows().length, d = await dash.rxp(FILTRO);
  assert.equal(d.ok, true); assert.equal(d.vazio, false); assert.equal(d.ate, HOJE);
  MS.forEach(m => { const x = d.meses[m]; assert.equal(x.ent, EXP.ent[m], 'entradas ' + m); assert.equal(x.sai, EXP.sai[m], 'saídas ' + m); assert.ok(!('tot' in x) && !('sf' in x) && !('si' in x), 'não devolve mais o Caixa Total') });
  assert.equal(d.meses['2026-10'].ent, 930000, 'entrada do cliente na conta Beop também vale (a regra de conta é só das saídas)'); assert.equal(d.meses['2026-11'].ent, 887000, '“Tecon Salvador S.A.” = o mesmo cliente'); assert.equal(d.meses['2026-09'].ent, 850000, 'outro cliente fica de fora');
  assert.equal(d.meses['2026-12'].ent, 100000, 'filial (nome só parecido) fica de fora'); assert.equal(d.meses['2026-09'].sai, 172000.65, 'a saída da conta “Outra” (7.777,00) fica de fora'); assert.equal(d.meses['2026-11'].sai, 159000.1, 'CLASSIFICACAO diferente de FORNECEDORES fica de fora');
  assert.equal(d.meses['2026-12'].sai, 62345.67, 'conta Beop com outra CLASSIFICACAO fica de fora'); assert.deepEqual([d.meses['2026-09'].nEnt, d.meses['2026-09'].nSai], [1, 3]);
  assert.equal(d.cats['2026-10']['Consultoria Especial'], 5000.5, 'categoria da saída da conta Beop'); assert.equal(d.cats['2026-12']['Notas de Débito'], 12345.67, 'a ND de setembro foi PAGA em dezembro: entra em dezembro');
  assert.equal(d.cats['2026-09']['Notas de Débito'], undefined); assert.equal(d.cats['2026-11']['Despesas Diversas'], undefined, 'saída que não é de fornecedor não entra nas categorias'); assert.ok(d.plano.includes('Seguros'));
  assert.deepEqual(dup(d.fonte), { cliente: CLI, contas: [{ c: PRINC, achou: true }, { c: BEOP, achou: true }], nEnt: 6, nSai: 11, hcv: true }, 'quantos lançamentos entraram, contas encontradas e a base tem a coluna CLASSIFICACAO');
  assert.equal(dash.calc.rows().length, antes, 'o painel do Dashboard continua com a mesma conta e as mesmas linhas');
  const so = loadDash({ dados: DADOS({ r: [] }) }); const v = await so.dash.rxp(FILTRO); assert.equal(v.vazio, true);
});
test('CO · dash.rxp(): sem filtro informado vale tudo (todos os clientes e todas as contas) — o filtro é de quem chama, não do leitor', async () => {
  const { dash } = loadDash(), d = await dash.rxp();
  assert.equal(d.meses['2026-09'].ent, 920000, 'os dois clientes de setembro'); assert.equal(d.meses['2026-09'].sai, 179777.65, 'inclui a conta “Outra”'); assert.equal(d.fonte.cliente, ''); assert.deepEqual(dup(d.fonte.contas), []);
});
test('CO · dash.rxp(): conta que não existe na base é sinalizada (achou:false); sem a coluna CLASSIFICACAO vale a regra por categoria/natureza (sem Distribuição Antecipada nem transferência)', async () => {
  const { dash } = loadDash(), d = await dash.rxp({ cliente: 'CLIENTE INEXISTENTE', contas: [PRINC, '99999999'] });
  assert.equal(d.fonte.nEnt, 0); assert.deepEqual(dup(d.fonte.contas), [{ c: PRINC, achou: true }, { c: '99999999', achou: false }]); assert.ok(MS.every(m => d.meses[m].ent == 0));
  const zero = await loadDash({ dados: DADOS({ r: DADOS().r.map(r => { const n = r.slice(); n[12] = ''; return n }).concat([row('P', '2026-11-18', '2.9008', 11111, PRINC, { cl: '' }), row('P', '2026-11-19', '2.0001', 222.22, BEOP, { cl: '' })]) }) }).dash.rxp(FILTRO);
  assert.equal(zero.fonte.hcv, false); assert.equal(zero.meses['2026-11'].sai, r2(98000.10 + 61000 + 3333.33 + 222.22), 'sem CLASSIFICACAO: toda saída comum das duas contas (a 2.9008 — distribuição antecipada — não é fornecedor)');
  const zero0 = await loadDash({ dados: DADOS({ r: DADOS().r.map(r => { const n = r.slice(); n[12] = ''; return n }) }) }).dash.rxp({ cliente: CLI, contas: ['0' + PRINC, ' ' + BEOP + ' '] });
  assert.equal(zero0.meses['2026-09'].sai, r2(98000.10 + 30000.55 + 44000), 'o código da conta é comparado só pelos dígitos, sem zeros à esquerda'); assert.equal(zero0.fonte.contas.every(x => x.achou), true);
});
test('CN · dash.rxp(): quem só tem "Somente a aba Saída · Fornecedores" não recebe o realizado completo', async () => {
  const { ctx, dash } = loadDash(); ctx.PERM.tem = k => k == 'dash.fornecedores'; const d = await dash.rxp(); assert.equal(d.ok, false); assert.equal(d.motivo, 'fornecedores');
});

/* ---------- 4) regra da Var. %, categorias ---------- */
test('CS · V78 · Var. %: entradas e saldos (R − P) ÷ |P|; SAÍDAS sobre o valor pago (paguei menos = −x% VERDE, paguei mais = +x% VERMELHO); SEM faixa de equilíbrio (só "eq" se igual no centavo); projetado zero e mês sem realizado = sem cálculo', () => {
  const { rxp } = loadRxp(), V = rxp.variacao;
  /* entradas / saldos: maior = bom (verde) */
  assert.deepEqual(dup(V(110, 100)), { p: 10, t: 'bom' }); assert.deepEqual(dup(V(90, 100)), { p: -10, t: 'ruim' });
  assert.deepEqual(dup(V(1234, 1000)), { p: 23.4, t: 'bom' }); assert.deepEqual(dup(V(1, 3)), { p: -66.7, t: 'ruim' });
  assert.deepEqual(dup(V(-90, 100)), { p: -190, t: 'ruim' }); assert.deepEqual(dup(V(-80, -100)), { p: 20, t: 'bom' }, 'saldo negativo menos negativo = melhor; usa |projetado|'); assert.deepEqual(dup(V(-150, -100)), { p: -50, t: 'ruim' });
  /* sem faixa de equilíbrio: 0,5% e 0,51% são variações como outras quaisquer (a faixa de ±0,5% do V75 deixou de existir) */
  assert.deepEqual(dup(V(100.5, 100)), { p: 0.5, t: 'bom' }); assert.deepEqual(dup(V(99.5, 100)), { p: -0.5, t: 'ruim' }); assert.deepEqual(dup(V(100.51, 100)), { p: 0.5, t: 'bom' });
  assert.deepEqual(dup(V(100.2, 100)), { p: 0.2, t: 'bom' }, 'antes virava "– 0,0%" cinza');
  /* neutro SÓ quando os dois valores são iguais no centavo */
  assert.deepEqual(dup(V(100, 100)), { p: 0, t: 'eq' }); assert.deepEqual(dup(V(100.004, 100)), { p: 0, t: 'eq' }, 'menos de meio centavo = igual'); assert.deepEqual(dup(V(-5277267.1, -5277267.1, true)), { p: 0, t: 'eq' });
  /* diferença minúscula nunca vira "0,0%": 2 casas, mínimo 0,01 */
  assert.deepEqual(dup(V(100.01, 100)), { p: 0.01, t: 'bom' }); assert.deepEqual(dup(V(99.99, 100)), { p: -0.01, t: 'ruim' }); assert.deepEqual(dup(V(1000001, 1000000)), { p: 0.01, t: 'bom' }, '0,0001% → piso de 0,01'); assert.deepEqual(dup(V(100.04, 100)), { p: 0.04, t: 'bom' }); assert.deepEqual(dup(V(100.06, 100)), { p: 0.1, t: 'bom' });
  /* sem cálculo */
  assert.equal(V(50, 0), null, 'projetado zero'); assert.equal(V(null, 100), null, 'mês sem realizado'); assert.equal(V(50, null), null); assert.equal(V(0, 0), null); assert.equal(V(50, 0, true), null); assert.equal(V(NaN, 100), null);
  /* SAÍDAS (valores negativos; saida = true): % sobre o valor pago */
  assert.deepEqual(dup(V(-80, -100, true)), { p: -20, t: 'bom' }, 'pagou 80 de 100 previstos: −20% VERDE'); assert.deepEqual(dup(V(-120, -100, true)), { p: 20, t: 'ruim' }, 'pagou 120 de 100: +20% VERMELHO');
  assert.deepEqual(dup(V(0, -100, true)), { p: -100, t: 'bom' }, 'nada pago'); assert.deepEqual(dup(V(-50, -100, true)), { p: -50, t: 'bom' }); assert.deepEqual(dup(V(-150, -100, true)), { p: 50, t: 'ruim' });
  assert.deepEqual(dup(V(-5277267, -5000000, true)), { p: 5.5, t: 'ruim' }, '5.277.267 pagos contra 5.000.000 previstos: +5,5% vermelho'); assert.deepEqual(dup(V(-4000000, -5000000, true)), { p: -20, t: 'bom' });
  assert.deepEqual(dup(V(-100.3, -100, true)), { p: 0.3, t: 'ruim' }, 'saída sem faixa de equilíbrio também'); assert.deepEqual(dup(V(-99.7, -100, true)), { p: -0.3, t: 'bom' });
  /* a COR é a mesma com e sem a inversão: realizado maior que o projetado em valor assinado = bom */
  for (const [r, p, sai] of [[-80, -100, true], [-120, -100, true], [110, 100, false], [90, 100, false]]) assert.equal(V(r, p, sai).t, r > p ? 'bom' : 'ruim');
});
test('CS · V78 · Var. % na tela: cor = bom/ruim para o caixa (verde/vermelho), seta e sinal = acima (▲ +) ou abaixo (▼ −) do projetado; 0,0% cinza só se igual; texto de leitor de tela de cada caso', () => {
  const { rxp } = loadRxp(), H = rxp.varHtml;
  const entMais = H({ p: 12.3, t: 'bom' }), entMenos = H({ p: -8.4, t: 'ruim' }), saiMenos = H({ p: -20, t: 'bom' }), saiMais = H({ p: 5.5, t: 'ruim' }), mini = H({ p: 0.04, t: 'bom' }), eq = H({ p: 0, t: 'eq' }), nu = H(null);
  assert.match(entMais, /text-emerald-600/); assert.match(entMais, /▲/); assert.match(entMais, /\+12,3%/); assert.match(entMais, /<span class="sr-only"> acima do projetado \(melhor para o caixa\)<\/span>/);
  assert.match(entMenos, /text-rose-600/); assert.match(entMenos, /▼/); assert.match(entMenos, /−8,4%/); assert.match(entMenos, /<span class="sr-only"> abaixo do projetado \(pior para o caixa\)<\/span>/);
  assert.match(saiMenos, /text-emerald-600/, 'pagou MENOS que o previsto = verde'); assert.ok(!/text-rose/.test(saiMenos)); assert.match(saiMenos, /▼/); assert.match(saiMenos, /−20,0%/); assert.match(saiMenos, /abaixo do projetado \(melhor para o caixa\)/);
  assert.match(saiMais, /text-rose-600/, 'pagou MAIS que o previsto = vermelho'); assert.ok(!/text-emerald/.test(saiMais)); assert.match(saiMais, /▲/); assert.match(saiMais, /\+5,5%/); assert.match(saiMais, /acima do projetado \(pior para o caixa\)/);
  assert.match(mini, /\+0,04%/, 'diferença menor que 0,1% mostra 2 casas'); assert.ok(!/0,0%/.test(mini));
  assert.match(eq, /text-slate-500/); assert.match(eq, />0,0%</); assert.match(eq, /<span class="sr-only"> igual ao projetado<\/span>/); assert.ok(!/▲|▼/.test(eq)); assert.ok(!/em equilíbrio/.test(eq), 'não existe mais "equilíbrio"');
  assert.match(nu, /–/); assert.match(nu, /sr-only/); assert.ok(!/%/.test(nu), 'sem variação não mostra percentual');
});
test('CN · categorias: comparação sem acento/maiúsculas/pontuação, mapa de apelidos e o que não casa fica sem par', () => {
  const { rxp } = loadRxp(), refs = ['Materiais/Peças/Ferramentas', 'Impostos/Tributos e Taxas', 'Locação de Imóveis', 'Serviços de Terceiros', 'Nota de Débito', 'Seguros'], refK = new Map(refs.map(k => [rxp.chave(k), k]));
  assert.equal(rxp.casar('Materiais, Peças e Ferramentas', refK), 'Materiais/Peças/Ferramentas'); assert.equal(rxp.casar('MATERIAIS PECAS FERRAMENTAS', refK), 'Materiais/Peças/Ferramentas');
  assert.equal(rxp.casar('Impostos, Tributos e Taxas', refK), 'Impostos/Tributos e Taxas'); assert.equal(rxp.casar('seguros', refK), 'Seguros');
  assert.equal(rxp.casar('Aluguel de Imóveis', refK), 'Locação de Imóveis', 'apelido do MAPA'); assert.equal(rxp.casar('Notas de Débito', refK), 'Nota de Débito'); assert.equal(rxp.casar('Serviços Terceiros', refK), 'Serviços de Terceiros');
  assert.equal(rxp.casar('Consultoria Especial', refK), null); assert.equal(rxp.casar('Aluguel de Imóveis', new Map([[rxp.chave('Seguros'), 'Seguros']])), null, 'o apelido só vale se o destino existe na Programação');
  assert.ok(typeof rxp.MAPA == 'object' && Object.keys(rxp.MAPA).length > 0);
});
test('CQ · V76: a linha "Hoje" do gráfico de saldo deixou de existir (nem o cálculo, nem o plugin, nem o texto "Hoje" desenhado)', () => {
  const { rxp } = loadRxp(); assert.equal(rxp.posHoje, undefined, 'o cálculo da posição do Hoje saiu do módulo');
  const src = ler('js/modulos/realizado_projetado.js'); assert.ok(!/rxpHoje|hojePlugin|posHoje|fillText\('Hoje'/.test(src), 'sem plugin nem desenho da linha Hoje'); assert.ok(!/hoje:\s*'#/.test(src), 'sem a cor da linha Hoje');
});

/* ---------- 5) modelo completo com os dados fictícios ---------- */
async function modelo(opts = {}) {
  const { fx } = loadFluxo(opts.f), { dash } = loadDash(opts.d), { rxp } = loadRxp({ fx, dash }), P = await fx.rxp(), D = await dash.rxp(FILTRO);
  return { rxp, P, D, M: rxp.calc(P, D, { hoje: opts.hoje || HOJE, saldos: 'saldos' in opts ? opts.saldos : SALDOS }), fx, dash };
}
test('CN/CP · modelo: meses fechados × parcial; futuro sem realizado; entradas e saídas = Dashboard, projetado = Programação, SALDO REALIZADO = saldo bancário digitado (Principal + Beop) e inicial = fechamento do mês anterior', async () => {
  const { M } = await modelo();
  assert.deepEqual(arr(M.mes.map(x => x.fechado)), [true, true, true, false]); assert.deepEqual(arr(M.mes.map(x => x.parcial)), [false, false, false, true]); assert.deepEqual(arr(M.mes.map(x => x.tem)), [true, true, true, true]);
  MS.forEach((m, i) => { assert.equal(M.lin.ent.R[i], EXP.ent[m]); assert.equal(M.lin.ent.P[i], ENT_P); assert.equal(M.lin.sai.R[i], -EXP.sai[m], 'saídas negativas'); assert.equal(M.lin.sai.P[i], -projSai(m)); assert.equal(M.lin.sal.R[i], r2(EXP.ent[m] - EXP.sai[m]), 'saldo do período = entradas − saídas do filtro');
    assert.equal(M.lin.acc.R[i], EXP.acc[m], 'saldo realizado = soma das duas contas digitadas ' + m); assert.equal(M.lin.acc.P[i], EXP.accP[m]); assert.equal(M.lin.ini.R[i], EXP.ini[m], 'saldo inicial = fechamento do mês anterior ' + m); assert.equal(M.lin.ini.P[i], EXP.iniP[m]) });
  assert.equal(M.lin.ini.R[0], r2(1500000.4 + 400000.2), 'o 1º mês parte do “mês anterior ao período” digitado (ago)'); assert.equal(M.lin.acc.R[0], r2(1700000.1 + 450000.05)); assert.equal(M.lin.ini.R[1], M.lin.acc.R[0], 'o fechamento de um mês é o inicial do seguinte');
  assert.equal(M.lin.acc.R[3], null, 'dezembro (em andamento) ainda sem saldo digitado: –'); assert.equal(M.lin.ini.R[3], EXP.acc['2026-11'], 'mas o inicial de dezembro já é o fechamento de novembro');
  assert.notEqual(r2(M.lin.ini.R[0] + M.lin.sal.R[0]), M.lin.acc.R[0], 'o saldo NÃO é recalculado com as entradas e saídas: o banco movimenta também o que está fora do filtro');
  assert.ok(M.lin.acc.R[0] != r2(EXP.iniP['2026-09'] + EXP.ent['2026-09'] - EXP.sai['2026-09']), 'e não parte mais do saldo inicial da Programação');
  const soHoje = await modelo({ hoje: '2026-10-20', saldos: { '2026-08': SALDOS['2026-08'], '2026-09': SALDOS['2026-09'] }, d: { dados: { ...DADOS(), r: DADOS().r.filter(r => r[1] <= '2026-10-31') } } });
  assert.deepEqual(arr(soHoje.M.mes.map(x => x.tem)), [true, true, false, false], 'meses futuros sem realizado'); assert.deepEqual(arr(soHoje.M.mes.map(x => x.fechado)), [true, false, false, false], 'outubro ainda aberto em 20/10');
  assert.equal(soHoje.M.lin.ent.R[2], null); assert.equal(soHoje.M.lin.acc.R[3], null); assert.equal(soHoje.M.lin.sai.R[2], null); assert.equal(soHoje.M.lin.ini.R[2], null, 'sem movimento e sem saldo digitado: sem inicial'); assert.equal(soHoje.M.lin.acc.R[1], null, 'outubro (em andamento) sem saldo digitado');
  assert.equal(soHoje.M.lin.ini.R[1], EXP.acc['2026-09'], 'o inicial de outubro é o fechamento de setembro');
});
test('CN · modelo: a ND de setembro paga em dezembro — prevista em setembro (Programação), realizada em dezembro (Dashboard), pareada pelo mapa', async () => {
  const { M } = await modelo(), nd = M.cats.find(c => c.k == 'Nota de Débito');
  assert.ok(nd && !nd.semPar, 'categoria da Programação, pareada com "Notas de Débito" do Dashboard'); assert.equal(nd.P[0], -12345.67); assert.equal(nd.R[0], 0, 'em setembro nada foi pago'); assert.equal(nd.P[3], 0); assert.equal(nd.R[3], -12345.67, 'pago em dezembro');
  assert.equal(nd.T.P, -12345.67); assert.equal(nd.T.R, -12345.67, 'no acumulado fecha');
  const { rxp } = modelo; void rxp;
});
test('CN · modelo: totais das saídas fecham com o Dashboard mesmo com categoria sem par; linhas de categoria somam o total', async () => {
  const { M } = await modelo(); const semPar = M.cats.filter(c => c.semPar); assert.deepEqual(arr(semPar.map(c => c.k)), ['Consultoria Especial']);
  assert.deepEqual(dup(M.semParD), [{ k: 'Consultoria Especial', v: 5000.5 }]);
  M.ms.forEach((m, i) => { assert.equal(r2(M.cats.reduce((t, c) => t + c.R[i], 0)), M.lin.sai.R[i], 'soma das categorias realizadas = saída total ' + m); assert.equal(r2(M.cats.reduce((t, c) => t + c.P[i], 0)), M.lin.sai.P[i], 'soma das categorias projetadas ' + m) });
  const cs = M.cats.find(c => c.k == 'Consultoria Especial'); assert.deepEqual(arr(cs.P), [0, 0, 0, 0], 'sem par = sem projetado'); assert.equal(cs.R[1], -5000.5);
  assert.equal(M.cats.find(c => c.k == 'Locação de Imóveis').R[1], -20000, '“Aluguel de Imóveis” (Dashboard) entra em “Locação de Imóveis”'); assert.equal(M.cats.find(c => c.k == 'Materiais/Peças/Ferramentas').R[0], -44000, 'pontuação diferente casa');
  assert.equal(M.cats.find(c => c.k == 'Serviços de Terceiros').R[2], -61000);
});
test('CQ · V76: categoria da Programação sem par no Dashboard (ex.: ND que só aparece em dezembro) NÃO é mais avisada — o modelo nem calcula isso; a linha continua na tabela, com realizado zerado', async () => {
  const sem = { ...DADOS(), r: DADOS().r.filter(r => r[4] != '2.0002'), p: Object.fromEntries(Object.entries(PLANO).filter(([k]) => k != '2.0002')) };
  const { M, rxp } = await modelo({ d: { dados: sem } }); assert.equal(M.semParP, undefined, 'sem a lista de categorias da Programação sem par');
  const seg = M.cats.find(c => c.k == 'Seguros'); assert.ok(seg, 'a categoria continua na tabela'); assert.equal(seg.T.P, r2(-30000.55 * 3), 'com o projetado do período'); assert.deepEqual(arr(seg.R.slice(0, 3)), [0, 0, 0], 'realizado zerado enquanto não há lançamento');
  const t = await abre({ d: { dados: sem } }), h = t.html(); assert.ok(!/Categorias da Programação sem par no Dashboard/.test(h), 'a tela não mostra o aviso'); assert.ok(!/nenhuma categoria do Plano de Naturezas com esse nome/.test(h));
  const src = ler('js/modulos/realizado_projetado.js'); assert.ok(!/Categoria(s)? da Programação sem par no Dashboard/.test(src), 'nem o Excel, nem o PDF têm o texto'); assert.ok(/Categorias do Dashboard sem par na Programação/.test(src), 'o aviso do outro sentido (realizado sem par no projetado) continua');
  const M2 = rxp.calc((await modelo()).P, { ok: true, vazio: true }, { hoje: HOJE }); assert.ok(M2.mes.every(x => !x.tem)); assert.equal(M2.lin.acc.T.R, null);
});
test('CN/CP · Total acumulado: entradas e saídas somam só os meses com realizado (projetado dos mesmos meses); sem realizado, o projetado do período inteiro; o saldo é o do ÚLTIMO MÊS COM SALDO DIGITADO', async () => {
  const { M } = await modelo(), T = M.lin;
  assert.equal(T.ent.T.R, r2(EXP.ent['2026-09'] + EXP.ent['2026-10'] + EXP.ent['2026-11'] + EXP.ent['2026-12'])); assert.equal(T.ent.T.P, ENT_P * 4); assert.equal(T.sai.T.R, -r2(MS.reduce((t, m) => t + EXP.sai[m], 0)));
  assert.equal(T.acc.T.R, EXP.acc['2026-11'], 'último mês com saldo digitado (nov)'); assert.equal(T.acc.T.P, EXP.accP['2026-11'], 'e o projetado desse mesmo mês'); assert.equal(T.ini.T.P, EXP.iniP['2026-09']); assert.equal(T.ini.T.R, EXP.ant, 'saldo inicial do total = fechamento do mês anterior ao período');
  const ate = await modelo({ hoje: '2026-11-20', d: { dados: { ...DADOS(), r: DADOS().r.filter(r => r[1] <= '2026-11-30') } } }), T2 = ate.M.lin;
  assert.deepEqual(arr(ate.M.T.W), [0, 1, 2]); assert.equal(T2.ent.T.P, ENT_P * 3, 'projetado só dos 3 meses com realizado'); assert.equal(T2.acc.T.P, EXP.accP['2026-11']); assert.equal(T2.acc.T.R, EXP.acc['2026-11']);
  const { rxp, P } = await modelo(), nada = rxp.calc(P, { ok: true, vazio: true }, { hoje: HOJE }); assert.equal(nada.lin.ent.T.R, null); assert.equal(nada.lin.ent.T.P, ENT_P * 4, 'sem realizado: projetado do período inteiro'); assert.equal(nada.lin.acc.T.P, EXP.accP['2026-12']); assert.equal(nada.lin.acc.T.R, null, 'sem saldo digitado: –');
});
test('CT · V79 · sem cartões: o modelo não calcula mais saldo atual / entradas e saídas acumuladas / saldo previsto, e o módulo não tem mais o código dos cartões nem o texto deles', async () => {
  const { M, rxp } = await modelo(); assert.equal(M.K, undefined, 'sem o bloco K do modelo'); assert.equal(rxp.cartoes, undefined);
  const src = ler('js/modulos/realizado_projetado.js').replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(!/CRT\.|cartoes\.js|rxp-cards|id="rxp-cards"/.test(src), 'sem CRT nem o bloco rxp-cards');
  for (const t of ['Saldo atual', 'Entradas acumuladas', 'Saídas acumuladas', 'Saldo previsto no fim do quadrimestre']) assert.ok(!src.includes(t), 'sem o texto “' + t + '”');
  /* o Total acumulado da tabela segue dando as mesmas respostas (saldo do último mês com saldo digitado; entradas e saídas dos meses com realizado) */
  assert.equal(M.lin.acc.T.R, EXP.acc['2026-11']); assert.equal(M.lin.acc.T.P, EXP.accP['2026-11']);
});

test('CN/CP · sem saldo inicial lançado na Programação: só o saldo PROJETADO fica sem valor (–) e o aviso aponta os meses; o saldo realizado (digitado) não depende disso', async () => {
  const pub = PUB(); pub.par.sal = {}; pub.par.sal['2026-11'] = dup(SAL0); const { M } = await modelo({ f: { pub } });
  assert.deepEqual(arr(M.semSaldoIni), ['2026-09', '2026-10']); assert.equal(M.lin.acc.P[0], null); assert.equal(M.lin.acc.P[2], r2(2500000 + ENT_P - projSai('2026-11')));
  assert.deepEqual(arr(M.lin.acc.R.slice(0, 3)), [EXP.acc['2026-09'], EXP.acc['2026-10'], EXP.acc['2026-11']], 'o saldo realizado vem dos saldos digitados, com ou sem saldo inicial na Programação'); assert.equal(M.lin.sal.R[0], r2(EXP.ent['2026-09'] - EXP.sai['2026-09']), 'o saldo do período não depende do saldo inicial');
});
/* ---------- 6) tela ---------- */
async function abre(opts = {}) {
  const { fx } = loadFluxo(opts.f), { dash } = loadDash(opts.d), t = loadRxp({ fx, dash, perms: opts.perms, ls: opts.ls, hoje: opts.hoje || HOJE, admin: !!opts.admin, ...('saldos' in opts ? { saldos: opts.saldos } : {}), lerErro: opts.lerErro, gravarErro: opts.gravarErro, ...('perDef' in opts ? { perDef: opts.perDef } : {}), reg: opts.reg, saida: opts.saida });
  await t.rxp.show();
  return { ...t, fx, dash, html: () => t.view.innerHTML };
}
test('CN · tela: cabeçalho h1, seletor De/Até em chips .flt, botões PDF e Excel; fonte dos dados; layout de cima para baixo (2 gráficos, tabela; V79: sem cartões)', async () => {
  const { html } = await abre(), h = html();
  assert.match(h, /<h1 class="text-2xl font-bold">Realizado x Projetado<\/h1>/); assert.match(h, /<label class="flt">[\s\S]*?De <select id="rxp-de" class="inp"/); assert.match(h, /Até <select id="rxp-ate" class="inp"/);
  assert.match(h, /id="rxp-pdf"[^>]*onclick="rxp\.pdf\(\)"/); assert.match(h, /id="rxp-xl"[^>]*onclick="rxp\.xl\(\)"/); assert.ok(!/id="rxp-padrao"/.test(h), 'período igual ao padrão: sem ↺ Padrão');
  const ord = ['<h1', 'id="rxp-fonte"', 'id="rxp-c1"', 'id="rxp-c2"', 'id="rxp-tab"'].map(s => h.indexOf(s)); assert.ok(ord.every(i => i > 0) && ord.every((v, i) => !i || v > ord[i - 1]), 'ordem dos blocos: ' + ord);
  assert.match(h, /Saldo de Caixa Acumulado/); assert.match(h, /<h2 class="font-semibold mb-2">Saídas Mensal<\/h2>/); assert.ok(!/Entradas vs Saídas Mensal/.test(h), 'V78: o gráfico é só de saídas'); assert.match(h, /Fluxo de Caixa · set\/2026 a dez\/2026/); assert.match(h, /base até 08\/12\/2026/);
});
test('CT · V79 · tela: sem os quatro cartões — a tela vai direto da fonte/avisos e do quadro dos saldos para os gráficos e a tabela', async () => {
  const { html } = await abre(), h = html(); assert.ok(!/id="rxp-cards"/.test(h)); for (const t of ['Saldo atual', 'Entradas acumuladas', 'Saídas acumuladas', 'Saldo previsto no fim do quadrimestre']) assert.ok(!h.includes(t), t);
  assert.ok(!/class="card py-4/.test(h), 'nenhum cartão de indicador (CRT.kpi)'); assert.match(h, /id="rxp-c1"/); assert.match(h, /id="rxp-tab"/);
});

test('CN · tela: tabela com Projetado | Realizado | Var. % por mês e no Total acumulado; linhas SALDO INICIAL, (+) ENTRADAS, (−) SAÍDAS ▾ (categorias ABERTAS por padrão), SALDO DO PERÍODO, SALDO ACUMULADO', async () => {
  const { html } = await abre(), h = html(), tab = h.match(/<table id="rxp-tab"[\s\S]*?<\/table>/)[0], head = tab.match(/<thead>[\s\S]*?<\/thead>/)[0];
  assert.equal((head.match(/colspan="3"/g) || []).length, 5, '4 meses + Total acumulado, 3 colunas cada'); for (const t of ['SET/2026', 'OUT/2026', 'NOV/2026', 'DEZ/2026', 'Total acumulado'].map(x => x.toLowerCase())) assert.ok(head.toLowerCase().includes(t), t);
  assert.equal((head.match(/Projetado<span class="sr-only">/g) || []).length, 5); assert.equal((head.match(/Realizado<span class="sr-only">/g) || []).length, 5); assert.equal((head.match(/Var\. %<span class="sr-only">/g) || []).length, 5);
  assert.match(head, /parcial/); assert.match(head, /dez\/2026<\/span>|DEZ\/2026/i);
  const labels = [...tab.matchAll(/<tr[^>]*><td class="sticky left-0[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
  assert.deepEqual(labels.slice(0, 3), ['SALDO INICIAL', '(+) ENTRADAS (NF líquida de sinal e retenção)', '▾(−) SAÍDAS']); assert.deepEqual(labels.slice(-2), ['SALDO DO PERÍODO', 'SALDO ACUMULADO']);
  assert.ok(labels.includes('Folha e Benefícios') && labels.includes('Nota de Débito') && labels.some(l => /Consultoria Especial/.test(l)));
  assert.equal((tab.match(/<tr data-sub="1" class="">/g) || []).length, labels.length - 5, 'V78: as categorias começam ABERTAS'); assert.equal((tab.match(/<tr data-sub="1" class="hidden">/g) || []).length, 0, 'nenhuma categoria escondida');
  assert.match(tab, /id="rxp-tg"[^>]*aria-expanded="true"/); assert.match(tab, /<tr data-sub="1" class=""><td[^>]*pl-8/, 'categorias recuadas (o ordenador as trata como filhas de SAÍDAS)');
});
test('CO · tela: cabeçalho fixo, 1ª coluna fixa e rolagem horizontal; a legenda do rodapé NÃO existe mais (as setas e o texto de leitor de tela de cada célula continuam)', async () => {
  const { html } = await abre(), h = html(), tab = h.match(/<table id="rxp-tab"[\s\S]*?<\/table>/)[0];
  assert.match(h, /id="rxp-tw" class="overflow-auto max-h-\[72vh\] relative /, 'o container rola (overflow-auto) e é posicionado (relative): sem isso o texto .sr-only (absolute) escapa do recorte e cria barra de rolagem horizontal na PÁGINA'); assert.match(tab, /<th class="sticky top-0 z-20 h-9[^"]*sticky left-0 z-30/, 'canto fixo'); assert.ok((tab.match(/sticky top-0 z-20/g) || []).length >= 6, 'cabeçalho do grupo fixo'); assert.ok((tab.match(/sticky top-9 z-20/g) || []).length >= 16, 'subcabeçalho fixo abaixo');
  assert.ok((tab.match(/sticky left-0 z-10/g) || []).length >= 20, 'categoria fixa à esquerda em todas as linhas'); assert.match(tab, /bg-white dark:bg-black/, 'fundo opaco no modo escuro'); assert.match(tab, /dark:bg-slate-800/);
  assert.ok(!/id="rxp-leg"/.test(h), 'sem o bloco da legenda'); for (const t of ['Legenda', 'em equilíbrio</div>', '(Realizado − Projetado) ÷ |Projetado| × 100', 'com 1 casa decimal', 'Caixa Total do Dashboard', 'Mês “parcial” = em andamento', 'saldo da Programação antes da Necessidade de Aporte']) assert.ok(!h.includes(t), 'texto da legenda ainda na tela: ' + t);
  assert.ok(h.indexOf('</table></div></div>') > 0 && h.trim().endsWith('</table></div></div></div>') || h.includes('</table></div></div>'), 'o cartão da tabela termina logo depois da tabela'); assert.match(h, /<span class="sr-only"> acima do projetado \((melhor|pior) para o caixa\)<\/span>/); assert.match(h, /<span class="sr-only"> abaixo do projetado \((melhor|pior) para o caixa\)<\/span>/); assert.match(h, /sem variação calculada/); assert.match(h, /<caption class="sr-only">Fluxo de caixa por mês/, 'a legenda da tabela para leitor de tela (caption) continua');
});
test('CN · tela: valores da tabela (R$ pt-BR sem símbolo), saídas negativas em vermelho, mês parcial, sem par em âmbar, Var. % por célula', async () => {
  const { html } = await abre(), h = html(), tab = h.match(/<table id="rxp-tab"[\s\S]*?<\/table>/)[0], rows = [...tab.matchAll(/<tr[^>]*>[\s\S]*?<\/tr>/g)].map(m => m[0]).filter(r => r.includes('<td'));
  const lin = t => { const r = rows.find(x => x.match(/<td[^>]*>([\s\S]*?)<\/td>/)[1].replace(/<[^>]+>/g, '').includes(t)); assert.ok(r, 'linha ' + t); return r }, fn = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const lEnt = lin('(+) ENTRADAS'); assert.ok(lEnt.includes('>' + fn(ENT_P) + '<'), 'projetado de entradas 900.000,00'); assert.ok(lEnt.includes('>' + fn(EXP.ent['2026-09']) + '<'), 'realizado de setembro'); assert.ok(lEnt.includes('data-sort-value="90000000"'), 'valor de ordenação em centavos');
  assert.match(lEnt, /text-rose-600[^>]*"><span aria-hidden="true">▼<\/span> −5,6%<\/span><span class="sr-only"> abaixo do projetado \(pior para o caixa\)<\/span>/, 'setembro: 850.000 contra 900.000 = −5,6% (▼ vermelho)'); assert.match(lEnt, /text-emerald-600[^>]*"><span aria-hidden="true">▲<\/span> \+3,3%/, 'outubro: 930.000 contra 900.000 = +3,3% (▲ verde)');
  const lSai = lin('(−) SAÍDAS'); assert.ok(lSai.includes('>' + fn(-projSai('2026-09')) + '<'), 'saída projetada negativa'); assert.ok(lSai.includes('>' + fn(-EXP.sai['2026-09']) + '<'), 'saída realizada negativa');
  assert.ok(/font-bold text-rose-600 dark:text-rose-400" data-sort-value="-\d+"/.test(lSai), 'saídas em vermelho, com valor de ordenação negativo');
  /* V78: Var. % das SAÍDAS sobre o valor pago — pagou menos que o previsto = −x% VERDE; pagou mais = +x% VERMELHO (sem faixa de equilíbrio) */
  const pcs = v => Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), cel = (linha, i) => linha.match(/<tr[\s\S]*?<\/tr>/)[0].split('</td>')[i * 3 + 3];
  let nMais = 0, nMenos = 0;
  MS.forEach((m, i) => { const pg = projSai(m), pr = EXP.sai[m], q = Math.round((pr - pg) / pg * 1000) / 10; if (pr == null || !q) return; const c = cel(lSai, i);
    assert.match(c, new RegExp((pr > pg ? 'text-rose-600' : 'text-emerald-600') + '[^>]*"><span aria-hidden="true">' + (q > 0 ? '▲' : '▼') + '</span> ' + (q > 0 ? '\\+' : '−') + pcs(q) + '%'), m + ': saída paga ' + pr + ' contra ' + pg + ' previstos'); if (pr > pg) nMais++; else nMenos++ });
  assert.ok(nMais > 0 && nMenos > 0, 'os dados fictícios têm mês com saída maior E mês com saída menor que a prevista (os dois casos testados): ' + nMais + '/' + nMenos);
  const sp = lin('Consultoria Especial'); assert.match(sp, /text-amber-700 dark:text-amber-300"><span title="Categoria do Dashboard sem par na Programação[^"]*">⚠ Consultoria Especial <span class="text-\[10px\]">\(sem par\)<\/span>/); assert.match(sp, /sem variação calculada/, 'sem projetado: Var. % não é calculada');
  const nd = lin('Nota de Débito'); assert.ok(nd.includes('>' + fn(-12345.67) + '<'), 'projetado da ND em setembro'); assert.match(nd, /text-emerald-600[^>]*"><span aria-hidden="true">▼<\/span> −100,0%/, 'setembro: realizado 0 contra projetado de 12.345,67 de saída = pagou menos: −100,0% VERDE'); assert.match(nd, /sem variação calculada/, 'dezembro: projetado zero não calcula a variação');
  const sd = lin('SALDO ACUMULADO'); assert.ok(sd.includes('>' + fn(EXP.acc['2026-11']) + '<') && sd.includes('>' + fn(EXP.accP['2026-12']) + '<'), 'realizado digitado de nov e projetado de dez'); assert.ok(!sd.includes('>' + fn(r2(EXP.acc['2026-11'] + 1)) + '<'));
  assert.match(sd, /sem realizado<\/span>/, 'dezembro sem saldo digitado: –'); const si = lin('SALDO INICIAL'); assert.ok(si.includes('>' + fn(EXP.ant) + '<'), 'saldo inicial de setembro = fechamento de agosto digitado');
  assert.match(h.match(/<table id="rxp-tab"[\s\S]*?<thead>[\s\S]*?<\/thead>/)[0], /dez\/2026 <span[^>]*title="Mês em andamento: realizado até 08\/12\/2026">parcial<\/span>/);
});
test('CN · tela: avisos em âmbar com as categorias sem par (e como parear), no topo da tela', async () => {
  const { html } = await abre(), h = html(), av = h.match(/id="rxp-avisos">([\s\S]*?)<\/div><\/div>|id="rxp-avisos">([\s\S]*?)<div class="grid/);
  assert.ok(av, 'bloco de avisos'); const t = av[0]; assert.match(t, /bg-amber-500\/10 text-amber-700 dark:text-amber-300/); assert.match(t, /Categorias do Dashboard sem par na Programação/); assert.match(t, /<b>Consultoria Especial<\/b>/); assert.match(t, new RegExp(brl(5000.5).replace(/[$]/g, '\\$')), 'com o valor'); assert.match(t, /MAPA/);
  assert.ok(h.indexOf('id="rxp-avisos"') < h.indexOf('id="rxp-c1"'), 'aviso acima dos gráficos');
});
test('CO · filtro do realizado: o módulo pede ao Dashboard o cliente e as contas da configuração (REAL) e diz isso na linha de fonte, sem legenda no rodapé', async () => {
  let pedido = null; const { dash } = loadDash(), espia = { rxp: async o => { pedido = dup(o); return dash.rxp(o) } }, { fx } = loadFluxo(), t = loadRxp({ fx, dash: espia, hoje: HOJE });
  await t.rxp.show(); assert.deepEqual(pedido, { cliente: 'TECON SALVADOR S/A', contas: ['13010565', '13010584'] });
  const h = t.view.innerHTML, fonte = h.match(/id="rxp-fonte"[^>]*>([\s\S]*?)<\/p>/)[1];
  assert.match(fonte, /entradas de TECON SALVADOR S\/A/); assert.match(fonte, /saídas da aba Saída · Fornecedores \(contas Principal 13010565 e Beop 13010584\)/); assert.match(fonte, /base até 08\/12\/2026/); assert.ok(!/todas as contas/.test(fonte));
  assert.match(h, /id="rxp-fonte"[^>]*title="Saldo realizado = soma do saldo bancário real digitado pelo administrador \(Principal 13010565 e Beop 13010584\) no fim do mês; o saldo inicial de um mês é o fechamento do mês anterior\. Entradas e saídas vêm do Dashboard e não alteram esse saldo\."/);
  assert.match(fonte, /Saldo realizado: saldo bancário digitado \(Principal 13010565 e Beop 13010584\)/);
  const fonteSrc = ler('js/modulos/realizado_projetado.js'); assert.match(fonteSrc, /const REAL = \{ cliente: 'TECON SALVADOR S\/A', contas: \[\{ c: '13010565', n: 'Principal' \}, \{ c: '13010584', n: 'Beop' \}\] \}/, 'a configuração está num lugar só, no topo do módulo');
  const so1 = fonteSrc.match(/TECON SALVADOR S\/A/g).length; assert.ok(so1 <= 3, 'o nome do cliente não se espalha pelo código (só a configuração e os comentários)');
});
test('CO · avisos do filtro em âmbar: sem entradas do cliente, conta sem lançamentos e base sem a coluna CLASSIFICACAO; com tudo certo nenhum desses avisos aparece', async () => {
  const ok = await abre(); assert.ok(!/Não encontrei <b>entradas de|Nenhum lançamento da conta|não tem a coluna <b>CLASSIFICACAO/.test(ok.html()), 'dados completos: sem aviso do filtro');
  const semCli = await abre({ d: { dados: DADOS({ r: DADOS().r.filter(r => !ehEnt(r)) }) } }).then(t => t.html());
  assert.match(semCli, /Não encontrei <b>entradas de TECON SALVADOR S\/A<\/b> na base do Dashboard/); assert.match(semCli, /REAL<\/code> no topo de <code>js\/modulos\/realizado_projetado\.js/); assert.match(semCli, /id="rxp-tab"/, 'a tela continua');
  const semConta = await abre({ d: { dados: DADOS({ r: DADOS().r.filter(r => r[9] != BEOP) }) } }).then(t => t.html());
  assert.match(semConta, /Nenhum lançamento da conta <b>Beop 13010584<\/b> na base do Dashboard/); assert.ok(!/Nenhum lançamento da conta <b>[^<]*Principal/.test(semConta), 'só a conta que falta');
  const semCl = await abre({ d: { dados: DADOS({ r: DADOS().r.map(r => { const n = r.slice(); n[12] = ''; return n }) }) } }).then(t => t.html());
  assert.match(semCl, /não tem a coluna <b>CLASSIFICACAO<\/b>: as saídas de fornecedores seguem a regra anterior por categoria e natureza/);
  const vazio = await abre({ d: { dados: DADOS({ r: [] }) } }).then(t => t.html()); assert.ok(!/Não encontrei <b>entradas de/.test(vazio), 'base vazia: o aviso de base não publicada basta');
});
test('CS · V78 · tela: gráficos Chart.js — saldo acumulado em COLUNAS (realizado cheio, projetado translúcido com borda) e "Saídas Mensal" só com saídas e o valor acima de cada coluna', async () => {
  const { charts } = await abre(); assert.equal(charts.length, 2); const [c1, c2] = charts;
  assert.equal(c1.el.id, 'rxp-c1'); assert.equal(c1.cfg.type, 'bar', 'V78: o saldo acumulado passou de linha para coluna'); const [re, pr] = c1.cfg.data.datasets; assert.equal(re.label, 'Realizado'); assert.equal(pr.label, 'Projetado');
  for (const d of [re, pr]) { assert.equal(d.borderDash, undefined, 'sem resto do gráfico de linha'); assert.equal(d.tension, undefined); assert.equal(d.pointRadius, undefined); assert.equal(d.pointStyle, undefined) }
  assert.equal(re.borderColor, '#4338ca'); assert.equal(re.backgroundColor({ dataIndex: 2 }), '#4338ca', 'meses fechados: coluna cheia'); assert.equal(re.backgroundColor({ dataIndex: 3 }), '#4338ca88', 'dezembro (mês em andamento): coluna mais clara');
  assert.equal(pr.borderColor, '#64748b'); assert.equal(pr.backgroundColor, '#64748b55', 'projetado: translúcido com borda');
  assert.deepEqual(arr(c1.cfg.data.labels), ['set/2026', 'out/2026', 'nov/2026', 'dez/2026'], 'V77: um ponto por mês, sem o ponto "Início"'); assert.deepEqual(arr(re.data), [EXP.acc['2026-09'], EXP.acc['2026-10'], EXP.acc['2026-11'], null], 'saldo FINAL acumulado de cada mês (saldo bancário digitado); dezembro sem saldo digitado = sem coluna'); assert.deepEqual(arr(pr.data), MS.map(m => EXP.accP[m]), 'projetado = saldo acumulado da Programação em cada fim de mês');
  assert.equal(c1.cfg.options.plugins.rxpHoje, undefined, 'V76: sem a linha "Hoje"'); assert.ok(!(c1.cfg.plugins || []).some(p => p.id == 'rxpHoje')); assert.notEqual(c1.cfg.options.plugins.datalabels.display, false, 'V80: o saldo agora leva o valor sobre as colunas (ver o teste CU · V80)'); assert.equal(c1.cfg.options.plugins.legend.position, 'bottom');
  assert.match(c1.cfg.options.plugins.tooltip.callbacks.label({ dataset: re, datasetIndex: 0, dataIndex: 3, parsed: { y: 1234.5 } }), /Realizado: .*1\.234,50 \(realizado até 08\/12, mês em andamento\)/, 'o aviso do mês em andamento continua no tooltip');
  assert.equal(c2.el.id, 'rxp-c2'); assert.equal(c2.cfg.type, 'bar'); assert.deepEqual(arr(c2.cfg.data.datasets.map(d => d.label)), ['Saídas · Projetado', 'Saídas · Realizado'], 'V78: SÓ saídas');
  assert.deepEqual(arr(c2.cfg.data.datasets[0].data), MS.map(m => projSai(m)), 'saídas projetadas (valor positivo)'); assert.deepEqual(arr(c2.cfg.data.datasets[1].data), MS.map(m => EXP.sai[m]));
  assert.equal(c2.cfg.data.datasets[0].backgroundColor, '#e11d4855'); assert.equal(c2.cfg.data.datasets[1].backgroundColor, '#e11d48');
  const dl = c2.cfg.options.plugins.datalabels; assert.equal(dl.anchor, 'end'); assert.equal(dl.align, 'end', 'o valor fica na camada externa, acima da coluna'); assert.equal(dl.clip, false); assert.equal(dl.color, '#1e293b', 'texto em tinta de texto, não na cor da série');
  assert.equal(dl.formatter(5277267.4), '5.277.267', 'reais inteiros, sem R$ nem centavos, com ponto de milhar'); assert.equal(dl.formatter(999.5), '1.000'); assert.equal(dl.formatter(0), '0'); assert.equal(dl.formatter(null), '');
  assert.equal(dl.display({ dataset: { data: [10, null] }, dataIndex: 0 }), 'auto', 'em tela estreita o rótulo que sobrepõe outro some (auto) em vez de ficar por cima'); assert.equal(dl.display({ dataset: { data: [10, null] }, dataIndex: 1 }), false, 'mês sem realizado: sem rótulo'); assert.ok(c2.cfg.options.layout.padding.top >= 20, 'folga em cima para o rótulo não ser cortado');
  assert.deepEqual(arr(c2.cfg.options.plugins.legend && [c2.cfg.options.plugins.legend.position]), ['bottom']); assert.ok(!c2.cfg.data.datasets.some(d => /Entradas/.test(d.label)));
});
test('CR · V77/V78: com o período a partir de outubro, o gráfico de saldo começa no saldo FINAL acumulado de outubro (sem ponto "Início"); o fechamento de setembro só alimenta o saldo inicial', async () => {
  const t = await abre({ admin: true }); t.rxp.per('de', '2026-10'); await new Promise(r => setTimeout(r, 30));
  const c1 = t.charts[t.charts.length - 2].cfg, [re, pr] = c1.data.datasets;
  assert.deepEqual(arr(c1.data.labels), ['out/2026', 'nov/2026', 'dez/2026']); assert.deepEqual(arr(re.data), [EXP.acc['2026-10'], EXP.acc['2026-11'], null]); assert.deepEqual(arr(pr.data), ['2026-10', '2026-11', '2026-12'].map(m => EXP.accP[m]));
  const M = t.rxp._modelo(); assert.equal(M.lin.ini.R[0], EXP.acc['2026-09'], 'o saldo inicial de outubro continua sendo o fechamento de setembro'); assert.equal(re.backgroundColor({ dataIndex: 2 }), '#4338ca88', 'dezembro: a coluna em andamento acompanha o novo índice'); assert.equal(re.backgroundColor({ dataIndex: 1 }), '#4338ca');
  const c2 = t.charts[t.charts.length - 1].cfg; assert.deepEqual(arr(c2.data.labels), ['out/2026', 'nov/2026', 'dez/2026'], 'o gráfico de saídas também segue o De/Até');
  assert.ok(!/'Início'/.test(ler('js/modulos/realizado_projetado.js').replace(/\/\*[\s\S]*?\*\//g, '')), 'sem o rótulo Início no código do gráfico');
});
test('CQ · V76: gráficos de linha e de coluna sem linhas de fundo — nenhuma grade e nenhuma linha de borda dos eixos (os rótulos continuam)', async () => {
  for (const escuro of [false, true]) {
    const { fx } = loadFluxo(), { dash } = loadDash(), t = loadRxp({ fx, dash, hoje: HOJE }); if (escuro) t.ctx.document.documentElement.classList.contains = c => c == 'dark'; await t.rxp.show();
    assert.equal(t.charts.length, 2); for (const c of t.charts) { const sc = c.cfg.options.scales; for (const eixo of ['x', 'y']) { assert.equal(sc[eixo].grid.display, false, c.el.id + ' eixo ' + eixo + ': sem grade'); assert.equal(sc[eixo].border.display, false, c.el.id + ' eixo ' + eixo + ': sem linha de borda'); assert.notEqual(sc[eixo].display, false, 'o eixo continua com os rótulos') } assert.equal(typeof sc.y.ticks.callback, 'function', 'valores do eixo Y continuam abreviados') }
  }
});
test('CQ · V76: no Excel os dois gráficos nativos saem sem grade (opção semGrade) e o gerador padrão continua com grade nos demais relatórios', () => {
  const src = ler('js/modulos/realizado_projetado.js'), xp = ler('js/core/xlsx_pro.js'); assert.equal((src.match(/semGrade: true/g) || []).length, 2, 'os dois gráficos do Excel'); assert.match(xp, /grid: !horiz && !spec\.semGrade/, 'sem a opção, a grade continua como antes'); assert.match(ler('index.html'), /js\/core\/xlsx_pro\.js\?v=20261209-cw"/, 'xlsx_pro.js mudou na V76: carimbo novo para o navegador não usar a cópia antiga');
  for (const f of ['dashboard.js', 'reidi.js', 'faturas.js', 'fundo_reserva.js', 'contas_receber.js', 'fluxo_caixa.js']) assert.ok(!/semGrade/.test(ler('js/modulos/' + f)), f + ' não muda');
});
test('CS · V78 · Excel e PDF seguem a tela: Var. % das saídas invertida e colorida pelo ser bom/ruim, 2 gráficos nativos novos, legendas reescritas; nada de faixa de equilíbrio no código', () => {
  const src = ler('js/modulos/realizado_projetado.js'), cod = src.replace(/\/\*[\s\S]*?\*\//g, ''), rel = ler('js/core/xlsx_rel.js'), idx = ler('index.html');
  assert.ok(!/\bLIM\b/.test(cod) && !/equilíbrio/i.test(cod), 'sem faixa de equilíbrio (nem variável, nem texto) no código do módulo'); assert.ok(!/'eq'[^;]*LIM|a <= LIM/.test(cod));
  assert.match(cod, /OPEN = true,/, 'V78: categorias de saída abertas por padrão');
  /* Excel: a coluna Var. % usa o formato certo por linha (saídas: + vermelho / − verde; demais: + verde / − vermelho) e o número já vem na regra das saídas */
  assert.match(cod, /nf: 'pctV', nfr: x => x\.s \? 'pctS' : 'pctV'/); assert.match(cod, /k: 'sai', s: 1 \}\]/, 'linha (−) SAÍDAS marcada como saída'); assert.match(cod, /k: 'cat', s: 1 \}/, 'categorias marcadas como saída'); assert.match(cod, /return vx\(a, b, !!x\.s\)/);
  assert.ok(!/k: 'sai' \}, \{ t: 'SALDO INICIAL'|\{ t: 'SALDO DO PERÍODO', L: m\.lin\.sal, k: 'sai', s/.test(cod), 'SALDO DO PERÍODO não é saída');
  assert.match(rel, /pctV: '\[Color10\]\+0\.0%;\[Red\]-0\.0%;0\.0%'/, 'positivo verde, negativo vermelho'); assert.match(rel, /pctS: '\[Red\]\+0\.0%;\[Color10\]-0\.0%;0\.0%'/, 'positivo vermelho, negativo verde (saídas)'); assert.match(rel, /const nn = \(c\.nfr && c\.nfr\(row, i\)\) \|\| c\.nf, nf = nn \? NF\[nn\] : null/);
  assert.match(idx, /js\/core\/xlsx_rel\.js\?v=20261209-cy"/, 'xlsx_rel.js mudou na V78: carimbo novo para o navegador não usar a cópia antiga');
  assert.match(cod, /Var\. % = quanto o realizado ficou acima \(\+\) ou abaixo \(−\) do projetado\./); assert.match(cod, /pagou menos que o previsto = verde \(−\), pagou mais = vermelho \(\+\)/); assert.ok(!/até ±0,5%/.test(cod));
  /* Excel: gráfico de saldo em colunas; "Saídas Mensal" só com as duas séries de saída e rótulo de valor; tabela "Dados dos gráficos" só com o que os gráficos usam */
  assert.match(cod, /R0\.chart\(\{ kind: 'col', title: 'Saldo de Caixa Acumulado \(fim de cada mês\)'/); assert.ok(!/kind: 'line'/.test(cod), 'não sobrou gráfico de linha');
  assert.match(cod, /R0\.chart\(\{ kind: 'col', title: 'Saídas Mensal'[\s\S]*?series: \[Object\.assign\(sr\('Saídas · Projetado', 5, 'EBA7A7'\), \{ labels: true, lsz: LSX \}\), Object\.assign\(sr\('Saídas · Realizado', 6, c\.red\), \{ labels: true, lsz: LSX \}\)\] \}\)/); assert.ok(!/Entradas vs Saídas|'Entradas · (Projetado|Realizado)'/.test(cod));
  assert.match(cod, /linhas = \[\['Mês', 'Saldo · Realizado', 'Saldo · Projetado', 'Saídas · Projetado', 'Saídas · Realizado'\]\]/); assert.match(cod, /\[x\.lb, G\.saldoR\[i\], G\.saldoP\[i\], G\.saiP\[i\], G\.saiR\[i\]\]/);
  /* PDF: a cor do Var. % vem do tom bom/ruim (não do sinal) e a nota do rodapé tem a regra nova */
  assert.match(cod, /t == 'bom' \? \[4, 120, 87\] : t == 'ruim' \? \[190, 18, 60\] : \[100, 116, 139\]/); assert.match(cod, /add\('\(-\) SAÍDAS', m\.lin\.sai, 1, 1\)/); assert.match(cod, /add\('   ' \+ \(l\.semPar \? '\(sem par\) ' : ''\) \+ l\.k, l, 0, 1\)/);
  assert.match(cod, /Saídas \(aparecem negativas\): \(\|Realizado\| - \|Projetado\|\) \/ \|Projetado\|, pagou menos que o previsto = verde \(-\), pagou mais = vermelho \(\+\)\. 0,0% só quando os valores são iguais/);
});
test('CN · tela: modo escuro troca as cores dos gráficos (índigo claro sobre fundo escuro)', async () => {
  const { fx } = loadFluxo(), { dash } = loadDash(), t = loadRxp({ fx, dash, hoje: HOJE }); t.ctx.document.documentElement.classList.contains = c => c == 'dark'; await t.rxp.show();
  assert.equal(t.charts[0].cfg.data.datasets[0].borderColor, '#818cf8'); assert.equal(t.charts[0].cfg.data.datasets[1].borderColor, '#94a3b8');
});
test('CN · tela: período = o padrão do relatório (aqui o definido pelo administrador: set–dez); seletor muda só o recalculo; "↺ Padrão" volta; a escolha é guardada só na tela', async () => {
  const t = await abre(), { rxp, store } = t; assert.equal(JSON.parse(store['csd_rxp_v1']).de, '2026-09');
  { rxp.per('de', '2026-10'); await new Promise(r => setTimeout(r, 5)); assert.match(t.html(), /Fluxo de Caixa · out\/2026 a dez\/2026/); assert.match(t.html(), /id="rxp-padrao"/, '↺ Padrão aparece'); assert.match(t.html(), /<label class="flt flt-on">/);
    assert.equal(rxp._modelo().ms.length, 3); rxp.per('ate', '2026-10'); await new Promise(r => setTimeout(r, 5)); assert.deepEqual(arr(rxp._modelo().ms), ['2026-10']); assert.match(t.html(), /Fluxo de Caixa · out\/2026</);
    rxp.padrao(); await new Promise(r => setTimeout(r, 5)); assert.deepEqual(arr(rxp._modelo().ms), MS); assert.ok(!/id="rxp-padrao"/.test(t.html())) }
  assert.equal(JSON.parse(store['csd_rxp_v1']).de, '2026-09'); assert.equal(t.fx.rxp.length >= 2, true);
});
test('CN · tela: um período DEFINIDO pelo administrador, novo, vale uma vez; depois a pessoa muda à vontade (V81: vem do registro dos saldos, não mais da Programação)', async () => {
  const perDef = { de: '2026-10', ate: '2026-11', em: 'outra' }, t = await abre({ perDef, ls: { csd_rxp_v1: JSON.stringify({ v: 2, de: '2026-09', ate: '2026-12', pub: 'antiga' }) } });
  assert.deepEqual(arr(t.rxp._modelo().ms), ['2026-10', '2026-11']); assert.equal(JSON.parse(t.store['csd_rxp_v1']).pub, '2026-10|2026-11|outra');
  const t2 = await abre({ perDef, ls: { csd_rxp_v1: JSON.stringify({ v: 2, de: '2026-09', ate: '2026-12', pub: '2026-10|2026-11|outra' }) } }); assert.deepEqual(arr(t2.rxp._modelo().ms), MS, 'já adotada: a escolha da pessoa vale');
});

/* ---------- 7) acesso ---------- */
test('CN · acesso: sem rxp.ver → "Acesso negado", nada é lido nem desenhado', async () => {
  let lidos = 0; const fx = { rxp: async () => { lidos++; return {} } }, dash = { rxp: async () => { lidos++; return {} } }, t = loadRxp({ fx, dash, perms: ['dash.ver', 'fluxo.ver'] });
  const r = t.rxp.show(); assert.equal(r, undefined); assert.deepEqual(arr(t.neg), ['rxp']); assert.equal(lidos, 0); assert.equal(t.view.innerHTML, '');
});
test('CN · acesso: com rxp.ver mas sem dash.ver/fluxo.ver → aviso dizendo o que falta, sem consultar nenhuma base', async () => {
  let lidos = 0; const fx = { rxp: async () => { lidos++; return {} } }, dash = { rxp: async () => { lidos++; return {} } };
  for (const [perms, falta] of [[['rxp.ver', 'fluxo.ver'], /Dashboard Financeiro/], [['rxp.ver', 'dash.ver'], /Programação Financeira Quadrimestral/], [['rxp.ver'], /Dashboard Financeiro.*Programação Financeira Quadrimestral/]]) {
    const t = loadRxp({ fx, dash, perms }); await t.rxp.show(); assert.match(t.view.innerHTML, falta); assert.match(t.view.innerHTML, /Peça ao administrador/); assert.ok(!/id="rxp-tab"/.test(t.view.innerHTML)); assert.match(t.view.innerHTML, /id="rxp-pdf"[^>]*disabled/);
  }
  assert.equal(lidos, 0);
});
test('CN · acesso: erro de leitura de uma das bases (RLS no banco) vira mensagem em português, sem números', async () => {
  const t = await abre({ f: { lerErro: true } }); assert.match(t.html(), /Não consegui ler a Programação Financeira Quadrimestral: sem permissão/); assert.ok(!/id="rxp-tab"/.test(t.html()));
  const v = await abre({ f: { pub: null } }); assert.match(v.html(), /ainda não tem base publicada/);
  const forn = loadDash(); forn.ctx.PERM.tem = k => k == 'dash.fornecedores'; const { fx } = loadFluxo(), t3 = loadRxp({ fx, dash: forn.dash }); await t3.rxp.show(); assert.match(t3.view.innerHTML, /só da aba Saída · Fornecedores/);
});

/* ---------- 8) ordenação: tabelas_ordenacao.js trata o cabeçalho de dois níveis e só mexe nas categorias ---------- */
test('CN · ordenação: cada coluna de Projetado/Realizado/Var. % ganha .report-sort; saldos e (−) SAÍDAS ficam fixos e só as categorias mudam de lugar', async () => {
  const { html } = await abre(), tab = html().match(/<table id="rxp-tab"[\s\S]*?<\/table>/)[0];
  const els = {}; const ORD = (() => { const c = { window: {}, document: { readyState: 'loading', addEventListener() { } } }; vm.createContext(c); vm.runInContext(ler('js/core/tabelas_ordenacao.js'), c); return c.window.ORDT })();
  assert.ok(ORD && ORD.number, 'ordenador carregado'); assert.equal(ORD.number('12345'), 12345); assert.equal(ORD.number('-12345'), -12345, 'valor de ordenação em centavos, com sinal'); assert.equal(ORD.number('1230'), 1230);
  const subhead = tab.match(/<tr>(<th scope="col"[\s\S]*?)<\/tr><\/thead>/)[1], ths = [...subhead.matchAll(/<th scope="col"[^>]*>([\s\S]*?)<\/th>/g)].map(m => m[1]);
  assert.equal(ths.length, 16, 'Categoria + 5 grupos × 3'); assert.ok(ths.every(x => !/colspan/.test(x))); assert.ok(ths.slice(1).every(x => /valor|reais/.test(N(x.replace(/<[^>]+>/g, ' ')))), 'o texto oculto faz o ordenador tratar a coluna como valor');
  const src = ler('js/core/tabelas_ordenacao.js'); assert.match(src, /saldo \(\?:inicial\|final\|do periodo\|acumulado\)/); assert.ok(src.includes('\\(\\+\\) entradas|\\(−\\) saidas'), 'linhas fixas: (+) entradas e (−) saídas com o sinal de menos usado na tabela');
  assert.ok(tab.includes('(−) SAÍDAS')); assert.ok(!/<th[^>]*rowspan/.test(tab), 'sem rowspan: o índice das colunas do ordenador bate com o corpo');
});

/* ---------- 9) V75 (pedido CP): saldo bancário real digitado pelo administrador ---------- */
const brn = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), idc = (m, c) => 'rxp-sd-' + m + '-' + c;
const digita = (t, m, c, v) => { const e = t.campo(idc(m, c)); assert.ok(e, 'campo ' + m + ' ' + c); e.value = v; t.rxp.sdIn(m) };
test('CP · só UMA conta digitada no mês: o saldo do mês fica sem valor (–), o inicial do mês seguinte também, e o aviso diz qual conta falta', async () => {
  const s = dup(SALDOS); delete s['2026-10'][BEOP]; const { M } = await modelo({ saldos: s });
  assert.equal(M.lin.acc.R[1], null); assert.equal(M.lin.ini.R[2], null); assert.equal(M.lin.acc.R[0], EXP.acc['2026-09'], 'os outros meses seguem');
  assert.deepEqual(dup(M.saldos.falta.map(x => [x.m, x.falta, x.algum])), [['2026-10', [BEOP], true]]); assert.equal(M.saldos.dig['2026-10'][PRINC], 1900000); assert.equal(M.saldos.dig['2026-10'][BEOP], null); assert.equal(M.saldos.dig['2026-10'].tot, null);
  const t = await abre({ saldos: s }); assert.match(t.html(), /Falta o <b>saldo bancário real<\/b> de out\/2026 \(falta Beop 13010584\)/);
  const sem = dup(SALDOS); sem['2026-08'] = { [PRINC]: 5 }; const x = await modelo({ saldos: sem }); assert.equal(x.M.lin.ini.R[0], null, 'sem o mês anterior completo não há saldo inicial'); assert.equal(x.M.saldos.antPrecisa, true);
  assert.match((await abre({ saldos: sem })).html(), /Falta o saldo bancário de <b>ago\/2026<\/b> \(mês anterior ao período\) — falta Beop 13010584: é o saldo inicial de set\/2026/);
});
test('CP · valores digitados inválidos no banco são ignorados (texto, mês fora do formato, conta desconhecida, infinito)', async () => {
  const sujo = { '2026-09': { [PRINC]: 1000, [BEOP]: '2000' }, 'set/2026': { [PRINC]: 1, [BEOP]: 1 }, '2026-10': { [PRINC]: 10, [BEOP]: 20, '999': 5 }, '2026-13': { [PRINC]: 1, [BEOP]: 1 }, '2026-11': 'x' };
  const t = await abre({ saldos: sujo, admin: true }), S = t.rxp._saldos().s;
  assert.deepEqual(dup(S), { '2026-09': { [PRINC]: 1000 }, '2026-10': { [PRINC]: 10, [BEOP]: 20 } }); assert.equal(t.rxp._modelo().lin.acc.R[1], 30); assert.equal(t.rxp._modelo().lin.acc.R[0], null);
});
test('CP · nenhum saldo digitado: realizado do saldo fica “–” em tudo (tabela, gráfico), o aviso explica e o resto do relatório segue', async () => {
  const { M } = await modelo({ saldos: null });
  assert.ok(M.lin.acc.R.every(v => v == null) && M.lin.ini.R.every(v => v == null)); assert.equal(M.lin.acc.T.R, null); assert.equal(M.lin.ini.T.R, null); assert.equal(M.G.saldoR.every(v => v == null), true); assert.equal(M.saldos.algum, false);
  MS.forEach((m, i) => { assert.equal(M.lin.ent.R[i], EXP.ent[m]); assert.equal(M.lin.sai.R[i], -EXP.sai[m]) });
  const nad = await abre({ saldos: null }), adm = await abre({ saldos: null, admin: true });
  assert.match(nad.html(), /Ainda não há <b>saldo bancário real<\/b> digitado para este período: o saldo realizado fica “–”\. Peça ao administrador/); assert.match(adm.html(), /Digite no quadro “Saldo bancário real” logo abaixo dos avisos/);
  assert.match(nad.html(), /id="rxp-tab"/);
  assert.ok(!/Falta o <b>saldo bancário real/.test(nad.html()), 'um aviso só, não um por mês');
});
test('CP · quadro "Saldo bancário real": só o administrador vê; mês anterior ao período + um por mês; um campo por conta; total; salvar e descartar', async () => {
  const nao = await abre(); assert.ok(!/id="rxp-sd"/.test(nao.html()) && !/data-sd=/.test(nao.html()) && !/Salvar saldos/.test(nao.html()), 'quem não é administrador não vê o quadro');
  const t = await abre({ admin: true }), h = t.html(), q = h.match(/<details class="card" id="rxp-sd"[\s\S]*?<\/details>/)[0];
  assert.ok(h.indexOf('id="rxp-fonte"') < h.indexOf('id="rxp-sd"') && h.indexOf('id="rxp-sd"') < h.indexOf('id="rxp-c1"'), 'o quadro dos saldos fica abaixo do aviso/fonte e acima dos gráficos');
  assert.match(q, /Saldo bancário real \(fechamento do mês\)/); assert.match(q, /só o administrador vê e digita · 3 de 4 meses digitados/); assert.doesNotMatch(q, /<details[^>]* open/, 'já há saldos digitados: começa recolhido');
  assert.match(q, /Principal <span[^>]*>13010565<\/span>/); assert.match(q, /Beop <span[^>]*>13010584<\/span>/);
  const campos = t.campos(); assert.equal(campos.length, 10, '5 linhas (ago + set a dez) × 2 contas'); assert.deepEqual(campos.slice(0, 2).map(c => [c.dataset.m, c.dataset.c]), [['2026-08', PRINC], ['2026-08', BEOP]]); assert.deepEqual(campos.slice(-2).map(c => [c.dataset.m, c.dataset.c]), [['2026-12', PRINC], ['2026-12', BEOP]]);
  assert.equal(t.campo(idc('2026-08', PRINC)).value, brn(1500000.4), 'valor salvo mostrado em pt-BR'); assert.equal(t.campo(idc('2026-12', PRINC)).value, '', 'dezembro vazio');
  assert.match(q, /mês anterior ao período · saldo inicial de set\/2026/); assert.match(q, /parcial/); assert.match(q, /id="rxp-sdt-2026-08">1\.900\.000,60</); assert.match(q, /id="rxp-sdt-2026-12">–</);
  assert.match(q, /<table class="[^"]*" data-no-report-sort>/, 'a tabela de digitação não ganha os botões de ordenar (⇅)');
  assert.match(q, /id="rxp-sd-salvar"[^>]*onclick="rxp\.sdSalva\(\)"/); assert.match(q, /id="rxp-sd-desc"[^>]*onclick="rxp\.sdDesc\(\)"/); assert.match(q, /inputmode="decimal"/); assert.match(q, /aria-label="Saldo bancário da conta Principal 13010565 no fim de ago\/2026"/); assert.match(q, /role="status" aria-live="polite"/);
  const vazio = await abre({ admin: true, saldos: null }); assert.match(vazio.html(), /<details class="card" id="rxp-sd" open /, 'sem nada digitado: começa aberto'); assert.match(vazio.html(), /0 de 4 meses digitados/);
  const curto = await abre({ admin: true }); curto.rxp.per('de', '2026-11'); curto.rxp.per('ate', '2026-11'); await new Promise(r => setTimeout(r, 5));
  assert.deepEqual(curto.campos().map(c => c.dataset.m).filter((x, i, a) => a.indexOf(x) == i), ['2026-10', '2026-11'], 'trocou o período: o mês anterior acompanha (out)'); assert.match(curto.html(), /1 de 1 mês digitado/);
});
test('CP · quadro: o ano vira (período de jan: o mês anterior é dez do ano anterior)', async () => {
  const s = { '2025-12': { [PRINC]: 10, [BEOP]: 20 }, '2026-01': { [PRINC]: 100, [BEOP]: 200 } }, pub = PUB(); pub.par.per = { de: '2026-01', ate: '2026-01', em: 'x' }; pub.par.sal = { '2026-01': dup(SAL0) }; pub.P = pub.P.map(l => { const n = l.slice(); n[3] = n[3].replace('2026-09', '2026-01'); return n });
  const { fx } = loadFluxo({ pub }), { dash } = loadDash({ dados: DADOS({ r: DADOS().r.map(r => { const n = r.slice(); n[1] = n[1].replace('2026-09', '2026-01'); return n }) }) }), { rxp } = loadRxp({ fx, dash }), P = await fx.rxp(), D = await dash.rxp(FILTRO);
  const M = rxp.calc(P, D, { hoje: HOJE, saldos: s }); assert.equal(M.saldos.ant, '2025-12'); assert.equal(M.lin.ini.R[0], 30); assert.equal(M.lin.acc.R[0], 300);
});
test('CP · digitar atualiza o total do mês na hora, mantém o rascunho quando a tela é redesenhada e “Descartar” volta ao salvo', async () => {
  const t = await abre({ admin: true });
  digita(t, '2026-12', PRINC, '100.000,10'); assert.equal(t.els['rxp-sdt-2026-12'].textContent, '–', 'só uma conta: sem total'); digita(t, '2026-12', BEOP, '50.000,05'); assert.equal(t.els['rxp-sdt-2026-12'].textContent, brn(150000.15), 'duas contas: soma na hora');
  digita(t, '2026-12', BEOP, 'abc'); assert.equal(t.els['rxp-sdt-2026-12'].textContent, '–', 'valor ilegível: sem total'); digita(t, '2026-12', BEOP, '50.000,05');
  t.rxp.per('de', '2026-10'); await new Promise(r => setTimeout(r, 5)); t.rxp.padrao(); await new Promise(r => setTimeout(r, 5));
  assert.equal(t.campo(idc('2026-12', PRINC)).value, '100.000,10', 'o rascunho sobrevive ao redesenho (troca de período)'); assert.equal(t.B.gravadas.length, 0, 'nada foi gravado');
  t.rxp.sdDesc(); assert.equal(t.campo(idc('2026-12', PRINC)).value, '', 'descartar volta ao que está salvo'); assert.equal(t.B.gravadas.length, 0);
});
test('CP · salvar: relê o banco, troca só o que o administrador MUDOU (preserva meses de fora do período e digitação de outro administrador), grava na chave rxp_saldos e recalcula', async () => {
  const t = await abre({ admin: true }); t.B.dados.s['2027-03'] = { [PRINC]: 7, [BEOP]: 8 }; t.B.dados.s['2026-09'][PRINC] = 999;   /* outro administrador digitou, no meio-tempo, março/2027 (fora do período) e mudou o Principal de setembro */
  digita(t, '2026-12', PRINC, '100.000,10'); digita(t, '2026-12', BEOP, '50.000,05'); digita(t, '2026-10', PRINC, '1.950.000,00');
  await t.rxp.sdSalva();
  assert.equal(t.B.gravadas.length, 1); const g = t.B.gravadas[0]; assert.equal(g.k, 'rxp_saldos'); assert.equal(g.a, 'Saldos bancários (digitado)'); assert.equal(g.d.v, 1);
  assert.deepEqual(dup(g.d.s['2026-12']), { [PRINC]: 100000.1, [BEOP]: 50000.05 }); assert.equal(g.d.s['2026-10'][PRINC], 1950000); assert.equal(g.d.s['2026-10'][BEOP], 480000.5, 'a outra conta de outubro ficou');
  assert.deepEqual(dup(g.d.s['2027-03']), { [PRINC]: 7, [BEOP]: 8 }, 'mês de fora do período preservado'); assert.equal(g.d.s['2026-09'][PRINC], 999, 'o que o administrador não tocou ficou como o outro administrador deixou'); assert.deepEqual(dup(g.d.s['2026-08']), dup(SALDOS['2026-08']));
  const m = t.rxp._modelo(); assert.equal(m.lin.acc.R[3], 150000.15, 'dezembro agora tem saldo'); assert.equal(m.lin.acc.R[1], r2(1950000 + 480000.5)); assert.equal(t.rxp._saldos().s['2026-12'][PRINC], 100000.1);
  assert.match(t.html(), /✔ Saldos salvos \(3 valores alterados\)\./); assert.match(t.html(), /4 de 4 meses digitados/); assert.equal(t.campo(idc('2026-12', PRINC)).value, brn(100000.1), 'o campo mostra o valor salvo, formatado');
  assert.ok(g.d.s['2026-12'][PRINC] === 100000.1 && typeof g.d.s['2026-12'][BEOP] == 'number', 'gravado como número (R$, 2 casas)');
});
test('CP · salvar: campo apagado remove o saldo; mês sem nenhuma conta sai do registro; sem mudança nada é gravado', async () => {
  const t = await abre({ admin: true }); digita(t, '2026-10', BEOP, ''); digita(t, '2026-11', PRINC, ''); digita(t, '2026-11', BEOP, ''); await t.rxp.sdSalva();
  const g = t.B.gravadas[0]; assert.deepEqual(dup(g.d.s['2026-10']), { [PRINC]: 1900000 }); assert.ok(!('2026-11' in g.d.s), 'mês sem conta digitada deixa o registro'); assert.equal(t.rxp._modelo().lin.acc.R[1], null); assert.equal(t.rxp._modelo().lin.acc.R[2], null);
  const u = await abre({ admin: true }); await u.rxp.sdSalva(); assert.equal(u.B.gravadas.length, 0, 'sem alteração não grava'); assert.match(u.html(), /Nenhuma alteração para salvar\./);
  const v = await abre({ admin: true }); digita(v, '2026-09', PRINC, brn(1700000.1)); await v.rxp.sdSalva(); assert.equal(v.B.gravadas.length, 0, 'digitar o mesmo valor não é alteração');
});
test('CP · salvar: aceita 1.234,56 · 1234,56 · 1234.56 · negativo; valor ilegível não grava e diz onde; erro do banco (script não rodado) e outros erros viram mensagem', async () => {
  const t = await abre({ admin: true }); digita(t, '2026-12', PRINC, '-1.234,56'); digita(t, '2026-12', BEOP, '1234.5'); await t.rxp.sdSalva(); assert.deepEqual(dup(t.B.gravadas[0].d.s['2026-12']), { [PRINC]: -1234.56, [BEOP]: 1234.5 });
  const r = await abre({ admin: true }); digita(r, '2026-11', PRINC, '12x34'); digita(r, '2026-12', BEOP, 'R$ ?'); await r.rxp.sdSalva();
  assert.equal(r.B.gravadas.length, 0); assert.match(r.html(), /Valor inválido em: nov\/2026 · 13010565/); assert.equal(r.campo(idc('2026-11', PRINC)).value, '12x34', 'o texto digitado continua no campo');
  const e1 = await abre({ admin: true, gravarErro: 'new row violates row-level security policy for table "bases"' }); digita(e1, '2026-12', PRINC, '1'); digita(e1, '2026-12', BEOP, '2'); await e1.rxp.sdSalva();
  assert.match(e1.html(), /O banco ainda não aceita gravar os saldos: rode o arquivo supabase\/rxp-saldos\.sql no Supabase/); assert.equal(e1.rxp._saldos().s['2026-12'], undefined, 'o que não gravou não vira saldo'); assert.equal(e1.campo(idc('2026-12', PRINC)).value, '1', 'e o rascunho fica para tentar de novo');
  const e2 = await abre({ admin: true, gravarErro: 'falha de rede' }); digita(e2, '2026-12', PRINC, '1'); digita(e2, '2026-12', BEOP, '2'); await e2.rxp.sdSalva(); assert.match(e2.html(), /Não consegui salvar: falha de rede/);
  const e3 = await abre({ admin: true }); digita(e3, '2026-12', PRINC, '1'); digita(e3, '2026-12', BEOP, '2'); await e3.rxp.sdSalva(); assert.match(e3.html(), /✔ Saldos salvos \(2 valores alterados\)/); e3.rxp.sdIn('2026-12'); assert.ok(!/Saldos salvos/.test(e3.els['rxp-sd-msg'].textContent || ''), 'mexer de novo limpa o recado');
});
test('CP · quem não é administrador não digita nem salva: nada de quadro, e sdSalva() não lê nem grava (o banco também recusa)', async () => {
  const t = await abre(); const lidas = t.B.ler; await t.rxp.sdSalva(); assert.equal(t.B.gravadas.length, 0); assert.equal(t.B.ler, lidas, 'nem consulta o banco'); assert.ok(!/id="rxp-sd"/.test(t.html()));
  assert.match(t.html(), /id="rxp-tab"/, 'e vê o resultado normalmente');
});
test('CP · falha ao ler os saldos digitados (ou script não rodado): aviso em âmbar, resto do relatório intacto, e salvar fica bloqueado até a leitura funcionar', async () => {
  const t = await abre({ lerErro: 'permission denied for table bases', admin: true });
  assert.match(t.html(), /Não consegui ler os <b>saldos bancários digitados<\/b> \(permission denied for table bases\)\. Se ainda não rodou <code>supabase\/rxp-saldos\.sql<\/code>/); assert.match(t.html(), /id="rxp-tab"/); assert.equal(t.rxp._modelo().lin.acc.R[0], null);
  digita(t, '2026-12', PRINC, '1'); digita(t, '2026-12', BEOP, '2'); await t.rxp.sdSalva(); assert.equal(t.B.gravadas.length, 0, 'não grava por cima do que não conseguiu ler'); assert.match(t.html(), /Não consegui ler os saldos já gravados antes de salvar \(permission denied for table bases\): nada foi gravado\./);
});
test('CP · o texto do relatório não promete mais o saldo “calculado”: tela, Excel e PDF falam do saldo bancário digitado', () => {
  const src = ler('js/modulos/realizado_projetado.js');
  assert.ok(!/saldo inicial da Programação no 1º mês|saldo inicial da Programação \+ entradas|Sem saldo inicial lançado na Programação'\s*:\s*`|Nenhum mês fechado: é o projetado/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'frases do cálculo antigo fora do código');
  for (const t of ['Saldo bancário real digitado (fechamento do mês)', 'Saldo realizado = saldo bancário real digitado (Principal + Beop) no fim do mês', 'Saldo realizado: saldo bancário digitado (contas ', 'Saldos bancários (digitado)']) assert.ok(src.includes(t), 'falta: ' + t);
});
test('CP · analisador de valores digitados (num): formatos brasileiros e simples', () => {
  const { rxp } = loadRxp(), n = rxp.num;
  for (const [t, v] of [['1.234.567,89', 1234567.89], ['1234567,89', 1234567.89], ['1234567.89', 1234567.89], ['1.234', 1234], ['1,5', 1.5], ['0,00', 0], ['-1.000,50', -1000.5], ['(1.000,50)', -1000.5], ['  R$ 2.500,00 ', 2500], ['1,234.56', 1234.56]]) assert.equal(n(t), v, t);
  for (const t of ['', '   ', 'abc', '-', 'R$', '12x34', '1.2.x', '--5', '1e5', '(abc)']) assert.ok(isNaN(n(t)), JSON.stringify(t) + ' é inválido'); assert.equal(n(12.5), 12.5);
});
test('CP · SQL: rxp-saldos.sql libera a chave, lê com rxp.ver e grava só o administrador; a mesma regra e a mesma lista de chaves em todos os scripts que redefinem; sem valor nenhum nos scripts', () => {
  const sql = f => ler('supabase/' + f).replace(/--.*$/gm, ''), todos = fs.readdirSync(path.join(root, 'supabase')).filter(f => f.endsWith('.sql')), CH = ['fundo_reserva', 'reidi', 'fluxo_projetado', 'reidi_config', 'dashboard_fornecedores', 'projetado_engenharia', 'rxp_saldos'];
  const novo = sql('rxp-saldos.sql'); assert.match(novo, /when 'rxp_saldos' then public\.tem_permissao\('rxp\.ver'\)/); assert.match(novo, /when 'rxp_saldos' then public\.is_admin\(\)/); assert.match(novo, /Rode antes o rxp-permissao\.sql/); assert.ok(!/create\s+table|create\s+policy|drop\s+policy|insert\s+into|delete\s+from|update\s+public/i.test(novo), 'não cria tabela nem mexe em dados');
  let listas = 0; for (const f of todos) { const t = sql(f); for (const m of t.matchAll(/chave\s+in\s*\(([^)]*)\)/g)) { const l = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]); if (l.includes('fundo_reserva')) { listas++; assert.deepEqual(l.slice().sort(), CH.slice().sort(), f + ': lista de chaves da tabela bases') } }
    if (/function public\.pode_ler_base/.test(t)) { assert.match(t, /when 'rxp_saldos' then public\.tem_permissao\('rxp\.ver'\)/, f + ': leitura'); assert.match(t, /when 'rxp_saldos' then public\.is_admin\(\)/, f + ': gravação só do administrador') } }
  assert.ok(listas >= 6, 'listas conferidas: ' + listas); const sem = ler('supabase/rxp-saldos.sql'); assert.ok(!/\b\d{1,3}(\.\d{3})+,\d{2}\b|\b\d{4,}\.\d{2}\b/.test(sem.replace(/--.*$/gm, '')), 'nenhum saldo no script');
  assert.match(ler('js/core/base.js'), /rxp_saldos/);
});
test('CP · atualização automática (a cada minuto): não refaz a tela por baixo de quem está digitando no quadro; fora do quadro, traz o que mudou no banco', async () => {
  const t = await abre({ admin: true }); const h0 = t.html(), lidas = t.B.ler;
  t.B.dados.s['2026-12'] = { [PRINC]: 11, [BEOP]: 22 };   /* outro administrador digitou dezembro */
  t.ctx.document.activeElement = { closest: sel => sel == '#rxp-sd' ? {} : null }; await t.rxp._carrega(true);
  assert.equal(t.B.ler, lidas, 'com o foco no quadro nem consulta o banco'); assert.equal(t.html(), h0, 'a tela fica como está');
  t.ctx.document.activeElement = { closest: () => null }; await t.rxp._carrega(true);
  assert.ok(t.B.ler > lidas); assert.equal(t.rxp._modelo().lin.acc.R[3], 33, 'fora do quadro a mudança de outro administrador aparece'); assert.equal(t.campo(idc('2026-12', PRINC)).value, brn(11));
  const s2 = await abre({ admin: true }); s2.B.dados.s['2026-12'] = { [PRINC]: 5, [BEOP]: 6 }; await s2.rxp._carrega(true); assert.equal(s2.rxp._modelo().lin.acc.R[3], 11, 'a leitura que não mudou o resto também atualiza só o saldo');
});

/* ---------- 9) pedido CT · V79: clicar no valor (Projetado ou Realizado) abre os lançamentos ---------- */
const ESPERA_CATS = async () => (await modelo()).M.cats.map(c => c.k);
test('CT · V79 · leitores: dash.rxp() devolve os lançamentos contados (lanc) e fluxo.rxp() os lançamentos da Programação (itens) e as entradas por semana (entSem) — só leitura, mesmos totais dos valores', async () => {
  const { dash } = loadDash(), d = await dash.rxp(FILTRO);
  assert.equal(d.lanc.length, d.fonte.nEnt + d.fonte.nSai, 'um lançamento por entrada e por saída contada'); assert.equal(d.lanc.filter(x => x.t == 'ent').length, 6); assert.equal(d.lanc.filter(x => x.t == 'sai').length, 11);
  MS.forEach(m => { assert.equal(r2(d.lanc.filter(x => x.t == 'ent' && x.m == m).reduce((t, x) => t + x.v, 0)), d.meses[m].ent, 'entradas ' + m); assert.equal(r2(d.lanc.filter(x => x.t == 'sai' && x.m == m).reduce((t, x) => t + x.v, 0)), d.meses[m].sai, 'saídas ' + m);
    Object.entries(d.cats[m] || {}).forEach(([c, v]) => assert.equal(r2(d.lanc.filter(x => x.t == 'sai' && x.m == m && x.c == c).reduce((t, x) => t + x.v, 0)), v, 'categoria ' + c + ' ' + m)) });
  const nd = d.lanc.find(x => x.c == 'Notas de Débito'); assert.equal(nd.bk, 'CSD', 'rótulo do banco da conta Principal'); assert.equal(d.lanc.find(x => x.co == BEOP).bk, 'BEOP'); assert.deepEqual([nd.t, nd.m, nd.d, nd.v, nd.co], ['sai', '2026-12', '2026-12-03', 12345.67, PRINC], 'a ND de setembro foi PAGA em dezembro: o lançamento está em dezembro');
  assert.ok(!d.lanc.some(x => x.v == 7777 || x.v == 3333.33 || x.v == 999.99 || x.v == 70000 || x.v == 1000), 'o que a regra do REAL não conta fica de fora da lista');
  const { fx } = loadFluxo(), s = await fx.rxp();
  assert.equal(s.itens.length, PROT.length + OUTR.length); assert.equal(s.itens.filter(x => x.s == 'P').length, PROT.length); assert.equal(s.itens.filter(x => x.s == 'O').length, OUTR.length);
  MS.forEach((m, i) => assert.equal(r2(s.itens.filter(x => x.d.startsWith(m)).reduce((t, x) => t + x.v, 0)), projSai(m), 'itens de ' + m + ' somam as saídas projetadas'));
  assert.deepEqual(arr(Object.keys(s.entSem)), MS); assert.equal(s.entSem['2026-09'].length, 4); assert.deepEqual(dup(s.entSem['2026-09'][3]), { a: '2026-09-22', b: '2026-09-30', v: ENT_P }); assert.equal(s.entSem['2026-09'][0].v, 0);
  MS.forEach((m, i) => assert.equal(r2(s.entSem[m].reduce((t, x) => t + x.v, 0)), s.R.ent[i], 'semanas de ' + m + ' somam as entradas projetadas'));
  const p2 = await fx.rxp('2026-10', '2026-11', true); assert.equal(p2.itens.length, 5, 'só os lançamentos dos meses pedidos'); assert.ok(p2.itens.every(x => x.d >= '2026-10' && x.d < '2026-12')); assert.deepEqual(arr(Object.keys(p2.entSem)), ['2026-10', '2026-11']);
  s.itens[0].v = -1; assert.equal((await fx.rxp('2026-09', '2026-12', true)).itens[0].v, 100000.10, 'o leitor devolve cópias: mexer no resultado não mexe na base da Programação');
});
test('CT · V79 · lancamentos(): TODA célula clicável (Projetado e Realizado × Entradas, Saídas e cada categoria × cada mês e Total acumulado) abre uma lista cuja soma é igual ao valor da célula', async () => {
  const { rxp, P, D, M } = await modelo(); let n = 0, abertas = 0;
  for (const w of ['R', 'P']) for (const k of ['ent', 'sai', ...M.cats.map((_, ci) => 'c' + ci)]) for (const i of [0, 1, 2, 3, -1]) {
    const L = k == 'ent' ? M.lin.ent : k == 'sai' ? M.lin.sai : M.cats[+k.slice(1)], v = i < 0 ? L.T[w] : L[w][i], d = rxp._lanc(M, P, D, w, k, i); n++;
    if (v == null || Math.abs(v) < .005) { assert.equal(d, null, w + ' ' + k + ' ' + i + ' sem valor = nada a abrir'); continue }
    abertas++; assert.ok(d, w + ' ' + k + ' ' + i); assert.equal(d.soma, v, w + ' ' + k + ' ' + i + ': a soma dos lançamentos é o valor da célula'); assert.equal(d.alvo, v); assert.equal(d.ok, true); assert.ok(d.n > 0);
  }
  assert.ok(abertas >= 50, 'muitas células abrem: ' + abertas + ' de ' + n);
});
test('CT · V79 · Realizado: entradas = só do cliente (inclusive “Tecon Salvador S.A.”), saídas = só Saída · Fornecedores das contas Principal e Beop; categoria do Dashboard cai na linha certa; ND de setembro paga em dezembro', async () => {
  const { rxp, P, D, M } = await modelo(), L = (k, i, w = 'R') => rxp._lanc(M, P, D, w, k, i), ci = nome => 'c' + M.cats.findIndex(c => c.k == nome);
  const e11 = L('ent', 2); assert.equal(e11.n, 2); assert.equal(e11.soma, 887000); assert.deepEqual(arr(e11.L.R.map(x => x.v)), [880000, 7000]); assert.deepEqual(arr(e11.abas), ['R']); assert.ok(e11.L.R.every(x => x.t == 'ent'));
  assert.equal(L('ent', 0).soma, 850000, 'o cliente BETA de setembro fica de fora'); assert.equal(L('ent', 3).soma, 100000, 'a FILIAL fica de fora');
  const s12 = L('sai', 3); assert.equal(s12.n, 2); assert.equal(s12.soma, -62345.67); assert.deepEqual(arr(s12.L.R.map(x => x.v)), [-12345.67, -50000], 'saídas negativas, como na célula; ordenadas por data'); assert.ok(!s12.L.R.some(x => x.v == -999.99), 'CLASSIFICACAO diferente de FORNECEDORES fica de fora');
  const nd = L(ci('Nota de Débito'), 3); assert.equal(nd.n, 1); assert.equal(nd.soma, -12345.67); assert.equal(nd.L.R[0].c, 'Notas de Débito', 'o nome do Dashboard (“Notas de Débito”) cai na linha “Nota de Débito” da Programação'); assert.equal(nd.L.R[0].d, '2026-12-03');
  assert.equal(L(ci('Nota de Débito'), 0), null, 'em setembro o realizado da ND é zero: não há o que abrir'); assert.equal(L(ci('Nota de Débito'), 0, 'P').soma, -12345.67, 'mas o PROJETADO da ND está em setembro');
  assert.equal(L(ci('Nota de Débito'), 3, 'P'), null, 'e em dezembro o projetado da ND é zero');
  const loc = L(ci('Locação de Imóveis'), 1); assert.equal(loc.n, 1); assert.equal(loc.soma, -20000); assert.equal(loc.L.R[0].c, 'Aluguel de Imóveis');
  const sp = L(ci('Consultoria Especial'), 1); assert.equal(sp.n, 1); assert.equal(sp.soma, -5000.5, 'categoria do Dashboard sem par também abre'); assert.equal(L(ci('Consultoria Especial'), 1, 'P'), null, 'e não tem projetado');
  assert.equal(L('sai', -1).n, 11); assert.equal(L('sai', -1).soma, -r2(MS.reduce((t, m) => t + EXP.sai[m], 0))); assert.equal(L('ent', -1).n, 6); assert.equal(L('ent', -1).soma, r2(MS.reduce((t, m) => t + EXP.ent[m], 0)));
  assert.equal(L('sai', 0).L.R.map(x => x.c).includes('Folha e Benefícios'), true);
});
test('CT · V79 / CW · V82 · Projetado: saídas numa lista ÚNICA (TOTVS e Outras Fontes juntos, cada item com a sua origem), por categoria e por mês; entradas = semanas de ⚙ Parâmetros; Total acumulado = os meses que a coluna soma', async () => {
  const { rxp, P, D, M } = await modelo(), L = (k, i) => rxp._lanc(M, P, D, 'P', k, i), ci = nome => 'c' + M.cats.findIndex(c => c.k == nome), por = (x, o) => x.L.T.filter(y => y.s == o);
  const s = L('sai', 0); assert.deepEqual(arr(s.abas), ['T']); assert.equal(s.L.T.length, 4, 'uma lista só, com os 4 lançamentos'); assert.equal(por(s, 'P').length, 3); assert.equal(por(s, 'O').length, 1); assert.equal(s.n, 4); assert.equal(s.soma, -187346.32);
  assert.deepEqual(arr(s.L.T.map(x => x.d)), arr(s.L.T.map(x => x.d)).sort(), 'ordem cronológica na lista única'); assert.deepEqual(arr(por(s, 'P').map(x => x.t)), ['T1', 'T2', 'T3'], 'os da TOTVS seguem ordenados pelo vencimento'); assert.ok(s.L.T.every(x => x.v < 0), 'saídas negativas, como na célula');
  assert.deepEqual(arr(por(s, 'O').map(x => x.f)), ['CONSORCIADA X']); assert.equal(por(s, 'O')[0].c, 'Nota de Débito'); assert.equal(por(s, 'O')[0].h, 'PREVISTO', 'o histórico (coluna I de Outras Fontes) chega no item como h');
  assert.equal(r2(por(s, 'P').reduce((t, x) => t + x.v, 0)) + r2(por(s, 'O').reduce((t, x) => t + x.v, 0)), s.soma, 'TOTVS + Outras Fontes = o total: nada duplicado, nada de fora');
  const fo = L(ci('Folha e Benefícios'), 3); assert.equal(fo.n, 1); assert.equal(fo.soma, -100000.1); assert.equal(fo.L.T[0].t, 'T9'); assert.equal(por(fo, 'O').length, 0, 'sem lançamento de Outras Fontes nessa categoria: só o da TOTVS');
  const e = L('ent', 0); assert.deepEqual(arr(e.abas), ['E']); assert.equal(e.n, 1, 'só as semanas com valor'); assert.deepEqual(dup(e.L.E[0]), { m: '2026-09', n: 4, a: '2026-09-22', b: '2026-09-30', v: ENT_P }); assert.equal(e.soma, ENT_P);
  const et = L('ent', -1); assert.equal(et.n, 4); assert.equal(et.soma, ENT_P * 4, 'o Total soma os meses com realizado'); const st = L('sai', -1); assert.equal(st.n, 11); assert.equal(st.soma, -r2(MS.reduce((t, m) => t + projSai(m), 0)));
  assert.equal(L('ini', 0), null); assert.equal(L('sal', 0), null); assert.equal(L('acc', 0), null, 'saldos não abrem'); assert.equal(L('c999', 0), null); assert.equal(L('sai', 9), null); assert.equal(L('sai', 1.5), null); assert.equal(rxp._lanc(M, P, D, 'X', 'sai', 0), null); assert.equal(rxp._lanc(null, P, D, 'P', 'sai', 0), null);
  /* total do projetado numa leitura que só tem realizado até novembro: soma só os meses com realizado (projetado dos mesmos meses) */
  const ate = await modelo({ hoje: '2026-11-20', d: { dados: { ...DADOS(), r: DADOS().r.filter(r => r[1] <= '2026-11-30') } } }), t = ate.rxp._lanc(ate.M, ate.P, ate.D, 'P', 'sai', -1);
  assert.equal(t.ms.length, 3); assert.equal(t.soma, -r2(['2026-09', '2026-10', '2026-11'].reduce((q, m) => q + projSai(m), 0))); assert.equal(t.soma, ate.M.lin.sai.T.P);
  assert.equal(ate.rxp._lanc(ate.M, ate.P, ate.D, 'R', 'sai', 3), null, 'mês sem realizado: nada a abrir no Realizado');
});
test('CT · V79 · conferência: se a lista não fecha com a célula (lançamento faltando ou valor diferente por centavos) a janela avisa em vez de dizer que confere', async () => {
  const { rxp, P, D, M } = await modelo(), D2 = dup(D); D2.lanc = D2.lanc.filter(x => !(x.t == 'sai' && x.m == '2026-12' && x.v == 50000)); const f = rxp._lanc(M, P, D2, 'R', 'sai', 3);
  assert.equal(f.ok, false); assert.equal(f.soma, -12345.67); assert.equal(f.alvo, -62345.67); const D3 = dup(D); D3.lanc.find(x => x.t == 'sai' && x.m == '2026-12' && x.v == 50000).v = 50000.5; assert.equal(rxp._lanc(M, P, D3, 'R', 'sai', 3).ok, false, 'meio real de diferença já não confere');
  const D4 = dup(D); D4.lanc.find(x => x.t == 'sai' && x.m == '2026-12' && x.v == 50000).v = 50000.01; assert.equal(rxp._lanc(M, P, D4, 'R', 'sai', 3).ok, true, 'até 1 centavo de arredondamento passa');
  const P2 = dup(P); P2.itens = P2.itens.filter(x => x.t != 'T1'); assert.equal(rxp._lanc(M, P2, D, 'P', 'sai', 0).ok, false); assert.equal(rxp._lanc(M, P2, D, 'P', 'sai', 0).n, 3);
  const e = rxp._lanc(M, { ...P, entSem: {} }, D, 'P', 'ent', 0); assert.equal(e.n, 0); assert.equal(e.ok, false, 'sem a lista semanal o total não fecha');
});
test('CT · V79 · janela com lista que não fecha: mostra ⚠ com a diferença (não o “confere”)', async () => {
  const { fx } = loadFluxo(), { dash } = loadDash(), d2 = { ...dash, rxp: async o => { const r = await dash.rxp(o); r.lanc = r.lanc.filter(x => !(x.m == '2026-12' && x.v == 50000)); return r } }, t = loadRxp({ fx, dash: d2, hoje: HOJE }); await t.rxp.show();
  t.rxp.dr('R', 'sai', 3); assert.match(t.modal.h, /⚠ diferença de -?50\.000,00 em relação à tabela \(-62\.345,67\)/); assert.ok(!/✔ confere/.test(t.modal.h)); assert.match(t.modal.h, /dez\/2026 · 1 lançamento\(s\)/);
});
test('CT · V79 · tela: os valores de Entradas, Saídas e categorias (Projetado e Realizado) são botões que abrem os lançamentos; saldos, vazios e zeros não; há uma dica acima da tabela', async () => {
  const t = await abre(), h = t.html(), M = t.rxp._modelo(), tab = h.match(/<table id="rxp-tab"[\s\S]*?<\/table>/)[0];
  assert.match(h, /id="rxp-dica"[^>]*>Clique num valor de <b>Entradas<\/b>, <b>Saídas<\/b> ou de uma categoria, no <b>Projetado<\/b> \(Protheus e Outras fontes\) ou no <b>Realizado<\/b> \(Dashboard\)/);
  const linhas = [...tab.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(m => m[1]).filter(x => /<td/.test(x)), nome = x => x.match(/<td[^>]*>([\s\S]*?)<\/td>/)[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  for (const l of linhas) { const n = nome(l), b = (l.match(/onclick="rxp\.dr\(/g) || []).length; if (/^SALDO/.test(n)) assert.equal(b, 0, n + ': saldo não abre'); else if (/ENTRADAS|SAÍDAS/.test(n)) assert.ok(b >= 8, n + ': Projetado e Realizado de cada mês e do Total abrem') }
  let esperadas = 0; for (const w of ['R', 'P']) for (const k of ['ent', 'sai', ...M.cats.map((_, ci) => 'c' + ci)]) for (const i of [0, 1, 2, 3, -1]) { const L = k == 'ent' ? M.lin.ent : k == 'sai' ? M.lin.sai : M.cats[+k.slice(1)], v = i < 0 ? L.T[w] : L[w][i]; const tem = v != null && Math.abs(v) >= .005; assert.equal(h.includes(`onclick="rxp.dr('${w}','${k}',${i})"`), tem, w + k + i); if (tem) esperadas++ }
  assert.equal((h.match(/onclick="rxp\.dr\(/g) || []).length, esperadas, 'nenhum botão a mais');
  const sp = 'c' + M.cats.findIndex(c => c.k == 'Consultoria Especial'); assert.ok(h.includes(`rxp.dr('R','${sp}',1)`) && !h.includes(`rxp.dr('P','${sp}',1)`), 'sem par: abre o realizado, o projetado é 0,00 e não abre');
  assert.match(tab, /<button type="button" class="rxp-dr [^"]*" data-dr="P" onclick="rxp\.dr\('P','ent',0\)" title="Ver os lançamentos do projetado \(Protheus e Outras fontes\)" aria-label="Ver os lançamentos do projetado \(Protheus e Outras fontes\): 900\.000,00">900\.000,00<\/button>/);
  assert.match(tab, /data-dr="R" onclick="rxp\.dr\('R','sai',-1\)" title="Ver os lançamentos do realizado \(Dashboard\)"/);
  const sem = await abre({ saldos: null, hoje: '2026-10-20', d: { dados: { ...DADOS(), r: DADOS().r.filter(r => r[1] <= '2026-10-31') } } }); assert.ok(!sem.html().includes("rxp.dr('R','ent',2)") && !sem.html().includes("rxp.dr('R','sai',3)"), 'mês sem realizado (–) não tem botão');
});
test('CT · V79 / CW · V82 · janela: Projetado (−) SAÍDAS abre numa tabela única com a coluna Origem por último, categoria, total que confere com a tabela; filtro de origem, filtro de texto e ordenação', async () => {
  const t = await abre(), lidas = t.B.ler; t.rxp.dr('P', 'sai', 0); const h = t.modal.h, linhas = x => (x.match(/<tr class="border-t/g) || []).length, cab = x => [...x.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map(m => m[1]);
  assert.equal(t.modal.n, 1); assert.match(h, /<h2 class="text-lg font-bold mb-1">\(−\) Saídas · Projetado<\/h2>/); assert.match(h, /set\/2026 · 4 lançamento\(s\) · total <b class="tabular-nums text-rose-600 dark:text-rose-400">-187\.346,32<\/b> <span class="text-emerald-600 dark:text-emerald-400">✔ confere com a tabela<\/span>/);
  assert.ok(!/role="tablist"|role="tab"|rxp-dt-|rxp-drp" role/.test(h), 'não há mais as duas abas: a tabela é uma só'); assert.deepEqual(cab(h), ['Data prevista', 'Fornecedor', 'Título', 'Setor', 'Responsável', 'Histórico', 'Categoria', 'Valor (R$)', 'Origem'], 'mesmas colunas da Programação; Origem é a última');
  assert.match(h, /id="rxp-do-T"[^>]*aria-pressed="true"/); assert.match(h, /id="rxp-do-P"[^>]*aria-pressed="false"/); assert.match(h, /id="rxp-do-O"[^>]*aria-pressed="false"/);
  assert.match(h, /Todas as origens<span[^>]*>4 lançamentos · -187\.346,32/); assert.match(h, /TOTVS<span[^>]*>3 lançamentos · -175\.000,65/); assert.match(h, /Outras Fontes<span[^>]*>1 lançamento · -12\.345,67/);
  assert.equal(linhas(h), 4, 'os 4 lançamentos juntos'); assert.equal((h.match(/>TOTVS<\/span><\/td>/g) || []).length, 3); assert.equal((h.match(/>Outras Fontes<\/span><\/td>/g) || []).length, 1); assert.ok(h.includes('FORN A') && h.includes('NF T1') && h.includes('10/09/2026') && h.includes('CONSORCIADA X') && h.includes('PREVISTO') && h.includes('20/09/2026'));
  assert.match(h, /data-sort-key="rxp-dr-Tc"/); assert.match(h, /id="rxp-drq"[^>]*oninput="rxp\.drq\(this\.value\)"/); assert.ok(!/id="rxp-drf"/.test(h), 'sem filtro: sem a nota de filtro');
  t.rxp.dra('O'); const o = t.els['rxp-drw'].innerHTML; assert.equal(linhas(o), 1); assert.ok(o.includes('CONSORCIADA X') && o.includes('PREVISTO') && o.includes('Nota de Débito') && !o.includes('FORN A')); assert.match(o, /id="rxp-do-O"[^>]*aria-pressed="true"/);
  assert.match(o, /id="rxp-drf">Filtro: 1 de 4 lançamento\(s\) · Outras Fontes · soma <b class="tabular-nums">-12\.345,67<\/b>/); assert.match(o, /total <b class="tabular-nums text-rose-600 dark:text-rose-400">-187\.346,32<\/b>/, 'o total do alto é sempre o de todas as origens');
  t.rxp.dra('P'); assert.equal(linhas(t.els['rxp-drw'].innerHTML), 3); t.rxp.drq('seguros'); const f = t.els['rxp-drc'].innerHTML; assert.equal(linhas(f), 1); assert.ok(f.includes('FORN B') && !f.includes('FORN A')); assert.match(f, /id="rxp-drf">Filtro: 1 de 4 lançamento\(s\) · TOTVS · soma <b class="tabular-nums">-30\.000,55<\/b>/);
  t.rxp.drq('30.000,55'); assert.equal(linhas(t.els['rxp-drc'].innerHTML), 1, 'filtra também pelo valor'); t.rxp.drq('zzzz'); assert.match(t.els['rxp-drc'].innerHTML, /Nenhum lançamento com esse texto\./); t.rxp.drq(''); assert.equal(linhas(t.els['rxp-drc'].innerHTML), 3);
  t.rxp.drq('seguros'); t.rxp.dra('O'); assert.equal(t.rxp._dr().q, 'seguros', 'trocar a origem mantém o filtro de texto (os dois valem juntos)'); assert.match(t.els['rxp-drw'].innerHTML, /Nenhum lançamento com esse texto\./); assert.ok(t.els['rxp-drw'].innerHTML.includes('value="seguros"'), 'o campo do filtro continua com o texto'); t.rxp.dra('T'); assert.equal(linhas(t.els['rxp-drw'].innerHTML), 1); t.rxp.drq('');
  t.rxp.drq('NOTA DE DEBITO'); assert.equal(linhas(t.els['rxp-drc'].innerHTML), 1, 'o filtro ignora maiúsculas e acentos (campo e lista)'); t.rxp.drq('débito'); assert.equal(linhas(t.els['rxp-drc'].innerHTML), 1); t.rxp.drq('tOtVs'); assert.equal(linhas(t.els['rxp-drc'].innerHTML), 3, 'o texto da Origem também filtra'); t.rxp.drq('outras fontes'); assert.equal(linhas(t.els['rxp-drc'].innerHTML), 1); t.rxp.drq('');
  t.rxp.dra('X'); assert.equal(t.rxp._dr().o, 'T', 'origem inexistente não muda nada'); assert.equal(t.B.ler, lidas, 'abrir a janela não consulta o banco: usa o que a tela já carregou'); assert.equal(t.modal.n, 1);
  t.rxp.dr('P', 'ini', 0); t.rxp.dr('R', 'sai', 99); assert.equal(t.modal.n, 1, 'célula que não abre não faz nada');
});
test('CT · V79 / CW · V82 · janela: categoria única não repete a coluna Categoria; Realizado vem do Dashboard (sem Origem: não é TOTVS nem Outras Fontes) com cliente/fornecedor, título e conta; entradas projetadas listam as semanas', async () => {
  const t = await abre(), M = t.rxp._modelo(), ci = nome => 'c' + M.cats.findIndex(c => c.k == nome);
  t.rxp.dr('P', ci('Folha e Benefícios'), 0); const f = t.modal.h; assert.match(f, /<h2[^>]*>Folha e Benefícios · Projetado<\/h2>/); assert.ok(!f.includes('>Categoria</th>'), 'categoria única: sem a coluna Categoria'); assert.ok(f.includes('>Origem</th>'), 'a Origem continua, por último'); assert.match(f, /TOTVS<span[^>]*>1 lançamento · /); assert.match(f, /Outras Fontes<span[^>]*>0 lançamentos · /);
  t.rxp.dr('R', 'sai', 3); const r = t.modal.h; assert.match(r, /<h2[^>]*>\(−\) Saídas · Realizado<\/h2>/); assert.ok(!/role="tablist"|rxp-do-/.test(r), 'o realizado tem uma lista só e nenhum filtro de origem'); assert.ok(!r.includes('>Origem</th>'), 'o realizado vem do Dashboard: a origem TOTVS / Outras Fontes não se aplica'); assert.match(r, /dez\/2026 · 2 lançamento\(s\) · total <b class="tabular-nums text-rose-600 dark:text-rose-400">-62\.345,67<\/b> .*confere com a tabela/);
  for (const c of ['Data', 'Cliente / Fornecedor', 'Histórico', 'Título', 'Categoria', 'Conta', 'Valor (R$)']) assert.ok(r.includes('>' + c + '</th>'), c); assert.ok(r.includes('03/12/2026') && r.includes('Notas de Débito') && r.includes('CSD · 13010565') && r.includes('-12.345,67')); assert.match(r, /Realizado: lançamentos do Dashboard Financeiro — entradas de TECON SALVADOR S\/A/);
  const nd = ci('Nota de Débito'); t.rxp.dr('P', nd, 0); assert.equal(t.rxp._dr().aba, 'T', 'categoria só com Outras Fontes: a mesma tabela única'); assert.equal(t.rxp._dr().o, 'T', 'abre com todas as origens'); assert.match(t.modal.h, /Outras Fontes<span[^>]*>1 lançamento · /); assert.match(t.modal.h, /TOTVS<span[^>]*>0 lançamentos · /); assert.equal((t.modal.h.match(/<tr class="border-t/g) || []).length, 1);
  t.rxp.dr('R', 'ent', -1); const e = t.modal.h; assert.match(e, /<h2[^>]*>\(\+\) Entradas · Realizado<\/h2>/); assert.match(e, /Total acumulado · set\/2026 a dez\/2026 · 6 lançamento\(s\) · total <b class="tabular-nums">2\.767\.000,00<\/b>/); assert.ok(!e.includes('>Categoria</th>') && e.includes('Tecon Salvador S.A.'));
  t.rxp.dr('P', 'ent', 1); const p = t.modal.h; assert.match(p, /<h2[^>]*>\(\+\) Entradas · Projetado<\/h2>/); assert.ok(!/role="tablist"|rxp-do-/.test(p)); for (const c of ['Mês', 'Semana', 'Período', 'Valor (R$)']) assert.ok(p.includes('>' + c + '</th>'), c); assert.ok(p.includes('Semana 4') && p.includes('22/10/2026 a 31/10/2026') && p.includes('900.000,00') && p.includes('⚙ Parâmetros'));
  assert.equal(t.els.mdb.style.maxWidth, '44rem', 'janela estreita para as entradas projetadas'); t.rxp.dr('R', 'sai', 0); assert.equal(t.els.mdb.style.maxWidth, '80rem'); t.rxp.dr('P', 'sai', 0); assert.equal(t.els.mdb.style.maxWidth, '88rem', 'a lista do Projetado tem mais colunas: janela mais larga');
});
test('CT · V79 / CW · V82 · janela: texto vindo da planilha/Dashboard é escapado (nada de HTML solto) e a lista é cortada em 1200 linhas com aviso e o filtro para achar o resto', async () => {
  const pub = PUB(); pub.P[1][0] = '<img src=x onerror=alert(1)>'; pub.P[1][6] = '"><script>x</script>'; for (let n = 0; n < 1250; n++) pub.P.push(['FORN ' + n, 'X' + n, 'NF', '2026-09-' + String(1 + n % 28).padStart(2, '0'), 1, 'Seguros', 'h' + n]);
  pub.O[0][6] = '<b onmouseover=x>hist</b>';
  const t = await abre({ f: { pub } }), M = t.rxp._modelo(), seg = 'c' + M.cats.findIndex(c => c.k == 'Seguros'); t.rxp.dr('P', seg, 0); const h = t.modal.h;
  assert.ok(!h.includes('<img src=x') && !h.includes('<script>x'), 'sem HTML solto'); assert.ok(h.includes('&lt;img src=x onerror=alert(1)&gt;')); assert.ok(h.includes('&quot;&gt;&lt;script&gt;x&lt;/script&gt;'));
  assert.equal((h.match(/<tr class="border-t/g) || []).length, 1200); assert.match(h, /Mostrando os 1200 primeiros de 1251 lançamentos: use o filtro/); assert.match(h, /1251 lançamento\(s\) · total/);
  t.rxp.drq('forn 1249'); const f = t.els['rxp-drc'].innerHTML; assert.equal((f.match(/<tr class="border-t/g) || []).length, 1); assert.ok(!/Mostrando os 1200/.test(f)); assert.match(f, /Filtro: 1 de 1251/);
  t.rxp.drq(''); t.rxp.dr('P', 'sai', 0); assert.ok(!t.modal.h.includes('<b onmouseover=x>'), 'o histórico de Outras Fontes também é escapado'); assert.ok(t.modal.h.includes('&lt;b onmouseover=x&gt;hist&lt;/b&gt;'));
});
test('CT · V79 / CW · V82 · teclado e acessibilidade: o filtro de origem é um grupo de botões com aria-pressed (Tab e Enter/Espaço); botões dos valores com aria-label; nada de onclick com texto vindo dos dados', async () => {
  const t = await abre(); t.rxp.dr('P', 'sai', 0); const h = t.modal.h; assert.match(h, /role="group" aria-label="Filtrar pela origem do lançamento"/); for (const k of ['T', 'P', 'O']) assert.match(h, new RegExp('<button type="button" id="rxp-do-' + k + '" data-origem="' + k + '" aria-pressed="(true|false)"[^>]*onclick="rxp\\.dra\\(\'' + k + '\'\\)"'));
  assert.ok(!/onkeydown|role="tab"|tabpanel/.test(h), 'sem tablist: nada de setas nem tabpanel');
  t.rxp.dra('O'); assert.equal(t.rxp._dr().o, 'O'); t.rxp.dra('P'); assert.equal(t.rxp._dr().o, 'P'); t.rxp.dra('T'); assert.equal(t.rxp._dr().o, 'T'); assert.equal(typeof t.rxp.drk, 'undefined', 'o handler das setas entre abas saiu junto com as abas');
  const src = ler('js/modulos/realizado_projetado.js'); const on = [...src.matchAll(/onclick="rxp\.dr\([^"]*"/g)].map(m => m[0]); assert.ok(on.length >= 1 && on.every(x => /^onclick="rxp\.dr\('\$\{w\}','\$\{o\.dk\}',\$\{o\.i\}\)"$/.test(x)), 'o clique só leva w, k e i (valores montados pelo módulo)');
});

/* ---------- 10) pedido CU · V80: valor em cima das colunas do saldo; valor maior no Saídas Mensal ---------- */
test('CU · V80 · Saldo de Caixa Acumulado: valor em cima de cada coluna (reais inteiros, com sinal), mesma fonte do Saídas Mensal, que ficou maior (13 px; era 10 px)', async () => {
  const { charts } = await abre(), [c1, c2] = charts, d1 = c1.cfg.options.plugins.datalabels, d2 = c2.cfg.options.plugins.datalabels;
  assert.equal(d1.anchor, 'end'); assert.equal(d1.align, 'end', 'em cima da coluna (camada externa)'); assert.equal(d1.clip, false); assert.equal(d1.color, '#1e293b', 'tinta de texto, não a cor da série'); assert.equal(d1.offset, 2);
  assert.equal(d1.font.size, 13); assert.equal(d1.font.weight, 'bold'); assert.equal(d2.font.size, 13, 'V80: o valor do Saídas Mensal passou de 10 para 13 px'); assert.equal(d2.font.weight, 'bold'); assert.equal(d1.font.size, d2.font.size, 'os dois gráficos usam o mesmo tamanho');
  assert.equal(d1.formatter(3212653.68), '3.212.654', 'reais inteiros, com ponto de milhar, sem R$ nem centavos'); assert.equal(d1.formatter(-1234567.4), '-1.234.567', 'saldo negativo mantém o sinal'); assert.equal(d1.formatter(-0.2), '0', 'sem “-0”'); assert.equal(d1.formatter(0), '0'); assert.equal(d1.formatter(null), '');
  assert.equal(d2.formatter(-5), '5', 'as saídas do gráfico já são positivas: o formatador delas continua sem sinal'); assert.equal(d2.formatter(187346.32), '187.346');
  const re = c1.cfg.data.datasets[0]; assert.equal(d1.display({ dataset: re, dataIndex: 0 }), 'auto', 'rótulo que bateria em outro some em vez de ficar por cima'); assert.equal(d1.display({ dataset: re, dataIndex: 3 }), false, 'dezembro sem saldo digitado (null): sem rótulo');
  assert.ok(c1.cfg.options.layout.padding.top >= 26 && c2.cfg.options.layout.padding.top >= 26, 'folga em cima para o rótulo maior não ser cortado'); assert.equal(c1.cfg.options.scales.y.grace, '8%', 'folga nos extremos do eixo (saldo negativo não corta o rótulo)'); assert.equal(c1.cfg.options.scales.y.grid.display, false, 'continua sem linhas de fundo');
  assert.equal(c1.cfg.options.scales.x.grid.display, false); assert.equal(c1.cfg.options.scales.y.border.display, false); assert.equal(c2.cfg.options.scales.y.grace, undefined, 'o Saídas Mensal não muda de eixo');
  /* o tooltip, a legenda e as cores do saldo seguem como estavam */
  assert.equal(c1.cfg.options.plugins.legend.position, 'bottom'); assert.equal(re.borderColor, '#4338ca'); assert.ok(!('rxpHoje' in c1.cfg.options.plugins));
});
test('CU · V80 · Excel: os dois gráficos nativos levam o valor sobre as colunas em 10 pt (era 8 pt só no Saídas Mensal); o código tem uma constante só para o tamanho', () => {
  const src = ler('js/modulos/realizado_projetado.js'), cod = src.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(cod, /const LSX = 1000;/); assert.match(cod, /sr\('Realizado', 3, c\.blue\), \{ labels: true, lsz: LSX \}\), Object\.assign\(sr\('Projetado', 4, '7B8794'\), \{ labels: true, lsz: LSX \}\)/, 'saldo: valor nas duas séries');
  assert.match(cod, /sr\('Saídas · Projetado', 5, 'EBA7A7'\), \{ labels: true, lsz: LSX \}\), Object\.assign\(sr\('Saídas · Realizado', 6, c\.red\), \{ labels: true, lsz: LSX \}\)/); assert.equal((cod.match(/lsz: LSX/g) || []).length, 4);
  assert.match(cod, /LSZ = 13;/); assert.ok(!/size: 10, weight/.test(cod), 'sem a fonte antiga de 10 px nos rótulos');
  const idx = ler('index.html'); assert.match(idx, /js\/modulos\/realizado_projetado\.js\?v=2026121[256]-d[a-z]"/);
});

/* ---------- 11) pedido CV · V81: período PRÓPRIO do relatório (padrão a partir de out) e botão do administrador para defini-lo para todos ---------- */
const esperaP = () => new Promise(r => setTimeout(r, 5));
test('CV · V81 · padrão: abre em out/2026 (4 meses ou até o último mês da Programação); a Programação publicada em outro período NÃO muda o relatório; sem ↺ Padrão', async () => {
  const pub = PUB(); pub.par.per = { de: '2026-11', ate: '2026-12', em: 'x' };   /* a Programação publicou nov–dez: antes o relatório seguia isso */
  const t = await abre({ perDef: null, saldos: null, f: { pub } }), h = t.html();
  assert.deepEqual(arr(t.rxp._modelo().ms), ['2026-10', '2026-11', '2026-12']); assert.match(h, /Fluxo de Caixa · out\/2026 a dez\/2026/); assert.ok(!/id="rxp-padrao"/.test(h), 'é o padrão: sem ↺ Padrão');
  assert.match(h, /<option value="2026-10" selected>out\/2026<\/option>/); assert.ok(!/<option value="2026-12" selected>[^<]*<\/option>[\s\S]*?<option value="2026-12" selected>/.test(h));
  assert.equal(JSON.parse(t.store['csd_rxp_v1']).v, 2, 'a escolha guardada leva a versão do formato');
});
test('CV · V81 · padraoRxp (função pura): início em out/2026, 4 meses, limites da Programação e período definido válido', () => {
  const { _padrao: pd } = loadRxp({ fx: {}, dash: {} }).rxp, M_ = (a, b) => { const o = []; for (let y = 2026, m = a; ; m++) { if (m > 12) { m = 1; y++ } const k = y + '-' + String(m).padStart(2, '0'); o.push(k); if (k >= b) break } return o };
  assert.deepEqual(dup(pd(['2026-09', '2026-10', '2026-11', '2026-12'], null)), { de: '2026-10', ate: '2026-12' }, 'a base acaba em dez: vai até dez');
  assert.deepEqual(dup(pd(M_(7, '2027-03'), null)), { de: '2026-10', ate: '2027-01' }, 'jul/2026–mar/2027: out–jan (4 meses)');
  assert.deepEqual(dup(pd(['2026-10'], null)), { de: '2026-10', ate: '2026-10' }); assert.deepEqual(dup(pd(['2027-01', '2027-02'], null)), { de: '2027-01', ate: '2027-02' }, 'a base começa depois de out: começa no 1º mês dela');
  assert.deepEqual(dup(pd(M_(1, '2026-06'), null)), { de: '2026-03', ate: '2026-06' }, 'base toda anterior a out: os últimos 4 meses'); assert.deepEqual(dup(pd([], null)), { de: '', ate: '' });
  const ML = M_(7, '2027-03'); assert.deepEqual(dup(pd(ML, { de: '2026-12', ate: '2027-03' })), { de: '2026-12', ate: '2027-03' }, 'o período definido, se existe na Programação, vale');
  for (const ruim of [{ de: '2027-04', ate: '2027-05' }, { de: '2026-12', ate: '2026-11' }, { de: '2026-12', ate: '2027-09' }]) assert.deepEqual(dup(pd(ML, ruim)), { de: '2026-10', ate: '2027-01' }, 'definido fora da base ou invertido: volta ao automático');
});
test('CV · V81 · a escolha que a pessoa tinha guardada antes (formato antigo, vinda da Programação) é descartada; a nova, v2, vale', async () => {
  const velho = await abre({ perDef: null, ls: { csd_rxp_v1: JSON.stringify({ de: '2026-12', ate: '2026-12', pub: '2026-12|2026-12|x' }) } }); assert.deepEqual(arr(velho.rxp._modelo().ms), ['2026-10', '2026-11', '2026-12'], 'abre em out, não em dez');
  const novo = await abre({ perDef: null, ls: { csd_rxp_v1: JSON.stringify({ v: 2, de: '2026-11', ate: '2026-11', pub: '' }) } }); assert.deepEqual(arr(novo.rxp._modelo().ms), ['2026-11'], 'a escolha da pessoa, no formato novo, é respeitada'); assert.match(novo.html(), /id="rxp-padrao"/);
});
test('CV · V81 · botões do período: só o administrador vê "📤 Definir período para todos" (quando o período da tela difere do padrão) e "✕ Voltar ao automático" (quando há período definido)', async () => {
  const tem = (h, id) => new RegExp('id="' + id + '"').test(h);
  /* nada definido, administrador, período = padrão: nenhum botão */
  const a0 = await abre({ perDef: null, admin: true }); for (const id of ['rxp-defper', 'rxp-autoper', 'rxp-padrao', 'rxp-perinfo']) assert.ok(!tem(a0.html(), id), id + ' não aparece');
  /* escolheu outro período: Definir + ↺ Padrão + aviso "só você vê" */
  a0.rxp.per('de', '2026-11'); await esperaP(); { const h = a0.html(); assert.ok(tem(h, 'rxp-defper') && tem(h, 'rxp-padrao') && !tem(h, 'rxp-autoper')); assert.match(h, /id="rxp-defper"[^>]*onclick="rxp\.defPer\(\)"[^>]*>📤 Definir período para todos</); assert.match(h, /id="rxp-perinfo"[^>]*>só você vê este período</); assert.match(h, /Faz de nov\/2026 a dez\/2026 o período com que o relatório abre/) }
  /* quem não é administrador nunca vê os botões de definir */
  const v0 = await abre({ perDef: null }); v0.rxp.per('de', '2026-11'); await esperaP(); for (const id of ['rxp-defper', 'rxp-autoper', 'rxp-perinfo']) assert.ok(!tem(v0.html(), id), 'visualizador: sem ' + id); assert.ok(tem(v0.html(), 'rxp-padrao'));
  /* há período definido (= o da tela): administrador vê "Voltar ao automático"; todos veem "padrão definido pelo administrador" */
  const ad = await abre({ admin: true }), vi = await abre({}); assert.ok(tem(ad.html(), 'rxp-autoper') && !tem(ad.html(), 'rxp-defper')); assert.match(ad.html(), /id="rxp-autoper"[^>]*onclick="rxp\.autoPer\(\)"[^>]*>✕ Voltar ao automático</); for (const t of [ad, vi]) assert.match(t.html(), /id="rxp-perinfo"[^>]*>padrão definido pelo administrador</);
  assert.ok(!tem(vi.html(), 'rxp-autoper') && !tem(vi.html(), 'rxp-defper'));
  /* o definido tem meses que a Programação não tem: avisa o administrador e vale o automático */
  const fora = await abre({ admin: true, perDef: { de: '2027-04', ate: '2027-05', em: 'z' } }); assert.deepEqual(arr(fora.rxp._modelo().ms), ['2026-10', '2026-11', '2026-12']); assert.match(fora.html(), /id="rxp-perinfo"[^>]*>⚠ o período definido \(abr\/2027 a mai\/2027\) tem meses que não existem na Programação/); assert.ok(tem(fora.html(), 'rxp-autoper'));
  for (const ruim of [{ de: '2026-12', ate: '2026-11', em: 'z' }, { de: '2026-13', ate: '2026-12', em: 'z' }, { de: 'x', ate: '2026-12' }, 'texto']) { const r = await abre({ admin: true, perDef: ruim }); assert.equal(r.rxp._saldos().per, null, 'registro malformado/invertido é ignorado: ' + JSON.stringify(ruim)); assert.ok(!tem(r.html(), 'rxp-autoper') && !tem(r.html(), 'rxp-perinfo'), 'sem botão nem aviso'); assert.deepEqual(arr(r.rxp._modelo().ms), ['2026-10', '2026-11', '2026-12']) }
  const foraV = await abre({ perDef: { de: '2027-04', ate: '2027-05', em: 'z' } }); assert.ok(!tem(foraV.html(), 'rxp-perinfo'), 'o aviso é só do administrador');
});
test('CV · V81 · administrador define o período para todos: pede confirmação, grava { v, s, per } mantendo os saldos (inclusive os digitados por outro no meio-tempo) e passa a valer', async () => {
  const t = await abre({ perDef: null, admin: true }); t.rxp.per('de', '2026-11'); await esperaP(); assert.equal(t.B.gravadas.length, 0);
  t.rxp.defPer(); assert.equal(t.dl.n, 1); assert.equal(t.dl.t, 'Definir o período para todos?'); assert.match(t.dl.x, /<b>Realizado x Projetado<\/b> em <b>nov\/2026 a dez\/2026<\/b> \(2 meses\), no lugar de out\/2026 a dez\/2026/); assert.match(t.dl.x, /em até 60 segundos/); assert.match(t.dl.x, /Não muda a Programação Financeira/);
  assert.equal(t.B.gravadas.length, 0, 'só confirmar grava'); t.B.dados.s['2026-11'] = { ...(t.B.dados.s['2026-11'] || {}), [PRINC]: 777.77 };   /* outro administrador digitou um saldo enquanto a janela estava aberta */
  await t.dl.fn(); assert.equal(t.B.gravadas.length, 1); const g = t.B.gravadas[0]; assert.equal(g.k, 'rxp_saldos'); assert.equal(g.a, 'Saldos bancários (digitado)'); assert.equal(g.d.v, 1);
  assert.deepEqual(dup(g.d.per).de + '|' + g.d.per.ate, '2026-11|2026-12'); assert.match(g.d.per.em, /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/); assert.equal(g.d.s['2026-11'][PRINC], 777.77, 'o saldo digitado no meio-tempo foi mantido'); assert.deepEqual(Object.keys(g.d).sort(), ['per', 's', 'v']);
  assert.deepEqual(dup(g.d.s['2026-09']), dup(SALDOS['2026-09']), 'os demais saldos ficam como estavam'); assert.deepEqual(dup(t.rxp._saldos().per), dup(g.d.per));
  const h = t.html(); assert.match(h, /id="rxp-permsg"[^>]*role="status">✔ Período nov\/2026 a dez\/2026 definido para todos/); assert.match(h, /id="rxp-permsg" class="mt-2 text-sm text-emerald-700/, 'sucesso em verde'); assert.ok(!/id="rxp-defper"/.test(h) && !/id="rxp-padrao"/.test(h), 'agora é o padrão'); assert.match(h, /padrão definido pelo administrador/); assert.match(h, /id="rxp-autoper"/);
  assert.equal(JSON.parse(t.store['csd_rxp_v1']).pub, kp(g.d.per), 'o administrador já adotou a própria publicação');
  /* mudar o De/Até depois limpa o recado */ t.rxp.per('de', '2026-10'); await esperaP(); assert.ok(!/id="rxp-permsg"/.test(t.html()));
  /* outra pessoa (visualizador) abre o relatório: cai no período definido */
  const w = await abre({ perDef: g.d.per, saldos: g.d.s }); assert.deepEqual(arr(w.rxp._modelo().ms), ['2026-11', '2026-12']);
});
const kp = p => p.de + '|' + p.ate + '|' + (p.em || '');
test('CV · V81 · "Voltar ao automático": apaga o período definido (grava só { v, s }), o relatório volta a abrir em out e a tela troca na hora', async () => {
  const t = await abre({ admin: true }); assert.deepEqual(arr(t.rxp._modelo().ms), MS); t.rxp.autoPer(); assert.equal(t.dl.n, 1); assert.equal(t.dl.t, 'Voltar ao período automático?'); assert.match(t.dl.x, /Apaga o período definido \(set\/2026 a dez\/2026\)\. O relatório volta a abrir em <b>out\/2026 a dez\/2026<\/b> \(a partir de out\/2026\)/);
  await t.dl.fn(); assert.equal(t.B.gravadas.length, 1); assert.deepEqual(Object.keys(t.B.gravadas[0].d).sort(), ['s', 'v'], 'sem a chave per'); assert.deepEqual(dup(t.B.gravadas[0].d.s['2026-10']), dup(SALDOS['2026-10']));
  assert.deepEqual(arr(t.rxp._modelo().ms), ['2026-10', '2026-11', '2026-12']); assert.match(t.html(), /id="rxp-permsg"[^>]*>✔ Período definido apagado: o relatório volta a abrir em out\/2026 a dez\/2026/); assert.ok(!/id="rxp-autoper"/.test(t.html()) && !/id="rxp-padrao"/.test(t.html()));
  assert.equal(t.rxp._saldos().per, null);
  const sem = await abre({ admin: true, perDef: null }); sem.rxp.autoPer(); assert.equal(sem.dl.n, 0, 'nada definido: nada a apagar');
});
test('CV · V81 · salvar os saldos digitados mantém o período definido (não o apaga)', async () => {
  const t = await abre({ admin: true });
  const c = t.campos()[0]; assert.ok(c, 'há campos de saldo'); c.value = '1.234,56'; t.rxp.sdIn(c.dataset.m); await t.rxp.sdSalva();
  assert.equal(t.B.gravadas.length, 1); assert.deepEqual(dup(t.B.gravadas[0].d.per), dup(PER_DEF()), 'o período definido segue no registro'); assert.equal(t.B.gravadas[0].d.s[c.dataset.m][c.dataset.c], 1234.56);
  assert.deepEqual(dup(t.rxp._saldos().per), dup(PER_DEF()));
});
test('CV · V81 · trava dupla e erros: quem não é administrador não abre a janela nem grava; perder o poder de administrador antes de confirmar não grava; erro do banco avisa sem mudar nada', async () => {
  const v = await abre({ perDef: null }); v.rxp.per('de', '2026-11'); await esperaP(); v.rxp.defPer(); v.rxp.autoPer(); assert.equal(v.dl.n, 0, 'visualizador: nada abre'); assert.equal(v.B.gravadas.length, 0);
  const v1 = await abre({}); assert.ok(v1.rxp._saldos().per, 'há período definido'); v1.rxp.autoPer(); v1.rxp.defPer(); assert.equal(v1.dl.n, 0, 'visualizador, mesmo com período definido: não abre a janela de voltar ao automático'); assert.equal(v1.B.gravadas.length, 0);
  const a = await abre({ perDef: null, admin: true }); a.rxp.per('de', '2026-11'); await esperaP(); a.rxp.defPer(); assert.equal(a.dl.n, 1); a.ctx.PERM.admin = false; await a.dl.fn(); assert.equal(a.B.gravadas.length, 0, 'sem ser administrador na hora de confirmar: não grava');
  const e = await abre({ perDef: null, admin: true, gravarErro: 'new row violates row-level security policy' }); e.rxp.per('de', '2026-11'); await esperaP(); e.rxp.defPer(); await e.dl.fn();
  assert.equal(e.B.gravadas.length, 0); assert.equal(e.rxp._saldos().per, null); assert.match(e.html(), /id="rxp-permsg"[^>]*>[^<]*rode o arquivo supabase\/rxp-saldos\.sql/); assert.match(e.html(), /id="rxp-permsg" class="mt-2 text-sm text-rose-600/, 'erro em vermelho'); assert.deepEqual(arr(e.rxp._modelo().ms), ['2026-11', '2026-12'], 'a tela continua como estava'); assert.ok(/id="rxp-defper"/.test(e.html()), 'o botão continua para tentar de novo');
  const l = await abre({ perDef: null, admin: true }); l.rxp.per('de', '2026-11'); await esperaP(); l.rxp.defPer(); l.ctx.BASE.ler = async () => { throw new Error('sem rede') }; await l.dl.fn(); assert.equal(l.B.gravadas.length, 0); assert.match(l.html(), /id="rxp-permsg"[^>]*>Não consegui salvar o período: [^<]*sem rede[^<]*nada foi gravado/);
});
test('CV · V81 · quem está com o relatório aberto vê o período que o administrador definir na próxima conferência (a cada 60 s); sem mudança nada é refeito', async () => {
  const t = await abre({ perDef: null }); assert.deepEqual(arr(t.rxp._modelo().ms), ['2026-10', '2026-11', '2026-12']); const m0 = t.rxp._modelo();
  await t.rxp._carrega(true); assert.equal(t.rxp._modelo(), m0, 'nada mudou: o modelo é o mesmo (a conferência não refaz a tela)');
  t.B.dados.per = { de: '2026-11', ate: '2026-12', em: '2026-12-09T20:00:00Z' }; await t.rxp._carrega(true);
  assert.deepEqual(arr(t.rxp._modelo().ms), ['2026-11', '2026-12'], 'a tela aberta adotou o período definido'); assert.match(t.html(), /padrão definido pelo administrador/);
  t.rxp.per('de', '2026-12'); await esperaP(); t.B.dados.per = { de: '2026-11', ate: '2026-12', em: '2026-12-09T20:00:00Z' }; await t.rxp._carrega(true); assert.deepEqual(arr(t.rxp._modelo().ms), ['2026-12'], 'a mesma publicação não volta a valer: a escolha da pessoa fica');
  t.B.dados.per = { de: '2026-10', ate: '2026-11', em: '2026-12-09T21:00:00Z' }; await t.rxp._carrega(true); assert.deepEqual(arr(t.rxp._modelo().ms), ['2026-10', '2026-11'], 'uma nova definição vale de novo, uma vez');
  /* a definição passa a ser igual ao que a pessoa já tem na tela: o período não muda, mas a marca "padrão definido" tem de aparecer (o registro mudou) */
  const u = await abre({ perDef: null, ls: { csd_rxp_v1: JSON.stringify({ v: 2, de: '2026-11', ate: '2026-12', pub: '' }) } }); assert.ok(!/padrão definido pelo administrador/.test(u.html())); assert.match(u.html(), /id="rxp-padrao"/);
  u.B.dados.per = { de: '2026-11', ate: '2026-12', em: 'nova' }; await u.rxp._carrega(true); assert.match(u.html(), /padrão definido pelo administrador/, 'a tela é refeita quando só o registro do período mudou'); assert.ok(!/id="rxp-padrao"/.test(u.html()));
});
test('CV · V81 · código: o relatório não segue mais o período da Programação (nem p.pub nem p.padrao); constantes do padrão; uma única base lida e gravada; index com versão nova', () => {
  const cod = ler('js/modulos/realizado_projetado.js').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(ler('js/modulos/realizado_projetado.js'), /const PADRAO_INI = '2026-10', PADRAO_N = 4;/); assert.ok(!/\bp\.pub\b|\bP\.padrao\b|\bp\.padrao\b/.test(cod), 'sem o período publicado nem o padrão da Programação');
  assert.match(cod, /const LS = 'csd_rxp_v1', LSV = 2;/); assert.match(cod, /rxp_saldos\.per|\bper: nova\b/); assert.ok(/PERM\.admin \|\| SALVANDO/.test(cod), 'gravaPer confere o administrador');
  const idx = ler('index.html'); for (const f of ['permissoes', 'fluxo_caixa', 'dashboard', 'realizado_projetado', 'main']) assert.ok(idx.includes('js/' + (f == 'permissoes' || f == 'main' ? 'core/' : 'modulos/') + f + '.js?v=20261216-dp"'), f); assert.equal((idx.match(/\?v=20261216-dp"/g) || []).length, 11, 'V95 (mesmo grupo da V87, sufixo novo; mais os 2 scripts do Contas a Receber, receber_dados.js e contas_receber.js, que entraram no grupo na V95): os 7 de sempre (5 de sempre + fluxo_modelo.js + lancamentos_origem.js; o teste da V82 exige o mesmo sufixo nos 3 da Programação) + os 2 scripts novos da Prestação de Contas (são 9 do grupo + os 2 do Contas a Receber = 11)'); assert.ok(!/\?v=20261212-d[ef]"/.test(idx), 'nenhum sufixo da V84/V85 sobrou');
  assert.match(ler('supabase/rxp-saldos.sql'), /per: \{ de, ate, em \}|rxp_saldos/);
});

/* ---------- pedido CW · V82 · os dois relatórios com a MESMA consolidação ---------- */
const tabLinhas = h => [...h.matchAll(/<tr class="border-t[^>]*>([\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => c[1].replace(/<[^>]+>/g, ''))), tabCab = h => [...h.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map(m => m[1]);
test('CW (8) · Realizado x Projetado e Programação consolidam do mesmo jeito: mesmas colunas (Origem por último), mesmas linhas, mesma ordem e o mesmo total (aqui com o sinal da célula) — mês a mês e no Total acumulado', async () => {
  const F = loadFluxo(); await F.fx.rxp(); F.fx.show(); const t = await abre(), semSinal = c => c.map((x, k) => k == 7 ? x.replace('-', '') : x), dd = c => c.map((x, k) => k == 0 ? x.split('-').reverse().join('/') : x);   /* o br() do ambiente de teste da Programação devolve a data ISO; no site é dd/mm/aaaa */
  for (const i of [0, 1, 2, 3, -1]) {
    F.fx.sai(i); const hp = F.L.mo.at(-1); t.rxp.dr('P', 'sai', i); const hr = t.modal.h;
    assert.deepEqual(arr(tabCab(hr)), arr(tabCab(hp)), 'mesmas colunas (coluna ' + i + ')'); assert.equal(tabCab(hr).at(-1), 'Origem');
    const a = tabLinhas(hp).map(dd), b = tabLinhas(hr); assert.ok(a.length > 0, 'há lançamentos'); assert.deepEqual(b.map(semSinal), a, 'mesmas linhas, na mesma ordem (coluna ' + i + ')');
    const tp = /total <b>R\$ ([\d.,]+)<\/b>/.exec(hp)[1], tr = /total <b class="tabular-nums[^"]*">-?([\d.,]+)<\/b>/.exec(hr)[1]; assert.equal(r2(parseFloat(tr.replace(/\./g, '').replace(',', '.'))), r2(parseFloat(tp)), 'mesmo total (coluna ' + i + ')');
    assert.equal((hr.match(/>TOTVS<\/span>/g) || []).length, a.filter(c => c.at(-1) == 'TOTVS').length); assert.equal((hr.match(/>Outras Fontes<\/span>/g) || []).length, a.filter(c => c.at(-1) == 'Outras Fontes').length);
  }
});
test('CW (8) · a ORIGEM não decide o que é realizado ou projetado: a ND de setembro (Outras Fontes) é PROJETADA em setembro e a mesma ND PAGA em dezembro é REALIZADA em dezembro (vem do Dashboard, sem origem TOTVS/Outras Fontes); projetado = TOTVS + Outras Fontes, sem dedupe', async () => {
  const t = await abre(), M = t.rxp._modelo(), nd = 'c' + M.cats.findIndex(c => c.k == 'Nota de Débito');
  t.rxp.dr('P', nd, 0); const hp = t.modal.h; assert.ok(hp.includes('CONSORCIADA X') && hp.includes('>Outras Fontes</span>') && hp.includes('-12.345,67'), 'projetada em setembro, origem Outras Fontes'); assert.match(hp, /Todas as origens<span[^>]*>1 lançamento · -12\.345,67/);
  const ndr = 'c' + M.cats.findIndex(c => c.k == 'Nota de Débito'); t.rxp.dr('R', ndr, 3); const hr = t.modal.h; assert.ok(hr.includes('12.345,67') && hr.includes('03/12/2026') && !hr.includes('>Origem</th>') && !/rxp-do-/.test(hr), 'realizada em dezembro: lançamento do Dashboard, sem origem de Programação');
  t.rxp.dr('R', ndr, 0); assert.equal(t.modal.h, hr, 'setembro não tem a ND realizada: nada abre (a janela anterior fica)');
});
test('CW (3)(5) · Projetado: Outras Fontes e TOTVS com o mesmo fornecedor, data e valor são DUAS linhas (nada deduplica entre origens) e a soma continua igual à célula da tabela', async () => {
  const pub = PUB(); pub.O.push(['FORN A', 'SETOR', 'COLAB', '2026-09-10', 100000.10, 'Folha e Benefícios', 'igual ao da TOTVS']);
  const t = await abre({ f: { pub } }), M = t.rxp._modelo(), fo = 'c' + M.cats.findIndex(c => c.k == 'Folha e Benefícios');
  t.rxp.dr('P', fo, 0); const h = t.modal.h, ls = tabLinhas(h); assert.equal(ls.length, 2); assert.deepEqual(ls.map(c => c.at(-1)).sort(), ['Outras Fontes', 'TOTVS']); assert.ok(ls.every(c => c[1] == 'FORN A' && c[0] == '10/09/2026' && c[5] != ''));
  assert.match(h, /✔ confere com a tabela/, 'a soma das duas bate com a célula do Projetado (que sempre somou as duas)'); assert.match(h, /total <b class="tabular-nums[^"]*">-200\.000,20<\/b>/);
});

/* =====================================================================================================================================================================
   V83 · pedido CX — “só o saldo inicial”: o administrador digita o saldo de banco com que as projeções começam (ex.: out/2026 = fim de set/2026, nas duas contas) e o saldo realizado dos meses seguintes
   varia pelo SALDO ACUMULADO (= SALDO INICIAL + SALDO DO PERÍODO); o SALDO INICIAL do mês seguinte é o SALDO ACUMULADO do mês anterior; o gráfico “Saldo de Caixa Acumulado” acompanha.
   Dados FICTÍCIOS (os mesmos de cima, mais minipreços sintéticos para a virada de ano), inclusive a ND de setembro paga em dezembro. O esperado é calculado AQUI, em centavos inteiros, direto das linhas do Dashboard.
   ===================================================================================================================================================================== */
const encadeia = (ini0, meses) => { let a = cents(ini0); const o = {}; meses.forEach(m => { const i = a; a += cents(EXP.ent[m]) - cents(EXP.sai[m]); o[m] = { ini: i / 100, acc: a / 100 } }); return o };
const INI0 = r2(SALDOS['2026-09'][PRINC] + SALDOS['2026-09'][BEOP]), E3 = encadeia(INI0, ['2026-10', '2026-11', '2026-12']), RXI = { modo: 'ini', iniM: '2026-10' };
test('CX · modelo: só o saldo inicial → SALDO ACUMULADO = inicial + saldo do período e o SALDO INICIAL do mês seguinte é o acumulado do anterior (tabela e gráfico); o saldo digitado dos outros meses não vale; a ND de setembro paga em dezembro entra em dezembro', async () => {
  const { rxp, P, D } = await modelo(), M = rxp.calc(P, D, { hoje: HOJE, saldos: SALDOS, ...RXI });
  assert.equal(M.modo, 'ini'); assert.equal(M.saldos.modo, 'ini'); assert.equal(M.saldos.iniM, '2026-10'); assert.equal(M.saldos.iniAnt, '2026-09'); assert.equal(M.saldos.iniV, INI0); assert.deepEqual(arr(M.saldos.antes), ['2026-09'], 'set é anterior ao saldo inicial: fica sem saldo'); assert.deepEqual(arr(M.saldos.falta), []); assert.equal(M.saldos.antPrecisa, false);
  assert.deepEqual(arr(M.lin.acc.R), [null, E3['2026-10'].acc, E3['2026-11'].acc, E3['2026-12'].acc], 'saldo acumulado realizado encadeado'); assert.deepEqual(arr(M.lin.ini.R), [null, INI0, E3['2026-10'].acc, E3['2026-11'].acc], 'o inicial do mês seguinte é o acumulado do anterior');
  [1, 2, 3].forEach(i => { assert.equal(r2(M.lin.ini.R[i] + M.lin.sal.R[i]), M.lin.acc.R[i], 'inicial + saldo do período = acumulado ' + MS[i]); if (i < 3) assert.equal(M.lin.ini.R[i + 1], M.lin.acc.R[i]) });
  assert.deepEqual(arr(M.G.saldoR), arr(M.lin.acc.R), 'o gráfico Saldo de Caixa Acumulado recebe o mesmo saldo da tabela'); assert.deepEqual(arr(M.G.saldoP), MS.map(m => EXP.accP[m]), 'o projetado continua o da Programação');
  assert.notEqual(M.lin.acc.R[1], r2(SALDOS['2026-10'][PRINC] + SALDOS['2026-10'][BEOP]), 'o fechamento digitado de out NÃO é usado neste modo'); assert.equal(M.lin.acc.T.R, E3['2026-12'].acc, 'Total acumulado = o do último mês'); assert.equal(M.lin.acc.T.P, EXP.accP['2026-12']); assert.equal(M.lin.ini.T.R, null, 'o 1º mês com realizado (set) é anterior ao saldo inicial');
  assert.deepEqual(arr(M.mes.map(x => x.acc == null ? 0 : 1)), [0, 1, 1, 1]); assert.equal(M.mes[3].parcial, true, 'dezembro segue parcial: o saldo vai só até o que o Dashboard tem');
  const nd = M.cats.find(c => c.k == 'Nota de Débito'); assert.equal(nd.P[0], -12345.67, 'projetada em setembro'); assert.equal(nd.R[0], 0); assert.equal(nd.R[3], -12345.67, 'realizada em dezembro'); assert.equal(M.lin.sai.R[3], -62345.67); assert.equal(M.lin.acc.R[3], r2(E3['2026-11'].acc + 100000 - 62345.67), 'o saldo de dezembro já tem a ND paga');
  const M0 = rxp.calc(P, D, { hoje: HOJE, saldos: SALDOS }); assert.equal(M0.modo, 'mes', 'sem modo = o de cada mês'); assert.deepEqual(arr(M0.lin.acc.R), MS.map(m => EXP.acc[m]), 'e nada mudou nele'); assert.equal(M0.saldos.iniV, null);
  const M1 = rxp.calc(P, D, { hoje: HOJE, saldos: SALDOS, modo: 'mes', iniM: '2026-10' }); assert.deepEqual(arr(M1.lin.acc.R), arr(M0.lin.acc.R), 'iniM sem modo ini é ignorado');
});
test('CX · modelo: período que começa DEPOIS do saldo inicial (o encadeamento passa por meses fora da tela) e período antes dele', async () => {
  const { fx, dash, rxp } = await (async () => { const { fx } = loadFluxo(), { dash } = loadDash(), { rxp } = loadRxp({ fx, dash }); return { fx, dash, rxp } })(), D = await dash.rxp(FILTRO);
  const P2 = await fx.rxp('2026-11', '2026-12'), M2 = rxp.calc(P2, D, { hoje: HOJE, saldos: SALDOS, ...RXI });
  assert.deepEqual(arr(M2.lin.ini.R), [E3['2026-10'].acc, E3['2026-11'].acc], 'nov começa no acumulado de out, que não está na tela'); assert.deepEqual(arr(M2.lin.acc.R), [E3['2026-11'].acc, E3['2026-12'].acc]); assert.equal(M2.lin.ini.T.R, E3['2026-10'].acc); assert.deepEqual(arr(M2.saldos.antes), []);
  const P3 = await fx.rxp('2026-09', '2026-10'), M3 = rxp.calc(P3, D, { hoje: HOJE, saldos: SALDOS, modo: 'ini', iniM: '2026-11' });
  assert.deepEqual(arr(M3.lin.acc.R), [null, null], 'nenhum mês é de nov em diante'); assert.deepEqual(arr(M3.saldos.antes), ['2026-09', '2026-10']); assert.equal(M3.lin.acc.T.R, null);
});
/* minipreços sintéticos (sem Programação nem Dashboard): só o que o encadeamento precisa */
const miniP = ms => ({ meses: ms, R: { CT: [], cat: {}, ini: ms.map(() => null), ent: ms.map(() => 0), sai: ms.map(() => 0), sal: ms.map(() => 0), acc: ms.map(() => null) } });
const miniD = meses => ({ meses, cats: {}, ate: '2027-02-28', plano: [] });
test('CX · encadeamento: vira o ano (dez → jan), centavos exatos, para no primeiro mês sem realizado e não pula mês faltando no meio', async () => {
  const { rxp } = await modelo(), s = { '2026-11': { [PRINC]: 1000.1, [BEOP]: 2000.2 } }, ms = ['2026-12', '2027-01', '2027-02', '2027-03'];
  const D = miniD({ '2026-12': { ent: 100.1, sai: 50.2 }, '2027-01': { ent: 0.2, sai: 0.1 }, '2027-02': { ent: 10, sai: 0 } }), M = rxp.calc(miniP(ms), D, { hoje: '2027-02-20', saldos: s, modo: 'ini', iniM: '2026-12' });
  assert.deepEqual(arr(M.lin.ini.R), [3000.3, 3050.2, 3050.3, null]); assert.deepEqual(arr(M.lin.acc.R), [3050.2, 3050.3, 3060.3, null], 'jan → fev passa pela virada do ano sem erro de centavo; mar sem realizado = –');
  assert.equal(M.lin.acc.T.R, 3060.3); assert.equal(M.lin.ini.T.R, 3000.3);
  const B = rxp.calc(miniP(ms), miniD({ '2026-12': { ent: 100.1, sai: 50.2 }, '2027-02': { ent: 10, sai: 0 } }), { hoje: '2027-02-20', saldos: s, modo: 'ini', iniM: '2026-12' });
  assert.deepEqual(arr(B.lin.acc.R), [3050.2, null, null, null], 'mês sem nada no Dashboard quebra a cadeia: os seguintes ficam –, em vez de herdar um saldo errado');
  const neg = rxp.calc(miniP(ms), D, { hoje: '2027-02-20', saldos: { '2026-11': { [PRINC]: -500, [BEOP]: 100 } }, modo: 'ini', iniM: '2026-12' }); assert.equal(neg.lin.ini.R[0], -400, 'saldo inicial negativo vale'); assert.equal(neg.lin.acc.R[0], -350.1);
});
test('CX · saldo inicial incompleto ou fora do lugar: uma conta só, mês de início inválido (vale o 1º do período), início depois do fim do período, base do Dashboard que acaba no meio', async () => {
  const { rxp, P, D } = await modelo(), um = rxp.calc(P, D, { hoje: HOJE, saldos: { '2026-09': { [PRINC]: 1 } }, ...RXI });
  assert.equal(um.saldos.iniV, null); assert.deepEqual(arr(um.saldos.iniFalta), [BEOP]); assert.ok(um.lin.acc.R.every(v => v == null), 'sem as duas contas não há saldo'); assert.equal(um.saldos.algum, true);
  assert.equal(um.saldos.antPrecisa, false, 'neste modo o mês anterior ao período não é cobrado'); const so11 = rxp.calc(P, D, { hoje: HOJE, saldos: { '2026-11': { [PRINC]: 1, [BEOP]: 2 } }, ...RXI }); assert.equal(so11.saldos.algum, false, 'saldo digitado em OUTRO mês não é saldo inicial'); assert.equal(so11.saldos.antPrecisa, false);
  const vazio = rxp.calc(P, D, { hoje: HOJE, saldos: {}, ...RXI }); assert.equal(vazio.saldos.algum, false); assert.ok(vazio.lin.acc.R.every(v => v == null)); assert.ok(vazio.lin.ini.R.every(v => v == null));
  const ruim = rxp.calc(P, D, { hoje: HOJE, saldos: { '2026-08': SALDOS['2026-08'] }, modo: 'ini', iniM: '2026-13' }); assert.equal(ruim.saldos.iniM, '2026-09', 'início inválido = 1º mês do período'); assert.equal(ruim.lin.ini.R[0], r2(SALDOS['2026-08'][PRINC] + SALDOS['2026-08'][BEOP]));
  const sem = rxp.calc(P, D, { hoje: HOJE, saldos: { '2026-08': SALDOS['2026-08'] }, modo: 'ini' }); assert.equal(sem.saldos.iniM, '2026-09'); assert.equal(sem.lin.ini.R[0], ruim.lin.ini.R[0]);
  const longe = rxp.calc(P, D, { hoje: HOJE, saldos: { '2027-02': { [PRINC]: 5, [BEOP]: 6 } }, modo: 'ini', iniM: '2027-03' }); assert.ok(longe.lin.acc.R.every(v => v == null)); assert.deepEqual(arr(longe.saldos.antes), MS);
  const curto = await modelo({ hoje: '2026-10-20', d: { dados: { ...DADOS(), r: DADOS().r.filter(r => r[1] <= '2026-10-31') } } }), mc = curto.rxp.calc(curto.P, curto.D, { hoje: '2026-10-20', saldos: SALDOS, ...RXI });
  assert.deepEqual(arr(mc.lin.acc.R.map(v => v == null)), [true, false, true, true], 'a base do Dashboard vai só até out: nov e dez ficam sem saldo (nada é inventado)'); assert.equal(mc.mes[1].parcial, true);
});

/* ---------- tela: o quadro do administrador, salvar, quem não é administrador ---------- */
const selIni = h => (/<select id="rxp-sd-inim"[\s\S]*?<\/select>/.exec(h) || [''])[0];   /* só o seletor do saldo inicial: o De/Até do período também tem <option selected> */
const radio = (h, v) => new RegExp('id="rxp-sd-modo-' + v + '" value="' + v + '" checked').test(h);
test('CX · quadro: opção “Digitar só o saldo inicial” (padrão continua “cada mês”); escolher é rascunho — nada é gravado nem recalculado até “Salvar saldos”; o mês do saldo inicial pode ser trocado; “Descartar” volta', async () => {
  const t = await abre({ admin: true, perDef: null }), q0 = t.html();
  assert.ok(radio(q0, 'mes') && !radio(q0, 'ini'), 'abre no modo de cada mês'); assert.match(q0, /Digitar o saldo de cada mês<\/b><span class="block[^>]*>o fechamento de cada mês, como antes/); assert.match(q0, /Digitar só o saldo inicial<\/b><span class="block[^>]*>os meses seguintes variam pelo SALDO ACUMULADO/); assert.match(q0, /<fieldset id="rxp-sd-modo"[^>]*><legend class="sr-only">Como lançar o saldo bancário real<\/legend>/);
  assert.match(q0, /💰 Saldo bancário real \(fechamento do mês\)/); assert.equal(t.campos().length, 8, '4 linhas (set + out a dez) × 2 contas'); assert.ok(!/id="rxp-sd-inim"/.test(q0)); assert.ok(!/id="rxp-dica-saldo"/.test(q0));
  t.rxp.sdModo('ini'); const q1 = t.html();
  assert.ok(radio(q1, 'ini') && !radio(q1, 'mes')); assert.equal(t.B.gravadas.length, 0, 'só escolher não grava'); assert.equal(t.rxp._modelo().modo, 'mes', 'nem recalcula a tela'); assert.match(q1, /Escolha feita: clique em “Salvar saldos” para valer para todos os usuários\./);
  assert.match(q1, /💰 Saldo bancário real \(saldo inicial\)/); assert.match(q1, /saldo inicial de out\/2026 digitado/); assert.match(q1, /<select id="rxp-sd-inim"[^>]*onchange="rxp\.sdIniM\(this\.value\)">/); assert.match(selIni(q1), /<option value="2026-10" selected>out\/2026<\/option>/); assert.match(q1, /= saldo de banco no fim de set\/2026/);
  assert.deepEqual(t.campos().map(c => [c.dataset.m, c.dataset.c]), [['2026-09', PRINC], ['2026-09', BEOP]], 'uma linha só: o fechamento do mês anterior ao saldo inicial'); assert.equal(t.campo(idc('2026-09', PRINC)).value, brn(SALDOS['2026-09'][PRINC]), 'o que já estava digitado para set aparece');
  assert.match(q1, /id="rxp-sdt-2026-09">2\.150\.000,15</); assert.match(q1, /aria-label="Saldo inicial de out\/2026 \(fim de set\/2026\) da conta Principal 13010565"/); assert.match(q1, /Os meses seguintes são <b>calculados<\/b>: SALDO ACUMULADO = SALDO INICIAL \+ SALDO DO PERÍODO/);
  const opts = [...q1.match(/<select id="rxp-sd-inim"[\s\S]*?<\/select>/)[0].matchAll(/<option value="([^"]+)"/g)].map(m => m[1]); assert.deepEqual(opts, MS, 'os meses da Programação');
  t.rxp.sdIniM('x'); t.rxp.sdIniM('2026-13'); assert.match(selIni(t.html()), /<option value="2026-10" selected>/, 'mês inválido é ignorado'); assert.ok(!/2026-13|value="x"/.test(selIni(t.html())), 'e não vira opção');
  t.rxp.sdIniM('2026-11'); const q2 = t.html(); assert.match(selIni(q2), /<option value="2026-11" selected>nov\/2026<\/option>/); assert.match(q2, /= saldo de banco no fim de out\/2026/); assert.deepEqual(t.campos().map(c => c.dataset.m), ['2026-10', '2026-10']); assert.equal(t.campo(idc('2026-10', BEOP)).value, brn(SALDOS['2026-10'][BEOP]));
  t.rxp.sdDesc(); const q3 = t.html(); assert.ok(radio(q3, 'mes') && !radio(q3, 'ini')); assert.equal(t.campos().length, 8); assert.equal(t.B.gravadas.length, 0);
  t.rxp.sdModo('xyz'); assert.ok(radio(t.html(), 'mes'), 'valor desconhecido é ignorado');
});
test('CX · salvar o modo: grava { v, s, modo:"ini", iniM } (valores digitados e período preservados), recalcula a tela, quem não é administrador vê o saldo calculado sem o quadro; voltar ao modo de cada mês tira modo/iniM do registro', async () => {
  const t = await abre({ admin: true, perDef: null }); t.rxp.sdModo('ini'); await t.rxp.sdSalva();
  assert.equal(t.B.gravadas.length, 1); const g = t.B.gravadas[0]; assert.equal(g.k, 'rxp_saldos'); assert.equal(g.a, 'Saldos bancários (digitado)'); assert.deepEqual(Object.keys(g.d).sort(), ['iniM', 'modo', 's', 'v']); assert.equal(g.d.modo, 'ini'); assert.equal(g.d.iniM, '2026-10'); assert.equal(g.d.v, 1);
  assert.deepEqual(dup(g.d.s), dup(SALDOS), 'só mudou o modo: nenhum saldo digitado foi tocado');
  const M = t.rxp._modelo(); assert.equal(M.modo, 'ini'); assert.deepEqual(arr(M.ms), ['2026-10', '2026-11', '2026-12']); assert.deepEqual(arr(M.lin.acc.R), [E3['2026-10'].acc, E3['2026-11'].acc, E3['2026-12'].acc]); assert.deepEqual(arr(M.lin.ini.R), [INI0, E3['2026-10'].acc, E3['2026-11'].acc]); assert.equal(M.lin.ini.T.R, INI0, 'o Total acumulado parte do saldo inicial');
  const h = t.html(); assert.match(h, /✔ Modo salvo\. O saldo realizado agora varia pelo SALDO ACUMULADO a partir do saldo inicial de out\/2026\./); assert.match(h, /id="rxp-dica-saldo"[^>]*>Saldo realizado calculado a partir do saldo inicial de <b>out\/2026<\/b>/); assert.ok(radio(h, 'ini'));
  assert.match(h, /Saldo realizado: calculado a partir do saldo inicial de out\/2026 \(saldo bancário digitado, contas Principal 13010565 e Beop 13010584\) \+ entradas − saídas de cada mês · Projetado/); assert.match(h, /id="rxp-fonte" title="Saldo realizado calculado: o administrador digitou só o saldo inicial de out\/2026/);
  assert.ok(!/Falta o <b>saldo bancário real<\/b>/.test(h), 'neste modo não se cobra o saldo de cada mês');
  /* outra pessoa (sem ser administrador) abre o relatório e vê o saldo calculado, sem o quadro */
  const v = await abre({ perDef: null, saldos: g.d.s, reg: { modo: g.d.modo, iniM: g.d.iniM } }); assert.ok(!/id="rxp-sd"/.test(v.html())); assert.deepEqual(arr(v.rxp._modelo().lin.acc.R), arr(M.lin.acc.R)); assert.match(v.html(), /id="rxp-dica-saldo"/);
  /* voltar ao modo de cada mês: o registro deixa de ter modo e iniM, e os saldos digitados continuam valendo */
  t.rxp.sdModo('mes'); await t.rxp.sdSalva(); assert.equal(t.B.gravadas.length, 2); const g2 = t.B.gravadas[1]; assert.deepEqual(Object.keys(g2.d).sort(), ['s', 'v'], 'sem modo nem iniM'); assert.deepEqual(dup(g2.d.s), dup(SALDOS));
  assert.equal(t.rxp._modelo().modo, 'mes'); assert.deepEqual(arr(t.rxp._modelo().lin.acc.R), ['2026-10', '2026-11', '2026-12'].map(m => EXP.acc[m]), 'volta ao fechamento digitado de cada mês'); assert.match(t.html(), /✔ Modo salvo\. O saldo realizado volta a ser o fechamento digitado de cada mês\./);
  assert.ok(!/id="rxp-dica-saldo"/.test(t.html()));
  const u = await abre({ admin: true, perDef: null }); await u.rxp.sdSalva(); assert.equal(u.B.gravadas.length, 0, 'sem mudar nada, não grava'); u.rxp.sdModo('mes'); await u.rxp.sdSalva(); assert.equal(u.B.gravadas.length, 0, 'escolher o modo que já vale não é mudança'); assert.match(u.html(), /Nenhuma alteração para salvar\./);
});
test('CX · com o modo ativo: digitar o saldo inicial e salvar mantém o modo e os outros meses; trocar o mês do saldo inicial grava iniM; “Definir período para todos” também mantém o modo', async () => {
  const t = await abre({ admin: true, perDef: null, reg: RXI });
  assert.ok(radio(t.html(), 'ini')); assert.match(t.html(), /saldo inicial de out\/2026 digitado/); assert.deepEqual(t.campos().map(c => c.dataset.m), ['2026-09', '2026-09']);
  digita(t, '2026-09', PRINC, '2.000.000,00'); assert.equal(t.els['rxp-sdt-2026-09'].textContent, brn(2000000 + SALDOS['2026-09'][BEOP]), 'o total acompanha ao digitar'); await t.rxp.sdSalva();
  const g = t.B.gravadas[0]; assert.deepEqual(Object.keys(g.d).sort(), ['iniM', 'modo', 's', 'v']); assert.equal(g.d.modo, 'ini'); assert.equal(g.d.iniM, '2026-10'); assert.equal(g.d.s['2026-09'][PRINC], 2000000); assert.equal(g.d.s['2026-09'][BEOP], SALDOS['2026-09'][BEOP]); assert.deepEqual(dup(g.d.s['2026-10']), dup(SALDOS['2026-10']), 'os outros meses ficam');
  assert.match(t.html(), /✔ Saldos salvos \(1 valor alterado\)\./); assert.ok(!/Modo salvo/.test(t.html())); const ini1 = r2(2000000 + SALDOS['2026-09'][BEOP]); assert.equal(t.rxp._modelo().lin.ini.R[0], ini1); assert.equal(t.rxp._modelo().lin.acc.R[0], encadeia(ini1, ['2026-10'])['2026-10'].acc);
  t.rxp.sdIniM('2026-11'); digita(t, '2026-10', PRINC, '1.000,00'); digita(t, '2026-10', BEOP, '2.000,00'); await t.rxp.sdSalva(); const g2 = t.B.gravadas[1]; assert.equal(g2.d.modo, 'ini'); assert.equal(g2.d.iniM, '2026-11'); assert.deepEqual(dup(g2.d.s['2026-10']), { [PRINC]: 1000, [BEOP]: 2000 });
  assert.deepEqual(arr(t.rxp._modelo().mes.map(x => x.acc == null)), [true, false, false], 'out fica antes do saldo inicial de nov: sem saldo; nov e dez são calculados'); assert.equal(t.rxp._modelo().lin.ini.R[1], 3000); assert.match(t.html(), /saldo inicial de nov\/2026\./);
  t.rxp.per('de', '2026-11'); await esperaP(); t.rxp.defPer(); await t.dl.fn(); const g3 = t.B.gravadas[2]; assert.deepEqual(Object.keys(g3.d).sort(), ['iniM', 'modo', 'per', 's', 'v']); assert.equal(g3.d.modo, 'ini'); assert.equal(g3.d.iniM, '2026-11'); assert.equal(g3.d.per.de, '2026-11');
  assert.equal(t.rxp._saldos().modo, 'ini'); t.rxp.autoPer(); await t.dl.fn(); const g4 = t.B.gravadas[3]; assert.deepEqual(Object.keys(g4.d).sort(), ['iniM', 'modo', 's', 'v'], 'apagar o período também mantém o modo');
});
test('CX · outro administrador mudou o modo no meio-tempo: salvar só valores não desfaz o modo dele; e o carimbo do relatório muda quando o modo muda', async () => {
  const t = await abre({ admin: true, perDef: null }); t.B.dados.modo = 'ini'; t.B.dados.iniM = '2026-11';   /* outro administrador escolheu “só o saldo inicial” de nov */
  digita(t, '2026-12', PRINC, '1'); digita(t, '2026-12', BEOP, '2'); await t.rxp.sdSalva(); const g = t.B.gravadas[0]; assert.equal(g.d.modo, 'ini', 'o modo gravado pelo outro fica'); assert.equal(g.d.iniM, '2026-11'); assert.deepEqual(dup(g.d.s['2026-12']), { [PRINC]: 1, [BEOP]: 2 });
  const w = await abre({ perDef: null }); assert.equal(w.rxp._modelo().modo, 'mes'); w.B.dados.modo = 'ini'; w.B.dados.iniM = '2026-10'; await w.rxp._carrega(true); assert.equal(w.rxp._modelo().modo, 'ini', 'a atualização automática (60 s) enxerga a mudança de modo'); assert.equal(w.rxp._saldos().iniM, '2026-10');
});
test('CX · quem não é administrador não escolhe o modo nem o mês: as funções não fazem nada (nem redesenham)', async () => {
  const t = await abre({ perDef: null }), n = t.charts.length, h = t.html(); t.rxp.sdModo('ini'); t.rxp.sdIniM('2026-11'); assert.equal(t.charts.length, n, 'nada foi redesenhado'); assert.equal(t.html(), h); assert.equal(t.rxp._modelo().modo, 'mes'); await t.rxp.sdSalva(); assert.equal(t.B.gravadas.length, 0);
});
test('CX · registro malformado: modo desconhecido vale “cada mês”; modo ini sem mês ou com mês inválido usa o 1º mês do período; nada quebra', async () => {
  for (const reg of [{ modo: 'xyz', iniM: '2026-10' }, { modo: 7 }, { modo: null }]) { const t = await abre({ perDef: null, reg }); assert.equal(t.rxp._modelo().modo, 'mes', JSON.stringify(reg)); assert.equal(t.rxp._saldos().modo, 'mes'); assert.equal(t.rxp._saldos().iniM, ''); assert.match(t.html(), /id="rxp-tab"/) }
  for (const reg of [{ modo: 'ini' }, { modo: 'ini', iniM: '2026-13' }, { modo: 'ini', iniM: 5 }]) { const t = await abre({ perDef: null, reg }); assert.equal(t.rxp._saldos().modo, 'ini'); assert.equal(t.rxp._saldos().iniM, '', JSON.stringify(reg)); assert.equal(t.rxp._modelo().saldos.iniM, '2026-10', 'sem mês válido: o 1º do período'); assert.deepEqual(arr(t.rxp._modelo().lin.acc.R), ['2026-10', '2026-11', '2026-12'].map(m => E3[m].acc)) }
  const a = await abre({ admin: true, perDef: null, reg: { modo: 'ini' } }); assert.match(selIni(a.html()), /<option value="2026-10" selected>/, 'o quadro propõe o início do período padrão');
});
test('CX · gráfico “Saldo de Caixa Acumulado”: o Realizado é o saldo calculado (vazio antes do saldo inicial), o Projetado não muda, e o tooltip diz “calculado” só neste modo', async () => {
  const t = await abre({ perDef: null, reg: RXI }), cfg = t.charts[t.charts.length - 2].cfg, [re, pr] = cfg.data.datasets;
  assert.deepEqual(arr(cfg.data.labels), ['out/2026', 'nov/2026', 'dez/2026']); assert.deepEqual(arr(re.data), ['2026-10', '2026-11', '2026-12'].map(m => E3[m].acc), 'colunas do Realizado = SALDO ACUMULADO da tabela'); assert.deepEqual(arr(pr.data), ['2026-10', '2026-11', '2026-12'].map(m => EXP.accP[m]));
  const lab = cfg.options.plugins.tooltip.callbacks.label; assert.equal(lab({ dataset: re, parsed: { y: E3['2026-11'].acc }, datasetIndex: 0, dataIndex: 1 }), 'Realizado: ' + brl(E3['2026-11'].acc) + ' (calculado)');
  assert.equal(lab({ dataset: re, parsed: { y: E3['2026-12'].acc }, datasetIndex: 0, dataIndex: 2 }), 'Realizado: ' + brl(E3['2026-12'].acc) + ' (calculado) (realizado até 08/12, mês em andamento)'); assert.equal(lab({ dataset: pr, parsed: { y: EXP.accP['2026-11'] }, datasetIndex: 1, dataIndex: 1 }), 'Projetado: ' + brl(EXP.accP['2026-11']), 'o projetado não é “calculado”');
  assert.match(t.html(), /aria-label="Gráfico de colunas do saldo de caixa acumulado[^"]*O saldo realizado é calculado a partir do saldo inicial de out\/2026\./);
  const lg = await abre({ reg: RXI }), c2 = lg.charts[lg.charts.length - 2].cfg, r2d = c2.data.datasets[0]; assert.deepEqual(arr(c2.data.labels), MS.map(m => PERL(m))); assert.equal(r2d.data[0], null, 'set é anterior ao saldo inicial: sem coluna'); assert.equal(c2.options.plugins.tooltip.callbacks.label({ dataset: r2d, parsed: { y: null }, datasetIndex: 0, dataIndex: 0 }), 'Realizado: –');
  const m0 = await abre({ perDef: null }), c0 = m0.charts[m0.charts.length - 2].cfg; assert.ok(!/calculado/.test(c0.options.plugins.tooltip.callbacks.label({ dataset: c0.data.datasets[0], parsed: { y: 1 }, datasetIndex: 0, dataIndex: 1 })), 'no modo de cada mês nada mudou'); assert.deepEqual(arr(c0.data.datasets[0].data), ['2026-10', '2026-11', '2026-12'].map(m => EXP.acc[m]));
});
const PERL = m => ({ '2026-09': 'set/2026', '2026-10': 'out/2026', '2026-11': 'nov/2026', '2026-12': 'dez/2026' })[m];
test('CX · avisos do saldo inicial: falta o saldo inicial (ou uma das contas), meses antes dele ficam sem saldo; o administrador é mandado ao quadro e os demais, a pedir ao administrador; o modo não cobra o saldo de cada mês', async () => {
  const sem = await abre({ perDef: null, reg: RXI, saldos: {} }), h = sem.html();
  assert.match(h, /⚠ Falta o <b>saldo inicial de out\/2026<\/b> \(saldo de banco no fim de set\/2026, nas duas contas\): sem ele o saldo realizado fica “–”\. Peça ao administrador para digitar\./); assert.ok(!/Ainda não há <b>saldo bancário real<\/b>/.test(h), 'não é o aviso do modo de cada mês'); assert.ok(sem.rxp._modelo().lin.acc.R.every(v => v == null));
  const adm = await abre({ perDef: null, reg: RXI, saldos: {}, admin: true }); assert.match(adm.html(), /Digite no quadro “Saldo bancário real” logo abaixo dos avisos\./); assert.ok(!/Peça ao administrador/.test(adm.html()));
  const um = await abre({ perDef: null, reg: RXI, saldos: { '2026-09': { [PRINC]: 5 } } }); assert.match(um.html(), /nas duas contas\) — falta Beop 13010584: sem ele o saldo realizado fica “–”/);
  const antes = await abre({ reg: RXI }); assert.match(antes.html(), /⚠ O saldo inicial foi lançado para <b>out\/2026<\/b>: set\/2026 fica sem saldo realizado \(“–”\)\./); assert.ok(!/Falta o <b>saldo bancário real<\/b> de/.test(antes.html()) && !/mês anterior ao período/.test(antes.html()));
  const dois = await abre({ reg: { modo: 'ini', iniM: '2026-11' }, saldos: { '2026-10': { [PRINC]: 1, [BEOP]: 2 } } }); assert.match(dois.html(), /set\/2026, out\/2026 ficam sem saldo realizado/);
  const ok = await abre({ perDef: null, reg: RXI }); assert.ok(!/⚠ (Falta o <b>saldo inicial|O saldo inicial foi lançado)/.test(ok.html()), 'com o saldo inicial digitado e o período a partir dele, nenhum aviso de saldo');
  const mes = await abre({ perDef: null, saldos: {} }); assert.match(mes.html(), /Ainda não há <b>saldo bancário real<\/b> digitado/, 'o modo de cada mês mantém os avisos de sempre');
});
const JSZ = require('../js/vendor/jszip.min.js');
const xlTexto = async b => { const z = await JSZ.loadAsync(b); let t = ''; for (const n of Object.keys(z.files)) if (/\.xml$/.test(n)) t += '\n' + await z.file(n).async('string'); return t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>') };
test('CX · Excel (gerador de verdade): no modo “só o saldo inicial” traz o saldo inicial digitado e o saldo calculado mês a mês; no modo de cada mês continua o quadro de sempre', async () => {
  const t = await abre({ perDef: null, reg: RXI, saida: true }); await t.rxp.xl(); assert.equal(t.saved.length, 1); assert.equal(t.saved[0].n, 'realizado_x_projetado_2026-10_a_2026-12.xlsx'); assert.ok(!(t.els['rxp-exp'] && t.els['rxp-exp'].textContent), 'sem erro na tela');
  const x = await xlTexto(t.saved[0].b);
  for (const f of ['Saldo inicial digitado e saldo realizado calculado', 'Saldo acumulado (calculado)', 'Total (saldo inicial digitado)', 'set/2026 (saldo inicial de out/2026)', 'Saldo realizado calculado a partir do saldo inicial de out/2026', 'Saldo realizado: calculado a partir do saldo inicial de out/2026']) assert.ok(x.includes(f), 'falta no Excel: ' + f);
  assert.ok(!x.includes('Saldo bancário real digitado (fechamento do mês)'), 'o título do quadro de cada mês não aparece neste modo');
  for (const v of [INI0, E3['2026-10'].acc, E3['2026-11'].acc, E3['2026-12'].acc]) assert.ok(x.includes('<v>' + v + '</v>'), 'valor no Excel: ' + v);
  const m = await abre({ perDef: null, saida: true }); await m.rxp.xl(); const y = await xlTexto(m.saved[0].b);
  assert.ok(y.includes('Saldo bancário real digitado (fechamento do mês)') && !y.includes('Saldo acumulado (calculado)') && !y.includes('calculado a partir do saldo inicial'), 'no modo de cada mês o Excel é o de antes'); assert.ok(y.includes('Saldo realizado: saldo bancário digitado (contas Principal 13010565 e Beop 13010584)'));
});
test('CX · PDF: o rodapé e a linha de fonte dizem que o saldo é calculado a partir do saldo inicial; a tabela traz o saldo inicial e o acumulado encadeados; no modo de cada mês o texto é o de antes', async () => {
  const t = await abre({ perDef: null, reg: RXI, saida: true }); t.rxp.pdf(); assert.equal(t.saved.length, 1); assert.equal(t.saved[0].n, 'realizado_x_projetado_2026-10_a_2026-12.pdf'); const tx = t.pdfLog.text.join('\n');
  assert.ok(tx.includes('Saldo realizado: calculado a partir do saldo inicial de out/2026 (saldo bancário digitado, contas Principal 13010565 e Beop 13010584) + entradas − saídas de cada mês'));
  assert.ok(tx.includes('Saldo realizado calculado a partir do saldo inicial de out/2026 (saldo bancário real digitado, Principal + Beop): saldo acumulado = saldo inicial + saldo do período (entradas - saídas do Dashboard) e o saldo inicial do mês seguinte = saldo acumulado do mês anterior')); assert.ok(!tx.includes('Saldo realizado = saldo bancário real digitado (Principal + Beop) no fim do mês'));
  const lin = n => t.pdfLog.body.find(r => r[0] == n); assert.equal(lin('SALDO ACUMULADO')[2], brn(E3['2026-10'].acc)); assert.equal(lin('SALDO ACUMULADO')[5], brn(E3['2026-11'].acc)); assert.equal(lin('SALDO INICIAL')[2], brn(INI0)); assert.equal(lin('SALDO INICIAL')[5], brn(E3['2026-10'].acc), 'o inicial de nov é o acumulado de out');
  const m = await abre({ perDef: null, saida: true }); m.rxp.pdf(); const ty = m.pdfLog.text.join('\n'); assert.ok(ty.includes('Saldo realizado = saldo bancário real digitado (Principal + Beop) no fim do mês; saldo inicial = fechamento do mês anterior') && ty.includes('Saldo realizado: saldo bancário digitado (contas Principal 13010565 e Beop 13010584)') && !ty.includes('calculado a partir do saldo inicial'));
});
test('CX · código: o modo só mexe no registro dos saldos (mesma chave, sem SQL novo, sem outra base), grava modo/iniM só no modo “só o saldo inicial” e não guarda valor nenhum no código', () => {
  const src = ler('js/modulos/realizado_projetado.js'), s = src.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(s, /const payload = \(s, per, mo\) => \(\{ v: 1, s, \.\.\.\(per \? \{ per \} : \{\}\), \.\.\.\(mo && mo\.modo == 'ini' \? \{ modo: 'ini', \.\.\.\(mo\.iniM \? \{ iniM: mo\.iniM \} : \{\}\) \} : mo && mo\.modo == 'dash' \? \{ modo: 'dash' \} : \{\}\) \}\)/); assert.equal((s.match(/BASE\.gravar\(SDKEY, payload\(/g) || []).length, 2, 'as duas gravações usam o mesmo montador de registro');
  assert.ok(!/BASE\.gravar\(SDKEY, \{/.test(s), 'ninguém monta o registro à mão (perderia o modo)'); assert.ok(!/localStorage[^;]*(modo|iniM|MODO_D|INIM_D)/.test(s), 'o modo não vai para o navegador: vale para todos pelo banco');
  assert.ok(src.includes('SÓ O SALDO INICIAL (pedido CX · V83)')); assert.equal(fs.existsSync(path.join(root, 'supabase', 'rxp-saldos-modo.sql')), false, 'sem SQL novo: o registro é o mesmo');
  assert.ok(!/\b\d{1,3}(\.\d{3})+,\d{2}\b/.test(s.replace(/1\.234\.567,89/g, '')) && !/\b\d{7,}\.\d{2}\b/.test(s), 'nenhum saldo no código');
});
test('CX · quadro com o modo já gravado: o mês do saldo inicial gravado manda (mesmo diferente do início do período), e o rascunho de modo vale sobre o gravado até salvar', async () => {
  const t = await abre({ admin: true, perDef: null, reg: { modo: 'ini', iniM: '2026-11' } }), h = t.html();
  assert.ok(radio(h, 'ini')); assert.match(selIni(h), /<option value="2026-11" selected>nov\/2026<\/option>/); assert.match(h, /= saldo de banco no fim de out\/2026/); assert.deepEqual(t.campos().map(c => c.dataset.m), ['2026-10', '2026-10']); assert.match(h, /saldo inicial de nov\/2026 digitado/);
  assert.deepEqual(arr(t.rxp._modelo().lin.acc.R.map(v => v == null)), [true, false, false], 'a tela já usa nov como início');
  t.rxp.sdModo('mes'); assert.ok(radio(t.html(), 'mes') && !radio(t.html(), 'ini'), 'o rascunho vale sobre o gravado'); assert.equal(t.rxp._modelo().modo, 'ini', 'mas a tela só muda quando salvar'); assert.equal(t.B.gravadas.length, 0);
  t.rxp.sdModo('ini'); assert.match(selIni(t.html()), /<option value="2026-11" selected>/, 'voltar a “só o saldo inicial” mantém o mês gravado');
});
test('CX · Excel com o período começando depois do saldo inicial: o saldo digitado (fim do mês anterior ao saldo inicial) vem do registro, mesmo fora das linhas da tela', async () => {
  const t = await abre({ perDef: { de: '2026-11', ate: '2026-12', em: 'z' }, reg: RXI, saida: true }); assert.deepEqual(arr(t.rxp._modelo().ms), ['2026-11', '2026-12']); await t.rxp.xl(); assert.equal(t.saved.length, 1); assert.ok(!(t.els['rxp-exp'] && t.els['rxp-exp'].textContent), 'sem erro: ' + (t.els['rxp-exp'] || {}).textContent);
  const x = await xlTexto(t.saved[0].b); assert.ok(x.includes('set/2026 (saldo inicial de out/2026)')); for (const v of [INI0, E3['2026-11'].acc, E3['2026-12'].acc]) assert.ok(x.includes('<v>' + v + '</v>'), 'valor no Excel: ' + v);
  assert.equal(t.rxp._modelo().lin.ini.R[0], E3['2026-10'].acc, 'e o inicial de nov (1ª coluna) é o acumulado de out, que está fora da tela');
});

/* ===================================================================================================================================================================================
   Pedido CY (V84) · terceira opção do quadro “Saldo bancário real”: SALDO DO DASHBOARD (rxp_saldos.modo = 'dash').
   O saldo realizado de cada mês é o “= CAIXA TOTAL” da aba Saldos do Dashboard (por conta, ao fim do mês, somando TUDO o que passou pela conta); o inicial é o do fim do mês anterior; nada é digitado.
   O esperado é calculado AQUI, direto das linhas fictícias do Dashboard (REAL), em centavos inteiros — não vem do módulo. A ND de setembro paga em dezembro (nota de débito) está nessas linhas.
   =================================================================================================================================================================================== */
const sdash = (c, m) => REAL.filter(r => r[9] == c && r[1].slice(0, 7) <= m).reduce((t, r) => t + cents(r[5]) * (r[0] == 'R' ? 1 : -1), 0) / 100;
const DT = m => r2(sdash(PRINC, m) + sdash(BEOP, m)), RXD = { modo: 'dash' };
const linhasDash = h => Object.fromEntries([...h.matchAll(/<tr class="border-t[^"]*" data-dash-m="([^"]+)">([\s\S]*?)<\/tr>/g)].map(m => [m[1], [...m[2].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(c => c[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())]));
test('CY · modelo: Saldo do Dashboard → o acumulado do mês é o saldo do Dashboard ao fim dele, o inicial é o do fim do mês anterior (o da base começa em 0); o digitado não entra; entradas, saídas e projetado não mudam; a ND de setembro paga em dezembro está no saldo de dezembro', async () => {
  const { rxp, P, D } = await modelo(), M = rxp.calc(P, D, { hoje: HOJE, saldos: SALDOS, ...RXD });
  assert.equal(M.modo, 'dash'); assert.equal(M.saldos.modo, 'dash'); assert.deepEqual(arr(M.lin.acc.R), MS.map(DT), 'saldo acumulado = saldo do Dashboard de cada mês'); assert.deepEqual(arr(M.lin.ini.R), [0, DT('2026-09'), DT('2026-10'), DT('2026-11')], 'inicial = o do fim do mês anterior; o 1º mês da base parte de 0 (como o Dashboard)');
  assert.equal(M.lin.ini.R[2], M.lin.acc.R[1], 'o acumulado de um mês é o inicial do seguinte'); assert.deepEqual(arr(M.G.saldoR), arr(M.lin.acc.R), 'o gráfico recebe o mesmo saldo da tabela'); assert.deepEqual(arr(M.G.saldoP), MS.map(m => EXP.accP[m]), 'o projetado continua o da Programação');
  assert.notEqual(M.lin.acc.R[1], EXP.acc['2026-10'], 'o fechamento digitado NÃO é usado neste modo'); assert.equal(M.lin.acc.T.R, DT('2026-12'), 'Total acumulado = o do último mês'); assert.equal(M.lin.ini.T.R, 0); assert.equal(M.lin.acc.T.P, EXP.accP['2026-12']);
  MS.forEach((m, i) => { assert.equal(M.lin.ent.R[i], EXP.ent[m]); assert.equal(M.lin.sai.R[i], -EXP.sai[m]); assert.equal(M.lin.sal.R[i], r2(EXP.ent[m] - EXP.sai[m]), 'saldo do período = entradas − saídas do filtro, como sempre'); assert.equal(M.lin.acc.P[i], EXP.accP[m]) });
  assert.notEqual(r2(M.lin.ini.R[1] + M.lin.sal.R[1]), M.lin.acc.R[1], 'inicial + período pode diferir do acumulado: o saldo do Dashboard tem tudo o que passou pelas contas (aqui, entrada de outro cliente e despesa fora de fornecedores)');
  const nd = M.cats.find(c => c.k == 'Nota de Débito'); assert.equal(nd.P[0], -12345.67, 'projetada em setembro'); assert.equal(nd.R[0], 0); assert.equal(nd.R[3], -12345.67, 'realizada em dezembro'); assert.equal(r2(M.lin.acc.R[3] - M.lin.acc.R[2]), r2(100000 + 1000 - 12345.67 - 50000 - 999.99), 'dez: o saldo já tem a ND paga em dezembro (e o resto que passou pelas contas)');
  const dd = M.saldos.dd; assert.deepEqual(Object.keys(dd), ['2026-08', ...MS]); assert.equal(dd['2026-08'].abertura, true); assert.equal(dd['2026-08'].tot, 0); MS.forEach(m => { assert.equal(dd[m].tot, DT(m)); assert.equal(dd[m][PRINC], sdash(PRINC, m)); assert.equal(dd[m][BEOP], sdash(BEOP, m)) });
  assert.equal(M.saldos.dig['2026-10'].tot, EXP.acc['2026-10'], 'o digitado continua guardado, só para conferir'); assert.equal(M.saldos.algum, true); assert.deepEqual(arr(M.saldos.falta), []); assert.equal(M.saldos.antPrecisa, false, 'neste modo o mês anterior ao período não é cobrado');
  const M0 = rxp.calc(P, D, { hoje: HOJE, saldos: SALDOS }); assert.equal(M0.modo, 'mes', 'sem modo = o de cada mês'); assert.deepEqual(arr(M0.lin.acc.R), MS.map(m => EXP.acc[m]), 'e nada mudou nele'); assert.equal(M0.saldos.dd['2026-10'].tot, DT('2026-10'), 'o quadro do administrador mostra a prévia do Dashboard mesmo antes de salvar o modo');
  const M1 = rxp.calc(P, D, { hoje: HOJE, saldos: SALDOS, modo: 'dash', iniM: '2026-11' }); assert.deepEqual(arr(M1.lin.acc.R), arr(M.lin.acc.R), 'iniM não tem efeito no modo do Dashboard');
});
test('CY · modelo: período que começa depois do início da base (o inicial é o saldo do Dashboard do mês anterior, que nem está na tela) e mês sem saldo no Dashboard', async () => {
  const { fx, dash, rxp } = await (async () => { const { fx } = loadFluxo(), { dash } = loadDash(), { rxp } = loadRxp({ fx, dash }); return { fx, dash, rxp } })(), D = await dash.rxp(FILTRO);
  const P2 = await fx.rxp('2026-11', '2026-12'), M2 = rxp.calc(P2, D, { hoje: HOJE, saldos: {}, ...RXD });
  assert.deepEqual(arr(M2.lin.ini.R), [DT('2026-10'), DT('2026-11')]); assert.deepEqual(arr(M2.lin.acc.R), [DT('2026-11'), DT('2026-12')]); assert.equal(M2.lin.ini.T.R, DT('2026-10')); assert.equal(M2.saldos.dd['2026-10'].tot, DT('2026-10'), 'a linha “mês anterior” já é o saldo do Dashboard');
  assert.equal(M2.saldos.dd['2026-10'].abertura, undefined); assert.equal(M2.saldos.algum, true, 'não precisa de nenhum valor digitado'); assert.equal(M2.saldos.antPrecisa, false, 'e não cobra o saldo digitado do mês anterior (nem o aviso)');
  const P1 = await fx.rxp('2026-09', '2026-10'), M1 = rxp.calc(P1, D, { hoje: HOJE, saldos: {}, ...RXD }); assert.deepEqual(arr(M1.lin.ini.R), [0, DT('2026-09')]);
});
test('CY · encadeamento sintético: vira o ano, saldo negativo, centavos, mês sem saldo no Dashboard (fica – e o seguinte não herda), conta que o Dashboard não tem (soma só vale com as duas)', async () => {
  const { rxp } = await modelo(), ms = ['2026-12', '2027-01', '2027-02', '2027-03'], meses = { '2026-12': { ent: 1, sai: 1 }, '2027-01': { ent: 2, sai: 1 }, '2027-02': { ent: 3, sai: 1 } };
  const S1 = { '2026-12': { [PRINC]: 100.1, [BEOP]: 200.2 }, '2027-01': { [PRINC]: -50.05, [BEOP]: 300 }, '2027-02': { [PRINC]: 0.01, [BEOP]: 2.99 } };
  const M = rxp.calc(miniP(ms), { ...miniD(meses), saldos: S1 }, { hoje: '2027-02-20', saldos: {}, ...RXD });
  assert.deepEqual(arr(M.lin.acc.R), [300.3, 249.95, 3, null], 'dez → jan → fev sem erro de centavo; mar sem saldo = –'); assert.deepEqual(arr(M.lin.ini.R), [0, 300.3, 249.95, null], 'o 1º mês da base parte de 0; mar sem realizado nem saldo: –'); assert.equal(M.lin.acc.T.R, 3);
  const G = rxp.calc(miniP(ms), { ...miniD(meses), saldos: { '2026-12': S1['2026-12'], '2027-02': S1['2027-02'] } }, { hoje: '2027-02-20', saldos: {}, ...RXD });
  assert.deepEqual(arr(G.lin.acc.R), [300.3, null, 3, null], 'mês sem saldo = –'); assert.deepEqual(arr(G.lin.ini.R), [0, 300.3, null, null], 'e o inicial do mês seguinte a ele também fica – (não herda um saldo errado)');
  const U = rxp.calc(miniP(ms), { ...miniD(meses), saldos: { '2026-12': S1['2026-12'], '2027-01': { [PRINC]: 7 } } }, { hoje: '2027-02-20', saldos: {}, ...RXD });
  assert.equal(U.lin.acc.R[1], null, 'só uma conta: sem soma'); assert.deepEqual(arr(U.saldos.falta.map(x => [x.m, x.algum, arr(x.falta)])), [['2027-01', true, [BEOP]]], 'janeiro (fechado) sem a conta Beop; fevereiro nem aparece no Dashboard');
  const V = rxp.calc(miniP(ms), miniD(meses), { hoje: '2027-02-20', saldos: {}, ...RXD }); assert.ok(V.lin.acc.R.every(v => v == null)); assert.equal(V.saldos.algum, false); assert.ok(V.lin.ini.R.every(v => v == null), 'sem nenhum saldo (nem o do mês anterior): –');
});
test('CY · quadro do administrador no modo Dashboard: três opções (a do Dashboard marcada), nada para digitar, tabela de leitura com o saldo de cada conta no Dashboard, o digitado e a diferença', async () => {
  const sd = { ...SALDOS, '2026-10': { [PRINC]: sdash(PRINC, '2026-10'), [BEOP]: sdash(BEOP, '2026-10') } };   /* out digitado = igual ao Dashboard; set, nov diferentes; dez nada */
  const t = await abre({ admin: true, perDef: null, reg: RXD, saldos: sd }), h = t.html();
  assert.ok(radio(h, 'dash') && !radio(h, 'mes') && !radio(h, 'ini')); assert.match(h, /Saldo do Dashboard<\/b><span class="block[^>]*>sem digitar: vem da aba Saldos \(= CAIXA TOTAL, com o que está aplicado\)/); assert.equal((h.match(/name="rxp-sd-modo"/g) || []).length, 3);
  assert.match(h, /💰 Saldo bancário real \(saldo do Dashboard\) <span[^>]*>só o administrador vê · 3 de 3 meses com saldo do Dashboard<\/span>/); assert.equal(t.campos().length, 0, 'nada para digitar'); assert.ok(!/id="rxp-sd-inim"/.test(h)); assert.ok(!/rxp-sdt-/.test(h));
  assert.match(h, /<p [^>]*id="rxp-sd-dica">O saldo realizado de cada mês é o <b>saldo do Dashboard Financeiro<\/b>: aba Saldos, coluna <b>= CAIXA TOTAL<\/b> \(conta corrente \+ Contamax \+ o que está aplicado em CDB e Compromissada\)/); assert.match(h, /<b>Não precisa digitar nada<\/b>/);
  const L = linhasDash(h); assert.deepEqual(Object.keys(L), ['2026-09', '2026-10', '2026-11', '2026-12'], 'o mês anterior ao período + os meses do período');
  assert.ok(/mês anterior ao período · saldo inicial de out\/2026/.test(L['2026-09'][0])); assert.ok(/parcial/.test(L['2026-12'][0]), 'dezembro é o mês em andamento');
  for (const m of MS) { assert.equal(L[m][1], brn(sdash(PRINC, m))); assert.equal(L[m][2], brn(sdash(BEOP, m))); assert.equal(L[m][3], brn(DT(m)), 'total do Dashboard ' + m) }
  assert.equal(L['2026-09'][4], brn(r2(SALDOS['2026-09'][PRINC] + SALDOS['2026-09'][BEOP]))); assert.equal(L['2026-09'][5], '⚠ ' + brn(r2(DT('2026-09') - EXP.acc['2026-09'])), 'digitado diferente do Dashboard: aviso com a diferença'); assert.equal(L['2026-10'][5], '✔ confere', 'digitado igual ao Dashboard');
  assert.equal(L['2026-12'][4], '–'); assert.equal(L['2026-12'][5], '–', 'sem digitado, sem diferença'); assert.match(h, /<th scope="col" class="px-3 py-2 text-right">Total \(Dashboard\)<\/th><th[^>]*>Digitado<\/th><th[^>]*>Diferença<\/th>/);
  const ab = await abre({ admin: true, reg: RXD, perDef: PER_DEF() }), La = linhasDash(ab.html()); assert.equal(La['2026-09'][3], brn(DT('2026-09'))); assert.ok(/mês anterior ao período/.test(La['2026-08'][0]) && /início da base: 0,00/.test(La['2026-08'][0]), 'antes do 1º mês da base o saldo é 0'); assert.equal(La['2026-08'][3], '0,00');
  const nao = await abre({ perDef: null, reg: RXD }); assert.ok(!/id="rxp-sd"/.test(nao.html()), 'quem não é administrador não vê o quadro');
});
test('CY · escolher e salvar: rascunho até “Salvar saldos”; grava { v, s, modo:"dash" } (sem iniM, saldos digitados e período preservados); recalcula; quem não é administrador vê o saldo do Dashboard; voltar ao modo de cada mês tira o modo do registro', async () => {
  const t = await abre({ admin: true, perDef: null }); t.rxp.sdModo('dash'); const q1 = t.html();
  assert.ok(radio(q1, 'dash') && !radio(q1, 'mes')); assert.equal(t.B.gravadas.length, 0, 'só escolher não grava'); assert.equal(t.rxp._modelo().modo, 'mes', 'nem recalcula a tela'); assert.match(q1, /Escolha feita: clique em “Salvar saldos” para valer para todos os usuários\./); assert.equal(Object.keys(linhasDash(q1)).length, 4, 'mas o quadro já mostra a prévia do Dashboard');
  await t.rxp.sdSalva(); assert.equal(t.B.gravadas.length, 1); const g = t.B.gravadas[0]; assert.equal(g.k, 'rxp_saldos'); assert.deepEqual(Object.keys(g.d).sort(), ['modo', 's', 'v']); assert.equal(g.d.modo, 'dash'); assert.ok(!('iniM' in g.d)); assert.deepEqual(dup(g.d.s), dup(SALDOS), 'nenhum saldo digitado foi tocado');
  const M = t.rxp._modelo(); assert.equal(M.modo, 'dash'); assert.deepEqual(arr(M.lin.acc.R), ['2026-10', '2026-11', '2026-12'].map(DT)); assert.deepEqual(arr(M.lin.ini.R), [DT('2026-09'), DT('2026-10'), DT('2026-11')]); const h = t.html();
  assert.match(h, /✔ Modo salvo\. O saldo realizado agora vem do Dashboard \(aba Saldos · = CAIXA TOTAL\), sem digitar\./); assert.ok(radio(h, 'dash')); assert.equal(t.rxp._saldos().modo, 'dash'); assert.equal(t.rxp._saldos().iniM, '');
  const v = await abre({ perDef: null, saldos: g.d.s, reg: { modo: g.d.modo } }); assert.ok(!/id="rxp-sd"/.test(v.html())); assert.deepEqual(arr(v.rxp._modelo().lin.acc.R), arr(M.lin.acc.R)); assert.match(v.html(), /id="rxp-dica-saldo"/);
  t.rxp.sdModo('mes'); await t.rxp.sdSalva(); const g2 = t.B.gravadas[1]; assert.deepEqual(Object.keys(g2.d).sort(), ['s', 'v'], 'sem modo'); assert.deepEqual(dup(g2.d.s), dup(SALDOS)); assert.deepEqual(arr(t.rxp._modelo().lin.acc.R), ['2026-10', '2026-11', '2026-12'].map(m => EXP.acc[m]), 'volta ao fechamento digitado'); assert.match(t.html(), /O saldo realizado volta a ser o fechamento digitado de cada mês\./);
  const i = await abre({ admin: true, perDef: null, reg: RXI }); i.rxp.sdModo('dash'); await i.rxp.sdSalva(); assert.deepEqual(Object.keys(i.B.gravadas[0].d).sort(), ['modo', 's', 'v'], 'de “só o saldo inicial” para o Dashboard: o iniM sai do registro'); assert.equal(i.B.gravadas[0].d.modo, 'dash');
  const u = await abre({ admin: true, perDef: null, reg: RXD }); await u.rxp.sdSalva(); assert.equal(u.B.gravadas.length, 0, 'sem mudar nada, não grava'); u.rxp.sdModo('dash'); await u.rxp.sdSalva(); assert.equal(u.B.gravadas.length, 0, 'escolher o modo que já vale não é mudança');
});
test('CY · com o modo do Dashboard ativo: definir e apagar o período para todos mantêm o modo; outro administrador que muda o modo é enxergado na atualização automática; quem não é administrador não escolhe', async () => {
  const t = await abre({ admin: true, perDef: null, reg: RXD }); t.rxp.per('de', '2026-11'); await esperaP(); t.rxp.defPer(); await t.dl.fn(); const g = t.B.gravadas[0]; assert.deepEqual(Object.keys(g.d).sort(), ['modo', 'per', 's', 'v']); assert.equal(g.d.modo, 'dash'); assert.equal(g.d.per.de, '2026-11');
  t.rxp.autoPer(); await t.dl.fn(); assert.deepEqual(Object.keys(t.B.gravadas[1].d).sort(), ['modo', 's', 'v'], 'apagar o período também mantém o modo');
  const w = await abre({ perDef: null }); assert.equal(w.rxp._modelo().modo, 'mes'); w.B.dados.modo = 'dash'; await w.rxp._carrega(true); assert.equal(w.rxp._modelo().modo, 'dash'); assert.deepEqual(arr(w.rxp._modelo().lin.acc.R), ['2026-10', '2026-11', '2026-12'].map(DT));
  const n = await abre({ perDef: null }), k = n.charts.length, h = n.html(); n.rxp.sdModo('dash'); assert.equal(n.charts.length, k); assert.equal(n.html(), h); await n.rxp.sdSalva(); assert.equal(n.B.gravadas.length, 0);
  for (const reg of [{ modo: 'dash', iniM: '2026-11' }, { modo: 'dash', iniM: 7 }]) { const r = await abre({ perDef: null, reg }); assert.equal(r.rxp._saldos().modo, 'dash'); assert.equal(r.rxp._saldos().iniM, '', 'iniM não vale neste modo'); assert.deepEqual(arr(r.rxp._modelo().lin.acc.R), ['2026-10', '2026-11', '2026-12'].map(DT)) }
  for (const reg of [{ modo: 'DASH' }, { modo: 'dash ' }, { modo: ['dash'] }]) { const r = await abre({ perDef: null, reg }); assert.equal(r.rxp._saldos().modo, 'mes', JSON.stringify(reg) + ': só o texto exato vale') }
});
test('CY · avisos do modo Dashboard: base sem as contas ou sem uma delas; nenhum aviso quando o Dashboard traz as duas; não cobra saldo digitado', async () => {
  const ok = await abre({ perDef: null, reg: RXD, saldos: {} }); assert.ok(!/⚠ O <b>Dashboard<\/b> não/.test(ok.html()) && !/Ainda não há <b>saldo bancário real<\/b>|Falta o <b>saldo/.test(ok.html()), 'sem nenhum digitado e sem aviso: o saldo vem do Dashboard'); assert.deepEqual(arr(ok.rxp._modelo().lin.acc.R), ['2026-10', '2026-11', '2026-12'].map(DT));
  const semBeop = await abre({ perDef: null, reg: RXD, d: { dados: { ...DADOS(), r: DADOS().r.filter(r => r[9] != BEOP) } } }), hb = semBeop.html();
  assert.match(hb, /⚠ O <b>Dashboard<\/b> não tem o saldo de out\/2026 \(falta Beop 13010584\), nov\/2026 \(falta Beop 13010584\): o saldo realizado desse mês fica “–”/); assert.ok(semBeop.rxp._modelo().lin.acc.R.every(v => v == null), 'sem as duas contas não há saldo (nada é inventado)'); assert.equal(semBeop.rxp._modelo().saldos.algum, true);
  const nenhuma = await abre({ perDef: null, reg: RXD, d: { dados: { ...DADOS(), r: [row('R', '2026-10-12', '1.0001', 5, OUTRA)] } } }); assert.match(nenhuma.html(), /⚠ O <b>Dashboard<\/b> não trouxe saldo das contas Principal 13010565 e Beop 13010584 para este período: o saldo realizado fica “–”/); assert.equal(nenhuma.rxp._modelo().saldos.algum, false);
  const mes = await abre({ perDef: null, saldos: {} }); assert.match(mes.html(), /Ainda não há <b>saldo bancário real<\/b> digitado/, 'o modo de cada mês mantém os avisos de sempre'); assert.ok(!/O <b>Dashboard<\/b> não/.test(mes.html()));
});
test('CY · tela no modo Dashboard: fonte e dicas dizem de onde vem o saldo, gráfico (tooltip “Dashboard”) e tabela com o mesmo saldo; no modo de cada mês nada disso aparece', async () => {
  const t = await abre({ perDef: null, reg: RXD }), h = t.html();
  assert.match(h, /Saldo realizado: saldo do Dashboard Financeiro \(aba Saldos · = CAIXA TOTAL, contas Principal 13010565 e Beop 13010584\) ao fim de cada mês · Projetado/); assert.match(h, /id="rxp-fonte" title="Saldo realizado = saldo do Dashboard Financeiro \(aba Saldos, coluna = CAIXA TOTAL: conta corrente \+ Contamax \+ Aplicado\)/);
  assert.match(h, /id="rxp-dica-saldo"[^>]*>Saldo realizado = <b>saldo do Dashboard<\/b> \(aba Saldos · = CAIXA TOTAL\) no fim de cada mês; o <b>SALDO INICIAL<\/b> é o do fim do mês anterior\./); assert.ok(!/Saldo realizado calculado a partir do saldo inicial/.test(h));
  const cfg = t.charts[t.charts.length - 2].cfg, [re, pr] = cfg.data.datasets; assert.deepEqual(arr(re.data), ['2026-10', '2026-11', '2026-12'].map(DT), 'colunas do Realizado = saldo do Dashboard = SALDO ACUMULADO da tabela'); assert.deepEqual(arr(pr.data), ['2026-10', '2026-11', '2026-12'].map(m => EXP.accP[m]));
  const lab = cfg.options.plugins.tooltip.callbacks.label; assert.equal(lab({ dataset: re, parsed: { y: DT('2026-11') }, datasetIndex: 0, dataIndex: 1 }), 'Realizado: ' + brl(DT('2026-11')) + ' (Dashboard)'); assert.equal(lab({ dataset: pr, parsed: { y: 5 }, datasetIndex: 1, dataIndex: 1 }), 'Projetado: ' + brl(5));
  assert.match(h, /aria-label="Gráfico de colunas do saldo de caixa acumulado[^"]*O saldo realizado é o saldo do Dashboard \(aba Saldos, caixa total: conta corrente, Contamax e aplicações\)\./);
  const tb = h.match(/<table id="rxp-tab"[\s\S]*?<\/table>/)[0], ini = tb.match(/<tr[^>]*>(?:(?!<\/tr>)[\s\S])*SALDO INICIAL[\s\S]*?<\/tr>/)[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); assert.ok(ini.includes(brn(DT('2026-09'))) && ini.includes(brn(DT('2026-10'))), 'a linha SALDO INICIAL traz o saldo do mês anterior');
  const m = await abre({ perDef: null }); assert.ok(!/Dashboard Financeiro \(aba Saldos/.test(m.html()) && !/id="rxp-dica-saldo"/.test(m.html()) && !/\(Dashboard\)/.test(m.charts[m.charts.length - 2].cfg.options.plugins.tooltip.callbacks.label({ dataset: m.charts[m.charts.length - 2].cfg.data.datasets[0], parsed: { y: 1 }, datasetIndex: 0, dataIndex: 1 })));
});
test('CY · Excel (gerador de verdade): o saldo do Dashboard por conta e total de cada mês; o digitado e a diferença só no do administrador; o modo de cada mês continua o de antes', async () => {
  const t = await abre({ admin: true, perDef: null, reg: RXD, saida: true }); await t.rxp.xl(); assert.equal(t.saved.length, 1); assert.ok(!(t.els['rxp-exp'] && t.els['rxp-exp'].textContent), 'sem erro na tela'); const x = await xlTexto(t.saved[0].b);
  for (const f of ['Saldo do Dashboard (aba Saldos · = CAIXA TOTAL)', 'Total (saldo do Dashboard)', 'Digitado', 'Diferença', 'set/2026 (mês anterior ao período)', 'Saldo realizado: saldo do Dashboard Financeiro (aba Saldos · = CAIXA TOTAL, contas Principal 13010565 e Beop 13010584) ao fim de cada mês', 'Saldo realizado = saldo do Dashboard Financeiro (aba Saldos, coluna = CAIXA TOTAL: conta corrente + Contamax + Aplicado)']) assert.ok(x.includes(f), 'falta no Excel: ' + f);
  for (const v of [DT('2026-09'), DT('2026-10'), DT('2026-11'), DT('2026-12'), sdash(PRINC, '2026-10'), sdash(BEOP, '2026-11')]) assert.ok(x.includes('<v>' + v + '</v>'), 'valor no Excel: ' + v); assert.ok(!x.includes('Saldo bancário real digitado (fechamento do mês)') && !x.includes('Saldo acumulado (calculado)'));
  const n = await abre({ perDef: null, reg: RXD, saida: true }); await n.rxp.xl(); const y = await xlTexto(n.saved[0].b); assert.ok(y.includes('Saldo do Dashboard (aba Saldos · = CAIXA TOTAL)') && y.includes('Total (saldo do Dashboard)')); assert.ok(!y.includes('Diferença') && !y.includes('>Digitado<'), 'quem não é administrador não leva o digitado');
  const m = await abre({ perDef: null, saida: true }); await m.rxp.xl(); const z = await xlTexto(m.saved[0].b); assert.ok(z.includes('Saldo bancário real digitado (fechamento do mês)') && !z.includes('Saldo do Dashboard (aba Saldos'), 'no modo de cada mês o Excel é o de antes');
});
test('CY · PDF: a linha de fonte e o rodapé dizem que o saldo é o do Dashboard; a tabela traz o saldo inicial (fim do mês anterior) e o acumulado do Dashboard; no modo de cada mês o texto é o de antes', async () => {
  const t = await abre({ perDef: null, reg: RXD, saida: true }); t.rxp.pdf(); assert.equal(t.saved.length, 1); const tx = t.pdfLog.text.join('\n');
  assert.ok(tx.includes('Saldo realizado: saldo do Dashboard Financeiro (aba Saldos · = CAIXA TOTAL, contas Principal 13010565 e Beop 13010584) ao fim de cada mês')); assert.ok(tx.includes('Saldo realizado = saldo do Dashboard Financeiro (aba Saldos, = CAIXA TOTAL: conta corrente + Contamax + Aplicado; Principal + Beop) no fim do mês; saldo inicial = saldo do fim do mês anterior'));
  assert.ok(!tx.includes('Saldo realizado = saldo bancário real digitado') && !tx.includes('calculado a partir do saldo inicial')); const lin = n => t.pdfLog.body.find(r => r[0] == n);
  assert.equal(lin('SALDO ACUMULADO')[2], brn(DT('2026-10'))); assert.equal(lin('SALDO ACUMULADO')[5], brn(DT('2026-11'))); assert.equal(lin('SALDO INICIAL')[2], brn(DT('2026-09'))); assert.equal(lin('SALDO INICIAL')[5], brn(DT('2026-10')), 'o inicial de nov é o saldo do fim de out');
  const m = await abre({ perDef: null, saida: true }); m.rxp.pdf(); const ty = m.pdfLog.text.join('\n'); assert.ok(ty.includes('Saldo realizado = saldo bancário real digitado (Principal + Beop) no fim do mês') && !ty.includes('saldo do Dashboard Financeiro'));
});
test('CY · código: o modo do Dashboard só lê o que o Dashboard devolve (sem segredo, sem valor escrito, sem outro lugar de gravação, sem SQL novo) e o registro continua sendo o mesmo', () => {
  const src = ler('js/modulos/realizado_projetado.js'), s = src.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(src.includes('SALDO DO DASHBOARD (pedido CY · V84)')); assert.match(s, /const limpaModo = d => d && d\.modo === 'ini' \? \{[\s\S]*?\} : d && d\.modo === 'dash' \? \{ modo: 'dash', iniM: '' \} : \{ modo: 'mes', iniM: '' \}/); assert.equal((s.match(/BASE\.gravar\(SDKEY, payload\(/g) || []).length, 2);
  assert.ok(!/D\.saldos\s*=[^=]|\.saldos\[[^\]]+\]\s*=[^=]/.test(s), 'não escreve de volta no que o Dashboard entregou'); assert.ok(!/localStorage[^;]*(modo|dd\b|saldos)/.test(s)); assert.equal(fs.existsSync(path.join(root, 'supabase', 'rxp-saldos-dash.sql')), false, 'sem SQL novo');
  assert.ok(!/\b\d{1,3}(\.\d{3})+,\d{2}\b/.test(s.replace(/1\.234\.567,89/g, '')) && !/\b\d{7,}\.\d{2}\b/.test(s), 'nenhum saldo no código');
});

/* ===================================================================================================================================================================================
   Pedido CZ (V85) · o saldo do Dashboard é o “= CAIXA TOTAL” (conta corrente + Contamax + Aplicado), não só o “= SALDO EM C/C”: o que está investido também é caixa do Consórcio.
   Dados FICTÍCIOS. Aqui a base do Dashboard ganha linhas da aba INVESTIMENTO (CDB, Contamax) e o espelho da aplicação na conta corrente; o esperado é calculado à parte, em centavos.
   =================================================================================================================================================================================== */
const ivr = (side, d, prod, v, conta, label, kind) => [side, d, prod, 'h', '', v, '', '', '', conta, label, kind, ''];
const IVCZ = [ivr('R', '2026-10-18', 'CDB', 200000, PRINC + '1', 'Aplicação', 'ap'), ivr('R', '2026-11-10', 'CONTAMAX', 500, BEOP + '1', 'Aplicação', 'ap'), ivr('R', '2026-12-02', 'CDB', 1234.56, PRINC + '1', 'Rendimento', 'rd'), ivr('P', '2026-12-04', 'CDB', 34.56, PRINC + '1', 'Resgate', 'rs')];
const REALCZ = REAL.concat([row('P', '2026-10-18', '2.0100', 200000, PRINC, { cl: 'DESPESAS DIVERSAS' }), row('R', '2026-12-04', '2.0100', 34.56, PRINC, { nome: 'BANCO', cl: '' })]);   /* aplicar 200.000 na CDB sai da conta corrente; o resgate de 34,56 volta */
const sdashCZ = (c, m) => (REALCZ.filter(r => r[9] == c && r[1].slice(0, 7) <= m).reduce((t, r) => t + cents(r[5]) * (r[0] == 'R' ? 1 : -1), 0) + IVCZ.filter(r => r[9].startsWith(c) && r[1].slice(0, 7) <= m).reduce((t, r) => t + cents(r[5]) * (r[0] == 'R' ? 1 : -1), 0)) / 100;
test('CZ · modelo: o saldo do Dashboard inclui o que está aplicado (CDB) e o Contamax; aplicar não muda o saldo; o rendimento e o resgate entram; fecha com o esperado calculado à parte', async () => {
  const { fx } = loadFluxo(), { dash } = loadDash({ dados: DADOS({ r: dup(REALCZ), i: dup(IVCZ) }) }), { rxp } = loadRxp({ fx, dash }), P = await fx.rxp(), D = await dash.rxp(FILTRO), M = rxp.calc(P, D, { hoje: HOJE, saldos: SALDOS, ...RXD });
  const sem = loadDash({ dados: DADOS({ r: dup(REALCZ), i: [] }) }), Dsem = await sem.dash.rxp(FILTRO), Ms = rxp.calc(P, Dsem, { hoje: HOJE, saldos: SALDOS, ...RXD });
  const DTZ = m => r2(sdashCZ(PRINC, m) + sdashCZ(BEOP, m)); assert.deepEqual(arr(M.lin.acc.R), MS.map(DTZ), 'acumulado = caixa total do Dashboard (conta corrente + Contamax + CDB)');
  assert.deepEqual(arr(M.lin.ini.R), [0, DTZ('2026-09'), DTZ('2026-10'), DTZ('2026-11')], 'e o inicial é o do fim do mês anterior'); assert.equal(M.lin.acc.T.R, DTZ('2026-12'));
  assert.equal(r2(M.lin.acc.R[1] - Ms.lin.acc.R[1]), 200000, 'out: sem a aba INVESTIMENTO o saldo caía os 200.000 aplicados na CDB; com ela, o caixa total não cai (o valor segue como Aplicado)');
  assert.equal(r2(M.lin.acc.R[2] - Ms.lin.acc.R[2]), 200500, 'nov: 200.000 de CDB + 500 de Contamax'); assert.equal(r2(M.lin.acc.R[3] - Ms.lin.acc.R[3]), r2(200000 + 500 + 1234.56 - 34.56), 'dez: + rendimento da CDB; o resgate de 34,56 sai da CDB e volta à conta (a conta já o tem nas duas bases)');
  assert.equal(M.saldos.dd['2026-10'][PRINC], sdashCZ(PRINC, '2026-10')); assert.equal(M.saldos.dd['2026-12'][BEOP], sdashCZ(BEOP, '2026-12'), 'a prévia do quadro também é o caixa total');
});
