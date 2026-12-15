/* Pedido CF (V65) · Controle N.D. e Aportes: o administrador marca, por usuário, qual aba a pessoa vê — Mês (nd.mes) e/ou Acumulado (nd.acumulado).
   Confere: catálogo/dependências/normalização (js/core/permissoes.js), as caixas de marcação em Usuários (uPk), e a tela do Controle N.D. e Aportes (só mostra as abas liberadas). Dados fictícios.
   As abas controlam o que a TELA mostra; o bloqueio dos dados continua sendo o nd.ver no banco (RLS), conferido em t_sql_cf.py. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8');

function permissoes() {
  const ctx = { document: { getElementById: () => null, createElement: () => ({}), head: { appendChild() { } } } }; vm.createContext(ctx);
  return vm.runInContext(ler('js/core/permissoes.js') + '\n;PERM', ctx);
}
const arr = a => Array.from(a);

test('CF · catálogo: o Controle N.D. e Aportes tem "ver" e as duas abas (nessa ordem), e as abas dependem do "ver"', () => {
  const P = permissoes(), nd = P.GRUPOS.find(g => g.g == 'nd');
  assert.deepEqual(arr(nd.p.map(x => x.k)), ['nd.ver', 'nd.mes', 'nd.acumulado', 'nd.lancar', 'nd.excluir', 'nd.importar']);
  assert.equal(nd.p.find(x => x.k == 'nd.mes').t, 'Aba Mês'); assert.equal(nd.p.find(x => x.k == 'nd.acumulado').t, 'Aba Acumulado');
  assert.equal(P.DEP['nd.mes'], 'nd.ver'); assert.equal(P.DEP['nd.acumulado'], 'nd.ver'); assert.equal(P.DEP['nd.lancar'], 'nd.ver');
  assert.deepEqual(arr(P.FILHAS['nd.ver']), ['nd.mes', 'nd.acumulado']);
  assert.equal(P.TODAS.length, 30, '23 de antes + 2 abas do N.D. + docs.ver + rxp.ver + 3 da Prestação de Contas (igual ao catálogo do banco)'); assert.equal(P.MARCAR_TUDO.length, 29, 'marcar tudo = sem a alternativa restrita do Dashboard');
  assert.ok(P.PADRAO.admin.includes('nd.mes') && P.PADRAO.admin.includes('nd.acumulado')); assert.ok(!P.PADRAO.viewer.some(k => k.startsWith('nd.')), 'os perfis comuns não ganham Controle N.D. e Aportes');
});

test('CF · só o Mês, só o Acumulado ou as duas: é o que o administrador marcou (sem somar a outra)', () => {
  const P = permissoes();
  assert.deepEqual(arr(P.efetivas({ papel: 'viewer', permissoes: ['nd.ver', 'nd.mes'] })), ['nd.ver', 'nd.mes']);
  assert.deepEqual(arr(P.efetivas({ papel: 'viewer', permissoes: ['nd.ver', 'nd.acumulado'] })), ['nd.ver', 'nd.acumulado']);
  assert.deepEqual(arr(P.efetivas({ papel: 'viewer', permissoes: ['dash.ver', 'nd.acumulado', 'nd.mes', 'nd.ver'] })), ['dash.ver', 'nd.ver', 'nd.mes', 'nd.acumulado']);
  assert.equal(P.efetivas({ papel: 'admin', permissoes: ['dash.ver'] }).length, 30, 'administrador: tudo');
});

test('CF · quem já tinha só o "ver" (antes das abas) segue com as DUAS abas — ninguém perde acesso entre subir o site e rodar o nd-abas.sql', () => {
  const P = permissoes();
  assert.deepEqual(arr(P.efetivas({ papel: 'viewer', permissoes: ['nd.ver'] })), ['nd.ver', 'nd.mes', 'nd.acumulado']);
  assert.deepEqual(arr(P.efetivas({ papel: 'viewer', permissoes: ['nd.ver', 'nd.lancar', 'fat.ver'] })), ['fat.ver', 'nd.ver', 'nd.mes', 'nd.acumulado', 'nd.lancar']);
  assert.deepEqual(arr(P.efetivas({ papel: 'viewer', permissoes: ['dash.ver'] })), ['dash.ver'], 'quem não via o Controle N.D. e Aportes continua sem');
  assert.deepEqual(arr(P.efetivas({ papel: 'viewer', permissoes: null })), arr(P.padrao('viewer')), 'lista nula = padrão do perfil');
  assert.deepEqual(arr(P.fecha(['nd.mes'])), ['nd.ver', 'nd.mes']); assert.deepEqual(arr(P.fecha(['nd.ver'])), ['nd.ver', 'nd.mes', 'nd.acumulado']); assert.deepEqual(arr(P.fecha(['nd.lancar'])), ['nd.ver', 'nd.mes', 'nd.acumulado', 'nd.lancar']);
});

test('CF · PERM.tem: cada aba responde pela sua chave; o administrador tem as duas; sem nd.ver não há nenhuma', () => {
  const P = permissoes();
  P.carregar({ papel: 'viewer', permissoes: ['nd.ver', 'nd.mes'] }); assert.equal(P.tem('nd.ver'), true); assert.equal(P.tem('nd.mes'), true); assert.equal(P.tem('nd.acumulado'), false);
  P.carregar({ papel: 'viewer', permissoes: ['nd.ver', 'nd.acumulado'] }); assert.equal(P.tem('nd.mes'), false); assert.equal(P.tem('nd.acumulado'), true);
  P.carregar({ papel: 'viewer', permissoes: ['nd.ver'] }); assert.equal(P.tem('nd.mes') && P.tem('nd.acumulado'), true, 'legado: as duas');
  P.carregar({ papel: 'viewer', permissoes: ['fat.ver'] }); assert.equal(P.tem('nd.ver') || P.tem('nd.mes') || P.tem('nd.acumulado'), false);
  P.carregar({ papel: 'admin', permissoes: [] }); assert.equal(P.tem('nd.mes') && P.tem('nd.acumulado') && P.tem('nd.ver'), true);
});

test('CF · rótulo na lista de usuários: "Aportes" com as duas abas; "Aportes · Mês" ou "Aportes · Acumulado" quando é só uma', () => {
  const P = permissoes(), rot = l => arr(P.chips(P.efetivas({ papel: 'viewer', permissoes: l }))).map(c => c.s);
  assert.deepEqual(rot(['nd.ver', 'nd.mes', 'nd.acumulado']), ['Aportes']); assert.deepEqual(rot(['nd.ver', 'nd.mes']), ['Aportes · Mês']); assert.deepEqual(rot(['nd.ver', 'nd.acumulado']), ['Aportes · Acumulado']);
  assert.deepEqual(rot(['nd.ver']), ['Aportes'], 'legado = as duas'); assert.deepEqual(rot(['dash.ver']), ['Dashboard']);
  assert.match(arr(P.chips(['nd.ver', 'nd.mes']))[0].t, /Controle N.D. e Aportes · Aba Mês/);
});

test('CF · mensagem em português quando o banco ainda não conhece as abas (nd-abas.sql não rodou)', () => {
  const P = permissoes();
  assert.match(P.erro({ message: 'Permissão desconhecida: nd.mes' }), /nd-abas\.sql/); assert.match(P.erro({ message: 'Permissão desconhecida: nd.acumulado, nd.mes' }), /nd-abas\.sql/);
  assert.match(P.erro({ message: 'Permissão desconhecida: nd.ver' }), /nd-aportes\.sql/, 'a mensagem antiga do módulo continua');
});

/* ---------- caixas de marcação em Usuários (uPk) ---------- */
function editor(marcadas) {
  const P = permissoes(), caixas = {}; P.TODAS.forEach(k => { caixas[k] = { dataset: { pk: k }, checked: marcadas.includes(k) } });
  const ctx = { PERM: P, document: { querySelector: s => caixas[(s.match(/data-pk="([^"]+)"/) || [])[1]] || null }, uPn() { } };
  const src = ler('js/modulos/usuarios.js'), i = src.indexOf('function uPk(el)'), j = src.indexOf('const uPall=', i); assert.ok(i > 0 && j > i, 'achou uPk');
  vm.createContext(ctx); vm.runInContext(src.slice(i, j) + '\nthis.uPk=uPk;', ctx);
  const clica = (k, on) => { caixas[k].checked = on; ctx.uPk(caixas[k]) };
  return { caixas, clica, marcadas: () => Array.from(P.TODAS).filter(k => caixas[k].checked) };
}

test('CF · Usuários: marcar o "ver" marca as duas abas; marcar uma aba marca o "ver" (e só essa aba)', () => {
  const E = editor([]); E.clica('nd.ver', true); assert.deepEqual(E.marcadas(), ['nd.ver', 'nd.mes', 'nd.acumulado']);
  const F = editor([]); F.clica('nd.acumulado', true); assert.deepEqual(F.marcadas(), ['nd.ver', 'nd.acumulado'], 'só o Acumulado: o Mês não vem junto');
  const G = editor([]); G.clica('nd.mes', true); assert.deepEqual(G.marcadas(), ['nd.ver', 'nd.mes']);
});

test('CF · Usuários: desmarcar UMA aba mantém o "ver"; desmarcar a ÚLTIMA aba desmarca o "ver" e as ações dele (lançar, excluir, importar)', () => {
  const E = editor(['nd.ver', 'nd.mes', 'nd.acumulado', 'nd.lancar', 'nd.excluir', 'dash.ver']);
  E.clica('nd.mes', false); assert.deepEqual(E.marcadas(), ['dash.ver', 'nd.ver', 'nd.acumulado', 'nd.lancar', 'nd.excluir'], 'ficou o Acumulado: o resto não muda');
  E.clica('nd.acumulado', false); assert.deepEqual(E.marcadas(), ['dash.ver'], 'sem nenhuma aba não há o que ver: o "ver" e as ações saem; o resto do usuário fica');
});

test('CF · Usuários: desmarcar o "ver" desmarca as duas abas e as ações; marcar uma ação marca o "ver" e as abas (a pessoa que lança também vê)', () => {
  const E = editor(['nd.ver', 'nd.mes', 'nd.acumulado', 'nd.lancar']); E.clica('nd.ver', false); assert.deepEqual(E.marcadas(), []);
  const F = editor([]); F.clica('nd.lancar', true); assert.deepEqual(F.marcadas(), ['nd.ver', 'nd.mes', 'nd.acumulado', 'nd.lancar'], 'o que a tela mostra é o que a pessoa terá');
  const G = editor(['nd.ver', 'nd.acumulado']); G.clica('nd.lancar', true); assert.deepEqual(G.marcadas(), ['nd.ver', 'nd.acumulado', 'nd.lancar'], 'já com uma aba escolhida: não acrescenta a outra');
});

test('CF · Usuários: o desenho do editor recua as duas abas sob "Visualizar o relatório" e a consulta mostra ✓/✕ de cada uma', () => {
  const src = ler('js/modulos/usuarios.js'); assert.match(src, /FIL=new Set\(Object\.values\(PERM\.FILHAS\)\.flat\(\)\)/); assert.match(src, /\$\{FIL\.has\(x\.k\)\?' ml-6':''\}/);
});

/* ---------- tela do Controle N.D. e Aportes ---------- */
function tela(permissoesDoUsuario, papel = 'viewer') {
  const P = permissoes(); P.carregar({ papel, permissoes: permissoesDoUsuario });
  const els = {}, ouvintes = {}, view = { innerHTML: '', classList: { contains: () => false }, addEventListener(t, fn) { ouvintes[t] = fn }, contains: () => true, querySelectorAll: () => [] };
  const NDD = { EMPS: [{ id: 'e1', nome: 'Empresa Fictícia' }], emp: 'e1', EMPRESA: { nome: 'Empresa Fictícia' }, CONS: [{ id: 'c1', cod: 'AAA', ativa: true, ordem: 1 }], NOTAS: [], PAGS: [], APS: [], PCS: [], PAR: { ini: '2026-01-01' }, ok: true, hoje: () => '2026-12-04', on() { }, cons: id => ({ id, cod: 'AAA', ordem: 1 }) };
  const ctx = {
    window: {}, document: { querySelector: () => view, getElementById: id => els[id] || (els[id] = { innerHTML: '', className: '', classList: { add() { }, remove() { } }, dataset: {}, setAttribute() { } }), addEventListener() { }, activeElement: null, createElement: () => ({}), head: { appendChild() { } } },
    PERM: P, ROLE: papel, NDD, NDC: { mesIni: d => String(d).slice(0, 7) + '-01', proxMes: m => { const [a, b] = m.split('-').map(Number); return b == 12 ? (a + 1) + '-01-01' : a + '-' + String(b + 1).padStart(2, '0') + '-01' }, prep: () => ({ saldo: () => 0 }), fmtH: x => String(x) }, console, setTimeout() { }, localStorage: { getItem: () => null, setItem() { } }
  };
  vm.createContext(ctx); let src = ler('js/modulos/nd_aportes.js');
  /* o módulo roda inteiro: trocamos só as duas funções de painel (abaMes/abaAcum) por marcadores, para ver qual aba foi desenhada, sem depender do cálculo */
  src = src.replace('function abaMes() {', 'function abaMes() { return `<i data-aba-ativa="mes"></i>`; }\n  function _abaMesOrig() {').replace('function abaAcum() {', 'function abaAcum() { return `<i data-aba-ativa="acum"></i>`; }\n  function _abaAcumOrig() {');
  try { vm.runInContext(src, ctx) } catch (e) { throw new Error('nd_aportes.js não carregou no teste: ' + e.message) }
  return { nd: ctx.window.nd, view, els, P, ctx, clica: dados => ouvintes.click({ target: { closest: () => ({ dataset: dados }) }, preventDefault() { } }), get abas() { return (view.innerHTML.match(/data-aba="(\w+)"/g) || []).map(x => x.slice(10, -1)) }, get painel() { return els['nd-painel'] ? els['nd-painel'].innerHTML : '' } };
}

test('CF · tela: com as duas abas (ou administrador) aparecem Mês e Acumulado e abre no Mês', () => {
  for (const [perm, papel] of [[['nd.ver', 'nd.mes', 'nd.acumulado'], 'viewer'], [[], 'admin'], [['nd.ver'], 'viewer']]) {
    const T = tela(perm, papel); T.nd.pinta(); assert.deepEqual(T.abas, ['mes', 'acum'], papel + ' ' + perm); assert.equal(T.nd._estado().TAB, 'mes'); assert.match(T.painel, /data-aba-ativa="mes"/);
    assert.doesNotMatch(T.view.innerHTML, /role="tablist" class="flex gap-2 hidden"/, 'barra de abas visível')
  }
});

test('CF · tela: só o Mês → só o Mês (a barra de abas some, não há o que alternar) e o link "Ver todas no Acumulado" não aparece nem funciona', () => {
  const T = tela(['nd.ver', 'nd.mes']); T.nd.pinta(); assert.deepEqual(T.abas, ['mes']); assert.match(T.view.innerHTML, /role="tablist" class="flex gap-2 hidden"/); assert.match(T.painel, /data-aba-ativa="mes"/);
  T.nd._set({ TAB: 'acum' }); assert.equal(T.nd._estado().TAB, 'mes', 'forçar a aba Acumulado volta para o Mês'); assert.match(T.painel, /data-aba-ativa="mes"/);
  const src = ler('js/modulos/nd_aportes.js'); assert.match(src, /\$\{abaOk\('acum'\) \? '<button[^']*data-na="abertas-ir"/);
});

test('CF · tela: só o Acumulado → abre direto no Acumulado, sem aba Mês e sem entrar nela por atalho', () => {
  const T = tela(['nd.ver', 'nd.acumulado']); T.nd.pinta(); assert.deepEqual(T.abas, ['acum']); assert.equal(T.nd._estado().TAB, 'acum'); assert.match(T.painel, /data-aba-ativa="acum"/);
  T.nd._set({ TAB: 'mes' }); assert.equal(T.nd._estado().TAB, 'acum'); assert.match(T.painel, /data-aba-ativa="acum"/);
});

test('CF · tela: clicar numa aba não liberada não faz nada (nem o atalho "Ver todas no Acumulado"), mesmo forçando o botão pelo console; a liberada funciona', () => {
  const T = tela(['nd.ver', 'nd.mes']); T.nd.pinta(); T.clica({ na: 'aba', aba: 'acum' }); assert.equal(T.nd._estado().TAB, 'mes'); assert.match(T.painel, /data-aba-ativa="mes"/);
  T.clica({ na: 'abertas-ir' }); assert.equal(T.nd._estado().TAB, 'mes', 'o atalho para o Acumulado também não leva');
  const U = tela(['nd.ver', 'nd.mes', 'nd.acumulado']); U.nd.pinta(); U.clica({ na: 'aba', aba: 'acum' }); assert.equal(U.nd._estado().TAB, 'acum'); assert.match(U.painel, /data-aba-ativa="acum"/);
  U.clica({ na: 'aba', aba: 'mes' }); assert.equal(U.nd._estado().TAB, 'mes'); U.clica({ na: 'abertas-ir' }); assert.equal(U.nd._estado().TAB, 'acum', 'com as duas abas o atalho funciona');
  const V = tela(['nd.ver', 'nd.acumulado']); V.nd.pinta(); V.clica({ na: 'aba', aba: 'mes' }); assert.equal(V.nd._estado().TAB, 'acum', 'só o Acumulado: a aba Mês não abre');
});

test('CF · tela: sem nenhuma aba (registro estranho) a pessoa vê o aviso e nenhum dado; filtros somem', () => {
  const T = tela(['nd.ver'], 'viewer'); T.P.carregar({ papel: 'viewer', permissoes: ['fat.ver'] }); T.nd.pinta();
  assert.match(T.painel, /data-estado="sem-aba"/); assert.match(T.painel, /Peça ao administrador para marcá-las em Usuários/); assert.equal(T.els['nd-filtros'].className, 'hidden'); assert.doesNotMatch(T.painel, /data-aba-ativa/);
  assert.deepEqual(T.abas, []);
});

/* ---------- pedido CJ (V69): menos poluição na tela do Controle N.D. e Aportes ---------- */
test('CJ · tela: sem a legenda "padrão: do início do contrato (Parâmetros) até hoje" (o período padrão continua o mesmo) e sem o card "Prazo médio de pagamento"', () => {
  const T = tela(['nd.ver', 'nd.mes', 'nd.acumulado']); T.nd._set({ TAB: 'acum' }); T.nd.pinta(); const f = T.els['nd-filtros'].innerHTML;
  assert.match(f, /id="nd-f-de"/); assert.match(f, /id="nd-f-ate"/); assert.match(f, /id="nd-f-cons"/); assert.match(f, /data-na="sim"/, 'os filtros do Acumulado (De / Até / Consorciada) e o Simulador de aporte continuam na tela');
  assert.doesNotMatch(f + T.view.innerHTML, /padrão: do início do contrato|início do contrato \(Parâmetros\)/, 'a legenda saiu da tela');
  assert.doesNotMatch(f, /<p class="text-xs/, 'e nenhum parágrafo de legenda sobrou no bloco de filtros');
  const M = tela(['nd.ver', 'nd.mes', 'nd.acumulado']); M.nd.pinta(); assert.match(M.els['nd-filtros'].innerHTML, /id="nd-f-mes"/); assert.doesNotMatch(M.els['nd-filtros'].innerHTML + M.view.innerHTML, /do início do contrato/, 'nem na aba Mês');
  const src = ler('js/modulos/nd_aportes.js');
  assert.doesNotMatch(src, /Prazo médio de pagamento|'a-prazo'|da emissão ao pagamento|do início do contrato \(Parâmetros\)/, 'o card e a legenda saíram do código da tela');
  assert.doesNotMatch(src, /\br\.prazo\b/, 'a tela não usa mais o prazo médio');
});

test('CJ · tela: os cards do Acumulado são 4 e ocupam a linha toda (4 colunas, como na aba Mês), sem buraco', () => {
  const src = ler('js/modulos/nd_aportes.js'), i = src.indexOf("kpi('Total de NDs emitidas'"); assert.ok(i > 0);
  const bloco = src.slice(src.lastIndexOf('<div class="grid', i), src.indexOf('</div>`', i));
  assert.match(bloco, /xl:grid-cols-4/); assert.doesNotMatch(bloco, /xl:grid-cols-5|md:grid-cols-3/);
  assert.equal((bloco.match(/\$\{kpi\(/g) || []).length, 4, 'Total de NDs emitidas · Total pago · Saldo a pagar (acumulado) · Total aportado');
  ['Total de NDs emitidas', 'Total pago', 'Saldo a pagar (acumulado)', 'Total aportado'].forEach(n => assert.ok(bloco.includes("kpi('" + n + "'"), n));
});

test('CJ · o cálculo e as exportações NÃO mudaram: NDC.acumulado ainda entrega o prazo médio e o Excel ainda o usa (só o card da tela saiu)', () => {
  assert.match(ler('js/core/nd_calculo.js'), /return \{ de, ate: ateD[^}]*\bprazo\b[^}]*\}/);
  assert.match(ler('js/core/nd_export.js'), /Prazo médio de pagamento \(emissão → pagamento\)/);
});
