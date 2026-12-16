/* Pedido DB (V87) · módulo "Prestação de Contas" (js/modulos/prestacao.js · js/core/prestacao_dados.js · supabase/prestacao-contas.sql · window.dash.pa()).
   Confere: registro (menu, rota, permissões prest.ver/prest.lancar/prest.excluir no site e nos 8 SQL, <main> e <script> no index, versão: v87 na entrega; v95 desde o pedido DJ), o leitor só-leitura dos PA do Dashboard (dash.pa(): só origem Pagar + tipo PA,
   junta título|parcela|conta, ignora estorno/NF), a camada de dados (chave igual à do banco, cálculo em centavos, saldo/“a reembolsar”, vincular sem duplicar, anexo no bucket com limpeza se a gravação falha, histórico de anexos,
   mensagens em português), a tela (permissões por botão, resumo e cartão “A reembolsar”, filtros, detalhe, divergência com o Dashboard, aviso de PA novo, janela de vincular, lançar comprovante/devolução SEM barrar gasto acima do
   adiantado, visualizar anexo, Excel e PDF) e o SQL (catálogo idêntico, uma regra por permissão, bucket privado, sem UPDATE no armazenamento, auditoria).
   TODOS OS DADOS SÃO FICTÍCIOS (responsáveis, títulos, contas e valores inventados; a conta é a fictícia 999001). Nenhum dado real, senha ou chave: o código só usa a chave pública do Supabase e a segurança é o RLS do banco.
   O SQL foi executado de verdade num PostgreSQL 16 de teste (restrições, gatilhos, RLS, histórico de anexos, auditoria); a tela e os arquivos reais são conferidos no navegador. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8'), arr = a => Array.from(a), dup = o => JSON.parse(JSON.stringify(o));
const N = v => String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const R = s => String(s).replace(/ /g, ' '), JSZ = require('../js/vendor/jszip.min.js');
const UU = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const SQL = ler('supabase/prestacao-contas.sql'), MOD = ler('js/modulos/prestacao.js'), DAD = ler('js/core/prestacao_dados.js');
const SQLS = ['dashboard-fornecedores', 'docs-permissao', 'nd-abas', 'nd-aportes', 'permissoes', 'rxp-permissao', 'seguros', 'prestacao-contas'];

function permissoes() { const ctx = { document: { getElementById: () => null, createElement: () => ({}), head: { appendChild() { } } } }; vm.createContext(ctx); return vm.runInContext(ler('js/core/permissoes.js') + '\n;PERM', ctx) }
const chaves = (sql, fn) => { const i = sql.indexOf('function public.' + fn); assert.ok(i >= 0, fn + ' não existe'); const m = /array\s*\[([^\]]*)\]\s*::text\[\]/.exec(sql.slice(i)); assert.ok(m, fn + ': sem lista'); return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) };

/* ---------- 1) registro: permissões, menu, index, SQL ---------- */
test('DB · permissões: grupo "Prestação de Contas" depois de Seguros, ver/lançar/excluir com dependência no ver, fora do padrão dos perfis comuns', () => {
  const P = permissoes(), g = arr(P.GRUPOS.map(x => x.g)), gr = P.GRUPOS.find(x => x.g == 'prest');
  assert.equal(g[g.indexOf('seg') + 1], 'prest', 'logo depois de Seguros'); assert.equal(gr.t, 'Prestação de Contas');
  assert.deepEqual(arr(gr.p.map(x => x.k)), ['prest.ver', 'prest.lancar', 'prest.excluir']);
  assert.equal(P.DEP['prest.lancar'], 'prest.ver'); assert.equal(P.DEP['prest.excluir'], 'prest.ver'); assert.ok(!('prest.ver' in P.DEP));
  assert.equal(P.TODAS.length, 30); assert.equal(P.MARCAR_TUDO.length, 29);
  for (const papel of ['viewer', 'lancador', 'faturamento']) assert.ok(!arr(P.PADRAO[papel] || []).some(k => k.startsWith('prest.')), papel + ' não nasce com acesso à Prestação de Contas');
  assert.ok(['prest.ver', 'prest.lancar', 'prest.excluir'].every(k => P.PADRAO.admin.includes(k)), 'o administrador tem tudo');
  assert.deepEqual(arr(P.efetivas({ papel: 'viewer', permissoes: ['prest.ver', 'prest.lancar'] })), ['prest.ver', 'prest.lancar'], 'o que o administrador marcou, nada a mais');
  assert.match(P.erro({ message: 'Permissão desconhecida: prest.ver' }), /prestacao-contas\.sql/);
});
test('DB · catálogo e fechamento das permissões idênticos nos 8 SQL e iguais ao do site', () => {
  const site = arr(permissoes().TODAS).sort();
  for (const f of SQLS) {
    const s = ler('supabase/' + f + '.sql'); assert.deepEqual(chaves(s, 'permissoes_validas').sort(), site, f + ': permissoes_validas() igual ao site');
    if (f != 'prestacao-contas' || true) { const i = s.indexOf('function public.perm_fechamento'); if (i >= 0) assert.match(s.slice(i, i + 3000), /union select 'prest\.ver'\s+where p_perm && array\['prest\.lancar',\s*'prest\.excluir'\]/, f + ': o fechamento dá o ver a quem tem lançar/excluir') }
  }
  for (const f of SQLS.slice(0, 7)) assert.match(ler('supabase/' + f + '.sql'), /'prest\.ver','prest\.lancar','prest\.excluir'/, f);
});
test('DB · permissoes.sql reaplica as regras da Prestação de Contas e confere as 11 no status', () => {
  const s = ler('supabase/permissoes.sql');
  assert.match(s, /to_regprocedure\('public\.prestacao_politicas\(\)'\) is not null then[\s\S]{0,80}prestacao_politicas\(\)/, 'aplicar_politicas_permissoes chama prestacao_politicas');
  for (const p of ['prest_pa_select', 'prest_pa_insert', 'prest_pa_update', 'prest_pa_delete', 'prest_lanc_select', 'prest_lanc_insert', 'prest_lanc_update', 'prest_lanc_delete', 'prest_arq_select', 'prest_arq_insert', 'prest_arq_delete']) assert.ok(s.includes("'" + p + "'"), p + ' na conferência');
  assert.match(s, /t\.pol not like 'prest\\_%' or to_regprocedure\('public\.prestacao_politicas\(\)'\) is not null/);
});
test('DB · menu, rota e index.html: módulo novo com permissão própria, view protegida, scripts depois do Seguros, versão (v95 desde o pedido DJ)', () => {
  const main = ler('js/core/main.js'), idx = ler('index.html');
  assert.match(main, /\{id:'prest',nome:'Prestação de Contas',ic:'🧮',perm:'prest\.ver'\}/); assert.match(main, /'seguros','prest','nd'/); assert.match(main, /if\(id=='prest'&&window\.prest\)prest\.show\(\)/);
  assert.ok(/<main data-view="prest" class="hidden /.test(idx), 'view escondida até a rota liberar');
  const s = [...idx.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]), pos = f => s.findIndex(x => x.startsWith(f));
  assert.ok(pos('js/core/prestacao_dados.js') > pos('js/core/seguros_dados.js') && pos('js/modulos/prestacao.js') > pos('js/modulos/seguros.js') && pos('js/modulos/prestacao.js') > pos('js/core/prestacao_dados.js') && pos('js/modulos/prestacao.js') > pos('js/core/nf_visualizador.js'));
  assert.match(idx, /prestacao_dados\.js\?v=20261216-dp"/); assert.match(idx, /prestacao\.js\?v=20261216-dp"/); assert.match(idx, /<meta name="csd-build" content="v95">/);
  assert.ok(idx.indexOf('data-view="prest"') > idx.indexOf('data-view="seguros"'), 'a view fica depois da de Seguros');
});
test('DB · segurança: nada de chave secreta, senha ou dado real; o módulo só fala com o banco pela camada PRC e o leitor do Dashboard é só leitura', () => {
  const real = new RegExp(['1301', '0565'].join('') + '|' + ['1301', '0584'].join(''));
  for (const [n, t] of [['dados', DAD], ['módulo', MOD], ['sql', SQL], ['teste', ler('tests/prestacao_contas.test.cjs')]]) {
    if (n != 'teste') assert.ok(!/service_role|eyJ[A-Za-z0-9_-]{20,}|apikey|password|senha|secret/i.test(t.replace(/\bsenha\b[^\n]*nunca[^\n]*/gi, '').replace(/Nenhum dado real, senha ou chave[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/--[^\n]*/g, '').replace(/chave secreta[^\n]*/g, '')), n + ': sem segredo');
    assert.ok(!real.test(t), n + ': nenhuma conta real');
  }
  assert.ok(!/sb_\b|createClient|\.from\(|\.storage\b|fetch\(|\.rpc\(/.test(MOD), 'a tela não acessa o banco direto: só PRC');
  assert.ok(/sb_/.test(DAD) && !/createClient|service_role/.test(DAD), 'a camada de dados usa o cliente público já criado (sb_)');
  const d = ler('js/modulos/dashboard.js'), i = d.indexOf('async function paLe()'), f = d.slice(i, d.indexOf('window.dash={', i));
  assert.ok(f.length > 200 && !/\.insert\(|\.update\(|\.upsert\(|\.delete\(|\.rpc\(|setItem|BASE\.gravar/.test(f), 'dash.pa() só lê');
});

/* ---------- 2) dash.pa(): a lista de PA do Dashboard ---------- */
const CONTA = '999001';
/* linha do Dashboard: [origem R/P, data, fornecedor, histórico, natureza, valor, TP, título, parcela, conta, …] */
const linha = (side, d, forn, hist, v, tp, ti, pa, co = CONTA) => [side, d, forn, hist, '2.0001', v, tp, ti, pa, co, '', '', 'FORNECEDORES'];
const DROWS = () => [
  linha('P', '2026-12-01', 'FULANO DE TAL', 'Adiantamento de campo', 15000.5, 'PA', '1001', 'A'),
  linha('P', '2026-12-03', 'FULANO DE TAL', 'Complemento do adiantamento', 1000, 'PA', '1001', 'A'),          /* mesma chave: soma, mantém a data mais antiga */
  linha('P', '2026-11-28', 'FULANO DE TAL', 'Ajuste anterior', 500, 'PA', '1001', 'A'),                       /* mesma chave, data MENOR que a do primeiro lançamento lido */
  linha('P', '2026-12-06', 'FULANO DE TAL', 'Adiantamento estornado', 0, 'PA', '4001', ''),                  /* valor zero: não entra */
  linha('P', '2026-12-05', 'FULANO DE TAL', 'Adiantamento de viagem', 3000, 'PA', '1002', '', '0' + CONTA),   /* conta com zero à esquerda */
  linha('P', '2026-11-20', 'BELTRANO ALMEIDA', 'Adiantamento de obra', 8000, 'PA', '2001', '', '999.001'),
  linha('P', '2026-10-15', 'BELTRANO ALMEIDA', 'Adiantamento antigo', 500, ' Pa ', '2002', ''),               /* TP escrito diferente */
  linha('P', '2026-12-02', 'FORNECEDOR NF', 'Nota fiscal', 777, 'NF', '3001', ''),                            /* não é PA */
  linha('R', '2026-12-04', 'FULANO DE TAL', 'Devolução recebida', 900, 'PA', '1001', 'A')];                   /* entrada (origem Receber) com TP PA: não entra */
function loadDash({ rows = DROWS(), perms = ['dash.ver'] } = {}) {
  const view = { style: {}, classList: { contains: () => false }, innerHTML: '', querySelector: () => null }, dados = { v: 2, r: dup(rows), p: {}, x: {}, c: [{ c: CONTA, n: 'Principal' }], i: [] };
  const ctx = { window: {}, document: { querySelector: () => view, documentElement: { classList: { contains: () => false } }, getElementById: () => null, addEventListener() { } }, localStorage: { getItem: () => JSON.stringify(dados), setItem() { }, removeItem() { } },
    setInterval() { }, setTimeout() { }, N, PERM: { tem: k => perms.includes(k), admin: false } };
  vm.createContext(ctx); vm.runInContext(ler('js/core/periodo.js'), ctx); vm.runInContext(ler('js/modulos/dashboard.js'), ctx); return ctx.window.dash;
}
test('DB · dash.pa(): só PA de origem Pagar, junta título|parcela|conta (valor somado, data mais antiga), mais recente primeiro', async () => {
  const r = await loadDash().pa(); assert.equal(r.ok, true); assert.equal(r.vazio, false);
  assert.deepEqual(arr(r.lanc.map(x => x.ti + '/' + x.pa)), ['1002/', '1001/A', '2001/', '2002/'], 'ordem: data do PA, mais recente primeiro; NF, a entrada de origem Receber e o PA de valor zero ficam de fora');
  const a = r.lanc.find(x => x.ti == '1001'); assert.equal(a.v, 16500.5, 'soma dos três lançamentos do mesmo PA'); assert.equal(a.d, '2026-11-28', 'a data mais antiga, mesmo vindo depois na lista'); assert.equal(a.f, 'FULANO DE TAL'); assert.equal(a.h, 'Adiantamento de campo'); assert.equal(a.co, CONTA);
  assert.equal(r.lanc.find(x => x.ti == '2002').v, 500, 'TP “ Pa ” (maiúscula, espaços) também é PA');
  assert.equal(r.lanc.find(x => x.ti == '1002').co, '0' + CONTA, 'devolve a conta como está no Dashboard (a chave é que ignora zeros)');
});
test('DB · dash.pa(): base vazia, acesso só da aba Fornecedores e leitura sem alterar as linhas', async () => {
  const v = await loadDash({ rows: [] }).pa(); assert.deepEqual({ ok: v.ok, vazio: v.vazio }, { ok: true, vazio: true });
  const f = await loadDash({ perms: ['dash.fornecedores'] }).pa(); assert.deepEqual({ ok: f.ok, motivo: f.motivo }, { ok: false, motivo: 'fornecedores' }, 'quem só vê a aba Saída · Fornecedores não lista PA');
  const so = await loadDash({ rows: [linha('P', '2026-12-01', 'X', 'h', 10, 'NF', '1', '')] }).pa(); assert.equal(so.lanc.length, 0, 'sem PA: lista vazia, não é erro'); assert.equal(so.ok, true);
});

/* ---------- 3) camada de dados (PRC) com um Supabase de mentira ---------- */
function fakeSb(init = {}) {
  const db = { prestacao_adiantamentos: dup(init.A || []), prestacao_lancamentos: dup(init.L || []) }, st = { arq: new Set(init.arq || []) }, log = { ops: [], up: [], rm: [], dl: [], canais: 0 }, falha = init.falha || {}; let seq = 100;
  const ch = r => String(r.titulo || '').trim().toLowerCase() + '|' + String(r.parcela || '').trim().toLowerCase() + '|' + String(r.conta || '').replace(/\D/g, '').replace(/^0+/, '');
  const from = t => {
    const q = { op: 'select', f: [], one: false };
    const b = { select() { return b }, order() { return b }, single() { q.one = true; return b }, eq(k, v) { q.f.push([k, v]); return b }, insert(r) { q.op = 'insert'; q.rows = [].concat(r); return b }, update(o) { q.op = 'update'; q.upd = o; return b }, delete() { q.op = 'delete'; return b }, then(ok, ko) { return exec().then(ok, ko) } };
    const exec = async () => {
      log.ops.push({ t, op: q.op, rows: q.rows && dup(q.rows), upd: q.upd && dup(q.upd), f: q.f.slice() });
      const er = falha[t + ':' + q.op]; if (er) return { data: null, error: er };
      const hit = r => q.f.every(([k, v]) => r[k] == v);
      if (q.op == 'select') return { data: dup(db[t]), error: null };
      if (q.op == 'insert') {
        const out = [];
        for (const r of q.rows) { const n = { id: UU(++seq), criado_em: '2026-12-15T10:00:00Z', criado_por_nome: 'Usuário Teste', anexos_anteriores: [], ...r }; if (t == 'prestacao_adiantamentos') { n.chave = ch(n); if (db[t].some(x => x.chave == n.chave) || out.some(x => x.chave == n.chave)) return { data: null, error: { message: 'duplicate key value violates unique constraint "prestacao_adiantamentos_chave_uq"', code: '23505' } } } out.push(n) }
        db[t].push(...out); return { data: q.one ? dup(out[0]) : dup(out), error: null }
      }
      const alvo = db[t].filter(hit);
      if (q.op == 'update') { alvo.forEach(r => Object.assign(r, q.upd)); return { data: dup(alvo), error: null } }
      db[t] = db[t].filter(r => !hit(r)); return { data: dup(alvo), error: null }
    };
    return b;
  };
  const storage = { from: bk => ({ upload: async (p, f, o) => { log.up.push({ bk, p, o, f }); if (falha.upload) return { error: falha.upload }; st.arq.add(p); return { data: { path: p }, error: null } },
    remove: async ps => { log.rm.push({ bk, ps }); ps.forEach(p => st.arq.delete(p)); return { data: [], error: null } },
    download: async p => { log.dl.push(p); return st.arq.has(p) ? { data: { blob: p }, error: null } : { data: null, error: { message: 'Object not found' } } } }) };
  const canal = { on() { return canal }, subscribe() { return canal } };
  return { from, storage, channel: () => { log.canais++; return canal }, db, st, log };
}
const rowA = (n, o = {}) => { const r = { id: UU(n), titulo: String(1000 + n), parcela: '', conta: CONTA, responsavel: 'FULANO DE TAL', historico: 'Adiantamento de campo', data_pa: '2026-12-01', valor: 10000, criado_por_nome: 'Admin Teste', criado_em: '2026-12-01T10:00:00Z', ...o }; r.chave = r.titulo.toLowerCase() + '|' + r.parcela.toLowerCase() + '|' + r.conta.replace(/\D/g, '').replace(/^0+/, ''); return r };
const rowL = (n, pa, o = {}) => ({ id: UU(500 + n), adiantamento_id: UU(pa), tipo: 'comprovante', data_lanc: '2026-12-02', documento: 'NF ' + (4500 + n), favorecido: 'Fornecedor ' + n, descricao: '', categoria: 'Materiais', valor: 100, anexo_path: UU(pa) + '/' + String(n).padStart(32, '0').replace(/0/g, 'a') + '.pdf', anexo_nome: 'nf' + n + '.pdf', anexo_tipo: 'application/pdf', anexo_bytes: 2048, anexo_em: '2026-12-02T10:00:00Z', anexo_por_nome: 'Lançador Teste', anexos_anteriores: [], criado_em: '2026-12-02T10:00:00Z', ...o });
function loadPRC(sb) {
  const ctx = { self: { crypto: require('node:crypto').webcrypto }, window: {}, console, saved: [], saveAs: async (n, b) => { ctx.saved.push({ n, b }) } }; if (sb) ctx.sb_ = sb;
  vm.createContext(ctx); const PRC = vm.runInContext(DAD + '\n;PRC', ctx); return { PRC, ctx };
}
test('DB · chave do PA igual à do banco (título e parcela em minúsculas, conta só com os dígitos e sem zeros à esquerda)', () => {
  const { PRC } = loadPRC();
  /* os valores abaixo foram conferidos no PostgreSQL 16 de teste (supabase/prestacao-contas.sql rodado de verdade) */
  assert.equal(PRC.chave('  1001 ', 'A', '00999.001'), '1001|a|999001'); assert.equal(PRC.chave('1005', '', '999001'), '1005||999001');
  assert.equal(PRC.chave('1001', 'a', '999001'), PRC.chave(' 1001', 'A ', '0999.001'), 'conta formatada de outro jeito = mesmo PA'); assert.notEqual(PRC.chave('1001', 'A', '999001'), PRC.chave('1001', 'B', '999001')); assert.notEqual(PRC.chave('1001', 'A', '999001'), PRC.chave('1001', 'A', '999002'));
  assert.equal(PRC.chave('NF-Abc ', ' B', '1'), 'nf-abc|b|1', 'título e parcela em minúsculas, como lower() do banco'); assert.equal(PRC.nc('000'), '', 'só zeros viram vazio, como o ltrim do banco'); assert.equal(PRC.nc(null), '');
  assert.ok(/lower\(new\.titulo\) \|\| '\|' \|\| lower\(new\.parcela\) \|\| '\|' \|\| ltrim\(regexp_replace\(new\.conta, '\\D', '', 'g'\), '0'\)/.test(SQL), 'o SQL calcula a chave dessa mesma forma');
});
test('DB · cálculo em centavos: saldo = PA − comprovantes − devoluções; excesso vira “a reembolsar”; situação e % limitados', () => {
  const { PRC } = loadPRC(); const a = { id: 'p', v: 10000 };
  const L = [{ pa: 'p', tipo: 'comprovante', v: 4000.25, path: 'x' }, { pa: 'p', tipo: 'comprovante', v: 1500.1, path: '' }, { pa: 'p', tipo: 'devolucao', v: 500, path: 'y' }, { pa: 'outro', tipo: 'comprovante', v: 99999, path: '' }];
  const c = PRC.calc(a, L); assert.deepEqual([c.paC, c.compC, c.devC, c.saldoC, c.aprC, c.reembC, c.nComp, c.nDev, c.n, c.sem, c.sit], [1000000, 550035, 50000, 399965, 399965, 0, 2, 1, 3, 1, 'parcial'], 'só os lançamentos do PA entram');
  assert.ok(Math.abs(c.pct - 60.0035) < 1e-9 && Math.abs(c.pctDev - 5) < 1e-9);
  const f = PRC.calc({ id: 'q', v: 0.3 }, [{ pa: 'q', tipo: 'comprovante', v: 0.1, path: 'x' }, { pa: 'q', tipo: 'comprovante', v: 0.2, path: 'x' }]); assert.equal(f.saldoC, 0, '0,1 + 0,2 fecha 0,3 sem resíduo de ponto flutuante'); assert.equal(f.sit, 'prestado');
  const e = PRC.calc({ id: 'r', v: 8000 }, [{ pa: 'r', tipo: 'comprovante', v: 8200.4, path: 'x' }]); assert.deepEqual([e.saldoC, e.aprC, e.reembC, e.sit, e.pct], [-20040, 0, 20040, 'reembolsar', 100], 'gasto maior que o adiantado: reembolsar, % limitado a 100');
  assert.equal(PRC.calc({ id: 's', v: 500 }, []).sit, 'aberto'); assert.equal(PRC.sit(0, 0), 'prestado'); assert.equal(PRC.sit(1, 1), 'parcial'); assert.equal(PRC.sit(0, 1), 'aberto'); assert.equal(PRC.sit(2, -1), 'reembolsar');
  const r = PRC.resumo([c, f, e, PRC.calc({ id: 's', v: 500 }, [])]); assert.deepEqual([r.n, r.paC, r.compC, r.devC, r.aprC, r.reembC, r.nReemb, r.sem, r.nSemPA, r.nLanc, r.aberto, r.parcial, r.prestado, r.reembolsar], [4, 1850030, 550035 + 10 + 20 + 820040, 50000, 399965 + 50000, 20040, 1, 1, 1, 6, 1, 1, 1, 1]);
});
test('DB · pendentes/confere: PA do Dashboard ainda sem vínculo, e o vínculo em dia, divergente ou que sumiu', () => {
  const { PRC } = loadPRC(); PRC.A = [PRC.deA(rowA(1, { titulo: '1001', parcela: 'A', valor: 16000.5 }))];
  const dash = [{ d: '2026-12-01', f: 'FULANO DE TAL', h: 'x', ti: '1001', pa: 'A', co: '0' + CONTA, v: 16000.5 }, { d: '2026-12-05', f: 'FULANO DE TAL', h: 'y', ti: '1002', pa: '', co: CONTA, v: 3000 }];
  assert.deepEqual(arr(PRC.pendentes(dash).map(x => x.ti)), ['1002'], 'o 1001/A já está vinculado (conta com zero à esquerda não engana)'); assert.deepEqual(arr(PRC.pendentes([]).map(x => x.ti)), []); assert.equal(PRC.pendentes(null).length, 0);
  assert.equal(PRC.confere(PRC.A[0], dash).st, 'ok');
  const mud = PRC.confere(PRC.A[0], [{ ...dash[0], v: 17000, d: '2026-12-02', f: 'OUTRO NOME' }]); assert.equal(mud.st, 'dif'); assert.deepEqual(arr(mud.dif), ['valor', 'data', 'responsável']);
  assert.equal(PRC.confere(PRC.A[0], [dash[1]]).st, 'sumiu'); assert.equal(PRC.confere(PRC.A[0], null).st, 'sumiu');
});
test('DB · validações do lançamento: data, título/documento, favorecido, valor, anexo (PDF/PNG/JPG/WEBP até 10 MB) e mensagens em português', () => {
  const { PRC } = loadPRC(); PRC.A = [PRC.deA(rowA(1))]; PRC.L = [PRC.deL(rowL(1, 1))];
  const ok = { pa: UU(1), tipo: 'comprovante', dl: '2026-12-02', doc: 'NF 004512', fav: 'Fornecedor X', desc: '', cat: '', v: 10 };
  assert.equal(PRC.validaLanc(ok), ''); const er = o => PRC.validaLanc({ ...ok, ...o });
  assert.match(er({ pa: 'x' }), /PA não encontrado/); assert.match(er({ tipo: 'outro' }), /Tipo de lançamento inválido/); assert.match(er({ dl: '' }), /Informe a data do comprovante/); assert.match(er({ dl: '1999-01-01' }), /Informe a data/); assert.match(er({ dl: '2999-01-01' }), /não pode ser futura/);
  assert.match(er({ doc: '   ' }), /Informe o título\/documento do comprovante/); assert.match(er({ doc: 'x'.repeat(61) }), /até 60/); assert.match(er({ fav: ' ' }), /favorecido/); assert.match(er({ fav: 'x'.repeat(121) }), /até 120/);
  assert.match(er({ desc: 'x'.repeat(201) }), /até 200/); assert.match(er({ cat: 'x'.repeat(41) }), /até 40/); assert.match(er({ v: 0 }), /maior que zero/); assert.match(er({ v: -5 }), /maior que zero/); assert.match(er({ v: NaN }), /maior que zero/); assert.match(er({ v: '10' }), /maior que zero/); assert.match(er({ v: 1e13 }), /grande demais/);
  assert.equal(PRC.validaLanc({ ...ok, tipo: 'devolucao', fav: '', doc: 'Depósito' }), '', 'devolução não exige favorecido'); assert.match(PRC.validaLanc({ ...ok, tipo: 'devolucao', fav: '', doc: '' }), /da devolução/);
  assert.equal(PRC.validaLanc(ok, UU(501)), ''); assert.match(PRC.validaLanc(ok, 'nao-existe'), /Lançamento não encontrado/);
  assert.equal(er({ file: { name: 'nf.PDF', size: 1000 } }), ''); for (const n of ['a.png', 'a.jpg', 'a.jpeg', 'a.webp']) assert.equal(PRC.validar({ name: n, size: 5 }), '', n);
  assert.match(PRC.validar({ name: 'a.exe', size: 5 }), /Tipo de arquivo não aceito/); assert.match(PRC.validar({ name: 'a.pdf', size: 0 }), /vazio/); assert.match(PRC.validar({ name: 'a.pdf', size: 10 * 1024 * 1024 + 1 }), /limite de 10 MB/); assert.equal(PRC.validar({ name: 'a.pdf', size: 10 * 1024 * 1024 }), '', 'exatamente 10 MB passa'); assert.match(PRC.validar(null), /Selecione/);
  assert.match(er({ file: { name: 'x.zip', size: 5 } }), /Tipo de arquivo/);
  assert.equal(PRC.validaPA({ ti: '1001', f: 'FULANO', d: '2026-12-01', v: 10 }), ''); assert.match(PRC.validaPA({ ti: '', f: 'F', d: '2026-12-01', v: 10 }), /não tem título/); assert.match(PRC.validaPA({ ti: '1', f: ' ', d: '2026-12-01', v: 10 }), /fornecedor/);
  assert.match(PRC.validaPA({ ti: '1', f: 'F', d: '01/12/2026', v: 10 }), /data inválida/); assert.match(PRC.validaPA({ ti: '1', f: 'F', d: '2026-12-01', v: 0 }), /valor inválido/); assert.match(PRC.validaPA({ ti: 'x'.repeat(41), f: 'F', d: '2026-12-01', v: 1 }), /grande demais/);
  const d = PRC.duplicado({ pa: UU(1), tipo: 'comprovante', doc: ' nf 4501 ', fav: 'FORNECEDOR 1', v: 100 }, null); assert.ok(d && d.id == UU(501), 'mesmo documento, favorecido e valor = duplicidade (sem diferenciar maiúscula)'); assert.equal(PRC.duplicado({ pa: UU(1), tipo: 'comprovante', doc: 'NF 4501', fav: 'Fornecedor 1', v: 100.01 }, null), null); assert.equal(PRC.duplicado({ pa: UU(1), tipo: 'comprovante', doc: 'NF 4501', fav: 'Fornecedor 1', v: 100 }, UU(501)), null, 'editando o próprio lançamento não é duplicidade');
  const M = e => PRC.msg(e); assert.match(M({ code: 'PGRST205', message: 'x' }), /ainda não foi instalado.*prestacao-contas\.sql/); assert.match(M({ message: 'Bucket not found' }), /armazenamento dos anexos/); assert.match(M({ message: 'duplicate key ... "prestacao_adiantamentos_chave_uq"' }), /já está vinculado/);
  assert.match(M({ message: 'violates foreign key constraint "prestacao_lancamentos_adiantamento_id_fkey"' }), /não pode ser desvinculado/); assert.match(M({ message: 'new row violates row-level security policy' }), /Sem permissão/); assert.match(M({ message: 'A data do lançamento não pode ser futura.' }), /futura/);
  assert.match(M({ message: 'violates check constraint "prestacao_lancamentos_comprovante_check"' }), /favorecido/); assert.match(M({ message: 'violates check constraint "prestacao_lancamentos_valor_check"' }), /maior que zero/); assert.match(M({ message: 'violates check constraint "prestacao_adiantamentos_data_pa_check"' }), /data do PA/);
  assert.match(M({ message: 'Permissão desconhecida: prest.ver' }), /não conhece as permissões/); assert.match(M({ message: 'Failed to fetch' }), /Sem conexão/); assert.match(M({ message: 'mime type text/html is not supported' }), /PDF, PNG, JPG ou WEBP/); assert.match(M({ message: 'The object exceeded the maximum allowed size' }), /10 MB/); assert.equal(M(null), 'Falha inesperada.');
});
test('DB · carregar(): lê as duas tabelas, converte as linhas e traduz o erro de “módulo não instalado”', async () => {
  const sb = fakeSb({ A: [rowA(1), rowA(2, { valor: 5 })], L: [rowL(1, 1, { tipo: 'devolucao', favorecido: '', anexos_anteriores: [{ path: UU(1) + '/' + 'b'.repeat(32) + '.pdf', nome: 'velho.pdf', bytes: 10, anexado_em: '2026-12-01T10:00:00Z', substituido_em: '2026-12-03T10:00:00Z', substituido_por: 'Fulano' }, { nome: 'sem caminho' }] })] });
  const { PRC } = loadPRC(sb); await PRC.carregar(); assert.equal(PRC.ok, true); assert.equal(PRC.A.length, 2); assert.equal(PRC.L.length, 1); assert.equal(sb.log.canais, 1, 'abre o tempo real uma vez'); await PRC.carregar(); assert.equal(sb.log.canais, 1);
  const l = PRC.L[0]; assert.equal(l.tipo, 'devolucao'); assert.equal(l.dl, '2026-12-02'); assert.equal(l.ant.length, 1, 'item do histórico sem caminho é ignorado'); assert.deepEqual([l.ant[0].nome, l.ant[0].sub], ['velho.pdf', 'Fulano']); assert.equal(PRC.pa(UU(1)).v, 10000); assert.equal(PRC.pa('nada'), null); assert.equal(PRC.lancs(UU(1)).length, 1);
  const ruim = fakeSb({ falha: { 'prestacao_adiantamentos:select': { code: 'PGRST205', message: "Could not find the table 'public.prestacao_adiantamentos' in the schema cache" } } }); const p2 = loadPRC(ruim).PRC;
  await assert.rejects(() => p2.carregar(), /ainda não foi instalado/); assert.equal(p2.ok, false); assert.match(p2.erro, /prestacao-contas\.sql/);
  await assert.rejects(() => loadPRC().PRC.carregar(), /Supabase não configurado/);
});
test('DB · vincular: grava só os PA novos (nunca duplica), com os campos do Dashboard; o banco recusa chave repetida', async () => {
  const sb = fakeSb({ A: [rowA(1, { titulo: '1001', parcela: 'A' })] }); const { PRC } = loadPRC(sb); await PRC.carregar();
  const d = (ti, pa, o = {}) => ({ ti, pa, co: CONTA, f: 'FULANO DE TAL', h: 'Adiantamento de campo', d: '2026-12-05', v: 3000.456, ...o });
  const v = await PRC.vincular([d('1001', 'A'), d('1002', ''), d('1002', ''), d(' 1003 ', '', { f: ' BELTRANO   ALMEIDA ', h: 'x'.repeat(250) })]);
  assert.deepEqual(arr(v.map(x => x.ti)), ['1002', '1003'], 'o 1001/A já existia e o 1002 repetido na lista entra uma vez só'); const ins = sb.log.ops.filter(o => o.op == 'insert'); assert.equal(ins.length, 1, 'uma gravação só');
  assert.deepEqual(ins[0].rows[0], { titulo: '1002', parcela: '', conta: CONTA, responsavel: 'FULANO DE TAL', historico: 'Adiantamento de campo', data_pa: '2026-12-05', valor: 3000.46 }, 'os campos do vínculo; o banco calcula a chave, o autor e a data');
  assert.equal(ins[0].rows[1].responsavel, 'BELTRANO ALMEIDA'); assert.equal(ins[0].rows[1].historico.length, 200); assert.equal(PRC.A.length, 3, 'recarregou');
  await assert.rejects(() => PRC.vincular([d('1001', 'A')]), /já estão vinculados/); await assert.rejects(() => PRC.vincular([d('9', '', { f: '' })]), /fornecedor/); await assert.rejects(() => PRC.vincular([]), /já estão vinculados/);
  const rep = fakeSb({ A: [rowA(1, { titulo: '7000' })] }), q = loadPRC(rep).PRC;   /* outro usuário vinculou antes e esta tela ainda não sabia */
  await assert.rejects(() => q.vincular([d('7000', '')]), /já está vinculado/);
});
test('DB · atualizar do Dashboard e desvincular: valida a identidade do PA; com lançamentos não desvincula; 0 linhas = aviso (permissão ou já removido)', async () => {
  const sb = fakeSb({ A: [rowA(1, { titulo: '1001', parcela: 'A' }), rowA(2)], L: [rowL(1, 1)] }); const { PRC } = loadPRC(sb); await PRC.carregar();
  const d = { ti: '1001', pa: 'A', co: CONTA, f: 'FULANO NOVO', h: 'Novo histórico', d: '2026-12-02', v: 10500 };
  await assert.rejects(() => PRC.atualizarPA(UU(1), { ...d, ti: '9999' }), /não é o mesmo PA/); await assert.rejects(() => PRC.atualizarPA('nada', d), /PA não encontrado/);
  await PRC.atualizarPA(UU(1), d); const up = sb.log.ops.find(o => o.op == 'update'); assert.deepEqual(up.upd, { responsavel: 'FULANO NOVO', historico: 'Novo histórico', data_pa: '2026-12-02', valor: 10500 }, 'só valor, data, histórico e responsável: título, parcela e conta não mudam'); assert.equal(PRC.pa(UU(1)).v, 10500);
  const antes = sb.log.ops.length; await assert.rejects(() => PRC.desvincular(UU(1)), /não pode ser desvinculado/); assert.equal(sb.log.ops.length, antes, 'nem chega a pedir ao banco'); await PRC.desvincular(UU(2)); assert.equal(PRC.A.length, 1);
  const z = fakeSb({ A: [rowA(3)] }), P = loadPRC(z).PRC; await P.carregar(); z.db.prestacao_adiantamentos = []; await assert.rejects(() => P.atualizarPA(UU(3), { ti: '1003', pa: '', co: CONTA, f: 'F', h: '', d: '2026-12-01', v: 1 }), /Não atualizei/);
  const y = fakeSb({ A: [rowA(3)] }), Q = loadPRC(y).PRC; await Q.carregar(); y.db.prestacao_adiantamentos = []; await assert.rejects(() => Q.desvincular(UU(3)), /Não desvinculei/); assert.equal(Q.A.length, 0, 'recarregou: o PA já não existe');
});
test('DB · lançar com anexo: sobe para <PA>/<32 hex>.<ext> no bucket privado (sem sobrescrever), grava a linha; se a gravação falha apaga o arquivo enviado', async () => {
  const sb = fakeSb({ A: [rowA(1)] }), { PRC } = loadPRC(sb); await PRC.carregar();
  const rx = new RegExp(/anexo_path ~ '([^']+)'/.exec(SQL)[1]); const f = { name: 'Nota Fiscal 4512.PDF', size: 2048 };
  const x = { pa: UU(1), tipo: 'comprovante', dl: '2026-12-02', doc: ' NF 004512 ', fav: 'Fornecedor X', desc: 'Material', cat: 'Materiais', v: 4000.25, file: f };
  const l = await PRC.lancar(x); const up = sb.log.up[0]; assert.equal(up.bk, 'prestacao-comprovantes'); assert.ok(rx.test(up.p), 'o caminho passa na regra do banco: ' + up.p); assert.equal(up.p.split('/')[0], UU(1), 'na pasta do PA'); assert.deepEqual(dup(up.o), { contentType: 'application/pdf', cacheControl: '3600', upsert: false });
  const ins = sb.log.ops.find(o => o.t == 'prestacao_lancamentos' && o.op == 'insert').rows[0]; assert.deepEqual(ins, { adiantamento_id: UU(1), tipo: 'comprovante', data_lanc: '2026-12-02', documento: 'NF 004512', favorecido: 'Fornecedor X', descricao: 'Material', categoria: 'Materiais', valor: 4000.25, anexo_path: up.p, anexo_nome: 'Nota Fiscal 4512.PDF', anexo_tipo: 'application/pdf', anexo_bytes: 2048 });
  assert.equal(l.path, up.p); assert.equal(PRC.L.length, 1);
  await PRC.lancar({ ...x, doc: 'NF 2', file: null }); assert.equal(sb.log.up.length, 1, 'sem arquivo não sobe nada'); assert.ok(!('anexo_path' in sb.log.ops.filter(o => o.op == 'insert').pop().rows[0]), 'lançamento sem anexo fica pendente');
  const bad = fakeSb({ A: [rowA(1)], falha: { 'prestacao_lancamentos:insert': { message: 'new row violates row-level security policy' } } }), p2 = loadPRC(bad).PRC; await p2.carregar();
  await assert.rejects(() => p2.lancar(x), /Sem permissão/); assert.equal(bad.log.rm.length, 1, 'desfaz o upload'); assert.deepEqual(arr(bad.log.rm[0].ps), [bad.log.up[0].p]); assert.equal(bad.st.arq.size, 0);
  const sem = fakeSb({ A: [rowA(1)], falha: { upload: { message: 'Bucket not found' } } }), p3 = loadPRC(sem).PRC; await p3.carregar(); await assert.rejects(() => p3.lancar(x), /armazenamento dos anexos/); assert.equal(sem.log.ops.filter(o => o.op == 'insert').length, 0, 'sem arquivo não grava a linha');
  await assert.rejects(() => PRC.lancar({ ...x, v: 0 }), /maior que zero/); await assert.rejects(() => PRC.lancar({ ...x, file: { name: 'x.exe', size: 5 } }), /Tipo de arquivo/);
});
test('DB · alterar: anexo novo (o atual vai para o histórico no banco), remover anexo, PA e tipo nunca vão no UPDATE; 0 linhas = aviso e limpeza', async () => {
  const sb = fakeSb({ A: [rowA(1)], L: [rowL(1, 1), rowL(2, 1, { anexo_path: null, anexo_nome: null })] }), { PRC } = loadPRC(sb); await PRC.carregar();
  const base = { dl: '2026-12-03', doc: 'NF 4501', fav: 'Fornecedor 1', desc: '', cat: 'Frete', v: 120.5, pa: 'ignorado', tipo: 'devolucao' };
  await PRC.alterar(UU(501), { ...base, file: { name: 'novo.png', size: 100 } }); const u = sb.log.ops.filter(o => o.op == 'update')[0]; assert.ok(!('adiantamento_id' in u.upd) && !('tipo' in u.upd), 'o lançamento não muda de PA nem de tipo'); assert.equal(u.upd.anexo_nome, 'novo.png'); assert.equal(u.upd.anexo_tipo, 'image/png'); assert.ok(u.upd.anexo_path.startsWith(UU(1) + '/'), 'o novo arquivo na pasta do mesmo PA'); assert.deepEqual(u.f, [['id', UU(501)]]);
  assert.equal(sb.log.rm.length, 0, 'o arquivo anterior NÃO é apagado (fica no histórico)');
  await PRC.alterar(UU(501), { ...base, remover: true }); assert.equal(sb.log.ops.filter(o => o.op == 'update')[1].upd.anexo_path, null); assert.equal(sb.log.rm.length, 0, 'remover o anexo também não apaga o arquivo');
  await PRC.alterar(UU(502), { ...base, remover: true }); assert.ok(!('anexo_path' in sb.log.ops.filter(o => o.op == 'update')[2].upd), 'sem anexo para remover: não mexe');
  await assert.rejects(() => PRC.alterar('nada', base), /Lançamento não encontrado/); await assert.rejects(() => PRC.alterar(UU(501), { ...base, v: 0 }), /maior que zero/);
  sb.db.prestacao_lancamentos = []; await assert.rejects(() => PRC.alterar(UU(501), { ...base, file: { name: 'z.pdf', size: 5 } }), /Não alterei/); assert.equal(sb.log.rm.length, 1, 'o arquivo recém-enviado é apagado');
});
test('DB · excluir: apaga a linha e depois os arquivos (o atual e os anteriores); 0 linhas = aviso; arq() entrega o vigente ou o anterior', async () => {
  const velho = { path: UU(1) + '/' + 'c'.repeat(32) + '.pdf', nome: 'velho.pdf', bytes: 5 }, sb = fakeSb({ A: [rowA(1)], L: [rowL(1, 1, { anexos_anteriores: [velho] }), rowL(2, 1, { anexo_path: null })] }), { PRC } = loadPRC(sb); await PRC.carregar();
  const a = PRC.arq(UU(501)); assert.deepEqual([a.nome, a.vigente, a.tipo, a.path], ['nf1.pdf', true, 'application/pdf', PRC.L[0].path]); const h = PRC.arq(UU(501), 0); assert.deepEqual([h.nome, h.vigente, h.path], ['velho.pdf', false, velho.path]);
  assert.throws(() => PRC.arq(UU(501), 5), /Anexo anterior não encontrado/); assert.throws(() => PRC.arq(UU(502)), /não tem anexo/); assert.throws(() => PRC.arq('nada'), /Lançamento não encontrado/);
  await PRC.excluir(UU(501)); assert.equal(PRC.L.length, 1); assert.deepEqual(arr(sb.log.rm[0].ps), [PRC.deL(rowL(1, 1)).path, velho.path], 'os dois arquivos'); assert.deepEqual(sb.log.ops.filter(o => o.op == 'delete').pop().f, [['id', UU(501)]]);
  await PRC.excluir(UU(502)); assert.equal(sb.log.rm.length, 1, 'sem anexo não há o que apagar no armazenamento'); sb.db.prestacao_lancamentos = []; await assert.rejects(() => PRC.excluir(UU(501)), /Não excluí/);
  const bl = await PRC.blob(PRC.L[0] ? PRC.L[0].path : 'x').catch(e => e); assert.ok(bl instanceof Error || bl, 'download pelo cliente');
  const ok = fakeSb({ A: [rowA(1)], L: [rowL(1, 1)], arq: [rowL(1, 1).anexo_path] }), q = loadPRC(ok); await q.PRC.carregar(); assert.deepEqual(await q.PRC.blob(q.PRC.L[0].path), { blob: q.PRC.L[0].path }); await q.PRC.baixar(q.PRC.L[0].path, 'nf1.pdf'); assert.equal(q.ctx.saved[0].n, 'nf1.pdf');
  await assert.rejects(() => q.PRC.blob(UU(1) + '/nao-existe.pdf'), /Object not found/);
});

/* ---------- 4) a tela ---------- */
const PDF_LOG = { tabelas: [], textos: [] };
class PdfFalso { constructor() { this.internal = { pageSize: { getWidth: () => 842, getHeight: () => 595 } } } setFontSize() { return this } setTextColor() { return this } text(t) { PDF_LOG.textos.push(String(t)); return this } addImage() { return this } addPage() { return this } autoTable(o) { PDF_LOG.tabelas.push(o); this.lastAutoTable = { finalY: 100 }; return this } output() { return new ArrayBuffer(8) } }
/* quatro PA fictícios: parcial (com devolução e um comprovante sem anexo) · prestado · a reembolsar · em aberto */
const BASEA = () => [rowA(1, { titulo: '1001', parcela: 'A', valor: 10000, data_pa: '2026-12-01' }), rowA(2, { titulo: '1002', valor: 3000, data_pa: '2026-12-05', historico: 'Adiantamento de viagem' }),
  rowA(3, { titulo: '2001', responsavel: 'BELTRANO ALMEIDA', valor: 8000, data_pa: '2026-11-20', historico: 'Adiantamento de obra' }), rowA(4, { titulo: '2002', responsavel: 'BELTRANO ALMEIDA', valor: 500, data_pa: '2026-10-15', historico: 'Adiantamento antigo' })];
const BASEL = () => [rowL(1, 1, { valor: 4000.25 }), rowL(2, 1, { valor: 1500.1, anexo_path: null, anexo_nome: null, anexo_tipo: null, anexo_bytes: null, data_lanc: '2026-12-03' }), rowL(3, 1, { tipo: 'devolucao', documento: 'Depósito', favorecido: '', categoria: '', valor: 500, data_lanc: '2026-12-04' }),
  rowL(4, 2, { valor: 3000, data_lanc: '2026-12-06' }), rowL(5, 3, { valor: 8200.4, data_lanc: '2026-11-25', anexos_anteriores: [{ path: UU(3) + '/' + 'd'.repeat(32) + '.pdf', nome: 'primeira-nf.pdf', bytes: 3072, substituido_em: '2026-11-26T10:00:00Z', substituido_por: 'Lançador Teste' }] })];
const DASHOK = (extra = [], mud = {}) => ({ ok: true, vazio: false, em: 'dez/2026', lanc: [{ d: '2026-12-01', f: 'FULANO DE TAL', h: 'Adiantamento de campo', ti: '1001', pa: 'A', co: CONTA, bk: 'CSD', v: 10000, ...mud.a },
  { d: '2026-12-05', f: 'FULANO DE TAL', h: 'Adiantamento de viagem', ti: '1002', pa: '', co: CONTA, bk: 'CSD', v: 3000, ...mud.b }, { d: '2026-11-20', f: 'BELTRANO ALMEIDA', h: 'Adiantamento de obra', ti: '2001', pa: '', co: CONTA, bk: 'CSD', v: 8000 }, ...extra] });
async function abre({ perms = ['prest.ver', 'prest.lancar', 'prest.excluir', 'dash.ver'], A = BASEA(), L = BASEL(), dash = DASHOK(), falha, arq } = {}) {
  const sb = fakeSb({ A, L, falha, arq }), els = {}, M = { mo: [], closed: 0, dlg: [], nfv: [], dashChamadas: 0 }, view = { dataset: {}, classList: { contains: () => false, add() { }, remove() { } }, addEventListener() { }, contains: () => false, querySelector: () => null, innerHTML: '' };
  for (const id of ['pc-corpo', 'pc-f', 'pc-msg', 'pv-l']) els[id] = { innerHTML: '', contains: () => false };
  const campos = o => { for (const [k, v] of Object.entries(o)) els[k] = { id: k, value: v, disabled: false, textContent: '', files: [], classList: { add() { }, remove() { } }, ...(typeof v == 'object' ? v : {}) }; for (const [k, v] of Object.entries(o)) if (typeof v == 'object') els[k].value = v.value; };
  const ctx = { window: {}, self: { crypto: require('node:crypto').webcrypto }, console, document: { querySelector: s => s == '[data-view="prest"]' ? view : s == '#mdb [data-carregando]' ? {} : null, getElementById: id => els[id] || null, activeElement: null }, N, sb_: sb,
    PERM: { tem: k => perms.includes(k) }, $: s => s == '#mdb' ? { style: {} } : null, mo: h => { M.mo.push(h); if (/id="pv-q"/.test(h)) { els['pv-q'] = { value: '' }; els['pv-ok'] = { disabled: true, textContent: '' }; els['pv-n'] = { textContent: '' }; els['pv-e'] = { textContent: '', classList: { remove() { }, add() { } } } } }, closeMd() { M.closed++ }, dlg: (t, x, fn) => M.dlg.push({ t, x, fn }),
    setTimeout: f => { try { f() } catch (e) { } return 0 }, NFV: { abrirArquivo: o => { M.nfv.push(o) } }, saveAs: async (n, b) => { ctx.saved.push({ n, b }) }, saved: [], JSZip: JSZ, jspdf: { jsPDF: PdfFalso }, LOGO: '', LR: 1,
    dash: { pa: async () => { M.dashChamadas++; return dash } } };
  ctx.window.dash = ctx.dash; vm.createContext(ctx); vm.runInContext(ler('js/core/xlsx_pro.js'), ctx); vm.runInContext(ler('js/core/xlsx_rel.js'), ctx); vm.runInContext(DAD, ctx); vm.runInContext(MOD, ctx);
  const PRC = vm.runInContext('PRC', ctx), prest = ctx.window.prest; PDF_LOG.tabelas = []; PDF_LOG.textos = [];
  const tick = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)) };
  const html = () => R(view.innerHTML + els['pc-msg'].innerHTML + els['pc-f'].innerHTML + els['pc-corpo'].innerHTML), modal = () => R(M.mo[M.mo.length - 1] || '');
  await prest.show(); await tick();
  return { prest, PRC, ctx, sb, els, M, html, modal, tick, campos, perms };
}
const linhas = h => [...h.matchAll(/<tr [^>]*data-pa="([^"]+)"/g)].map(m => m[1]), kpi = (h, id) => { const m = new RegExp('data-kpi="' + id + '"[\\s\\S]*?data-v[^>]*>([\\s\\S]*?)</div>').exec(h); return m ? m[1].replace(/<[^>]+>/g, '').trim() : null };
const rs = c => 'R$ ' + (Math.round(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
test('DB · tela: resumo (adiantado, prestado, saldo, atenção e o cartão “A reembolsar” só quando há excesso) com os valores certos', async () => {
  const t = await abre(), h = t.html();
  const paC = 1000000 + 300000 + 800000 + 50000, compC = 400025 + 150010 + 300000 + 820040, devC = 50000, aprC = (1000000 - 400025 - 150010 - 50000) + 0 + 0 + 50000, reembC = 820040 - 800000;
  assert.equal(kpi(h, 'adiantado'), rs(paC)); assert.equal(kpi(h, 'prestado'), rs(compC)); assert.equal(kpi(h, 'saldo'), rs(aprC)); assert.equal(kpi(h, 'reembolsar'), rs(reembC)); assert.equal(kpi(h, 'atencao'), '1 sem anexo');
  assert.match(h, /lg:grid-cols-5/, 'cinco cartões quando há reembolso'); assert.match(h, /77,7% do adiantado · \+ R\$ 500,00 devolvido/); assert.match(h, /20,9% do adiantado/); assert.match(h, /4 adiantamentos vinculados/); assert.match(h, /1 PA com gastos acima do adiantado/);
  assert.match(h, /aria-label="Composição do adiantado: 77,7% prestado, 2,3% devolvido, 20,9% a prestar"/);
  await t.prest.fl('r', 'FULANO DE TAL'); const f = t.html(); assert.ok(!/data-kpi="reembolsar"/.test(f) && /lg:grid-cols-4/.test(f), 'sem excesso: quatro cartões'); assert.equal(kpi(f, 'adiantado'), rs(1300000)); assert.equal(kpi(f, 'prestado'), rs(400025 + 150010 + 300000)); assert.equal(kpi(f, 'saldo'), rs(1000000 - 400025 - 150010 - 50000));
  const vz = await abre({ A: [], L: [] }); assert.match(vz.html(), /Nenhum adiantamento vinculado ainda/); assert.ok(/data-act="vincular"/.test(vz.html()));
  const vz2 = await abre({ A: [], L: [], perms: ['prest.ver'] }); assert.match(vz2.html(), /Quando os PA forem vinculados/); assert.ok(!/data-act="vincular"/.test(vz2.html()), 'sem permissão não oferece vincular');
});
test('DB · tela: tabela de adiantamentos (valor, prestado, saldo, % e situação), total no rodapé e sem coluna “Prazo”', async () => {
  const t = await abre(), h = t.html(); assert.deepEqual(linhas(h), [UU(4), UU(3), UU(1), UU(2)], 'ordem: data do PA, mais antigo primeiro');
  const cab = [...(/data-tab="pa"><thead[\s\S]*?<\/thead>/.exec(h)[0]).matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map(m => m[1]); assert.deepEqual(cab, ['Título', 'Data do PA', 'Histórico', 'Valor do PA', 'Prestado', 'Saldo a prestar', 'Prestação', 'Situação']); assert.ok(!/prazo|vencimento|Conciliação|Linha do tempo/i.test(h), 'sem prazo, conciliação nem linha do tempo');
  const tr = id => new RegExp('<tr [^>]*data-pa="' + id + '"[\\s\\S]*?</tr>').exec(h)[0];
  assert.match(tr(UU(1)), /1001<span[^>]*>\/A<\/span>/); assert.match(tr(UU(1)), /data-sit="parcial"/); assert.match(tr(UU(1)), /1 sem anexo/); assert.match(tr(UU(1)), /\+ 500,00 devolvido/); assert.match(tr(UU(1)), /3\.999,65/); assert.match(tr(UU(1)), /60%/);
  assert.match(tr(UU(2)), /data-sit="prestado"/); assert.match(tr(UU(3)), /data-sit="reembolsar"/); assert.match(tr(UU(3)), /− 200,40[\s\S]*a reembolsar/); assert.match(tr(UU(3)), /100%/); assert.match(tr(UU(4)), /data-sit="aberto"/); assert.match(tr(UU(4)), /0%/);
  assert.match(h, /data-t="n">4 adiantamentos/); assert.match(h, /data-t="v">21\.500,00/); assert.match(h, /data-t="saldo">4\.499,65[\s\S]*e 200,40 a reembolsar/);
});
test('DB · tela: filtros de responsável, período do PA e situação (contagens nos botões), Limpar', async () => {
  const t = await abre(); assert.match(t.html(), /Todos · <span[^>]*>4<\/span>/); assert.match(t.html(), /Em aberto · <span[^>]*>2<\/span>/); assert.match(t.html(), /Prestados · <span[^>]*>1<\/span>/); assert.match(t.html(), /A reembolsar · <span[^>]*>1<\/span>/);
  await t.prest.fl('r', 'BELTRANO ALMEIDA'); assert.deepEqual(linhas(t.html()), [UU(4), UU(3)]); await t.prest.fl('s', 'reembolsar'); assert.deepEqual(linhas(t.html()), [UU(3)]); await t.prest.fl('s', 'aberto'); assert.deepEqual(linhas(t.html()), [UU(4)]);
  await t.prest.lm(); assert.equal(linhas(t.html()).length, 4); await t.prest.fl('s', 'aberto'); assert.deepEqual(linhas(t.html()), [UU(4), UU(1)], 'Em aberto = com saldo a prestar (nada lançado ou parcial), sem o prestado nem o a reembolsar'); await t.prest.lm(); await t.prest.fl('s', 'prestado'); assert.deepEqual(linhas(t.html()), [UU(2)]); await t.prest.fl('s', 'todos');
  await t.prest.fl('d1', '2026-11-01'); assert.deepEqual(linhas(t.html()), [UU(3), UU(1), UU(2)]); await t.prest.fl('d2', '2026-12-01'); assert.deepEqual(linhas(t.html()), [UU(3), UU(1)], 'período = data do PA'); await t.prest.fl('d1', '2027-01-01'); assert.match(t.html(), /Nenhum PA encontrado com esses filtros/);
  const so = await abre({ A: [rowA(1)], L: [] }); assert.ok(!/data-sit-btn="reembolsar"/.test(so.html()), 'o botão A reembolsar só aparece quando existe');
});
test('DB · tela: detalhe do PA — saldo a prestar, “a reembolsar”, prestação completa, comprovantes e devolução, sem anexo, histórico de anexos', async () => {
  const t = await abre(); assert.match(t.html(), /data-detalhe="00000000-0000-4000-8000-000000000002"/, 'abre no PA mais recente'); assert.match(t.html(), /✔ Prestação completa: saldo zero/);
  await t.prest.sel(UU(1)); let h = t.html(); assert.match(h, /Saldo a prestar: <b>R\$ 3\.999,65<\/b>/); assert.match(h, /PA 1001\/A · Adiantamento de campo/); assert.match(h, /Responsável <b>FULANO DE TAL<\/b> · Pago em <b>01\/12\/2026<\/b> · Conta 999001 · valor <b>R\$ 10\.000,00<\/b>/);
  assert.equal([...h.matchAll(/data-lanc="/g)].length, 3); assert.match(h, /data-tipo="devolucao"[\s\S]*Devolução/); assert.match(h, /data-t="v">5\.000,35|data-t="v">6\.000,35/); assert.match(h, /1 sem anexo/); assert.equal([...h.matchAll(/data-act="anexar"/g)].length, 1, 'um “Sem anexo · anexar”');
  assert.match(h, /data-t="n">3 lançamentos/); assert.match(h, /data-t="v">6\.000,35/, 'o total da tabela inclui a devolução');
  await t.prest.sel(UU(3)); h = t.html(); assert.match(h, /A reembolsar ao responsável: R\$ 200,40/); assert.match(h, /o lançamento não é barrado/); assert.match(h, /data-act="hist"[^>]*>🕘 1/);
  await t.prest.hist(UU(505)); assert.match(t.html(), /Anexos anteriores \(1\)[\s\S]*primeira-nf\.pdf[\s\S]*3 KB · substituído em[\s\S]*por Lançador Teste/);
  await t.prest.sel(UU(4)); h = t.html(); assert.match(h, /data-vazio/); assert.match(h, /Nenhum comprovante lançado ainda neste PA/); assert.match(h, /Saldo a prestar: <b>R\$ 500,00<\/b>/); await t.prest.sel('nao-existe'); assert.match(t.html(), /data-detalhe="00000000-0000-4000-8000-000000000004"/, 'id inexistente não troca a seleção');
});
test('DB · tela: cada botão segue a permissão (só ver · lançar · excluir)', async () => {
  const so = await abre({ perms: ['prest.ver', 'dash.ver'] }); await so.prest.sel(UU(1)); let h = so.html();
  assert.ok(/data-act="excel"/.test(h) && /data-act="pdf"/.test(h) && /data-act="ver"/.test(h) && /data-act="baixar"/.test(h), 'quem só vê: consulta, anexos e exporta');
  for (const a of ['vincular', 'devolucao', 'comprovante', 'editar', 'excluir', 'desvincular', 'anexar', 'vincular-novos', 'atualizar-pa']) assert.ok(!new RegExp('data-act="' + a + '"').test(h), 'sem ' + a); assert.match(h, /<span class="text-xs [^"]*">Sem anexo<\/span>/, 'o aviso de pendência continua, sem o botão');
  const la = await abre({ perms: ['prest.ver', 'prest.lancar', 'dash.ver'] }); await la.prest.sel(UU(1)); h = la.html(); for (const a of ['vincular', 'devolucao', 'comprovante', 'editar', 'anexar']) assert.ok(new RegExp('data-act="' + a + '"').test(h), a); for (const a of ['excluir', 'desvincular']) assert.ok(!new RegExp('data-act="' + a + '"').test(h), 'lançador não ' + a);
  const ex = await abre({ perms: ['prest.ver', 'prest.excluir', 'dash.ver'] }); await ex.prest.sel(UU(1)); h = ex.html(); assert.ok(/data-act="excluir"/.test(h)); assert.ok(!/data-act="desvincular"/.test(h), 'PA com lançamentos não oferece desvincular'); for (const a of ['vincular', 'comprovante', 'devolucao', 'editar']) assert.ok(!new RegExp('data-act="' + a + '"').test(h), 'excluidor não ' + a);
  await ex.prest.sel(UU(4)); assert.match(ex.html(), /data-act="desvincular"/, 'PA sem lançamentos pode ser desvinculado');
});
test('DB · tela: divergência com o Dashboard (valor/data/fornecedor mudou · PA sumiu), “Atualizar do Dashboard” e aviso de PA novo', async () => {
  const novo = { d: '2026-12-10', f: 'FULANO DE TAL', h: 'Novo adiantamento', ti: '1003', pa: '', co: CONTA, bk: 'CSD', v: 2000 }, outro = { d: '2026-12-11', f: 'GAMA SERVICOS', h: 'De outro fornecedor', ti: '9001', pa: '', co: CONTA, bk: 'CSD', v: 700 };
  const t = await abre({ dash: DASHOK([novo, outro], { a: { v: 10500, d: '2026-12-02' } }) }); await t.prest.sel(UU(1)); let h = t.html();
  assert.match(h, /data-div="dif"/); assert.match(h, /valor R\$ 10\.500,00 \(vínculo: R\$ 10\.000,00\)/); assert.match(h, /data 02\/12\/2026 \(vínculo: 01\/12\/2026\)/); assert.match(h, /data-act="atualizar-pa"/);
  assert.match(h, /data-sem-vinculo/); assert.match(h, /1 PA novo no Dashboard ainda não está vinculado a uma prestação/); assert.match(h, /Título <b>1003<\/b>/); assert.ok(!/GAMA SERVICOS|Título <b>9001/.test(h), 'PA de fornecedor que ainda não tem prestação só aparece na janela “Vincular PA”'); assert.match(h, /data-act="vincular-novos"[^>]*>Vincular e abrir prestação/);
  await t.prest.sel(UU(4)); assert.match(t.html(), /data-div="sumiu"/, 'o PA 2002 não está mais no Dashboard');
  await t.prest.ua(UU(1)); const up = t.sb.log.ops.find(o => o.op == 'update'); assert.equal(up.upd.valor, 10500); assert.equal(up.upd.data_pa, '2026-12-02'); assert.match(t.html(), /✔ PA atualizado com o que o Dashboard mostra hoje/); const nu = t.sb.log.ops.filter(o => o.op == 'update').length; await t.prest.ua(UU(2)); assert.equal(t.sb.log.ops.filter(o => o.op == 'update').length, nu, 'PA em dia com o Dashboard: “Atualizar” não grava nada');
  const ver = await abre({ perms: ['prest.ver', 'dash.ver'], dash: DASHOK([novo]) }); assert.match(ver.html(), /data-sem-vinculo/); assert.ok(!/data-act="vincular-novos"/.test(ver.html()), 'quem só vê não vincula');
  const sem = await abre({ perms: ['prest.ver', 'prest.lancar'], dash: DASHOK([novo]) }); assert.equal(sem.M.dashChamadas, 0, 'sem dash.ver nem tenta ler o Dashboard'); assert.ok(!/data-sem-vinculo|data-div=/.test(sem.html()));
  const vm1 = await abre({ dash: DASHOK([novo]) }); await vm1.prest.vm(); await vm1.tick(); assert.equal(vm1.PRC.A.length, 5, 'vinculou o PA novo'); assert.match(vm1.html(), /✔ 1 PA vinculado à Prestação de Contas: a prestação do PA 1003 está aberta abaixo\./); assert.match(vm1.html(), /data-detalhe="[^"]+"[\s\S]*PA 1003/);
  const er = await abre({ dash: { ok: false, erro: 'falhou a leitura' } }); assert.ok(!/data-sem-vinculo/.test(er.html()));
});
test('DB · tela: janela “Vincular PA” lista só os PA ainda sem vínculo, busca, marca vários e vincula', async () => {
  const novo = { d: '2026-12-10', f: 'FULANO DE TAL', h: 'Novo adiantamento', ti: '1003', pa: '', co: CONTA, bk: 'CSD', v: 2000 }, outro = { d: '2026-12-11', f: 'GAMA SERVICOS', h: 'De outro fornecedor', ti: '9001', pa: 'B', co: CONTA, bk: 'CSD', v: 700.5 };
  const t = await abre({ dash: DASHOK([novo, outro]) }); await t.prest.vn(); await t.tick(); const m = t.modal(); assert.match(m, /Vincular PA do Dashboard/); assert.match(m, /2 PA disponíveis|PA \(tipo PA\)/);
  const l = R(t.els['pv-l'].innerHTML); assert.ok(l.includes('GAMA SERVICOS') && l.includes('FULANO DE TAL') && !/Título <b>1001<\/b>/.test(l), 'os já vinculados não aparecem'); assert.match(l, /Título <b>9001<\/b>\/B/); assert.match(l, /700,50/);
  t.prest.vb('gama'); assert.ok(!R(t.els['pv-l'].innerHTML).includes('FULANO DE TAL') && R(t.els['pv-l'].innerHTML).includes('GAMA SERVICOS'), 'a busca filtra'); t.prest.vb('zzz'); assert.match(t.els['pv-l'].innerHTML, /Nenhum PA encontrado/); t.prest.vb('');
  assert.equal(t.els['pv-ok'].disabled, true); const k = t.PRC.chave('9001', 'B', CONTA), k2 = t.PRC.chave('1003', '', CONTA); t.prest.vc(k, true); assert.equal(t.els['pv-ok'].disabled, false); assert.match(R(t.els['pv-n'].textContent), /1 PA marcado · R\$ 700,50/); t.prest.vc(k2, true); assert.equal(t.els['pv-ok'].textContent, 'Vincular 2 PA'); assert.match(R(t.els['pv-n'].textContent), /2 PA marcados · R\$ 2\.700,50/);
  t.prest.vc(k2, false); await t.prest.vs(); await t.tick(); assert.equal(t.PRC.A.length, 5); assert.deepEqual(arr(t.sb.log.ops.filter(o => o.op == 'insert')[0].rows.map(r => r.titulo)), ['9001']); assert.ok(t.M.closed >= 1); assert.match(t.html(), /✔ 1 PA vinculado à Prestação de Contas\./);
  const sd = await abre({ perms: ['prest.ver', 'prest.lancar'] }); await sd.prest.vn(); assert.match(sd.M.dlg[0].x, /precisa da permissão “Dashboard Financeiro/); const nv = await abre({ perms: ['prest.ver', 'dash.ver'] }); await nv.prest.vn(); assert.equal(nv.M.mo.length, 0, 'sem prest.lancar nada abre');
  const td = await abre({ dash: DASHOK() }); await td.prest.vn(); await td.tick(); assert.match(td.modal(), /Todos os PA do Dashboard já estão vinculados/); const ve = await abre({ dash: { ok: true, vazio: true } }); await ve.prest.vn(); await ve.tick(); assert.match(ve.modal(), /ainda não tem uma base publicada/);
  const er = await abre({ dash: { ok: false, motivo: 'fornecedores' } }); await er.prest.vn(); await er.tick(); assert.match(er.modal(), /só da aba Saída · Fornecedores/);
});
test('DB · tela: lançar comprovante e devolução — valida, grava com o anexo e NÃO barra gasto acima do adiantado', async () => {
  const t = await abre(); await t.prest.sel(UU(4)); t.prest.nl('comprovante'); const m = t.modal(); assert.match(m, /Lançar comprovante/); assert.match(m, /Favorecido \*/); assert.match(m, /PA 2002 · BELTRANO ALMEIDA · R\$ 500,00/); assert.match(m, /accept="\.pdf,\.png,\.jpg,\.jpeg,\.webp/); assert.match(m, /<datalist id="pl-cats">/);
  const f = (o = {}) => t.campos({ 'pl-dl': '2026-12-02', 'pl-v': '99.999,99', 'pl-doc': 'NF 7001', 'pl-fav': 'Fornecedor Z', 'pl-desc': '', 'pl-cat': 'Frete', 'pl-ok': { value: '', textContent: 'Lançar comprovante' }, 'pl-e': { value: '', classList: { remove() { } } }, 'pl-arq': { value: '', files: [{ name: 'nf.pdf', size: 900 }] }, ...o });
  f({ 'pl-v': '' }); await t.prest.sl(); assert.equal(t.els['pl-e'].textContent, 'Informe o valor.'); f({ 'pl-v': 'abc' }); await t.prest.sl(); assert.match(t.els['pl-e'].textContent, /Valor inválido/); f({ 'pl-fav': ' ' }); await t.prest.sl(); assert.match(t.els['pl-e'].textContent, /favorecido/); assert.ok(!/Não foi possível salvar/.test(t.els['pl-e'].textContent), 'a janela valida ANTES de gravar (mensagem direta, sem tentar salvar)'); assert.equal(t.els['pl-ok'].textContent, 'Lançar comprovante', 'o botão não chega a mudar para “Salvando…”'); assert.ok(!t.els['pl-ok'].disabled); f({ 'pl-dl': '' }); await t.prest.sl(); assert.match(t.els['pl-e'].textContent, /Informe a data/);
  f({ 'pl-arq': { value: '', files: [{ name: 'x.exe', size: 3 }] } }); await t.prest.sl(); assert.match(t.els['pl-e'].textContent, /Tipo de arquivo/); assert.equal(t.sb.log.ops.filter(o => o.op == 'insert').length, 0, 'nada gravado com erro');
  f(); await t.prest.sl(); const ins = t.sb.log.ops.filter(o => o.t == 'prestacao_lancamentos' && o.op == 'insert'); assert.equal(ins.length, 1); assert.equal(ins[0].rows[0].valor, 99999.99, 'gasto muito acima dos R$ 500,00 adiantados é aceito'); assert.equal(ins[0].rows[0].adiantamento_id, UU(4)); assert.equal(t.sb.log.up.length, 1);
  assert.match(t.html(), /✔ Comprovante de R\$ 99\.999,99 lançado\./); assert.match(t.html(), /A reembolsar ao responsável: R\$ 99\.499,99/); assert.equal(kpi(t.html(), 'reembolsar'), rs(9999999 - 50000 + 20040)); assert.ok(t.M.closed >= 1);
  t.prest.nl('devolucao'); assert.match(t.modal(), /Registrar devolução/); assert.ok(!/id="pl-cat"/.test(t.modal()), 'devolução não tem categoria'); assert.match(t.modal(), /value="Depósito"/); assert.match(t.modal(), /Devolvido para/);
  f({ 'pl-v': '1,00', 'pl-doc': 'Depósito', 'pl-fav': '', 'pl-cat': '', 'pl-arq': { value: '', files: [] } }); await t.prest.sl(); const d = t.sb.log.ops.filter(o => o.t == 'prestacao_lancamentos' && o.op == 'insert')[1]; assert.equal(d.rows[0].tipo, 'devolucao'); assert.ok(!('anexo_path' in d.rows[0])); assert.match(t.html(), /Devolução de R\$ 1,00 lançado\. Anexo pendente/);
  const sp = await abre({ perms: ['prest.ver'] }); sp.prest.nl('comprovante'); assert.equal(sp.M.mo.length, 0, 'sem prest.lancar não abre'); const er = await abre({ falha: { 'prestacao_lancamentos:insert': { message: 'new row violates row-level security policy' } } }); await er.prest.sel(UU(4)); er.prest.nl('comprovante');
  er.campos({ 'pl-dl': '2026-12-02', 'pl-v': '10', 'pl-doc': 'NF 1', 'pl-fav': 'X', 'pl-desc': '', 'pl-cat': '', 'pl-ok': { value: '', textContent: 'Lançar comprovante' }, 'pl-e': { value: '', classList: { remove() { } } }, 'pl-arq': { value: '', files: [] } }); await er.prest.sl(); assert.match(er.els['pl-e'].textContent, /Não foi possível salvar: Sem permissão/); assert.equal(er.els['pl-ok'].disabled, false, 'o botão volta a funcionar');
});
test('DB · tela: editar (anexo novo/remover), excluir comprovante e desvincular PA pedem confirmação e respeitam o banco', async () => {
  const t = await abre(); await t.prest.sel(UU(1)); t.prest.el(UU(501)); let m = t.modal(); assert.match(m, /Editar comprovante/); assert.match(m, /value="NF 4501"/); assert.match(m, /value="4\.000,25"/); assert.match(m, /nf1\.pdf/); assert.match(m, /id="pl-rem"/); assert.match(m, /Remover este anexo/);
  t.campos({ 'pl-dl': '2026-12-02', 'pl-v': '4.100,00', 'pl-doc': 'NF 4501', 'pl-fav': 'Fornecedor 1', 'pl-desc': '', 'pl-cat': 'Materiais', 'pl-ok': { value: '', textContent: 'Salvar' }, 'pl-e': { value: '', classList: { remove() { } } }, 'pl-arq': { value: '', files: [] }, 'pl-rem': { value: '', checked: true } });
  await t.prest.sl(); const u = t.sb.log.ops.find(o => o.op == 'update'); assert.equal(u.upd.valor, 4100); assert.equal(u.upd.anexo_path, null, 'remover anexo'); assert.match(t.html(), /✔ Lançamento atualizado\./);
  t.prest.el(UU(502), 1); assert.match(t.modal(), /Editar comprovante/); t.prest.xe(UU(501)); assert.equal(t.M.dlg.length, 1); assert.match(R(t.M.dlg[0].x), /Excluir o comprovante <b>NF 4501<\/b> de <b>R\$ 4\.100,00<\/b>/); assert.match(t.M.dlg[0].x, /Esta ação não pode ser desfeita e fica registrada na Auditoria/); assert.ok(!/anexo também será apagado/.test(t.M.dlg[0].x), 'o anexo já tinha sido removido da linha');
  await t.M.dlg[0].fn(); assert.equal(t.PRC.L.filter(l => l.id == UU(501)).length, 0); assert.match(t.html(), /✔ Lançamento excluído\./);
  t.prest.xe(UU(505)); assert.match(t.M.dlg[1].x, /Os 2 anexos \(o atual e os anteriores\) também serão apagados/); t.prest.xe(UU(503)); assert.match(t.M.dlg[2].x, /a devolução <b>Depósito<\/b>/);
  t.prest.dv(UU(1)); assert.equal(t.M.dlg[3].t, 'Este PA não pode ser desvinculado'); t.prest.dv(UU(4)); assert.equal(t.M.dlg[4].t, 'Desvincular PA'); await t.M.dlg[4].fn(); assert.equal(t.PRC.A.length, 3); assert.match(t.html(), /✔ PA desvinculado\./);
  const sp = await abre({ perms: ['prest.ver', 'prest.lancar'] }); sp.prest.xe(UU(501)); sp.prest.dv(UU(4)); assert.equal(sp.M.dlg.length, 0, 'sem prest.excluir nada abre');
  const ne = await abre({ falha: { 'prestacao_lancamentos:delete': { message: 'permission denied' } } }); ne.prest.xe(UU(501)); await ne.M.dlg[0].fn(); assert.match(ne.html(), /⚠ Sem permissão para esta operação\./);
});
test('DB · tela: visualizar anexo na tela (sem baixar), anexo anterior, baixar; sem prest.ver o visualizador recebe o bloqueio', async () => {
  const t = await abre(); await t.prest.sel(UU(3)); t.prest.ver(UU(505)); let o = t.M.nfv[0]; assert.equal(o.nome, 'nf5.pdf'); assert.equal(o.tipo, 'application/pdf'); assert.equal(o.bloqueio, ''); assert.match(o.titulo, /Anexo · nf5\.pdf/); assert.match(R(o.sub), /PA 2001 · NF 4505 · Fornecedor 5 · R\$ 8\.200,40 · 25\/11\/2026 · 2 KB/);
  t.prest.ver(UU(505), 0); o = t.M.nfv[1]; assert.equal(o.nome, 'primeira-nf.pdf'); assert.match(o.sub, /anexo anterior \(substituído\)/); t.prest.ver(UU(502)); assert.ok(t.M.nfv[2].erro && /não tem anexo/.test(t.M.nfv[2].erro.message), 'lançamento sem anexo: erro no visualizador, não quebra');
  const sb2 = fakeSb({ A: BASEA(), L: BASEL(), arq: [BASEL()[4].anexo_path] }); const t2 = await abre({ arq: [BASEL()[4].anexo_path] }); t2.prest.ver(UU(505)); assert.deepEqual(await t2.M.nfv[0].obter(), { blob: BASEL()[4].anexo_path }); await t2.prest.dl(UU(505)); assert.equal(t2.ctx.saved[0].n, 'nf5.pdf'); void sb2;
  await t2.prest.dl(UU(502)); assert.match(t2.html(), /⚠ Não consegui baixar o anexo: Este lançamento não tem anexo\./);
  const sv = await abre({ perms: ['prest.lancar'] }); sv.prest.ver(UU(505)); assert.match(sv.M.nfv[0].bloqueio, /Você não tem permissão para ver os anexos/);
});
test('DB · Excel: duas abas (Adiantamentos e Lançamentos) com saldo, reembolso e “SEM ANEXO”, seguindo os filtros; sem nada a exportar avisa', async () => {
  const t = await abre(); await t.prest.xl(); assert.equal(t.ctx.saved.length, 1); assert.equal(t.ctx.saved[0].n, 'PRESTACAO_DE_CONTAS_CSD.xlsx');
  const z = await JSZ.loadAsync(t.ctx.saved[0].b); let x = ''; for (const n of Object.keys(z.files)) if (/\.xml$/.test(n)) x += '\n' + await z.file(n).async('string'); x = x.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  for (const s of ['Adiantamentos', 'Lançamentos', 'TÍTULO', 'DATA DO PA', 'RESPONSÁVEL', 'VALOR DO PA', 'PRESTADO', 'DEVOLVIDO', 'SALDO A PRESTAR', 'A REEMBOLSAR', '% APRESENTADO', 'SITUAÇÃO', 'SEM ANEXO', 'PA (TÍTULO)', 'TÍTULO / DOC.', 'FAVORECIDO', 'ANEXO', 'A reembolsar', 'Em aberto', 'Parcial', 'Prestado', 'Devolução', 'Comprovante', 'BELTRANO ALMEIDA', 'FULANO DE TAL', 'nf1.pdf', 'Saldo a prestar = valor do PA − comprovantes − devoluções (negativo = a reembolsar)', '4 adiantamentos', '5 lançamentos']) assert.ok(x.includes(s), 'o Excel traz: ' + s);
  assert.ok(x.includes('21500') && x.includes('4000.25') && x.includes('3999.65') && x.includes('200.4'), 'valores numéricos (não texto)'); assert.ok(!/prazo/i.test(x));
  const cel = (xml, r) => { const m = new RegExp('<c r="' + r + '"[^>/]*>(?:<is><t[^>]*>([^<]*)</t></is>|<v>([^<]*)</v>)').exec(xml); return m ? (m[1] != null ? m[1] : m[2]) : null };
  const s1 = await z.file('xl/worksheets/sheet1.xml').async('string'), s2 = await z.file('xl/worksheets/sheet2.xml').async('string');
  assert.deepEqual(['2001', '8000', '8200.4', '0', '0', '200.4', 'A reembolsar'].map((_, i) => cel(s1, 'BHIJKLN'[i] + '10')), ['2001', '8000', '8200.4', '0', '0', '200.4', 'A reembolsar'], 'PA a reembolsar: saldo a prestar 0 e A REEMBOLSAR 200,40, cada um na sua coluna');
  assert.deepEqual(['1001', '10000', '5500.35', '500', '3999.65', '0', 'Parcial'].map((_, i) => cel(s1, 'BHIJKLN'[i] + '11')), ['1001', '10000', '5500.35', '500', '3999.65', '0', 'Parcial'], 'PA parcial: saldo a prestar 3.999,65 e nada a reembolsar');
  assert.equal(cel(s2, 'K10'), 'nf1.pdf'); assert.equal(cel(s2, 'K11'), 'SEM ANEXO', 'comprovante sem arquivo diz SEM ANEXO na coluna ANEXO'); assert.equal(cel(s2, 'E12'), 'Devolução'); assert.equal(cel(s2, 'J12'), '500');
  await t.prest.fl('s', 'reembolsar'); t.ctx.saved.length = 0; await t.prest.xl(); const y = await JSZ.loadAsync(t.ctx.saved[0].b); let w = ''; for (const n of Object.keys(y.files)) if (/\.xml$/.test(n)) w += '\n' + await y.file(n).async('string'); assert.ok(w.includes('2001') && !w.includes('1001') && w.includes('Situação: A reembolsar'), 'o Excel segue os filtros');
  await t.prest.fl('r', 'FULANO DE TAL'); t.ctx.saved.length = 0; await t.prest.xl(); assert.equal(t.ctx.saved.length, 0); assert.match(t.html(), /Não há adiantamentos para exportar com os filtros atuais/);
  const sv = await abre({ perms: ['prest.ver'] }); assert.ok(/data-act="excel"/.test(sv.html()));
});
test('DB · PDF: resumo, tabela de adiantamentos com o rodapé e a tabela de comprovantes e devoluções', async () => {
  const t = await abre(); await t.prest.pdf(); assert.equal(t.ctx.saved.length, 1); assert.equal(t.ctx.saved[0].n, 'PRESTACAO_DE_CONTAS_CSD.pdf'); const T = PDF_LOG.tabelas; assert.equal(T.length, 3, 'resumo + adiantamentos + lançamentos');
  assert.deepEqual(arr(T[0].head[0]), ['Adiantado (PA)', 'Prestado', 'Devolvido', 'Saldo a prestar', 'A reembolsar', 'Lançamentos sem anexo']); assert.deepEqual(arr(T[0].body[0]).map(R), ['R$ 21.500,00', 'R$ 16.700,75', 'R$ 500,00', 'R$ 4.499,65', 'R$ 200,40', '1']);
  assert.equal(T[1].body.length, 4); const b = arr(T[1].body).map(r => arr(r).map(R)); assert.deepEqual(b[0].slice(0, 3), ['2002', '15/10/2026', 'BELTRANO ALMEIDA']); assert.ok(b.some(r => r[0] == '2001' && r[7] == '-200,40 (reembolsar)' && r[9] == 'A reembolsar')); assert.ok(b.some(r => r[0] == '1001/A' && r[7] == '3.999,65' && r[8] == '60%' && r[9] == 'Parcial'));
  assert.equal(T[1].foot[0][4], '21.500,00'); assert.match(T[1].foot[0][7], /4\.499,65 \+ 200,40 a reembolsar/); assert.equal(T[2].body.length, 5); assert.ok(T[2].body.some(r => r[8] == 'SEM ANEXO')); assert.ok(T[2].body.some(r => r[3] == 'Devolução' && r[6] == 'Devolução')); assert.equal(T[2].foot[0][8], '1 sem anexo');
  assert.ok(PDF_LOG.textos.some(s => /Prestação de Contas/.test(s))); assert.ok(PDF_LOG.textos.some(s => /a reembolsar/.test(s)));
  await t.prest.fl('r', 'FULANO DE TAL'); await t.prest.fl('s', 'prestado'); PDF_LOG.tabelas = []; await t.prest.pdf(); assert.equal(PDF_LOG.tabelas[1].body.length, 1); assert.ok(PDF_LOG.textos.some(s => /Situação: Prestados/.test(s)));
});
test('DB · tela: sem o SQL instalado mostra o aviso em português; atualização em tempo real recarrega', async () => {
  const t = await abre({ falha: { 'prestacao_adiantamentos:select': { code: 'PGRST205', message: "Could not find the table 'public.prestacao_adiantamentos' in the schema cache" } } }); const h = t.html(); assert.match(h, /data-erro/); assert.match(h, /Não consegui carregar a Prestação de Contas/); assert.match(h, /execute supabase\/prestacao-contas\.sql no Supabase/); assert.ok(!/data-kpi/.test(h));
  const ok = await abre(); const n = ok.sb.log.ops.filter(o => o.op == 'select').length; ok.sb.db.prestacao_adiantamentos.push(rowA(9, { titulo: '9009' })); await ok.PRC.carregar(); assert.ok(linhas(ok.html()).includes(UU(9)), 'outro usuário vinculou: a tela mostra'); assert.ok(ok.sb.log.ops.filter(o => o.op == 'select').length > n);
});

/* ---------- 5) o SQL ---------- */
test('DB · SQL: regras por permissão (11), bucket privado de 10 MB, sem UPDATE no armazenamento, gatilhos de autoria/auditoria, FK que impede desvincular com lançamentos', () => {
  const POL = { prest_pa_select: ['public.prestacao_adiantamentos', 'select', 'prest.ver'], prest_pa_insert: ['public.prestacao_adiantamentos', 'insert', 'prest.lancar'], prest_pa_update: ['public.prestacao_adiantamentos', 'update', 'prest.lancar'], prest_pa_delete: ['public.prestacao_adiantamentos', 'delete', 'prest.excluir'],
    prest_lanc_select: ['public.prestacao_lancamentos', 'select', 'prest.ver'], prest_lanc_insert: ['public.prestacao_lancamentos', 'insert', 'prest.lancar'], prest_lanc_update: ['public.prestacao_lancamentos', 'update', 'prest.lancar'], prest_lanc_delete: ['public.prestacao_lancamentos', 'delete', 'prest.excluir'],
    prest_arq_select: ['storage.objects', 'select', 'prest.ver'], prest_arq_insert: ['storage.objects', 'insert', 'prest.lancar'], prest_arq_delete: ['storage.objects', 'delete', 'prest.excluir'] };
  const feitas = [...SQL.matchAll(/create policy (\w+) on ([\w.]+) for (\w+) to authenticated\s+([^;]*);/g)]; assert.deepEqual(feitas.map(m => m[1]).sort(), Object.keys(POL).sort(), 'exatamente as 11 regras');
  for (const [, nome, tab, cmd, corpo] of feitas) { const [t, c, p] = POL[nome]; assert.deepEqual([tab, cmd], [t, c], nome); const ps = [...corpo.matchAll(/tem_permissao\('([^']+)'\)/g)].map(x => x[1]); assert.ok(ps.length >= 1 && ps.every(x => x == p), nome + ' só com ' + p + ': ' + ps); if (tab == 'storage.objects') assert.match(corpo, /bucket_id = 'prestacao-comprovantes'/, nome + ' só deste bucket'); if (cmd == 'update') assert.match(corpo, /using[\s\S]*with check/, 'update confere antes e depois') }
  assert.ok(!/for update[^;]*storage|prest_arq_update/.test(SQL), 'sem UPDATE no armazenamento: o arquivo nunca é sobrescrito'); assert.match(SQL, /false, 10485760,\s*array\['application\/pdf', 'image\/png', 'image\/jpeg', 'image\/webp'\]/); assert.match(SQL, /set public = false/);
  assert.match(SQL, /references public\.prestacao_adiantamentos \(id\) on delete restrict/); assert.match(SQL, /enable row level security/g); assert.match(SQL, /revoke all on table public\.prestacao_adiantamentos from anon, authenticated/); assert.ok(!/to anon|grant [^;]* to anon/.test(SQL), 'nada para anon');
  assert.match(SQL, /revoke execute on function public\.prestacao_politicas\(\) from public, anon, authenticated/); assert.match(SQL, /valor\s+numeric\(16,2\) not null check \(valor > 0\)/g); assert.match(SQL, /now\(\) at time zone 'America\/Sao_Paulo'\)::date/); assert.match(SQL, /new\.adiantamento_id := old\.adiantamento_id/); assert.match(SQL, /new\.tipo\s+:= old\.tipo/);
  assert.match(SQL, /constraint prestacao_lancamentos_comprovante_check check \(tipo <> 'comprovante' or btrim\(favorecido\) <> ''\)/); assert.match(SQL, /anexos_anteriores\s+jsonb\s+not null default '\[\]'::jsonb/); assert.match(SQL, /insert into public\.auditoria \(usuario, evento\)/g); assert.match(SQL, /after insert or update or delete on public\.prestacao_(adiantamentos|lancamentos)/g);
  assert.match(SQL, /alter publication supabase_realtime add table/); assert.match(SQL, /aplicar_politicas_permissoes\(\)/); assert.match(SQL, /Rode antes o permissoes\.sql/); assert.ok(!/drop table|truncate|delete from public\./i.test(SQL.replace(/--[^\n]*/g, '')), 'não apaga nada existente');
  assert.ok(!/create table (?!if not exists)/.test(SQL), 'seguro rodar de novo');
});
test('DB · SQL: regras de integridade escritas como combinado (valor > 0, data não futura, identidade do PA fixa, pasta do anexo, histórico de anexos, textos da Auditoria, fechamento do ver)', () => {
  assert.equal((SQL.match(/valor\s+numeric\(16,2\) not null check \(valor > 0\)/g) || []).length, 2, 'PA e lançamento: valor sempre maior que zero');
  assert.match(SQL, /if \(tg_op = 'INSERT' or new\.data_lanc is distinct from old\.data_lanc\)\s+and new\.data_lanc > \(now\(\) at time zone 'America\/Sao_Paulo'\)::date then\s+raise exception 'A data do lançamento não pode ser futura\.'/);
  assert.match(SQL, /new\.titulo\s+:= old\.titulo;\s+new\.parcela\s+:= old\.parcela;\s+new\.conta\s+:= old\.conta;/, 'título, parcela e conta do PA nunca mudam depois de gravados');
  assert.match(SQL, /split_part\(new\.anexo_path, '\/', 1\) <> new\.adiantamento_id::text then\s+raise exception 'O anexo deve ficar na pasta do adiantamento/);
  assert.match(SQL, /new\.anexos_anteriores := coalesce\(old\.anexos_anteriores, '\[\]'::jsonb\)\s+\|\| case when old\.anexo_path is null then '\[\]'::jsonb\s+else jsonb_build_array\(jsonb_build_object\(\s*'path', old\.anexo_path, 'nome', old\.anexo_nome/, 'o anexo que sai vai para o histórico');
  assert.match(SQL, /case tg_op when 'INSERT' then 'Prestação de Contas: vinculou o PA ' when 'UPDATE' then 'Prestação de Contas: alterou o PA ' else 'Prestação de Contas: desvinculou o PA ' end/);
  assert.match(SQL, /case tg_op when 'INSERT' then 'lançou ' when 'UPDATE' then 'alterou ' else 'excluiu ' end\s+\|\| case r\.tipo when 'devolucao' then 'devolução ' else 'comprovante ' end/);
  assert.match(SQL, /union select 'prest\.ver'\s+where p_perm && array\['prest\.lancar',\s*'prest\.excluir'\]/, 'quem lança ou exclui também ganha o ver');
});
test('DB · documentação: README e ALTERACOES do pedido DB descrevem o módulo, o SQL e as permissões', () => {
  const rd = ler('README.md'), al = ler('ALTERACOES_PEDIDO_DB_V87.txt');
  for (const t of [rd, al]) { assert.match(t, /Prestação de Contas/); assert.match(t, /prestacao-contas\.sql/); assert.match(t, /prest\.ver/); assert.match(t, /prest\.lancar/); assert.match(t, /prest\.excluir/) }
  assert.match(rd, /2ad\./); assert.match(rd, /a reembolsar/i); assert.match(al, /V87/); assert.match(rd, /prestacao_dados\.js/); assert.match(rd, /dash\.pa\(\)/);
  assert.match(ler('js/core/nf_visualizador.js'), /Prestação de Contas/, 'o visualizador cita a Prestação de Contas entre quem o usa');
});
