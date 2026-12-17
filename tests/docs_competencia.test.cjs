/* Pedido CL (V71) · competência dos documentos assinados do Controle N.D. e Aportes (js/core/docs_assinados_dados.js + js/modulos/docs_botao.js).
   Parte sem navegador: funções puras (competência, meses, filtro De/Até), a leitura/gravação pelo DOCA com um cliente de mentira do Supabase (com e sem o SQL docs-competencia.sql)
   e a janela "✍️ Doc. Assinados" rodando de verdade em um DOM de mentira (filtro, chips, anexar com competência, corrigir competência, só leitura, sem o SQL).
   O banco real é conferido por t_sql_cl.py (PostgreSQL) e a tela por E2E run13. Dados FICTÍCIOS. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const ler = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const limpa = x => JSON.parse(JSON.stringify(x));
const tick = () => new Promise(r => setImmediate(r));
const hojeComp = () => { const h = new Date(), m = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0'); return m < '2026-07' ? '2026-07' : m > '2028-08' ? '2028-08' : m };   /* a sugestão inicial é o mês de hoje, mas sempre dentro do período da empresa */

const LINHAS = () => [
  { id: 'd1', categoria: 'controle_aportes', nome: 'nd-setembro-A.pdf', referencia: 'NDs de setembro', tipo: 'application/pdf', bytes: 2048, path: 'p1', criado_por_nome: 'Ana Admin', criado_em: '2026-10-02T10:00:00Z', competencia: '2026-09-01' },
  { id: 'd2', categoria: 'controle_aportes', nome: 'nd-setembro-B.pdf', referencia: null, tipo: 'application/pdf', bytes: 2048, path: 'p2', criado_por_nome: 'Ana Admin', criado_em: '2026-10-03T10:00:00Z', competencia: '2026-09-01' },
  { id: 'd3', categoria: 'controle_aportes', nome: 'nd-outubro.pdf', referencia: null, tipo: 'application/pdf', bytes: 2048, path: 'p3', criado_por_nome: 'Ana Admin', criado_em: '2026-11-04T10:00:00Z', competencia: '2026-10-01' },
  { id: 'd4', categoria: 'controle_aportes', nome: 'nd-novembro.pdf', referencia: null, tipo: 'application/pdf', bytes: 2048, path: 'p4', criado_por_nome: 'Ana Admin', criado_em: '2026-12-02T10:00:00Z', competencia: '2026-11-01' },
  { id: 'd5', categoria: 'controle_aportes', nome: 'nd-antigo-1.pdf', referencia: null, tipo: 'application/pdf', bytes: 2048, path: 'p5', criado_por_nome: 'Ana Admin', criado_em: '2026-08-01T10:00:00Z', competencia: null },
  { id: 'd6', categoria: 'controle_aportes', nome: 'nd-antigo-2.pdf', referencia: null, tipo: 'application/pdf', bytes: 2048, path: 'p6', criado_por_nome: 'Ana Admin', criado_em: '2026-08-02T10:00:00Z', competencia: null },
  { id: 'd7', categoria: 'reidi', nome: 'termo-reidi.pdf', referencia: null, tipo: 'application/pdf', bytes: 2048, path: 'p7', criado_por_nome: 'Ana Admin', criado_em: '2026-12-01T10:00:00Z', competencia: null }
];

/* ---------- o "mundo": scripts reais + Supabase e DOM de mentira ---------- */
function mundo({ papel = 'admin', perms, comp = true, docs, rpcErro } = {}) {
  const chamadas = [], linhas = (docs || LINHAS()).map(r => ({ ...r })), abertos = [], foco = [], html = {}, els = {};
  let shell = '';
  const cli = {
    from() {
      return {
        select(cols) { return { order: async () => { chamadas.push(['select', cols]); if (!comp && /competencia/.test(cols)) return { data: null, error: { code: '42703', message: 'column docs_assinados.competencia does not exist' } }; return { data: linhas.map(r => { const o = { ...r }; if (!comp) delete o.competencia; return o }), error: null } } } },
        insert(reg) { chamadas.push(['insert', limpa(reg)]); const row = { id: 'novo' + linhas.length, criado_em: '2026-12-08T12:00:00Z', criado_por_nome: 'Ana Admin', ...reg }; linhas.push(row); return { select: () => ({ single: async () => ({ data: row, error: null }) }) } }
      }
    },
    rpc: async (n, a) => { chamadas.push(['rpc', n, limpa(a)]); if (rpcErro) return { data: null, error: rpcErro }; const r = linhas.find(x => x.id == a.p_id); if (r) r.competencia = a.p_competencia; return { data: null, error: null } },
    storage: { from: () => ({ upload: async () => ({ error: null }), remove: async () => ({}) }) }
  };
  const RDOC = { falta: false, cli: () => cli, via: f => f(), faltaTabela: e => !!e && /42P01|relation .* does not exist/.test(JSON.stringify(e)), msg: e => (e && e.message) || String(e), carregar: async () => [], validar: () => '', ext: () => 'pdf', uid: () => 'abc123', EXT: { pdf: 'application/pdf' }, nome: n => n, ROT: { 'application/pdf': 'PDF' }, tam: b => b + ' B' };
  const novoEl = id => ({ id, value: '', dataset: {}, disabled: false, style: {}, classList: { add() { }, remove() { }, toggle() { }, contains: () => false }, ev: {}, addEventListener(t, f) { this.ev[t] = f }, focus() { foco.push(id) }, click() { },
    set innerHTML(h) { html[id] = h; for (const m of h.matchAll(/<select id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) el(m[1]).value = (m[2].match(/<option value="([^"]*)"[^>]*selected/) || m[2].match(/<option value="([^"]*)"/) || [])[1] || '' },
    get innerHTML() { return html[id] || '' } });
  const el = id => els[id] || (els[id] = novoEl(id)), existe = id => shell.includes('id="' + id + '"') || Object.values(html).some(h => h.includes('id="' + id + '"'));
  const ctx = { console, setTimeout, Date, ROLE: papel, RDOC, BASE: { fdh: x => String(x).slice(0, 10) }, saveAs() { }, NFV: { abrirArquivo: c => abertos.push(c) },
    document: { getElementById: id => (existe(id) || id == 'md' || id == 'mdb') ? el(id) : null, addEventListener() { }, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({}), head: { appendChild() { } } },
    mo: h => { shell = h }, closeMd: () => { shell = ''; Object.keys(html).forEach(k => delete html[k]) }, go() { }, aviso() { } };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(ler('js/core/permissoes.js') + '\nthis.PERM = PERM;', ctx); ctx.PERM.carregar(papel ? { papel, permissoes: perms } : null);
  vm.runInContext(ler('js/core/docs_assinados_dados.js') + '\nthis.DOCA = DOCA;', ctx); vm.runInContext(ler('js/modulos/docs_botao.js'), ctx);
  const W = {
    ctx, DOCA: ctx.DOCA, chamadas, linhas, abertos, foco, els, html,
    async abre(cat = 'controle_aportes') { await ctx.docsBtn.abrir(cat); await tick() },
    async clica(a, k) { el('dbt').ev.click({ target: { closest: () => ({ dataset: { a, k }, disabled: false }) } }); await tick(); await tick() },
    muda(f, v) { el('dbt').ev.change({ target: { dataset: { f }, value: v, id: 'dbt-' + f } }) },
    async anexa(arquivos) { el('dbt-f').ev.change({ target: { files: arquivos, value: 'x' } }); await tick(); await tick(); await tick() },
    get lista() { return html['dbt-lista'] || '' }, get filtro() { return html['dbt-filtro'] || '' }, get compbox() { return html['dbt-compbox'] || '' }, get st() { return html['dbt-st'] || '' }, get shell() { return shell },
    nomes() { return [...W.lista.matchAll(/data-nome>([^<]+)</g)].map(m => m[1]) },
    chips() { return [...W.lista.matchAll(/data-comp(?:-sem)?[^>]*>([^<]+)</g)].map(m => m[1]) }
  };
  return W;
}

/* ---------- 1) funções puras ---------- */
test('CL · competência: formato AAAA-MM, nome do mês, datas do banco e intervalo 2000–2099', () => {
  const { DOCA } = mundo();
  assert.equal(DOCA.compOk('2026-10'), true); ['2026-13', '2026-00', '1999-12', '2100-01', '26-10', '2026-1', '', null, undefined, '2026-10-01'].forEach(x => assert.equal(DOCA.compOk(x), false, String(x)));
  assert.equal(DOCA.fmtComp('2026-10'), 'Outubro/2026'); assert.equal(DOCA.fmtComp('2026-03'), 'Março/2026'); assert.equal(DOCA.fmtComp('2026-03', true), '03/2026'); assert.equal(DOCA.fmtComp('x'), ''); assert.equal(DOCA.fmtComp(''), '');
  assert.equal(DOCA.deData('2026-10-01'), '2026-10'); assert.equal(DOCA.deData('2026-10-01T00:00:00+00:00'), '2026-10'); assert.equal(DOCA.deData(null), ''); assert.equal(DOCA.deData('1999-01-01'), '');
  assert.deepEqual(limpa(DOCA.COMP_CATS), ['controle_aportes'], 'só o Controle N.D. e Aportes usa competência'); assert.equal(DOCA.usaComp('controle_aportes'), true); ['reidi', 'fundo_reserva', 'fluxo_caixa', ''].forEach(c => assert.equal(DOCA.usaComp(c), false, c));
});

test('CL · meses para escolher: SÓ o período da empresa (07/2026 a 08/2028), do mais antigo ao mais recente — nenhuma data antiga ou futura', () => {
  const { DOCA } = mundo(), m = DOCA.mesesOpcoes();
  assert.equal(m.length, 26, '07/2026 → 08/2028 = 26 meses'); assert.equal(m[0], '2026-07'); assert.equal(m.at(-1), '2028-08'); assert.deepEqual(limpa(m), limpa([...m].sort()), 'em ordem cronológica'); assert.equal(new Set(m).size, 26, 'sem repetir');
  ['2026-06', '2023-12', '2025-01', '2028-09', '2029-01'].forEach(x => assert.ok(!m.includes(x), x + ' não é oferecido')); assert.ok(m.includes('2026-12') && m.includes('2027-01') && m.includes('2027-12') && m.includes('2028-01'), 'vira o ano sem pular mês');
  assert.deepEqual(limpa(DOCA.PERIODO), { de: '2026-07', ate: '2028-08' });
  ['2026-07', '2026-12', '2028-08'].forEach(x => assert.equal(DOCA.noPeriodo(x), true, x)); ['2026-06', '2028-09', '2000-01', '2099-12', '', null, 'x'].forEach(x => assert.equal(DOCA.noPeriodo(x), false, String(x)));
  assert.equal(DOCA.noIntervalo('2026-03'), '2026-07'); assert.equal(DOCA.noIntervalo('2030-01'), '2028-08'); assert.equal(DOCA.noIntervalo('2027-05'), '2027-05'); assert.equal(DOCA.noIntervalo(''), '2026-07');
  assert.equal(DOCA.hojeComp(new Date(2020, 0, 10)), '2026-07', 'antes da empresa: começa em julho/2026'); assert.equal(DOCA.hojeComp(new Date(2026, 11, 8)), '2026-12'); assert.equal(DOCA.hojeComp(new Date(2031, 5, 1)), '2028-08', 'depois do fim: termina em agosto/2028');
});

test('CL · filtro por período: De/Até incluídos, só um dos lados, trocados, "sem competência" e sem filtro (tudo)', () => {
  const { DOCA } = mundo(), L = ['2026-09', '2026-09', '2026-10', '2026-11', '2026-12', '', ''].map((c, i) => ({ id: i, comp: c }));
  const ids = f => DOCA.filtra(L, f).map(d => d.id);
  assert.deepEqual(ids({}), [0, 1, 2, 3, 4, 5, 6], 'sem filtro: tudo, inclusive os sem competência'); assert.deepEqual(ids({ de: '', ate: '', sem: false }), [0, 1, 2, 3, 4, 5, 6]); assert.deepEqual(ids(), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(ids({ de: '2026-10' }), [2, 3, 4], 'só De: a partir dele (e sem os sem competência)'); assert.deepEqual(ids({ ate: '2026-10' }), [0, 1, 2], 'só Até: até ele');
  assert.deepEqual(ids({ de: '2026-10', ate: '2026-11' }), [2, 3], 'De e Até valem inclusive'); assert.deepEqual(ids({ de: '2026-10', ate: '2026-10' }), [2], 'um só mês');
  assert.deepEqual(ids({ de: '2026-11', ate: '2026-09' }), [0, 1, 2, 3], 'trocados: o filtro os troca'); assert.deepEqual(ids({ sem: true }), [5, 6], 'só os sem competência'); assert.deepEqual(ids({ sem: true, de: '2026-10' }), [5, 6], 'sem competência manda');
  assert.deepEqual(ids({ de: 'lixo', ate: '2026-09' }), [0, 1], 'valor inválido é ignorado'); assert.deepEqual(ids({ de: '2027-01' }), [], 'período sem documentos: lista vazia');
  assert.deepEqual(limpa(DOCA.competencias(L.map(d => ({ ...d, cat: 'controle_aportes' })), 'controle_aportes')), [{ comp: '2026-09', n: 2 }, { comp: '2026-10', n: 1 }, { comp: '2026-11', n: 1 }, { comp: '2026-12', n: 1 }], 'competências que têm documento, em ordem, com a contagem');
});

/* ---------- 2) DOCA com o banco de mentira ---------- */
test('CL · DOCA.carregar: com o SQL lê a competência (AAAA-MM); sem o SQL cai para a lista antiga sem erro e COMP fica falso', async () => {
  const A = mundo({ comp: true }); await A.DOCA.carregar();
  assert.equal(A.DOCA.COMP, true); assert.match(A.chamadas[0][1], /competencia/); const por = Object.fromEntries(A.DOCA.L.map(d => [d.id, d.comp]));
  assert.deepEqual(por, { d1: '2026-09', d2: '2026-09', d3: '2026-10', d4: '2026-11', d5: '', d6: '', d7: '' }, 'data do banco vira AAAA-MM; sem competência = vazio');
  const B = mundo({ comp: false }); await B.DOCA.carregar();
  assert.equal(B.DOCA.COMP, false, 'sem a coluna: COMP falso'); assert.equal(B.DOCA.ok, true, 'e a lista carrega normalmente'); assert.equal(B.DOCA.L.length, 7); assert.ok(B.DOCA.L.every(d => d.comp === ''));
  assert.equal(B.chamadas.filter(c => c[0] == 'select').length, 2, 'tentou com a coluna e repetiu sem ela'); assert.doesNotMatch(B.chamadas[1][1], /competencia/);
});

test('CL · DOCA.anexar: manda a competência (dia 1) só para a categoria que usa e só com o SQL instalado; validar cobra só quem informa o campo', async () => {
  const A = mundo({ comp: true }); await A.DOCA.carregar();
  const f = { name: 'nd.pdf', size: 100, type: 'application/pdf' };
  const d = await A.DOCA.anexar(f, 'controle_aportes', 'ref', '2026-12'); const ins = A.chamadas.filter(c => c[0] == 'insert').at(-1)[1];
  assert.equal(ins.competencia, '2026-12-01'); assert.equal(ins.categoria, 'controle_aportes'); assert.equal(d.comp, '2026-12', 'o documento devolvido já tem a competência');
  await A.DOCA.anexar(f, 'reidi', '', '2026-12'); assert.ok(!('competencia' in A.chamadas.filter(c => c[0] == 'insert').at(-1)[1]), 'REIDI não usa competência: não manda');
  await A.DOCA.anexar(f, 'controle_aportes', ''); assert.ok(!('competencia' in A.chamadas.filter(c => c[0] == 'insert').at(-1)[1]), 'quem chama sem o campo (site/cache antigo): entra sem competência');
  assert.match(A.DOCA.validar(f, 'controle_aportes', '', ''), /Escolha a competência do documento/); assert.match(A.DOCA.validar(f, 'controle_aportes', '', '2026-13'), /Escolha a competência/); assert.equal(A.DOCA.validar(f, 'controle_aportes', '', '2026-10'), '');
  assert.equal(A.DOCA.validar(f, 'controle_aportes', ''), '', 'sem o 4º argumento: nada a cobrar'); assert.equal(A.DOCA.validar(f, 'reidi', '', ''), '', 'categoria sem competência não cobra');
  await assert.rejects(() => A.DOCA.anexar(f, 'controle_aportes', '', '2026-13'), /Escolha a competência/);
  const B = mundo({ comp: false }); await B.DOCA.carregar(); await B.DOCA.anexar(f, 'controle_aportes', 'x', '2026-12'); assert.ok(!('competencia' in B.chamadas.filter(c => c[0] == 'insert').at(-1)[1]), 'sem o SQL: o registro vai como sempre, sem a coluna');
  assert.equal(B.DOCA.validar(f, 'controle_aportes', '', ''), '', 'sem o SQL: não cobra competência');
});

test('CL · período da empresa: anexar e corrigir fora de 07/2026–08/2028 é recusado com mensagem clara (antes de ir ao banco)', async () => {
  const A = mundo({ comp: true }); await A.DOCA.carregar(); const f = { name: 'nd.pdf', size: 100, type: 'application/pdf' }, n0 = A.chamadas.length;
  for (const x of ['2026-06', '2023-12', '2028-09', '2099-12']) {
    assert.match(A.DOCA.validar(f, 'controle_aportes', '', x), /A competência deve ficar entre 07\/2026 e 08\/2028 \(período do Consórcio\)\./, x);
    await assert.rejects(() => A.DOCA.anexar(f, 'controle_aportes', '', x), /entre 07\/2026 e 08\/2028/, x); await assert.rejects(() => A.DOCA.definirCompetencia('n:d4', x), /entre 07\/2026 e 08\/2028/, x);
  }
  assert.equal(A.chamadas.length, n0, 'nada foi enviado ao banco'); assert.equal(A.DOCA.validar(f, 'controle_aportes', '', '2026-07'), ''); assert.equal(A.DOCA.validar(f, 'controle_aportes', '', '2028-08'), '', 'os dois extremos valem');
});

test('CL · as listas Competência (anexar e corrigir) mostram só 07/2026–08/2028, mesmo havendo documento antigo; o documento antigo continua visível e corrigível', async () => {
  const velho = { id: 'dx', categoria: 'controle_aportes', nome: 'nd-teste-antigo.pdf', referencia: null, tipo: 'application/pdf', bytes: 2048, path: 'px', criado_por_nome: 'Ana Admin', criado_em: '2026-12-05T10:00:00Z', competencia: '2023-05-01' };
  const W = mundo({ docs: LINHAS().concat([velho]) }); await W.abre();
  const ops = id => [...W.html[id === 'dbt-comp' ? 'dbt-compbox' : 'dbt-lista'].match(new RegExp('<select id="' + id + '"[\\s\\S]*?</select>'))[0].matchAll(/<option value="([^"]*)"/g)].map(m => m[1]);
  let o = ops('dbt-comp'); assert.equal(o.length, 26); assert.equal(o[0], '2026-07'); assert.equal(o.at(-1), '2028-08'); assert.ok(!o.includes('2023-05') && !o.includes('2026-06'), 'sem data antiga no campo de anexar'); assert.equal(W.els['dbt-comp'].value, hojeComp());
  assert.match(W.lista, /data-nome>nd-teste-antigo\.pdf<\/span><span[^>]*data-comp[^>]*>Maio\/2023</, 'o documento antigo continua listado, com a competência que tem'); assert.equal(W.nomes().length, 7);
  await W.clica('comp-edita', 'n:dx'); o = ops('dbt-comp-ed'); assert.equal(o.length, 26); assert.ok(!o.includes('2023-05'), 'o editor também só oferece o período'); assert.match(W.lista, /<select id="dbt-comp-ed"[\s\S]*?<option value="[^"]+" selected>/, 'e já vem com um mês válido marcado');
  assert.match(W.lista, new RegExp('<option value="' + hojeComp() + '" selected>'), 'marcado o mês de hoje');
  W.els['dbt-comp-ed'].value = '2026-09'; await W.clica('comp-salva', 'n:dx'); assert.deepEqual(limpa(W.chamadas.filter(c => c[0] == 'rpc')), [['rpc', 'docs_assinados_definir_competencia', { p_id: 'dx', p_competencia: '2026-09-01' }]], 'dá para corrigir o antigo para um mês do período');
});

test('CL · DOCA.definirCompetencia: chama a função do banco com o dia 1, atualiza o documento e traduz os erros', async () => {
  const A = mundo({ comp: true }); await A.DOCA.carregar();
  const r = await A.DOCA.definirCompetencia('n:d4', '2026-10'); assert.equal(r.comp, '2026-10');
  assert.deepEqual(limpa(A.chamadas.filter(c => c[0] == 'rpc').at(-1)), ['rpc', 'docs_assinados_definir_competencia', { p_id: 'd4', p_competencia: '2026-10-01' }]);
  await assert.rejects(() => A.DOCA.definirCompetencia('n:d4', '2026-13'), /Escolha a competência/); await assert.rejects(() => A.DOCA.definirCompetencia('n:nao-existe', '2026-10'), /Documento não encontrado/);
  await assert.rejects(() => A.DOCA.definirCompetencia('n:d7', '2026-10'), /não usa competência/, 'REIDI não tem competência');
  const falta = mundo({ rpcErro: { code: 'PGRST202', message: 'Could not find the function public.docs_assinados_definir_competencia(p_competencia, p_id) in the schema cache' } }); await falta.DOCA.carregar();
  await assert.rejects(() => falta.DOCA.definirCompetencia('n:d4', '2026-10'), /execute supabase\/docs-competencia\.sql/);
  const perm = mundo({ rpcErro: { code: '42501', message: 'Sem permissão: só o administrador altera a competência de um documento.' } }); await perm.DOCA.carregar();
  await assert.rejects(() => perm.DOCA.definirCompetencia('n:d4', '2026-10'), /Sem permissão: só o administrador altera a competência/);
  const fora = mundo({ rpcErro: { code: '23514', message: 'A competência deve ficar entre 01/2000 e 12/2099.' } }); await fora.DOCA.carregar(); await assert.rejects(() => fora.DOCA.definirCompetencia('n:d4', '2026-10'), /entre 01\/2000 e 12\/2099/);
});

/* ---------- 3) a janela ---------- */
test('CL · janela do Controle N.D. e Aportes: abre em "Todas as competências" (nada filtrado), com a competência de cada documento e a barra do filtro', async () => {
  const W = mundo(); await W.abre();
  assert.deepEqual(W.nomes(), ['nd-novembro.pdf', 'nd-outubro.pdf', 'nd-setembro-B.pdf', 'nd-setembro-A.pdf', 'nd-antigo-2.pdf', 'nd-antigo-1.pdf'], 'os 6 documentos da categoria (o do REIDI não), mais recente primeiro');
  assert.deepEqual(W.chips(), ['Novembro/2026', 'Outubro/2026', 'Setembro/2026', 'Setembro/2026', 'Sem competência', 'Sem competência'], 'cada documento mostra a competência (ou "Sem competência")');
  assert.match(W.lista, /data-conta>6 documentos anexados</, 'sem filtro: a contagem de sempre');
  assert.match(W.filtro, /data-filtro/); const ops = id => [...W.filtro.match(new RegExp('<select id="' + id + '"[\\s\\S]*?</select>'))[0].matchAll(/<option value="([^"]*)"[^>]*>([^<]*)</g)].map(m => [m[1], m[2]]);
  assert.deepEqual(ops('dbt-de'), [['', 'Todas'], ['2026-09', 'Setembro/2026 (2)'], ['2026-10', 'Outubro/2026 (1)'], ['2026-11', 'Novembro/2026 (1)']], 'só os meses que têm documento, com a contagem'); assert.deepEqual(ops('dbt-ate'), ops('dbt-de'));
  assert.ok(!/<option value="[^"]+" selected>/.test(W.filtro), 'De/Até em "Todas"'); assert.match(W.filtro, /data-a="sem"[^>]*aria-pressed="false"[^>]*>Sem competência \(2\)</); assert.doesNotMatch(W.filtro, /data-a="limpa"/, 'sem filtro não há "Limpar filtro"');
});

test('CL · filtrar por período na janela: De, Até, os dois, trocados, "Sem competência", limpar — e a lista e a contagem acompanham', async () => {
  const W = mundo(); await W.abre();
  W.muda('de', '2026-10'); assert.deepEqual(W.nomes(), ['nd-novembro.pdf', 'nd-outubro.pdf'], 'De outubro: outubro e novembro (os sem competência saem)'); assert.match(W.lista, /data-conta>2 documentos · competência a partir de Outubro\/2026 · 6 no total</);
  assert.match(W.filtro, /<option value="2026-10" selected>/); assert.match(W.filtro, /data-a="limpa"/, 'aparece "Limpar filtro"'); assert.equal(W.foco.at(-1), 'dbt-de', 'o foco volta ao campo que a pessoa mexeu');
  W.muda('ate', '2026-10'); assert.deepEqual(W.nomes(), ['nd-outubro.pdf'], 'De e Até outubro: só outubro'); assert.match(W.lista, /1 documento · competência Outubro\/2026 · 6 no total/);
  W.muda('ate', '2026-09'); assert.match(W.filtro, /<select id="dbt-de"[\s\S]*?<option value="2026-09" selected>/, 'Até antes do De: o De acompanha'); assert.deepEqual(W.nomes(), ['nd-setembro-B.pdf', 'nd-setembro-A.pdf']);
  W.muda('de', '2026-11'); assert.match(W.filtro, /<select id="dbt-ate"[\s\S]*?<option value="2026-11" selected>/, 'De depois do Até: o Até acompanha'); assert.deepEqual(W.nomes(), ['nd-novembro.pdf']);
  await W.clica('sem'); assert.deepEqual(W.nomes(), ['nd-antigo-2.pdf', 'nd-antigo-1.pdf'], '"Sem competência": só os anexados antes'); assert.match(W.lista, /2 documentos · sem competência · 6 no total/); assert.match(W.filtro, /aria-pressed="true"/); assert.match(W.filtro, /<select id="dbt-de"[^>]*disabled/, 'De/Até travados enquanto "Sem competência" está ligado');
  await W.clica('sem'); assert.equal(W.nomes().length, 6, 'clicar de novo desliga e mostra tudo');
  W.muda('de', '2026-10'); await W.clica('limpa'); assert.equal(W.nomes().length, 6, 'Limpar filtro volta a "Todas as competências"'); assert.doesNotMatch(W.filtro, /data-a="limpa"/); assert.match(W.lista, /data-conta>6 documentos anexados</);
});

test('CL · "Sem competência" convive com os outros controles: "Limpar filtro" também o desliga, e mexer em De/Até o desliga', async () => {
  const W = mundo(); await W.abre();
  await W.clica('sem'); assert.equal(W.nomes().length, 2); assert.match(W.filtro, /data-a="limpa"/, 'com "Sem competência" ligado aparece "Limpar filtro"');
  await W.clica('limpa'); assert.equal(W.nomes().length, 6, 'Limpar filtro desliga o "Sem competência"'); assert.match(W.filtro, /data-a="sem"[^>]*aria-pressed="false"/); assert.doesNotMatch(W.filtro, /<select id="dbt-de"[^>]*disabled/, 'e De/Até voltam a ficar livres');
  await W.clica('sem'); W.muda('de', '2026-10'); assert.deepEqual(W.nomes(), ['nd-novembro.pdf', 'nd-outubro.pdf'], 'escolher um mês de De troca o "Sem competência" pelo período'); assert.match(W.filtro, /data-a="sem"[^>]*aria-pressed="false"/);
});

test('CL · reabrir a janela volta a "Todas as competências" (o filtro não fica guardado)', async () => {
  const W = mundo(); await W.abre(); W.muda('de', '2026-11'); assert.equal(W.nomes().length, 1);
  W.ctx.closeMd(); await W.abre(); assert.equal(W.nomes().length, 6); assert.doesNotMatch(W.filtro, /selected>Setembro|<option value="2026-11" selected>/);
});

test('CL · administrador corrige a competência de um documento: editor, salvar (função do banco), mensagem, e o documento que sai do filtro avisa', async () => {
  const W = mundo(); await W.abre();
  assert.match(W.lista, /data-a="comp-edita" data-k="n:d4"/, 'cada documento tem "✎ Competência"'); await W.clica('comp-edita', 'n:d4');
  assert.match(W.lista, /data-comp-edicao/); assert.match(W.lista, /<select id="dbt-comp-ed"[\s\S]*?<option value="2026-11" selected>/, 'o editor já vem na competência atual'); assert.equal(W.foco.at(-1), 'dbt-comp-ed');
  await W.clica('comp-cancela'); assert.doesNotMatch(W.lista, /data-comp-edicao/, 'cancelar fecha o editor sem chamar o banco'); assert.equal(W.chamadas.filter(c => c[0] == 'rpc').length, 0);
  W.muda('de', '2026-11'); W.muda('ate', '2026-11'); assert.deepEqual(W.nomes(), ['nd-novembro.pdf']);
  await W.clica('comp-edita', 'n:d4'); W.els['dbt-comp-ed'].value = '2026-10'; await W.clica('comp-salva', 'n:d4');
  assert.deepEqual(limpa(W.chamadas.filter(c => c[0] == 'rpc')), [['rpc', 'docs_assinados_definir_competencia', { p_id: 'd4', p_competencia: '2026-10-01' }]]);
  assert.match(W.st, /Competência de “nd-novembro\.pdf” alterada para Outubro\/2026\./); assert.match(W.st, /Ele saiu do filtro atual/); assert.match(W.lista, /data-vazio-filtro>Nenhum documento neste período \(competência Novembro\/2026\)/, 'o filtro ficou sem documentos: mensagem clara');
  assert.match(W.lista, /data-a="limpa">Ver todas as competências</); await W.clica('limpa'); assert.ok(W.nomes().includes('nd-novembro.pdf')); assert.match(W.lista, /data-nome>nd-novembro\.pdf<\/span><span[^>]*data-comp[^>]*>Outubro\/2026</, 'e o documento agora está em outubro');
  await W.clica('comp-edita', 'n:d4'); W.els['dbt-comp-ed'].value = '2026-10'; await W.clica('comp-salva', 'n:d4'); assert.equal(W.chamadas.filter(c => c[0] == 'rpc').length, 1, 'mesma competência: não chama o banco'); assert.doesNotMatch(W.lista, /data-comp-edicao/);
});

test('CL · corrigir a competência: erro do banco aparece na janela e o editor continua aberto', async () => {
  const W = mundo({ rpcErro: { code: '42501', message: 'Sem permissão: só o administrador altera a competência de um documento.' } }); await W.abre();
  await W.clica('comp-edita', 'n:d4'); W.els['dbt-comp-ed'].value = '2026-12'; await W.clica('comp-salva', 'n:d4');
  assert.match(W.st, /data-er[^>]*>⚠ Sem permissão: só o administrador altera a competência/); assert.match(W.lista, /data-comp-edicao/, 'continua editando'); assert.match(W.lista, /data-nome>nd-novembro\.pdf<\/span><span[^>]*data-comp[^>]*>Novembro\/2026</, 'a competência não mudou na tela');
  W.els['dbt-comp-ed'].value = ''; await W.clica('comp-salva', 'n:d4'); assert.match(W.st, /Escolha a competência do documento/);
});

test('CL · anexar na janela: o campo Competência é obrigatório e sugere o mês de hoje; vai para o banco no dia 1; avisa se ficar fora do filtro', async () => {
  const W = mundo(); await W.abre();
  assert.match(W.compbox, /<select id="dbt-comp"/); assert.match(W.compbox, /Competência/); assert.equal(W.els['dbt-comp'].value, hojeComp(), 'sugere o mês de hoje'); assert.ok(W.els['dbt-comp'].value.length == 7);
  W.els['dbt-comp'].value = '2026-12'; W.els['dbt-ref'] = { value: 'Termo 12/2026', disabled: false }; W.els['dbt-ref'].value = 'Termo 12/2026';
  await W.anexa([{ name: 'nd-dezembro.pdf', size: 100, type: 'application/pdf' }]);
  const ins = W.chamadas.filter(c => c[0] == 'insert').at(-1)[1]; assert.equal(ins.competencia, '2026-12-01'); assert.equal(ins.categoria, 'controle_aportes');
  assert.match(W.st, /Documento anexado\. Competência Dezembro\/2026\./); assert.ok(W.nomes().includes('nd-dezembro.pdf')); assert.equal(W.els['dbt-comp'].value, '2026-12', 'a última competência vira a sugestão do próximo anexo');
  W.muda('de', '2026-09'); W.muda('ate', '2026-09'); W.els['dbt-comp'].value = '2026-11'; await W.anexa([{ name: 'nd-nov-2.pdf', size: 100, type: 'application/pdf' }]);
  assert.match(W.st, /Competência Novembro\/2026\. Fica fora do filtro atual/); assert.ok(!W.nomes().includes('nd-nov-2.pdf'), 'fora do filtro: não aparece até limpar');
  const antes = W.chamadas.filter(c => c[0] == 'insert').length; W.els['dbt-comp'].value = ''; await W.anexa([{ name: 'sem-comp.pdf', size: 100, type: 'application/pdf' }]);
  assert.equal(W.chamadas.filter(c => c[0] == 'insert').length, antes, 'sem competência escolhida: nada é enviado'); assert.match(W.st, /Escolha a competência do documento/);
});

test('CL · somente leitura (docs.ver): vê a competência e filtra, mas não anexa nem corrige', async () => {
  const W = mundo({ papel: 'viewer' }); await W.abre();
  assert.match(W.filtro, /data-filtro/); assert.equal(W.chips().length, 6); assert.equal(W.compbox, '', 'sem campo de competência para anexar'); assert.doesNotMatch(W.lista, /data-a="comp-edita"|data-a="pedir"/); assert.doesNotMatch(W.shell, /id="dbt-add"|id="dbt-comp"/);
  W.muda('de', '2026-10'); assert.deepEqual(W.nomes(), ['nd-novembro.pdf', 'nd-outubro.pdf']); await W.clica('comp-edita', 'n:d4'); assert.doesNotMatch(W.lista, /data-comp-edicao/, 'nem forçando a ação'); await W.clica('comp-salva', 'n:d4'); assert.equal(W.chamadas.filter(c => c[0] == 'rpc').length, 0);
  assert.doesNotMatch(W.lista, /data-comp-falta/);
});

test('CL · sem o SQL docs-competencia.sql: a janela funciona como antes (sem filtro, sem chip, sem campo) e só o administrador vê o aviso de instalação', async () => {
  const A = mundo({ comp: false }); await A.abre();
  assert.equal(A.nomes().length, 6); assert.equal(A.filtro, ''); assert.equal(A.compbox, ''); assert.doesNotMatch(A.lista, /data-comp(?!-falta)|comp-edita/); assert.match(A.lista, /data-comp-falta[^>]*>[^<]*<b>supabase\/docs-competencia\.sql<\/b>/); assert.match(A.lista, /data-conta>6 documentos anexados</);
  await A.anexa([{ name: 'a.pdf', size: 100, type: 'application/pdf' }]); assert.ok(!('competencia' in A.chamadas.filter(c => c[0] == 'insert').at(-1)[1]), 'anexa como sempre'); assert.match(A.st, /Documento anexado\./);
  const V = mundo({ papel: 'viewer', comp: false }); await V.abre(); assert.doesNotMatch(V.lista, /data-comp-falta/, 'quem só lê não vê o aviso');
});

test('CL · as outras categorias (REIDI, Fundo de Reserva, Programação Quadrimestral) não mudam: sem filtro, sem chip, sem campo', async () => {
  for (const cat of ['reidi', 'fundo_reserva', 'fluxo_caixa']) {
    const W = mundo(); await W.abre(cat); assert.equal(W.filtro, '', cat); assert.equal(W.compbox, '', cat); assert.doesNotMatch(W.lista, /data-comp|comp-edita/, cat);
  }
  const W = mundo(); await W.abre('reidi'); assert.deepEqual(W.nomes(), ['termo-reidi.pdf']);
});

test('CL · sem documentos na categoria: nada para filtrar (a barra não aparece) e o administrador ainda escolhe a competência ao anexar', async () => {
  const W = mundo({ docs: LINHAS().filter(d => d.categoria != 'controle_aportes') }); await W.abre();
  assert.equal(W.filtro, ''); assert.match(W.lista, /data-vazio>Nenhum documento assinado anexado a este relatório ainda/); assert.match(W.compbox, /id="dbt-comp"/);
});

/* ---------- 4) arquivos entregues ---------- */
test('CL · o SQL novo existe, não traz dado real nem chave secreta; o carimbo de versão e dos scripts foi atualizado', () => {
  const sql = ler('supabase/docs-competencia.sql');
  assert.match(sql, /add column if not exists competencia date/); assert.match(sql, /create or replace function public\.docs_assinados_definir_competencia/); assert.match(sql, /if not public\.is_admin\(\)/);
  assert.match(sql, /revoke execute on function public\.docs_assinados_definir_competencia\(uuid, date\) from public, anon/); assert.match(sql, /grant\s+execute on function public\.docs_assinados_definir_competencia\(uuid, date\) to authenticated/);
  assert.doesNotMatch(sql, /for update to|create policy/i, 'não cria regra de UPDATE: só a função altera'); assert.doesNotMatch(sql, /eyJ[A-Za-z0-9_-]{20,}|sb_secret|service_role.*=|password\s*=/i);
  const idx = ler('index.html'); assert.match(idx, /<meta name="csd-build" content="v101">/);
  ['docs_assinados_dados.js', 'docs_assinados.js', 'docs_botao.js', 'nd_aportes.js'].forEach(f => assert.match(idx, new RegExp(f.replace('.', '\\.') + '\\?v=20261209-cs'), f));
});
