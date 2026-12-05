/* Pedido CI (V68) · permissão "docs.ver" (Usuários › Doc Assinados › Visualizar o relatório): quem a tem abre o relatório Doc Assinados e o botão "✍️ Doc. Assinados" de cada relatório,
   só para VER/BAIXAR os documentos das 4 categorias. Anexar e excluir seguem só do administrador. O perfil Visualização já vem com ela (para ver as assinaturas de aprovação).
   Aqui: catálogo do site × catálogo/padrões dos SQL, menu, mensagens, e o relatório em modo somente leitura. As regras do banco (RLS) são conferidas com PostgreSQL real (t_sql_ci.py e E2E run11). Dados fictícios. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8'), arr = a => Array.from(a);

function permissoes() {
  const ctx = { document: { getElementById: () => null, createElement: () => ({}), head: { appendChild() { } } } }; vm.createContext(ctx);
  return vm.runInContext(ler('js/core/permissoes.js') + '\n;PERM', ctx);
}
/* lista de chaves de uma função SQL: select array['a','b',...]::text[] */
const chaves = (sql, fn) => { const i = sql.indexOf('function public.' + fn); assert.ok(i >= 0, fn + ' não existe'); const m = /array\s*\[([^\]]*)\]\s*::text\[\]/.exec(sql.slice(i)); assert.ok(m, fn + ': sem lista'); return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) };
const SQLS_CATALOGO = ['permissoes.sql', 'dashboard-fornecedores.sql', 'seguros.sql', 'nd-aportes.sql', 'nd-abas.sql', 'docs-permissao.sql'];

test('CI · catálogo: o grupo "Doc Assinados" tem só docs.ver, sem dependência, e vem depois do Controle N.D. e Aportes', () => {
  const P = permissoes(), g = P.GRUPOS.find(x => x.g == 'docs');
  assert.ok(g, 'grupo docs no catálogo'); assert.equal(g.t, 'Doc Assinados'); assert.deepEqual(arr(g.p.map(x => x.k)), ['docs.ver']); assert.equal(g.p[0].t, 'Visualizar o relatório');
  assert.ok(/Anexar e excluir continuam só com o administrador/.test(g.p[0].d), 'a descrição diz que anexar/excluir seguem com o administrador');
  assert.deepEqual(arr(P.GRUPOS.map(x => x.g)).slice(-2), ['nd', 'docs']);
  assert.ok(P.TODAS.includes('docs.ver') && P.MARCAR_TUDO.includes('docs.ver') && P.PADRAO.admin.includes('docs.ver'));
  assert.equal(P.DEP['docs.ver'], undefined, 'docs.ver não depende de nenhuma outra permissão'); assert.equal(P.SUB['docs.ver'], undefined);
  assert.deepEqual(arr(P.fecha(['docs.ver'])), ['docs.ver'], 'sozinha vale (não arrasta outras)');
  assert.deepEqual(arr(P.fecha(['reidi.parametros', 'docs.ver'])), ['reidi.ver', 'reidi.parametros', 'docs.ver']);
});

test('CI · padrões: o perfil Visualização vê as assinaturas (docs.ver); lançador e faturamento não, até o administrador marcar', () => {
  const P = permissoes();
  assert.ok(P.PADRAO.viewer.includes('docs.ver') && !P.PADRAO.lancador.includes('docs.ver') && !P.PADRAO.faturamento.includes('docs.ver'));
  assert.deepEqual(arr(P.PADRAO.viewer), ['dash.ver', 'fat.ver', 'fluxo.ver', 'fundo.ver', 'reidi.ver', 'docs.ver'], 'o resto do padrão do Visualização não mudou');
  P.carregar({ papel: 'viewer' }); assert.equal(P.tem('docs.ver'), true, 'Visualização sem lista gravada = padrão do perfil');
  P.carregar({ papel: 'viewer', permissoes: ['fat.ver'] }); assert.equal(P.tem('docs.ver'), false, 'lista gravada sem docs.ver: não vê');
  P.carregar({ papel: 'viewer', permissoes: ['fat.ver', 'docs.ver'] }); assert.equal(P.tem('docs.ver'), true);
  P.carregar({ papel: 'lancador', permissoes: ['lanc.lancar', 'reidi.ver', 'docs.ver'] }); assert.equal(P.tem('docs.ver'), true, 'lançador liberado pelo administrador');
  P.carregar({ papel: 'lancador' }); assert.equal(P.tem('docs.ver'), false);
  P.carregar({ papel: 'admin', permissoes: [] }); assert.equal(P.tem('docs.ver'), true, 'administrador tem tudo');
  assert.deepEqual(arr(P.efetivas({ papel: 'viewer', permissoes: ['docs.ver', 'zzz.invalida'] })), ['docs.ver'], 'chave fora do catálogo é descartada');
});

test('CI · site × banco: o catálogo e o padrão do Visualização são os mesmos nos 6 scripts SQL (docs.ver em todos)', () => {
  const P = permissoes(), site = [...P.TODAS].sort();
  for (const f of SQLS_CATALOGO) { const l = chaves(ler('supabase/' + f), 'permissoes_validas()'); assert.ok(l.includes('docs.ver'), f + ' sem docs.ver'); assert.deepEqual([...l].sort(), site, f + ': catálogo diferente do site') }
  for (const f of ['permissoes.sql', 'docs-permissao.sql']) assert.deepEqual(chaves(ler('supabase/' + f), 'perm_padrao(p_papel text)'), arr(P.PADRAO.viewer), f + ': padrão do Visualização diferente do site');
  assert.ok(!/docs\.ver/.test(ler('supabase/permissoes.sql').split("when 'lancador'")[1].split('else')[0]), 'perm_padrao: lançador/faturamento sem docs.ver');
});

test('CI · menu: "Doc Assinados" é liberado por docs.ver (não mais só administrador); Usuários continua só do administrador', () => {
  const m = ler('js/core/main.js');
  assert.match(m, /\{id:'docs',nome:'Doc Assinados',ic:'✍️',perm:'docs\.ver'\}/); assert.ok(!/\{id:'docs'[^}]*adm:true/.test(m));
  assert.match(m, /\{id:'usuarios',nome:'Usuários',ic:'👥',adm:true\}/);
});

test('CI · mensagem em português quando o banco ainda não conhece docs.ver (docs-permissao.sql não rodou)', () => {
  const P = permissoes(), m = P.erro({ message: 'Permissão desconhecida: docs.ver', code: '22023' });
  assert.match(m, /docs-permissao\.sql/); assert.match(m, /Doc Assinados/);
  assert.match(P.erro({ message: 'Permissão desconhecida: nd.mes' }), /nd-abas\.sql/, 'as outras mensagens continuam como eram');
  assert.match(P.erro({ message: 'Permissão desconhecida: seg.ver' }), /seguros\.sql/);
});

test('CI · rótulo na lista de Usuários: quem tem docs.ver mostra o chip "Doc Assinados"', () => {
  const P = permissoes(), c = P.chips(['reidi.ver', 'docs.ver']);
  assert.deepEqual(arr(c.map(x => x.s)), ['REIDI', 'Doc Assinados']); assert.equal(c[1].t, 'Doc Assinados');
  assert.deepEqual(arr(P.chips(['reidi.ver']).map(x => x.s)), ['REIDI']);
});

/* ---------- relatório Doc Assinados em modo somente leitura ---------- */
function relatorio(role, perms) {
  const els = {}, pagina = { innerHTML: '', dataset: {}, addEventListener() { }, querySelector: () => null };
  const ctx = {
    window: {}, console, ROLE: role, RDOC: { ROT: { 'application/pdf': 'PDF' }, tam: n => n + ' B', validar: () => '' }, BASE: { fdh: x => String(x) }, NFV: {}, mo() { }, closeMd() { },
    document: {
      createElement: () => ({}), head: { appendChild() { } }, addEventListener() { },
      getElementById: id => { const m = /id="([^"]+)"/g; let h = pagina.innerHTML, r; const ids = []; while ((r = m.exec(h))) ids.push(r[1]); return ids.includes(id) ? (els[id] = els[id] || { id, innerHTML: '', value: '', classList: { toggle() { }, contains: () => false }, addEventListener() { }, focus() { } }) : null },
      querySelector: s => s == '[data-view="docs"]' ? pagina : null, querySelectorAll: () => []
    }
  };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(ler('js/core/permissoes.js') + '\nthis.PERM = PERM;', ctx); ctx.PERM.carregar(role ? { papel: role, permissoes: perms } : null);
  vm.runInContext(ler('js/core/docs_assinados_dados.js') + '\nthis.DOCA = DOCA;', ctx);
  /* dados fictícios: um documento em cada categoria */
  ctx.DOCA.carregar = async () => { ctx.DOCA.L = ctx.DOCA.CATS.map((c, i) => ({ key: 'k' + i, cat: c.id, nome: 'doc-ficticio-' + c.id + '.pdf', ref: 'Ref ' + (i + 1), tipo: 'application/pdf', bytes: 1000, por: 'admin.teste', em: null, legado: false })); };
  vm.runInContext(ler('js/modulos/docs_assinados.js'), ctx);
  return { ctx, pagina, els };
}
const mostra = async (role, perms) => { const r = relatorio(role, perms); await r.ctx.docs.show(); return r };

test('CI · relatório Doc Assinados: quem tem docs.ver vê os documentos das 4 categorias, mas SEM Anexar e SEM Excluir', async () => {
  const { pagina, els } = await mostra('viewer');
  assert.ok(pagina.innerHTML.includes('data-somente-leitura'), 'selo "Somente visualização"'); assert.ok(!pagina.innerHTML.includes('id="docs-add"') && !/Anexar documento/.test(pagina.innerHTML), 'sem botão de anexar');
  const lista = els['docs-lista'].innerHTML, abas = els['docs-tabs'].innerHTML;
  ['reidi', 'fundo_reserva', 'fluxo_caixa', 'controle_aportes'].forEach(c => assert.ok(lista.includes('doc-ficticio-' + c + '.pdf') && abas.includes('data-aba="' + c + '"'), c + ': documento e aba aparecem'));
  assert.equal((lista.match(/data-a="ver"/g) || []).length, 4, '4 botões Abrir'); assert.equal((lista.match(/data-a="baixar"/g) || []).length, 4, '4 botões Baixar');
  assert.ok(!/data-a="pedir"|Excluir/.test(lista), 'nenhum botão Excluir');
});

test('CI · relatório Doc Assinados: o administrador continua com Anexar e Excluir; sem docs.ver não carrega nada', async () => {
  const adm = await mostra('admin');
  assert.ok(adm.pagina.innerHTML.includes('id="docs-add"') && !adm.pagina.innerHTML.includes('data-somente-leitura'));
  assert.equal((adm.els['docs-lista'].innerHTML.match(/data-a="pedir"/g) || []).length, 4, 'administrador: 4 botões Excluir');
  for (const [role, perms] of [['viewer', ['fat.ver']], ['lancador', undefined], ['faturamento', undefined]]) {
    const r = await mostra(role, perms); assert.equal(r.pagina.innerHTML, '', role + ' sem docs.ver: a página nem é montada'); assert.equal(r.ctx.DOCA.L.length, 0, role + ': nem pede a lista');
  }
});

test('CI · relatório Doc Assinados: forçar "anexar"/"excluir" pelo console não faz nada para quem só vê (o banco também barra)', async () => {
  const chamou = [], r = relatorio('viewer'); let fn; r.pagina.addEventListener = (e, f) => { if (e == 'click') fn = f };
  await r.ctx.docs.show(); assert.equal(typeof fn, 'function', 'o clique da página foi ligado');
  r.ctx.mo = () => chamou.push('janela'); r.ctx.DOCA.excluir = async k => { chamou.push('excluir ' + k) }; r.ctx.DOCA.anexar = async () => { chamou.push('anexar') };
  for (const a of ['anexar', 'pedir', 'exclui']) fn({ target: { closest: () => ({ dataset: { a, id: 'k0' }, disabled: false }) } });
  await new Promise(res => setTimeout(res, 5)); assert.deepEqual(chamou, [], 'nada foi chamado');
  /* o mesmo clique, como administrador, chama (prova que o teste enxerga as chamadas) */
  const a = relatorio('admin'); let fa; a.pagina.addEventListener = (e, f) => { if (e == 'click') fa = f }; await a.ctx.docs.show();
  a.ctx.mo = () => chamou.push('janela'); try { fa({ target: { closest: () => ({ dataset: { a: 'anexar' }, disabled: false }) } }) } catch (e) { /* a janela já foi pedida; o resto da montagem precisa do DOM real (E2E) */ } assert.deepEqual(chamou, ['janela'], 'administrador abre a janela de anexar');
});

test('CI · SQL (texto): leitura por permissão, anexar/excluir só administrador, nos dois scripts de documentos e no docs-permissao.sql', () => {
  for (const f of ['doc-assinados.sql', 'docs-permissao.sql']) {
    const s = ler('supabase/' + f);
    assert.match(s, /create policy docs_ass_select on public\.docs_assinados for select to authenticated\s+using \(public\.pode_ver_docs_assinados\(\)\)/, f + ': leitura da tabela por permissão');
    assert.match(s, /docs_ass_arq_select[\s\S]{0,200}pode_ver_docs_assinados\(\)/, f + ': leitura dos arquivos por permissão');
    assert.match(s, /grant\s+execute on function public\.pode_ver_docs_assinados\(\) to authenticated/); assert.match(s, /revoke execute on function public\.pode_ver_docs_assinados\(\) from public, anon/);
  }
  const d = ler('supabase/doc-assinados.sql');
  assert.match(d, /docs_ass_insert[\s\S]{0,160}public\.is_admin\(\)/); assert.match(d, /docs_ass_delete[\s\S]{0,160}public\.is_admin\(\)/); assert.match(d, /docs_ass_arq_insert[\s\S]{0,200}public\.is_admin\(\)/); assert.match(d, /docs_ass_arq_delete[\s\S]{0,200}public\.is_admin\(\)/);
  const r = ler('supabase/reidi-docs-assinados.sql'); assert.match(r, /reidi_docs_select[\s\S]{0,160}pode_ver_docs_assinados\(\)/); assert.match(r, /reidi_docs_arq_select[\s\S]{0,200}pode_ver_docs_assinados\(\)/);
  const p = ler('supabase/docs-permissao.sql');
  assert.ok(!/drop policy[^;]*(insert|delete)/i.test(p), 'docs-permissao.sql não mexe nas regras de anexar/excluir');
  assert.match(p, /to_regclass\('public\.reidi_docs_assinados'\) is not null/, 'as regras do acervo antigo do REIDI só se a tabela existir');
  assert.match(p, /not exists \(select 1 from public\.auditoria a where a\.evento like 'Doc Assinados: permissão de visualizar liberada para %'\)/, 'concessão em lote só uma vez');
});

test('CI · SQL (texto): a função pode_ver_docs_assinados() é idêntica nos 3 scripts que a criam (rodar qualquer um depois do outro não muda o comportamento)', () => {
  const corpo = f => { const m = /create or replace function public\.pode_ver_docs_assinados\(\)[\s\S]*?\$\$;/.exec(ler('supabase/' + f)); assert.ok(m, f + ': sem a função'); return m[0].replace(/\s+/g, ' ').trim() };
  const a = corpo('doc-assinados.sql'); assert.equal(corpo('reidi-docs-assinados.sql'), a); assert.equal(corpo('docs-permissao.sql'), a);
  assert.match(a, /public\.is_admin\(\)/); assert.match(a, /tem_permissao\('docs\.ver'\)/);
});
