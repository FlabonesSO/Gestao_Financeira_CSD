/* Pedido CN (V73) e CO (V74) · módulo "Realizado x Projetado" (js/modulos/realizado_projetado.js).
   Confere: registro (menu logo abaixo do Dashboard, rota protegida, permissão rxp.ver no site e nos SQL, <main> e <script> no index), que NADA é duplicado (o realizado vem de dash.rxp() e o projetado de fluxo.rxp(),
   que usam as funções dos próprios módulos), o cruzamento mês + categoria (com o mapa de apelidos e o aviso em âmbar das categorias sem par), a regra da Var. % (▲ verde, ▼ vermelho, – cinza, projetado zero, mês sem realizado),
   os quatro cartões, a tabela (Projetado | Realizado | Var. % por mês e no Total acumulado; cabeçalho e 1ª coluna fixos; ordenação), os gráficos e o acesso (sem rxp.ver → "Acesso negado"; sem dash.ver/fluxo.ver → aviso, sem ler nada).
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
  assert.equal(P.TODAS.length, 27); assert.equal(P.MARCAR_TUDO.length, 26); assert.ok(P.TODAS.includes('rxp.ver'));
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
test('CN · index.html: <main data-view="rxp"> logo depois do dash; script depois de dashboard.js e fluxo_caixa.js e antes de main.js, com o mesmo ?v= dos outros; build v76', () => {
  const h = ler('index.html');
  assert.match(h, /<main data-view="dash"[^>]*><\/main>\s*<main data-view="rxp" class="hidden max-w-screen-2xl mx-auto px-4 py-6 space-y-6"><\/main>/);
  const pos = n => { const i = h.indexOf('js/' + n + '?v='); assert.ok(i > 0, n + ' no index'); return i };
  assert.ok(pos('modulos/fluxo_caixa.js') < pos('modulos/realizado_projetado.js')); assert.ok(pos('modulos/dashboard.js') < pos('modulos/realizado_projetado.js')); assert.ok(pos('modulos/realizado_projetado.js') < pos('core/main.js'));
  const v = n => new RegExp('js/' + n.replace(/\./g, '\\.') + '\\?v=([\\w-]+)"').exec(h)[1];
  assert.equal(v('modulos/realizado_projetado.js'), v('core/main.js')); assert.equal(v('modulos/dashboard.js'), v('core/main.js')); assert.equal(v('modulos/fluxo_caixa.js'), v('core/main.js')); assert.equal(v('core/permissoes.js'), v('core/main.js'));
  assert.match(h, /<meta name="csd-build" content="v76">/);
  for (const s of ['periodo.js', 'cartoes.js', 'xlsx_pro.js', 'xlsx_rel.js']) assert.ok(h.includes('js/core/' + s), s + ' carregado');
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
  const bs = [...s.matchAll(/BASE\.(ler|gravar)\(([^,)]*)/g)]; assert.equal(bs.filter(m => m[1] == 'ler').length, 1); assert.equal(bs.filter(m => m[1] == 'gravar').length, 1, 'uma leitura e uma gravação');
  assert.ok(bs.every(m => m[2].trim() == 'SDKEY'), 'sempre com a chave dos saldos'); assert.match(s, /SDKEY = 'rxp_saldos'/);
  assert.ok(!/localStorage[^;]*(SD\b|DRAFT|saldo|Saldo)/.test(s), 'o saldo digitado não vai para o armazenamento do navegador');
  assert.match(s, /window\.fluxo\.rxp\(/); assert.match(s, /window\.dash\.rxp\(/);
  for (const f of ['js/modulos/dashboard.js', 'js/modulos/fluxo_caixa.js']) { const t = ler(f); assert.match(t, /LEITOR do Realizado x Projetado \(pedido CN\) — SOMENTE LEITURA/, f + ' tem o leitor') }
  assert.ok(!/\b\d{1,3}(\.\d{3})+,\d{2}\b/.test(s.replace(/1\.234\.567,89/g, '')), 'nenhum valor em R$ escrito no código (só o exemplo 1.234.567,89 dos textos de ajuda)');
  assert.ok(!/\b\d{7,}\.\d{2}\b/.test(s), 'nenhum saldo escrito no código');
});

/* ---------- 2) dados fictícios: Programação (projetado) e Dashboard (realizado) ---------- */
const MS = ['2026-09', '2026-10', '2026-11', '2026-12'], HOJE = '2026-12-08';
/* projetado: lançamentos [fornecedor, título, tp, data, valor, categoria, histórico] (Protheus) e [fornecedor, setor, colaborador, data prevista, valor, categoria, status] (Outras Fontes). A ND de setembro está PREVISTA em setembro. */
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
  const L = { ler: 0, stamp: 0 }, els = {}, view = { dataset: {}, classList: { contains: () => false, add() { }, remove() { } }, innerHTML: '' };
  const cli = { from: () => { const b = { select: () => b, eq: () => b, maybeSingle: async () => { L.stamp++; return { data: { atualizado_em: carimbo }, error: null } } }; return b } };
  const ctx = { window: {}, document: { querySelector: s => s == '[data-view="fluxo"]' ? view : null, documentElement: { classList: { contains: () => false } }, getElementById: id => els[id] || null, addEventListener() { }, hidden: false, activeElement: null },
    localStorage: { getItem: () => null, setItem() { }, removeItem() { } }, setInterval() { }, setTimeout() { }, N, PERM: { tem: () => true }, CRT: { kpi: () => '', titulo: () => '' }, f: v => 'R$ ' + v, br: s => s, $: () => null,
    Chart: Object.assign(function () { this.destroy = () => { } }, { defaults: { color: '#000' } }), FXLS: {}, saveAs: async () => { }, uLog() { }, mo() { }, closeMd() { }, dlg() { }, XLSX: {},
    BASE: { T: 'bases', ler: async () => { L.ler++; if (lerErro) throw new Error('sem permissão'); return pub ? { dados: dup(pub), arquivo: 'pub.xlsm', atualizado_em: carimbo } : null }, gravar: async () => { throw new Error('não deve gravar') }, cli: () => cliente ? cli : null, fdh: s => '10/11/2026 10:00' } };
  vm.createContext(ctx); vm.runInContext(ler('js/modulos/fluxo_caixa.js'), ctx); return { fx: ctx.window.fluxo, L, ctx };
}
function loadDash({ dados = DADOS() } = {}) {
  const view = { style: {}, classList: { contains: () => false }, innerHTML: '', querySelector: () => null }, calls = { sets: 0 };
  const ctx = { window: {}, document: { querySelector: () => view, documentElement: { classList: { contains: () => false } }, getElementById: () => null, addEventListener() { } }, localStorage: { getItem: () => JSON.stringify(dados), setItem() { calls.sets++ }, removeItem() { } },
    setInterval() { }, setTimeout() { }, N, PERM: { tem: k => k == 'dash.ver', admin: false } };
  vm.createContext(ctx); vm.runInContext(ler('js/core/periodo.js'), ctx); vm.runInContext(ler('js/modulos/dashboard.js'), ctx); return { dash: ctx.window.dash, view, calls, ctx };
}
function loadRxp({ perms = ['rxp.ver', 'dash.ver', 'fluxo.ver'], fx, dash, ls = {}, hoje, admin = false, saldos = SALDOS, lerErro = null, gravarErro = null } = {}) {
  const els = {}, charts = [], neg = [], store = { ...ls }, scroll = [], B = { ler: 0, gravadas: [], dados: saldos ? { v: 1, s: dup(saldos) } : null }, campos = {};
  let html = ''; const view = { dataset: {}, classList: { contains: () => false, add() { }, remove() { } } };
  Object.defineProperty(view, 'innerHTML', { get: () => html, set: v => { html = v; for (const k of Object.keys(campos)) delete campos[k] } });   /* redesenhar a tela cria campos novos, como no navegador */
  const unesc = v => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const campo = id => { if (campos[id]) return campos[id]; const m = new RegExp('<input id="' + id + '" data-sd="1" data-m="([^"]+)" data-c="([^"]+)"[^>]*? value="([^"]*)"').exec(html); return m ? (campos[id] = { id, dataset: { m: m[1], c: m[2] }, value: unesc(m[3]) }) : null };
  view.querySelectorAll = sel => sel == 'input[data-sd]' ? [...html.matchAll(/<input id="([^"]+)" data-sd="1"/g)].map(m => campo(m[1])) : [];
  const El = id => campo(id) || (els[id] ??= { id, innerHTML: '', value: '', style: {}, classList: { add() { }, remove() { } }, textContent: '', setAttribute() { }, disabled: false });
  const ctx = { window: { fluxo: fx, dash, scrollY: 0, scrollTo: (x, y) => scroll.push(y) }, document: { querySelector: s => s == '[data-view="rxp"]' ? view : null, documentElement: { classList: { contains: () => false } }, getElementById: id => El(id), addEventListener() { }, hidden: false },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v } }, setInterval() { }, MutationObserver: function () { this.observe = () => { } }, N, PERM: { tem: k => perms.includes(k), admin }, f: brl,
    BASE: { ler: async k => { assert.equal(k, 'rxp_saldos', 'o módulo só lê a chave dos saldos'); B.ler++; if (lerErro) throw new Error(lerErro); return B.dados ? { dados: dup(B.dados), arquivo: 'x', atualizado_em: '2026-12-08T10:00:00Z' } : null },
      gravar: async (k, d, a) => { assert.equal(k, 'rxp_saldos', 'o módulo só grava a chave dos saldos'); if (gravarErro) throw new Error(gravarErro); B.gravadas.push({ k, d: dup(d), a }); B.dados = dup(d); return { atualizado_em: '2026-12-08T11:00:00Z' } } },
    Chart: Object.assign(function (el, cfg) { charts.push({ el, cfg }); this.destroy = () => { }; this.toBase64Image = () => 'data:image/png;base64,AAAA' }, { defaults: { color: '#000', font: { family: 'x' } } }),
    ...(hoje ? { Date: relogio(hoje) } : {}),
    negado: m => neg.push(m && m.id), MODS: [{ id: 'dash' }, { id: 'rxp', nome: 'Realizado x Projetado', perm: 'rxp.ver' }] };
  vm.createContext(ctx); vm.runInContext(ler('js/core/periodo.js'), ctx); vm.runInContext(ler('js/core/cartoes.js'), ctx); vm.runInContext(ler('js/modulos/realizado_projetado.js'), ctx);
  return { rxp: ctx.window.rxp, view, charts, neg, store, ctx, els, B, campo, campos: () => view.querySelectorAll('input[data-sd]') };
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
test('CN · Var. %: (Realizado − Projetado) ÷ |Projetado| × 100, 1 casa; ±0,5% = equilíbrio; projetado zero e mês sem realizado = sem cálculo; saídas negativas ficam do lado certo', () => {
  const { rxp } = loadRxp(), V = rxp.variacao;
  assert.deepEqual(dup(V(110, 100)), { p: 10, t: 'up' }); assert.deepEqual(dup(V(90, 100)), { p: -10, t: 'down' }); assert.deepEqual(dup(V(100.5, 100)), { p: 0.5, t: 'eq' }); assert.deepEqual(dup(V(99.5, 100)), { p: -0.5, t: 'eq' });
  assert.deepEqual(dup(V(100.51, 100)), { p: 0.5, t: 'up' }, '0,51% já sai do equilíbrio'); assert.deepEqual(dup(V(100, 100)), { p: 0, t: 'eq' });
  assert.deepEqual(dup(V(1234, 1000)), { p: 23.4, t: 'up' }); assert.deepEqual(dup(V(1, 3)), { p: -66.7, t: 'down' });
  assert.equal(V(50, 0), null, 'projetado zero'); assert.equal(V(null, 100), null, 'mês sem realizado'); assert.equal(V(50, null), null); assert.equal(V(0, 0), null);
  assert.deepEqual(dup(V(-80, -100)), { p: 20, t: 'up' }, 'saída menor que a prevista = melhor (▲)'); assert.deepEqual(dup(V(-120, -100)), { p: -20, t: 'down' }, 'saída maior = pior (▼)'); assert.deepEqual(dup(V(0, -100)), { p: 100, t: 'up' });
  assert.deepEqual(dup(V(-50, -100)), { p: 50, t: 'up' }); assert.deepEqual(dup(V(-150, -100)), { p: -50, t: 'down' }, 'saldo negativo: usa |projetado|'); assert.deepEqual(dup(V(-90, 100)), { p: -190, t: 'down' });
});
test('CN · Var. % na tela: ▲ verde (emerald), ▼ vermelho (rose), – cinza 0,0%, e o texto para leitor de tela (.sr-only) de cada seta', () => {
  const { rxp } = loadRxp(), H = rxp.varHtml;
  const up = H({ p: 12.3, t: 'up' }), dn = H({ p: -8.4, t: 'down' }), eq = H({ p: 0.2, t: 'eq' }), nu = H(null);
  assert.match(up, /text-emerald-600/); assert.match(up, /▲/); assert.match(up, /\+12,3%/); assert.match(up, /<span class="sr-only"> acima do projetado<\/span>/);
  assert.match(dn, /text-rose-600/); assert.match(dn, /▼/); assert.match(dn, /−8,4%/); assert.match(dn, /<span class="sr-only"> abaixo do projetado<\/span>/);
  assert.match(eq, /text-slate-500/); assert.match(eq, /– 0,0%/); assert.match(eq, /<span class="sr-only"> em equilíbrio<\/span>/); assert.ok(!/▲|▼/.test(eq));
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
  const M2 = rxp.calc((await modelo()).P, { ok: true, vazio: true }, { hoje: HOJE }); assert.ok(M2.mes.every(x => !x.tem)); assert.equal(M2.K.atual.R, null);
});
test('CN/CP · Total acumulado: entradas e saídas somam só os meses com realizado (projetado dos mesmos meses); sem realizado, o projetado do período inteiro; o saldo é o do ÚLTIMO MÊS COM SALDO DIGITADO', async () => {
  const { M } = await modelo(), T = M.lin;
  assert.equal(T.ent.T.R, r2(EXP.ent['2026-09'] + EXP.ent['2026-10'] + EXP.ent['2026-11'] + EXP.ent['2026-12'])); assert.equal(T.ent.T.P, ENT_P * 4); assert.equal(T.sai.T.R, -r2(MS.reduce((t, m) => t + EXP.sai[m], 0)));
  assert.equal(T.acc.T.R, EXP.acc['2026-11'], 'último mês com saldo digitado (nov)'); assert.equal(T.acc.T.P, EXP.accP['2026-11'], 'e o projetado desse mesmo mês'); assert.equal(T.ini.T.P, EXP.iniP['2026-09']); assert.equal(T.ini.T.R, EXP.ant, 'saldo inicial do total = fechamento do mês anterior ao período');
  const ate = await modelo({ hoje: '2026-11-20', d: { dados: { ...DADOS(), r: DADOS().r.filter(r => r[1] <= '2026-11-30') } } }), T2 = ate.M.lin;
  assert.deepEqual(arr(ate.M.T.W), [0, 1, 2]); assert.equal(T2.ent.T.P, ENT_P * 3, 'projetado só dos 3 meses com realizado'); assert.equal(T2.acc.T.P, EXP.accP['2026-11']); assert.equal(T2.acc.T.R, EXP.acc['2026-11']);
  const { rxp, P } = await modelo(), nada = rxp.calc(P, { ok: true, vazio: true }, { hoje: HOJE }); assert.equal(nada.lin.ent.T.R, null); assert.equal(nada.lin.ent.T.P, ENT_P * 4, 'sem realizado: projetado do período inteiro'); assert.equal(nada.lin.acc.T.P, EXP.accP['2026-12']); assert.equal(nada.lin.acc.T.R, null, 'sem saldo digitado: –');
});
test('CN/CP · cartões: Saldo atual = último mês com saldo digitado; Entradas e Saídas acumuladas (% do projetado); Saldo previsto = saldo bancário do último mês FECHADO digitado + a variação projetada até o fim', async () => {
  const { M, rxp } = await modelo(), K = M.K;
  assert.equal(K.atual.m, '2026-11'); assert.equal(K.atual.R, EXP.acc['2026-11']); assert.equal(K.atual.P, EXP.accP['2026-11']); assert.equal(K.atual.parcial, false); assert.deepEqual(dup(K.atual.v), dup(rxp.variacao(K.atual.R, K.atual.P)));
  const entR = r2(MS.reduce((t, m) => t + EXP.ent[m], 0)), saiR = r2(MS.reduce((t, m) => t + EXP.sai[m], 0)), saiP = r2(MS.reduce((t, m) => t + projSai(m), 0));
  assert.equal(K.ent.R, entR); assert.equal(K.ent.P, ENT_P * 4); assert.ok(Math.abs(K.ent.pct - entR / (ENT_P * 4) * 100) < 1e-9); assert.equal(K.sai.R, saiR); assert.equal(K.sai.P, saiP); assert.ok(Math.abs(K.sai.pct - saiR / saiP * 100) < 1e-9);
  assert.equal(K.prev.fechadoAte, '2026-11'); assert.equal(K.prev.P, EXP.accP['2026-12']);
  assert.equal(K.prev.V, r2(EXP.acc['2026-11'] + EXP.accP['2026-12'] - EXP.accP['2026-11']), 'saldo bancário de nov + o movimento projetado de dez');
  const dez = dup(SALDOS); dez['2026-12'] = { [PRINC]: 100000, [BEOP]: 50000 }; const m2 = (await modelo({ saldos: dez })).M;
  assert.equal(m2.K.atual.m, '2026-12'); assert.equal(m2.K.atual.R, 150000); assert.equal(m2.K.atual.parcial, true, 'dezembro está em andamento'); assert.equal(m2.K.prev.fechadoAte, '2026-11', 'o previsto parte do último mês FECHADO, não do parcial'); assert.equal(m2.K.prev.V, K.prev.V);
  const so = await modelo({ saldos: null }); assert.equal(so.M.K.atual.R, null); assert.equal(so.M.K.prev.V, null, 'sem nenhum saldo digitado: sem previsão'); assert.equal(so.M.K.atual.m, null);
  const aberto = dup(SALDOS); delete aberto['2026-11']; delete aberto['2026-10']; const m3 = (await modelo({ saldos: aberto })).M; assert.equal(m3.K.prev.fechadoAte, '2026-09', 'último mês fechado COM saldo digitado'); assert.equal(m3.K.prev.V, r2(EXP.acc['2026-09'] + EXP.accP['2026-12'] - EXP.accP['2026-09']));
  const novo = await modelo({ hoje: '2026-09-02', saldos: null, d: { dados: { ...DADOS(), r: [] } } }); assert.equal(novo.M.K.prev.V, null); assert.equal(novo.M.K.atual.R, null);
});
test('CN/CP · sem saldo inicial lançado na Programação: só o saldo PROJETADO fica sem valor (–) e o aviso aponta os meses; o saldo realizado (digitado) não depende disso', async () => {
  const pub = PUB(); pub.par.sal = {}; pub.par.sal['2026-11'] = dup(SAL0); const { M } = await modelo({ f: { pub } });
  assert.deepEqual(arr(M.semSaldoIni), ['2026-09', '2026-10']); assert.equal(M.lin.acc.P[0], null); assert.equal(M.lin.acc.P[2], r2(2500000 + ENT_P - projSai('2026-11'))); assert.equal(M.K.atual.v.t, M.K.atual.v.p > .5 ? 'up' : M.K.atual.v.p < -.5 ? 'down' : 'eq');
  assert.deepEqual(arr(M.lin.acc.R.slice(0, 3)), [EXP.acc['2026-09'], EXP.acc['2026-10'], EXP.acc['2026-11']], 'o saldo realizado vem dos saldos digitados, com ou sem saldo inicial na Programação'); assert.equal(M.lin.sal.R[0], r2(EXP.ent['2026-09'] - EXP.sai['2026-09']), 'o saldo do período não depende do saldo inicial');
});
/* ---------- 6) tela ---------- */
async function abre(opts = {}) {
  const { fx } = loadFluxo(opts.f), { dash } = loadDash(opts.d), t = loadRxp({ fx, dash, perms: opts.perms, ls: opts.ls, hoje: opts.hoje || HOJE, admin: !!opts.admin, ...('saldos' in opts ? { saldos: opts.saldos } : {}), lerErro: opts.lerErro, gravarErro: opts.gravarErro });
  await t.rxp.show();
  return { ...t, fx, dash, html: () => t.view.innerHTML };
}
test('CN · tela: cabeçalho h1, seletor De/Até em chips .flt, botões PDF e Excel; fonte dos dados; layout de cima para baixo (cartões, 2 gráficos, tabela)', async () => {
  const { html } = await abre(), h = html();
  assert.match(h, /<h1 class="text-2xl font-bold">Realizado x Projetado<\/h1>/); assert.match(h, /<label class="flt">[\s\S]*?De <select id="rxp-de" class="inp"/); assert.match(h, /Até <select id="rxp-ate" class="inp"/);
  assert.match(h, /id="rxp-pdf"[^>]*onclick="rxp\.pdf\(\)"/); assert.match(h, /id="rxp-xl"[^>]*onclick="rxp\.xl\(\)"/); assert.ok(!/id="rxp-padrao"/.test(h), 'período igual ao padrão: sem ↺ Padrão');
  const ord = ['<h1', 'id="rxp-fonte"', 'id="rxp-cards"', 'id="rxp-c1"', 'id="rxp-c2"', 'id="rxp-tab"'].map(s => h.indexOf(s)); assert.ok(ord.every(i => i > 0) && ord.every((v, i) => !i || v > ord[i - 1]), 'ordem dos blocos: ' + ord);
  assert.match(h, /Saldo de Caixa Acumulado/); assert.match(h, /Entradas vs Saídas Mensal/); assert.match(h, /Fluxo de Caixa · set\/2026 a dez\/2026/); assert.match(h, /base até 08\/12\/2026/);
});
test('CN · tela: os quatro cartões no padrão de cartoes.js (CRT.kpi) com os valores certos', async () => {
  const { html } = await abre(), h = html(), cards = h.match(/id="rxp-cards">([\s\S]*?)<\/div><\/div><div class="card"><h2/)[1];
  assert.equal((cards.match(/class="card py-4/g) || []).length, 4); for (const t of ['Saldo atual', 'Entradas acumuladas', 'Saídas acumuladas', 'Saldo previsto no fim do quadrimestre']) assert.ok(cards.includes(t), t);
  assert.ok(cards.replace(/ /g, ' ').includes(brl(EXP.acc['2026-11']).replace(/ /g, ' ')), 'saldo atual = saldo bancário digitado de novembro (último mês com saldo)'); assert.match(cards, /Saldo bancário real de nov\/2026/); assert.match(cards, /% <\/b> do projetado|<b>[\d,]+%<\/b> do projetado/);
  assert.match(cards, /Saldo bancário de nov\/2026 \+ variação projetada dos meses seguintes/); assert.ok(!/Realizado até nov\/2026|saldo inicial lançado/.test(cards));
});
test('CN · tela: tabela com Projetado | Realizado | Var. % por mês e no Total acumulado; linhas SALDO INICIAL, (+) ENTRADAS, (−) SAÍDAS ▸ (categorias recolhidas), SALDO DO PERÍODO, SALDO ACUMULADO', async () => {
  const { html } = await abre(), h = html(), tab = h.match(/<table id="rxp-tab"[\s\S]*?<\/table>/)[0], head = tab.match(/<thead>[\s\S]*?<\/thead>/)[0];
  assert.equal((head.match(/colspan="3"/g) || []).length, 5, '4 meses + Total acumulado, 3 colunas cada'); for (const t of ['SET/2026', 'OUT/2026', 'NOV/2026', 'DEZ/2026', 'Total acumulado'].map(x => x.toLowerCase())) assert.ok(head.toLowerCase().includes(t), t);
  assert.equal((head.match(/Projetado<span class="sr-only">/g) || []).length, 5); assert.equal((head.match(/Realizado<span class="sr-only">/g) || []).length, 5); assert.equal((head.match(/Var\. %<span class="sr-only">/g) || []).length, 5);
  assert.match(head, /parcial/); assert.match(head, /dez\/2026<\/span>|DEZ\/2026/i);
  const labels = [...tab.matchAll(/<tr[^>]*><td class="sticky left-0[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
  assert.deepEqual(labels.slice(0, 3), ['SALDO INICIAL', '(+) ENTRADAS (NF líquida de sinal e retenção)', '▸(−) SAÍDAS']); assert.deepEqual(labels.slice(-2), ['SALDO DO PERÍODO', 'SALDO ACUMULADO']);
  assert.ok(labels.includes('Folha e Benefícios') && labels.includes('Nota de Débito') && labels.some(l => /Consultoria Especial/.test(l)));
  assert.equal((tab.match(/<tr data-sub="1" class="hidden">/g) || []).length, labels.length - 5, 'as categorias começam recolhidas');
  assert.match(tab, /id="rxp-tg"[^>]*aria-expanded="false"/); assert.match(tab, /<tr data-sub="1" class="hidden"><td[^>]*pl-8/, 'categorias recuadas (o ordenador as trata como filhas de SAÍDAS)');
});
test('CO · tela: cabeçalho fixo, 1ª coluna fixa e rolagem horizontal; a legenda do rodapé NÃO existe mais (as setas e o texto de leitor de tela de cada célula continuam)', async () => {
  const { html } = await abre(), h = html(), tab = h.match(/<table id="rxp-tab"[\s\S]*?<\/table>/)[0];
  assert.match(h, /id="rxp-tw" class="overflow-auto max-h-\[72vh\] relative /, 'o container rola (overflow-auto) e é posicionado (relative): sem isso o texto .sr-only (absolute) escapa do recorte e cria barra de rolagem horizontal na PÁGINA'); assert.match(tab, /<th class="sticky top-0 z-20 h-9[^"]*sticky left-0 z-30/, 'canto fixo'); assert.ok((tab.match(/sticky top-0 z-20/g) || []).length >= 6, 'cabeçalho do grupo fixo'); assert.ok((tab.match(/sticky top-9 z-20/g) || []).length >= 16, 'subcabeçalho fixo abaixo');
  assert.ok((tab.match(/sticky left-0 z-10/g) || []).length >= 20, 'categoria fixa à esquerda em todas as linhas'); assert.match(tab, /bg-white dark:bg-black/, 'fundo opaco no modo escuro'); assert.match(tab, /dark:bg-slate-800/);
  assert.ok(!/id="rxp-leg"/.test(h), 'sem o bloco da legenda'); for (const t of ['Legenda', 'em equilíbrio</div>', '(Realizado − Projetado) ÷ |Projetado| × 100', 'com 1 casa decimal', 'Caixa Total do Dashboard', 'Mês “parcial” = em andamento', 'saldo da Programação antes da Necessidade de Aporte']) assert.ok(!h.includes(t), 'texto da legenda ainda na tela: ' + t);
  assert.ok(h.indexOf('</table></div></div>') > 0 && h.trim().endsWith('</table></div></div></div>') || h.includes('</table></div></div>'), 'o cartão da tabela termina logo depois da tabela'); assert.match(h, /<span class="sr-only"> acima do projetado<\/span>/); assert.match(h, /<span class="sr-only"> abaixo do projetado<\/span>/); assert.match(h, /sem variação calculada/); assert.match(h, /<caption class="sr-only">Fluxo de caixa por mês/, 'a legenda da tabela para leitor de tela (caption) continua');
});
test('CN · tela: valores da tabela (R$ pt-BR sem símbolo), saídas negativas em vermelho, mês parcial, sem par em âmbar, Var. % por célula', async () => {
  const { html } = await abre(), h = html(), tab = h.match(/<table id="rxp-tab"[\s\S]*?<\/table>/)[0], rows = [...tab.matchAll(/<tr[^>]*>[\s\S]*?<\/tr>/g)].map(m => m[0]).filter(r => r.includes('<td'));
  const lin = t => { const r = rows.find(x => x.match(/<td[^>]*>([\s\S]*?)<\/td>/)[1].replace(/<[^>]+>/g, '').includes(t)); assert.ok(r, 'linha ' + t); return r }, fn = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const lEnt = lin('(+) ENTRADAS'); assert.ok(lEnt.includes('>' + fn(ENT_P) + '<'), 'projetado de entradas 900.000,00'); assert.ok(lEnt.includes('>' + fn(EXP.ent['2026-09']) + '<'), 'realizado de setembro'); assert.ok(lEnt.includes('data-sort-value="90000000"'), 'valor de ordenação em centavos');
  assert.match(lEnt, /<span aria-hidden="true">▼<\/span> −5,6%<\/span><span class="sr-only"> abaixo do projetado<\/span>/, 'setembro: 850.000 contra 900.000 = −5,6% (▼ vermelho)'); assert.match(lEnt, /text-emerald-600[^>]*"><span aria-hidden="true">▲<\/span> \+3,3%/, 'outubro: 930.000 contra 900.000 = +3,3% (▲ verde)');
  const lSai = lin('(−) SAÍDAS'); assert.ok(lSai.includes('>' + fn(-projSai('2026-09')) + '<'), 'saída projetada negativa'); assert.ok(lSai.includes('>' + fn(-EXP.sai['2026-09']) + '<'), 'saída realizada negativa');
  assert.ok(/font-bold text-rose-600 dark:text-rose-400" data-sort-value="-\d+"/.test(lSai), 'saídas em vermelho, com valor de ordenação negativo');
  const sp = lin('Consultoria Especial'); assert.match(sp, /text-amber-700 dark:text-amber-300"><span title="Categoria do Dashboard sem par na Programação[^"]*">⚠ Consultoria Especial <span class="text-\[10px\]">\(sem par\)<\/span>/); assert.match(sp, /sem variação calculada/, 'sem projetado: Var. % não é calculada');
  const nd = lin('Nota de Débito'); assert.ok(nd.includes('>' + fn(-12345.67) + '<'), 'projetado da ND em setembro'); assert.match(nd, /▲<\/span> \+100,0%/, 'setembro: realizado 0 contra projetado de 12.345,67 de saída = saída menor (▲)'); assert.match(nd, /sem variação calculada/, 'dezembro: projetado zero não calcula a variação');
  const sd = lin('SALDO ACUMULADO'); assert.ok(sd.includes('>' + fn(EXP.acc['2026-11']) + '<') && sd.includes('>' + fn(EXP.accP['2026-12']) + '<'), 'realizado digitado de nov e projetado de dez'); assert.ok(!sd.includes('>' + fn(r2(EXP.acc['2026-11'] + 1)) + '<'));
  assert.match(sd, /sem realizado<\/span>/, 'dezembro sem saldo digitado: –'); const si = lin('SALDO INICIAL'); assert.ok(si.includes('>' + fn(EXP.ant) + '<'), 'saldo inicial de setembro = fechamento de agosto digitado');
  assert.match(h.match(/<table id="rxp-tab"[\s\S]*?<thead>[\s\S]*?<\/thead>/)[0], /dez\/2026 <span[^>]*title="Mês em andamento: realizado até 08\/12\/2026">parcial<\/span>/);
});
test('CN · tela: avisos em âmbar com as categorias sem par (e como parear), no topo da tela', async () => {
  const { html } = await abre(), h = html(), av = h.match(/id="rxp-avisos">([\s\S]*?)<\/div><\/div>|id="rxp-avisos">([\s\S]*?)<div class="grid/);
  assert.ok(av, 'bloco de avisos'); const t = av[0]; assert.match(t, /bg-amber-500\/10 text-amber-700 dark:text-amber-300/); assert.match(t, /Categorias do Dashboard sem par na Programação/); assert.match(t, /<b>Consultoria Especial<\/b>/); assert.match(t, new RegExp(brl(5000.5).replace(/[$]/g, '\\$')), 'com o valor'); assert.match(t, /MAPA/);
  assert.ok(h.indexOf('id="rxp-avisos"') < h.indexOf('id="rxp-cards"'), 'aviso acima dos cartões');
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
test('CN · tela: gráficos Chart.js — saldo (realizado linha cheia índigo, projetado pontilhado cinza, sem a linha "Hoje") e barras agrupadas Realizado x Projetado', async () => {
  const { charts } = await abre(); assert.equal(charts.length, 2); const [c1, c2] = charts;
  assert.equal(c1.el.id, 'rxp-c1'); assert.equal(c1.cfg.type, 'line'); const [re, pr] = c1.cfg.data.datasets; assert.equal(re.label, 'Realizado'); assert.equal(pr.label, 'Projetado');
  assert.equal(re.borderColor, '#4338ca'); assert.equal(re.borderDash, undefined, 'realizado: linha cheia'); assert.deepEqual(arr(pr.borderDash), [3, 5], 'projetado: pontilhado'); assert.equal(pr.borderColor, '#64748b');
  assert.deepEqual(arr(c1.cfg.data.labels), ['Início', 'set/2026', 'out/2026', 'nov/2026', 'dez/2026']); assert.deepEqual(arr(re.data), [EXP.ant, EXP.acc['2026-09'], EXP.acc['2026-10'], EXP.acc['2026-11'], null], 'ponto Início = fechamento do mês anterior ao período; dezembro sem saldo digitado = sem ponto'); assert.equal(re.spanGaps, false); assert.equal(pr.data[0], 2500000); assert.equal(pr.data[4], EXP.accP['2026-12']);
  assert.equal(c1.cfg.options.plugins.rxpHoje, undefined, 'V76: sem a linha "Hoje"'); assert.ok(!(c1.cfg.plugins || []).some(p => p.id == 'rxpHoje')); assert.equal(c1.cfg.options.plugins.datalabels.display, false);
  assert.equal(c2.el.id, 'rxp-c2'); assert.equal(c2.cfg.type, 'bar'); assert.deepEqual(arr(c2.cfg.data.datasets.map(d => d.label)), ['Entradas · Projetado', 'Entradas · Realizado', 'Saídas · Projetado', 'Saídas · Realizado']);
  assert.deepEqual(arr(c2.cfg.data.datasets[1].data), MS.map(m => EXP.ent[m])); assert.deepEqual(arr(c2.cfg.data.datasets[3].data), MS.map(m => EXP.sai[m]));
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
test('CN · tela: modo escuro troca as cores dos gráficos (índigo claro sobre fundo escuro)', async () => {
  const { fx } = loadFluxo(), { dash } = loadDash(), t = loadRxp({ fx, dash, hoje: HOJE }); t.ctx.document.documentElement.classList.contains = c => c == 'dark'; await t.rxp.show();
  assert.equal(t.charts[0].cfg.data.datasets[0].borderColor, '#818cf8'); assert.equal(t.charts[0].cfg.data.datasets[1].borderColor, '#94a3b8');
});
test('CN · tela: período = o da Programação (publicado); seletor muda só o recalculo; "↺ Padrão" volta; a escolha é guardada só na tela', async () => {
  const t = await abre(), { rxp, store } = t; assert.equal(JSON.parse(store['csd_rxp_v1']).de, '2026-09');
  { rxp.per('de', '2026-10'); await new Promise(r => setTimeout(r, 5)); assert.match(t.html(), /Fluxo de Caixa · out\/2026 a dez\/2026/); assert.match(t.html(), /id="rxp-padrao"/, '↺ Padrão aparece'); assert.match(t.html(), /<label class="flt flt-on">/);
    assert.equal(rxp._modelo().ms.length, 3); rxp.per('ate', '2026-10'); await new Promise(r => setTimeout(r, 5)); assert.deepEqual(arr(rxp._modelo().ms), ['2026-10']); assert.match(t.html(), /Fluxo de Caixa · out\/2026</);
    rxp.padrao(); await new Promise(r => setTimeout(r, 5)); assert.deepEqual(arr(rxp._modelo().ms), MS); assert.ok(!/id="rxp-padrao"/.test(t.html())) }
  assert.equal(JSON.parse(store['csd_rxp_v1']).de, '2026-09'); assert.equal(t.fx.rxp.length >= 2, true);
});
test('CN · tela: um período publicado NOVO vale uma vez; depois a pessoa muda à vontade', async () => {
  const pub = PUB(); pub.par.per = { de: '2026-10', ate: '2026-11', em: 'outra' }; const t = await abre({ f: { pub }, ls: { csd_rxp_v1: JSON.stringify({ de: '2026-09', ate: '2026-12', pub: 'antiga' }) } });
  assert.deepEqual(arr(t.rxp._modelo().ms), ['2026-10', '2026-11']); assert.equal(JSON.parse(t.store['csd_rxp_v1']).pub, '2026-10|2026-11|outra');
  const t2 = await abre({ f: { pub }, ls: { csd_rxp_v1: JSON.stringify({ de: '2026-09', ate: '2026-12', pub: '2026-10|2026-11|outra' }) } }); assert.deepEqual(arr(t2.rxp._modelo().ms), MS, 'já adotada: a escolha da pessoa vale');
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
test('CP · nenhum saldo digitado: realizado do saldo fica “–” em tudo (tabela, cartões, gráfico), o aviso explica e o resto do relatório segue', async () => {
  const { M } = await modelo({ saldos: null });
  assert.ok(M.lin.acc.R.every(v => v == null) && M.lin.ini.R.every(v => v == null)); assert.equal(M.lin.acc.T.R, null); assert.equal(M.lin.ini.T.R, null); assert.equal(M.G.saldoR.every(v => v == null), true); assert.equal(M.saldos.algum, false);
  MS.forEach((m, i) => { assert.equal(M.lin.ent.R[i], EXP.ent[m]); assert.equal(M.lin.sai.R[i], -EXP.sai[m]) });
  const nad = await abre({ saldos: null }), adm = await abre({ saldos: null, admin: true });
  assert.match(nad.html(), /Ainda não há <b>saldo bancário real<\/b> digitado para este período: o saldo realizado fica “–”\. Peça ao administrador/); assert.match(adm.html(), /Digite no quadro “Saldo bancário real” logo abaixo dos cartões/);
  assert.match(nad.html(), /Sem saldo bancário digitado no período/); assert.match(nad.html(), /Sem saldo bancário digitado de um mês fechado/); assert.match(nad.html(), /id="rxp-tab"/);
  assert.ok(!/Falta o <b>saldo bancário real/.test(nad.html()), 'um aviso só, não um por mês');
});
test('CP · quadro "Saldo bancário real": só o administrador vê; mês anterior ao período + um por mês; um campo por conta; total; salvar e descartar', async () => {
  const nao = await abre(); assert.ok(!/id="rxp-sd"/.test(nao.html()) && !/data-sd=/.test(nao.html()) && !/Salvar saldos/.test(nao.html()), 'quem não é administrador não vê o quadro');
  const t = await abre({ admin: true }), h = t.html(), q = h.match(/<details class="card" id="rxp-sd"[\s\S]*?<\/details>/)[0];
  assert.ok(h.indexOf('id="rxp-cards"') < h.indexOf('id="rxp-sd"') && h.indexOf('id="rxp-sd"') < h.indexOf('id="rxp-c1"'), 'logo abaixo dos cartões e acima dos gráficos');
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
  const m = t.rxp._modelo(); assert.equal(m.lin.acc.R[3], 150000.15, 'dezembro agora tem saldo'); assert.equal(m.lin.acc.R[1], r2(1950000 + 480000.5)); assert.equal(m.K.atual.m, '2026-12'); assert.equal(t.rxp._saldos().s['2026-12'][PRINC], 100000.1);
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
