/* Pedido CH (V67) + CI (V68) · botão "✍️ Doc. Assinados" dos relatórios (js/modulos/docs_botao.js) — parte sem tela: o HTML do botão, quem o recebe (administrador ou docs.ver;
   o perfil Visualização já vem com docs.ver) e as categorias. A janela em si (anexar, abrir, excluir, Auditoria, modo só leitura) é conferida no navegador com banco real (E2E run10/run11). Dados fictícios. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const J = f => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8');
/* role = perfil; perms = lista gravada em public.perfis.permissoes (undefined = padrão do perfil, como no banco) */
function carrega(role, perms) {
  const ctx = { window: {}, document: { addEventListener() { }, getElementById() { return null }, createElement: () => ({}), head: { appendChild() { } } }, ROLE: role, console };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(J('core/permissoes.js') + '\nthis.PERM = PERM;', ctx); ctx.PERM.carregar(role ? { papel: role, permissoes: perms } : null);
  vm.runInContext(J('core/docs_assinados_dados.js') + '\nthis.DOCA = DOCA;', Object.assign(ctx, { RDOC: {}, BASE: {}, saveAs() { } }));
  vm.runInContext(J('modulos/docs_botao.js'), ctx);
  return ctx;
}

test('CH · as 4 categorias do banco têm os nomes novos (ids não mudam)', () => {
  const { DOCA } = carrega('admin');
  assert.deepEqual([...DOCA.CATS.map(c => c.id)], ['reidi', 'fundo_reserva', 'fluxo_caixa', 'controle_aportes']);
  assert.deepEqual([...DOCA.CATS.map(c => c.nome)], ['REIDI', 'Fundo de Reserva', 'Programação Financeira Quadrimestral', 'Controle N.D. e Aportes']);
  assert.ok(!/Fluxo de Caixa|Controle de Aportes/.test(JSON.stringify(DOCA.CATS)), 'nenhum nome antigo sobrou nas categorias');
  assert.match(DOCA.validar({ name: 'a.pdf', size: 10, type: 'application/pdf' }, 'xyz', ''), /REIDI, Fundo de Reserva, Programação Financeira Quadrimestral ou Controle N\.D\. e Aportes/);
});

test('CH · docsBtn.html: o administrador recebe o botão de cada relatório; as 4 categorias, nenhuma outra', () => {
  const { docsBtn, DOCA } = carrega('admin');
  DOCA.CATS.forEach(c => {
    const h = docsBtn.html(c.id);
    assert.ok(h.includes('data-docs-btn="' + c.id + '"') && h.includes("docsBtn.abrir('" + c.id + "')") && h.includes('✍️ Doc. Assinados'), c.id + ': botão com a categoria certa');
    assert.ok(/class="btn-dest"/.test(h) && !/\badm\b/.test(h), c.id + ': mesmo visual do botão do REIDI e SEM a classe adm (ela esconderia o botão de quem tem docs.ver)');
  });
  assert.equal(docsBtn.html('xyz'), '', 'categoria desconhecida não gera botão'); assert.equal(docsBtn.html(''), ''); assert.equal(docsBtn.html("x');alert(1);('"), '', 'nada de injeção pelo nome da categoria');
});

test('CI · docsBtn.html: recebe o botão quem é administrador ou tem docs.ver (o perfil Visualização já vem com ele); os demais não (e abrir() não faz nada)', () => {
  const casos = [['viewer', undefined, true, 'Visualização com o padrão do perfil'], ['viewer', ['reidi.ver', 'docs.ver'], true, 'Visualização com a lista que tem docs.ver'],
    ['viewer', ['fat.ver'], false, 'Visualização com lista restrita, sem docs.ver'], ['viewer', ['reidi.ver', 'fundo.ver'], false, 'Visualização sem docs.ver (o administrador tirou)'],
    ['lancador', undefined, false, 'lançador REIDI (padrão do perfil)'], ['faturamento', undefined, false, 'faturamento (padrão do perfil)'], ['lancador', ['lanc.lancar', 'reidi.ver', 'docs.ver'], true, 'lançador que o administrador liberou'], [undefined, undefined, false, 'sem perfil']];
  for (const [role, perms, deve, quem] of casos) {
    const c = carrega(role, perms);
    c.docsBtn.html; DOCA_CATS(c).forEach(id => assert.equal(c.docsBtn.html(id) != '', deve, quem + ' · ' + id));
    let abriu = false; c.mo = () => { abriu = true; throw new Error('para aqui') }; Promise.resolve(c.docsBtn.abrir('reidi')).catch(() => { });
    assert.equal(abriu, deve, quem + ': abrir() ' + (deve ? 'abre' : 'não abre') + ' a janela');
  }
});
const DOCA_CATS = c => ['reidi', 'fundo_reserva', 'fluxo_caixa', 'controle_aportes'];

test('CI · janela do botão: o administrador tem Anexar/Referência/Excluir; quem só tem docs.ver vê apenas "Abrir" (modo somente leitura)', async () => {
  const pega = async (role, perms) => { const c = carrega(role, perms); let h = ''; c.mo = x => { h = x; throw new Error('para aqui') }; try { await c.docsBtn.abrir('reidi') } catch (e) { } return h };
  const adm = await pega('admin'), ro = await pega('viewer');
  assert.ok(adm.includes('id="dbt-add"') && adm.includes('id="dbt-ref"') && adm.includes('id="dbt-f"'), 'administrador: anexar, referência e seletor de arquivos');
  assert.ok(!ro.includes('id="dbt-add"') && !ro.includes('id="dbt-ref"') && !ro.includes('id="dbt-f"') && !/Anexar documento/.test(ro), 'somente leitura: nada de anexar nem referência');
  assert.ok(ro.includes('data-somente-leitura') && /assinaturas de aprovação/.test(ro) && ro.includes('data-a="relatorio"'), 'somente leitura: texto próprio e link para o relatório Doc Assinados');
  assert.ok(!/<h2[^>]*>[^<]*anexe|Anexe aqui/i.test(ro), 'somente leitura: o texto não manda anexar');
});

test('CH · nenhum arquivo do site usa mais o nome antigo nos textos da tela (Controle de Aportes / Fluxo de Caixa no Doc Assinados)', () => {
  const alvo = ['core/main.js', 'core/permissoes.js', 'core/nd_export.js', 'core/nd_calculo.js', 'core/nd_dados.js', 'core/docs_assinados_dados.js', 'core/atualizacao.js', 'modulos/nd_aportes.js', 'modulos/docs_assinados.js', 'modulos/docs_botao.js'];
  alvo.forEach(f => assert.ok(!/Controle de Aportes|CONTROLE DE APORTES|CONTROLE_DE_APORTES/.test(J(f)), f + ': ainda tem "Controle de Aportes"'));
  ['core/docs_assinados_dados.js', 'modulos/docs_assinados.js', 'modulos/docs_botao.js'].forEach(f => assert.ok(!/Fluxo de Caixa|FLUXO DE CAIXA/.test(J(f)), f + ': ainda tem "Fluxo de Caixa"'));
  assert.match(J('core/nd_export.js'), /ARQ = 'CONTROLE_ND_E_APORTES_CSD'/);
});

test('CH · o botão está ligado nos 4 relatórios e o script entra no index.html', () => {
  assert.match(J('modulos/reidi.js'), /docsBtn\.html\('reidi'\)/); assert.ok(!/soAdm\(\) && typeof docsBtn/.test(J('modulos/reidi.js')), 'REIDI: quem decide é o docsBtn.html (administrador ou docs.ver), não o soAdm()'); assert.match(J('modulos/nd_aportes.js'), /docsBtn\.html\('controle_aportes'\)/); assert.match(J('modulos/fluxo_caixa.js'), /docsBtn\.html\('fluxo_caixa'\)/);
  const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(idx, /data-docs-btn="fundo_reserva"[^>]*onclick="docsBtn\.abrir\('fundo_reserva'\)"/);
  /* V68: o botão fixo do Fundo de Reserva aparece para quem tem docs.ver (data-perm), não só para administrador: sem a classe adm */
  const bf = idx.match(/<button[^>]*data-docs-btn="fundo_reserva"[^>]*>/)[0]; assert.ok(/data-perm="docs\.ver"/.test(bf) && !/\badm\b/.test(bf.replace(/title="[^"]*"/, '')), 'Fundo de Reserva: data-perm="docs.ver" e sem a classe adm'); assert.match(idx, /<script src="js\/modulos\/docs_botao\.js\?v=[^"]+"><\/script>/);
  assert.match(idx, /<meta name="csd-build" content="v101">/);
  /* o botão antigo e o novo não aparecem juntos no REIDI */
  assert.ok(!/reidiDocs\.abrir\(\)/.test(J('modulos/reidi.js')));
});
