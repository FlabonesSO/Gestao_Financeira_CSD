/* Pedido CH (V67) · botão "✍️ Doc. Assinados" dos relatórios (js/modulos/docs_botao.js) — parte sem tela: o HTML do botão, quem o recebe e as categorias.
   A janela em si (anexar, abrir, excluir, Auditoria) é conferida no navegador com banco real (E2E run10). Dados fictícios. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const J = f => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8');
function carrega(role) {
  const ctx = { window: {}, document: { addEventListener() { }, getElementById() { return null } }, ROLE: role, console };
  ctx.window = ctx; vm.createContext(ctx);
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
    assert.ok(/class="btn-dest adm"/.test(h), c.id + ': mesmo visual do botão do REIDI e marcado como exclusivo do administrador (adm)');
  });
  assert.equal(docsBtn.html('xyz'), '', 'categoria desconhecida não gera botão'); assert.equal(docsBtn.html(''), ''); assert.equal(docsBtn.html("x');alert(1);('"), '', 'nada de injeção pelo nome da categoria');
});

test('CH · docsBtn.html: quem não é administrador não recebe o botão (e abrir() não faz nada)', () => {
  for (const role of ['viewer', 'lancador', 'faturamento', undefined]) {
    const c = carrega(role);
    assert.equal(c.docsBtn.html('reidi'), '', String(role) + ': sem botão');
    let abriu = false; c.mo = () => { abriu = true }; c.docsBtn.abrir('reidi'); assert.equal(abriu, false, String(role) + ': abrir() não abre a janela');
  }
});

test('CH · nenhum arquivo do site usa mais o nome antigo nos textos da tela (Controle de Aportes / Fluxo de Caixa no Doc Assinados)', () => {
  const alvo = ['core/main.js', 'core/permissoes.js', 'core/nd_export.js', 'core/nd_calculo.js', 'core/nd_dados.js', 'core/docs_assinados_dados.js', 'core/atualizacao.js', 'modulos/nd_aportes.js', 'modulos/docs_assinados.js', 'modulos/docs_botao.js'];
  alvo.forEach(f => assert.ok(!/Controle de Aportes|CONTROLE DE APORTES|CONTROLE_DE_APORTES/.test(J(f)), f + ': ainda tem "Controle de Aportes"'));
  ['core/docs_assinados_dados.js', 'modulos/docs_assinados.js', 'modulos/docs_botao.js'].forEach(f => assert.ok(!/Fluxo de Caixa|FLUXO DE CAIXA/.test(J(f)), f + ': ainda tem "Fluxo de Caixa"'));
  assert.match(J('core/nd_export.js'), /ARQ = 'CONTROLE_ND_E_APORTES_CSD'/);
});

test('CH · o botão está ligado nos 4 relatórios e o script entra no index.html', () => {
  assert.match(J('modulos/reidi.js'), /docsBtn\.html\('reidi'\)/); assert.match(J('modulos/nd_aportes.js'), /docsBtn\.html\('controle_aportes'\)/); assert.match(J('modulos/fluxo_caixa.js'), /docsBtn\.html\('fluxo_caixa'\)/);
  const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(idx, /data-docs-btn="fundo_reserva"[^>]*onclick="docsBtn\.abrir\('fundo_reserva'\)"/); assert.match(idx, /<script src="js\/modulos\/docs_botao\.js\?v=[^"]+"><\/script>/);
  assert.match(idx, /<meta name="csd-build" content="v67">/);
  /* o botão antigo e o novo não aparecem juntos no REIDI */
  assert.ok(!/reidiDocs\.abrir\(\)/.test(J('modulos/reidi.js')));
});
