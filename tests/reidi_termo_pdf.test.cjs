/* REIDI · Termo para assinatura (PDF).
   Pedido CD (V63): o arquivo sai como "<documento>_Proj. REIDI_<dd-mm-aa> a <dd-mm-aa>.pdf" e a "BASE DETALHADA" tem a linha TOTAL.
   Pedido CE (V64): (1) o Termo traz SÓ O QUE FALTA PAGAR — os mesmos números do Resumo Executivo (compra paga em parte entra só com o saldo; quitada fica de fora; quinzena toda paga some;
   valor a transferir = o do Resumo); (2) bordas na Base detalhada, como no PDF-modelo do usuário (grade cinza fina, caixas pretas nos grupos de economia, linha preta grossa no TOTAL; TOTAL em R$ com centavos, sem %).
   O jsPDF é de mentira: guarda o que o módulo manda desenhar (textos e tabelas) e o nome do arquivo entregue ao saveAs. Dados 100% fictícios. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');

/* compras fictícias (R$): a parcial · g quitada (no meio da lista, para a numeração 1, 2, 3… não seguir o índice original) · b inteira · c inteira · d valor zero · e em novembro (fora de dezembro) */
const COMPRAS = [
  { id: 'a', f: 'Fornecedor Alfa', i: 'Cabo de cobre', dt: '2026-12-03', vo: 110000, vn: 100000 },
  { id: 'g', f: 'Fornecedor Gama Sul', i: 'Areia (quitada)', dt: '2026-12-10', vo: 50000, vn: 45000 },
  { id: 'b', f: 'Fornecedor Beta', i: 'Eletroduto', dt: '2026-12-15', vo: 220000.55, vn: 200000.1 },
  { id: 'c', f: 'Fornecedor Gama', i: 'Brita', dt: '2026-12-20', vo: 330000, vn: 310000.35 },
  { id: 'd', f: 'Fornecedor Delta', i: 'Serviço sem valor', dt: '2026-12-31', vo: 0, vn: 0 },
  { id: 'e', f: 'Fornecedor Épsilon', i: 'Compra de novembro', dt: '2026-11-20', vo: 440000, vn: 400000 }
];
const PAGAMENTOS = [{ id: 'p1', compra_id: 'a', data_pagamento: '2026-12-02', valor: 40000, tipo: 'pagamento' }, { id: 'p2', compra_id: 'g', data_pagamento: '2026-12-05', valor: 45000, tipo: 'pagamento' }];

function load({ ref = '2026-12-01', hor = 31, doc = '', saldo = 0, pagamentos = PAGAMENTOS, compras = COMPRAS } = {}) {
  const view = { innerHTML: '', classList: { contains: () => true, toggle() { } }, dataset: {} }, els = {}, SALVOS = [], MODAIS = [], PDF = { textos: [], tabelas: [], paginas: 1, pos: [], retas: [] };
  const jsPDF = function () {
    const s = this, cur = { sz: 10, b: false }; ['setTextColor', 'setFillColor', 'setDrawColor', 'setLineWidth', 'roundedRect', 'line', 'addImage'].forEach(k => { s[k] = () => s });
    s.setFont = (f, st) => { cur.b = st == 'bold'; return s }; s.setFontSize = n => { cur.sz = n; return s };
    s.rect = (x, y, w, h, m) => { PDF.retas.push({ x, y, w, h, m, pg: PDF.paginas }); return s };
    s.text = (t, x, y, o) => { PDF.textos.push(String(t)); PDF.pos.push({ t: String(t), x, y, sz: cur.sz, b: cur.b, al: (o && o.align) || 'left', pg: PDF.paginas }); return s }; s.getTextWidth = t => String(t).length * cur.sz * (cur.b ? .56 : .5); s.addPage = () => { PDF.paginas++; return s };
    s.autoTable = o => { PDF.tabelas.push(o); s.lastAutoTable = { finalY: 200 } }; s.lastAutoTable = { finalY: 0 }; s.output = () => new ArrayBuffer(8)
  };
  const ctx = {
    window: {}, document: { querySelector: () => view, documentElement: { classList: { contains: () => false } }, getElementById: id => els[id] || null, addEventListener() { } }, localStorage: { getItem: () => null, setItem() { } },
    PERM: { tem: () => true }, ROLE: 'admin', f: n => 'R$ ' + String(n), p: n => String(n * 100) + '%', br: s => String(s).slice(8, 10) + '/' + String(s).slice(5, 7) + '/' + String(s).slice(0, 4), N: s => String(s || '').toLowerCase(),
    CRT: { kpi: o => `<div>${o.t}: ${o.v}</div>` }, Chart: function () { this.destroy = () => { } }, BASE: { fdh: s => s, ler: async () => null, gravar: async () => ({}) }, uLog() { },
    mo: h => { MODAIS.push(h) }, closeMd() { }, setTimeout() { }, jspdf: { jsPDF }, LOGO: 'logo', LR: 2, saveAs: async (n, b) => { SALVOS.push([n, b]) }
  };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'js/core/reidi_dados.js'), 'utf8') + '\nwindow.RDB=RDB;', ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/core/reidi_xlsx.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/modulos/reidi.js'), 'utf8'), ctx);
  const rdb = ctx.window.RDB; rdb.PGok = true; rdb.ok = true; rdb.C = { ref, hor, doc, saldo };
  rdb.L = rdb.anexar(compras.map(x => ({ ...x })), pagamentos.map(x => ({ ...x })));
  ctx.window.reidi.montar();
  const entrada = (doc2) => { els['rt-n'] = { value: doc2 }; els['rt-e'] = { value: 'Financeiro do Consórcio' }; els['rt-c'] = { value: 'GAF' }; els['rt-1'] = { value: 'Diretor Belov' }; els['rt-2'] = { value: '' }; els['rt-3'] = { value: '' } };
  return { r: ctx.window.reidi, rdb, els, SALVOS, MODAIS, PDF, ctx, view, gera(doc2) { entrada(doc2); SALVOS.length = 0; PDF.textos.length = 0; PDF.pos.length = 0; PDF.retas.length = 0; PDF.tabelas.length = 0; PDF.paginas = 1; ctx.window.reidi.termoOk(); return SALVOS[SALVOS.length - 1] } };
}
const m0 = n => 'R$ ' + Math.round(+n || 0).toLocaleString('pt-BR');
const m2 = n => 'R$ ' + (+n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cel = c => (c && typeof c == 'object' ? c.content : c);
const dez = T => { T.r.per('de', '2026-12-01'); T.r.per('ate', '2026-12-31'); return T };

/* ===================== V63 · nome do arquivo ===================== */
test('CD · nome do arquivo: <documento>_Proj. REIDI_<dd-mm-aa> a <dd-mm-aa>.pdf com o horizonte do relatório (exemplo do pedido: 005-2026, 01-12-26 a 31-12-26)', () => {
  const T = dez(load()), [nome, dados] = T.gera('005/2026');
  assert.equal(nome, '005-2026_Proj. REIDI_01-12-26 a 31-12-26.pdf'); assert.ok(dados instanceof ArrayBuffer, 'entrega o PDF gerado');
  assert.equal(T.r.calc().q.hor, 31, 'o horizonte é a contagem de dias De/Até (inclusivo)');
});

test('CD · cada documento gerado leva o seu número no nome (a barra vira hífen) e o período do horizonte da vez', () => {
  const T = dez(load());
  assert.equal(T.gera('005/2026')[0], '005-2026_Proj. REIDI_01-12-26 a 31-12-26.pdf');
  assert.equal(T.gera('006-2026')[0], '006-2026_Proj. REIDI_01-12-26 a 31-12-26.pdf', 'já com hífen fica igual');
  T.r.per('de', '2026-12-16'); T.r.per('ate', '2027-01-15');
  assert.equal(T.gera('007/2026')[0], '007-2026_Proj. REIDI_16-12-26 a 15-01-27.pdf', 'o horizonte atravessa o ano: dd-mm-aa de cada ponta');
  T.r.per('de', '2026-12-03'); T.r.per('ate', '2026-12-03');
  assert.equal(T.gera('008/2026')[0], '008-2026_Proj. REIDI_03-12-26 a 03-12-26.pdf', 'horizonte de 1 dia');
  assert.equal(T.gera('  009 / 2026  ')[0], '009 - 2026_Proj. REIDI_03-12-26 a 03-12-26.pdf', 'espaços das pontas saem; o do meio fica');
  assert.equal(T.gera('a\\b:c*d?e"f<g>h|i')[0], 'a-b-c-d-e-f-g-h-i_Proj. REIDI_03-12-26 a 03-12-26.pdf', 'caracteres que o Windows não aceita viram hífen');
});

test('CD · sem filtro De/Até o nome usa o horizonte padrão do relatório (data de referência + dias); sem documento, o nome começa em "Proj. REIDI"', () => {
  const T = load({ ref: '2026-11-01', hor: 30 });
  assert.equal(T.gera('004/2026')[0], '004-2026_Proj. REIDI_01-11-26 a 30-11-26.pdf');
  assert.equal(T.gera('')[0], 'Proj. REIDI_01-11-26 a 30-11-26.pdf');
});

test('CD · RDB.nomeExport: a extensão é opcional (xlsx por padrão, como o Excel sempre foi) e só aceita letras e números', () => {
  const { rdb } = load(), n = (...a) => rdb.nomeExport(...a);
  assert.equal(n('005/2026', '2026-12-01', '2026-12-31'), '005-2026_Proj. REIDI_01-12-26 a 31-12-26.xlsx');
  assert.equal(n('005/2026', '2026-12-01', '2026-12-31', 'pdf'), '005-2026_Proj. REIDI_01-12-26 a 31-12-26.pdf');
  assert.equal(n('005/2026', '2026-12-01', '2026-12-31', ''), '005-2026_Proj. REIDI_01-12-26 a 31-12-26.xlsx');
  assert.equal(n('005/2026', '2026-12-01', '2026-12-31', '../x'), '005-2026_Proj. REIDI_01-12-26 a 31-12-26.x', 'nada de barra ou ponto na extensão');
});

test('CD · a janela do Termo mostra o nome do arquivo e ele acompanha o número digitado', () => {
  const T = dez(load()); T.r.termo();
  const h = T.MODAIS[T.MODAIS.length - 1];
  assert.match(h, /id="rt-n"[^>]*oninput="reidi\.termoN\(\)"/); assert.match(h, /id="rt-arq"[^>]*>Arquivo: Proj\. REIDI_01-12-26 a 31-12-26\.pdf</, 'documento ainda vazio: só o período');
  T.els['rt-n'] = { value: ' 005/2026 ' }; T.els['rt-arq'] = { textContent: '' }; T.r.termoN();
  assert.equal(T.els['rt-arq'].textContent, 'Arquivo: 005-2026_Proj. REIDI_01-12-26 a 31-12-26.pdf');
  T.r.per('de', '2026-12-16'); T.r.per('ate', '2027-01-15'); T.r.termoN(); assert.equal(T.els['rt-arq'].textContent, 'Arquivo: 005-2026_Proj. REIDI_16-12-26 a 15-01-27.pdf');
});

test('CD · só o administrador abre a janela do Termo', () => {
  const T = dez(load()); T.ctx.ROLE = 'viewer'; T.r.termo(); assert.equal(T.MODAIS.length, 0);
});

/* ===================== V64 · só o que falta pagar ===================== */
test('CE · a conta de conferência (à mão): dezembro, com a compra A paga em parte e a G quitada → falta pagar R$ 570.000,45; sem o que já foi pago', () => {
  const T = dez(load()), C = T.r.calc(), R = C.R;
  assert.equal(R.vn, 570000.45, 'A: 100.000 − 40.000 = 60.000 · B: 200.000,10 · C: 310.000,35 · D: 0 · G: quitada = 0'); assert.equal(R.vo, 616000.55, 'valor original na proporção do que falta: A 110.000 × 60% = 66.000 · B 220.000,55 · C 330.000');
  assert.equal(R.ec, 46000.1, '616.000,55 − 570.000,45'); assert.equal(R.pago, 85000, 'já pago: 40.000 (A) + 45.000 (G)'); assert.equal(R.nq, 3, 'compras com saldo: A, B, C');
  assert.equal(C.tot.vn, 655000.45, 'a projeção COMPLETA (que o Termo da V63 trazia) é outra: 655.000,45');
});

test('CE · Página 1 do PDF = Resumo Executivo: valor total, economias, nº de compras, quinzenas e transferência só do que falta pagar', () => {
  const T = dez(load({ saldo: 100000 })); T.gera('005/2026'); const C = T.r.calc(), R = C.R, tx = T.PDF.textos;
  assert.equal(R.T, 475000, 'transferência do Resumo: (570.000,45 − saldo 100.000) → próximo múltiplo de 5.000');
  assert.ok(tx.includes('R$ 475.000'), 'valor a transferir = o do Resumo (não o da projeção completa, R$ 560.000)'); assert.ok(!tx.includes(m0(C.T)), 'o valor da projeção completa não aparece');
  assert.ok(tx.includes('VALOR A TRANSFERIR PARA A BELOV OBRAS ATÉ 09/12 ==>'), 'CG: data = quarta-feira 09/12 (a 8 dias de 01/12; 11/12 é sexta e 14/12 já passaria de 12 dias) — antes (V65) era 12/12, 3 dias antes de 15/12');
  assert.ok(tx.includes(m0(570000.45)) && tx.includes(m0(46000.1)), 'valor total das compras e economia real do saldo');
  assert.ok(tx.includes('R$ 100.000'), 'o saldo em C/C continua igual');
  const res = T.PDF.tabelas[0]; assert.deepEqual(Array.from(res.body, l => Array.from(l)), [['01/12 - 15/12', '2', m0(260000.1), m0(R.ec - C.G[1].r.ec), m0(C.G[0].r.et)], ['16/12 - 31/12', '1', m0(310000.35), m0(C.G[1].r.ec), m0(C.G[1].r.et)]], 'por quinzena: A+B na 1ª (G e a parte paga de A não contam); só C na 2ª (D vale zero)');
  assert.deepEqual(Array.from(res.foot[0]), ['TOTAL', '3', m0(570000.45), m0(46000.1), m0(R.et)]);
});

test('CE · Página 2 (Base detalhada): só as compras com saldo — a paga em parte com o saldo, a quitada fora, numeração 1, 2, 3…', () => {
  const T = dez(load()); T.gera('005/2026'); const det = T.PDF.tabelas[T.PDF.tabelas.length - 1], lin = Array.from(det.body, l => Array.from(l, cel));
  assert.deepEqual(lin.map(l => l[0] + ' ' + l[1]), ['1 Fornecedor Alfa', '2 Fornecedor Beta', '3 Fornecedor Gama', '4 Fornecedor Delta'], 'A, B, C e D (sem pagamento entra inteira, como na Planilha); G (quitada) e a de novembro ficam de fora; numeração sequencial');
  assert.deepEqual([lin[0][7], lin[0][8], lin[0][9]], [m0(66000), m0(60000), m0(6000)], 'A: só o saldo — original 66.000 · negociado 60.000 · economia 6.000');
  assert.deepEqual([lin[1][7], lin[1][8]], [m0(220000.55), m0(200000.1)], 'B: inteira'); assert.deepEqual([lin[2][7], lin[2][8]], [m0(330000), m0(310000.35)], 'C: inteira');
  assert.ok(!lin.some(l => l.includes('Fornecedor Gama Sul') || l.includes('Fornecedor Épsilon')), 'a quitada e a de outro período não aparecem');
});

test('CE · TOTAL da Base detalhada: em R$ com centavos e SEM percentuais (como no PDF-modelo); é o mesmo número do Resumo', () => {
  const T = dez(load()); T.gera('005/2026'); const C = T.r.calc(), R = C.R, det = T.PDF.tabelas[T.PDF.tabelas.length - 1], f = det.foot[0];
  assert.equal(det.showFoot, 'lastPage'); assert.equal(det.foot.length, 1); assert.equal(f.reduce((t, c) => t + (c && c.colSpan || 1), 0), 13, 'o TOTAL ocupa as 13 colunas da tabela (sem a coluna % APLICADO)');
  assert.equal(cel(f[1]), 'TOTAL'); assert.equal(f[2].colSpan, 5);
  assert.deepEqual(Array.from(f.slice(3), cel), ['R$ 616.000,55', 'R$ 570.000,45', 'R$ 46.000,10', m2(R.et)], 'valor original · valor após negociação · economia real · economia teórica');
  assert.ok(!f.some(c => /%/.test(cel(c))), 'sem percentuais no TOTAL'); assert.equal(f[5].colSpan, 2); assert.equal(f[6].colSpan, 2);
  const et = Array.from(det.body).reduce((t, l) => t + Number(String(cel(l[11])).replace(/[^\d]/g, '')), 0); assert.ok(Math.abs(R.et - et) <= det.body.length, 'a economia teórica do TOTAL bate com a soma das linhas (±R$ 1 por linha de arredondamento)');
  assert.equal(T.PDF.tabelas[0].foot[0][2], m0(R.vn), 'o mesmo valor do TOTAL da página 1');
});

test('CE · o que já foi pago NÃO aparece em lugar nenhum do PDF (nem na projeção completa)', () => {
  const T = dez(load({ saldo: 100000 })); T.gera('005/2026'); const C = T.r.calc();
  const tudo = T.PDF.textos.concat(...T.PDF.tabelas.map(t => [].concat(...t.body, ...(t.foot || []), ...t.head.map(h => h.map(cel))).map(cel))).map(String).join('\n');
  [m0(C.tot.vn), m0(C.tot.vo), m0(C.T), m0(85000), m2(C.tot.vn), 'Areia (quitada)', 'Fornecedor Gama Sul'].forEach(t => assert.ok(!tudo.includes(t), 'não deveria aparecer: ' + t));
});

test('CE · sem nenhum pagamento lançado o Termo é o de sempre: a projeção inteira (mesmos números do Resumo, que nesse caso é a projeção completa)', () => {
  const T = dez(load({ pagamentos: [] })); T.gera('005/2026'); const C = T.r.calc(), R = C.R;
  assert.equal(R.vn, C.tot.vn); assert.equal(R.T, C.T); assert.equal(T.PDF.tabelas[T.PDF.tabelas.length - 1].body.length, 5, 'A, B, C, D e G (cada uma inteira)');
  assert.ok(T.PDF.textos.includes(m0(C.tot.vn)) && T.PDF.textos.includes(m0(C.T)));
  assert.equal(cel(T.PDF.tabelas[T.PDF.tabelas.length - 1].foot[0][4]), m2(C.tot.vn));
});

test('CE · quinzena TODA paga some do Resumo (como no gráfico "A pagar por quinzena"): pagando a compra C inteira, a 2ª quinzena (C e D) sai do quadro', () => {
  const T = dez(load({ pagamentos: [...PAGAMENTOS, { id: 'p3', compra_id: 'c', data_pagamento: '2026-12-04', valor: 310000.35, tipo: 'pagamento' }] })); T.gera('005/2026'); const R = T.r.calc().R, res = T.PDF.tabelas[0];
  assert.deepEqual(Array.from(res.body, l => l[0]), ['01/12 - 15/12'], 'só a 1ª quinzena tem o que pagar'); assert.deepEqual(Array.from(res.foot[0]), ['TOTAL', '2', m0(260000.1), m0(R.ec), m0(R.et)]);
  assert.equal(R.vn, 260000.1); assert.equal(R.nq, 2);
});

test('CE · o Resumo muda com o período: em novembro só a compra de novembro (sem pagamento), com o TOTAL certo', () => {
  const T = load(); T.r.per('de', '2026-11-01'); T.r.per('ate', '2026-11-30'); T.gera('003/2026');
  const det = T.PDF.tabelas[T.PDF.tabelas.length - 1], f = det.foot[0]; assert.equal(det.body.length, 1);
  assert.deepEqual(Array.from(f.slice(3), cel), ['R$ 440.000,00', 'R$ 400.000,00', 'R$ 40.000,00', m2(T.r.calc().R.et)]); assert.equal(T.SALVOS[0][0], '003-2026_Proj. REIDI_01-11-26 a 30-11-26.pdf');
});

test('CE · janela do Termo com pagamentos: diz o que o Termo traz (só o que falta pagar) e o que ficou de fora — e não tem mais o aviso da "projeção completa"', () => {
  const T = dez(load({ saldo: 100000 })); T.r.termo(); const h = T.MODAIS[T.MODAIS.length - 1], R = T.r.calc().R;
  assert.ok(!/rt-completo|projeção <b>completa/.test(h), 'o aviso antigo saiu'); assert.match(h, /id="rt-apagar"/); assert.match(h, /O Termo traz só o que falta pagar/);
  assert.ok(h.includes('R$ ' + R.vn) && h.includes('3 compras') && h.includes('R$ ' + R.T), 'mostra o valor das compras, a quantidade e a transferência do Resumo'); assert.ok(h.includes('o que já foi pago (R$ ' + R.pago + ') fica de fora'));
  assert.match(h, /reidi\.termoOk\(\)">Gerar PDF</);
  assert.ok(h.includes('até <b>09/12 (qua)</b>'), 'CG: a janela mostra a data da transferência que irá no PDF (quarta, 09/12)');
  const S = dez(load({ pagamentos: [] })); S.r.termo(); const h2 = S.MODAIS[S.MODAIS.length - 1]; assert.match(h2, /id="rt-apagar"/); assert.ok(!/fica de fora/.test(h2), 'sem pagamento nada ficou de fora');
});

test('CE · tudo pago no período: não há Termo (a janela explica e não oferece o botão; mesmo forçando, nenhum PDF sai)', () => {
  const T = load(); T.r.per('de', '2026-12-10'); T.r.per('ate', '2026-12-10'); T.r.termo(); const h = T.MODAIS[T.MODAIS.length - 1];
  assert.match(h, /id="rt-nada"[^>]*>✔ Tudo pago neste período/); assert.ok(!/Gerar PDF/.test(h) && !/rt-apagar/.test(h), 'sem o botão Gerar PDF');
  assert.equal(T.gera('005/2026'), undefined, 'forçando o termoOk nada é gerado'); assert.equal(T.PDF.tabelas.length, 0);
});

test('CE · período sem nenhuma compra: também não há Termo', () => {
  const T = load(); T.r.per('de', '2027-03-01'); T.r.per('ate', '2027-03-31'); T.r.termo(); const h = T.MODAIS[T.MODAIS.length - 1];
  assert.match(h, /id="rt-nada"[^>]*>Nenhuma compra neste período/); assert.ok(!/Gerar PDF/.test(h)); assert.equal(T.gera('010/2027'), undefined);
});

/* ===================== V64 · bordas ===================== */
test('CE · bordas da Base detalhada (como no PDF-modelo): grade cinza fina em todas as células, caixa preta nos 2 grupos de economia, linha preta grossa só no alto do TOTAL', () => {
  const T = dez(load()); T.gera('005/2026'); const det = T.PDF.tabelas[T.PDF.tabelas.length - 1], st = det.styles;
  assert.deepEqual(Array.from(st.lineColor), [191, 191, 191], 'cinza claro'); assert.ok(st.lineWidth >= .4 && st.lineWidth <= .6, 'fina: ' + st.lineWidth);
  const g = det.head[0]; assert.equal(g[0].styles.lineWidth, 0, 'a faixa vazia à esquerda dos grupos não tem borda');
  [g[1], g[2]].forEach(c => { assert.equal(c.styles.lineColor, 0, 'preta'); assert.ok(c.styles.lineWidth >= .8, 'caixa mais grossa: ' + c.styles.lineWidth) }); assert.deepEqual([g[1].content, g[2].content], ['ECONOMIA REIDI REAL', 'ECONOMIA REIDI TEÓRICA']);
  assert.equal(det.footStyles.lineColor, 0); assert.ok(det.footStyles.lineWidth.top >= 1.2, 'linha grossa em cima do TOTAL'); assert.ok(!det.footStyles.lineWidth.bottom && !det.footStyles.lineWidth.left && !det.footStyles.lineWidth.right, 'só em cima');
  assert.ok(det.foot[0].every(c => !(c && c.styles && 'lineWidth' in c.styles)), 'nenhuma célula do TOTAL desliga a linha grossa (ela vai de ponta a ponta)');
  assert.ok(det.head[1].every(c => !(c && c.styles && 'lineWidth' in c.styles)) && det.body.every(l => l.every(c => !(c && c.styles && 'lineWidth' in c.styles))), 'cabeçalho e corpo usam a grade cinza');
});

test('CE · o resto do Termo não mudou: Documento nº, responsáveis, 2 páginas, gráfico e caixa amarela', () => {
  const T = dez(load()); T.gera('005/2026');
  assert.equal(T.PDF.paginas, 2); assert.ok(T.PDF.textos.includes('005/2026'), 'o "Documento nº" continua escrito como foi digitado (com a barra)');
  assert.ok(T.PDF.textos.includes('Diretor Belov') && T.PDF.textos.includes('Financeiro do Consórcio'), 'responsáveis só no PDF');
  assert.ok(T.PDF.textos.includes('31 dias'), 'horizonte na página 1'); assert.equal(T.PDF.tabelas.length, 2, 'duas tabelas: resumo por quinzena e base detalhada');
});

/* ===================== V65 · pedido CF: o mês embaixo de cada coluna do gráfico ===================== */
/* geometria do gráfico no PDF (pt): caixa x 520..802, y 82..307; área de plotagem px=558, pw=230, base (eixo) em y = 112 + 151 = 263 */
const CX = 520, CW = 282, CY = 82, CH = 225, PX = CX + 38, PW = CW - 52, BASE = CY + 30 + (CH - 74);
const rotulos = T => T.PDF.pos.filter(p => p.pg == 1 && p.x >= CX && p.x <= CX + CW && p.y > BASE && p.y < CY + CH);
const largura = p => p.t.length * p.sz * (p.b ? .56 : .5);

test('CF · gráfico do Termo: embaixo de CADA coluna vêm o mês, a quinzena e as datas (centralizados na coluna, abaixo do eixo e dentro da caixa)', () => {
  const T = dez(load()); T.gera('005/2026'); const L = rotulos(T), sl = PW / 2;
  assert.deepEqual(L.map(p => p.t), ['DEZEMBRO/2026', '1ª QUINZENA', '01/12 - 15/12', 'DEZEMBRO/2026', '2ª QUINZENA', '16/12 - 31/12'], 'três linhas por coluna, na ordem das colunas');
  L.forEach((p, k) => {
    const col = k < 3 ? 0 : 1; assert.equal(p.al, 'center'); assert.equal(Math.round(p.x * 100) / 100, Math.round((PX + sl * col + sl / 2) * 100) / 100, 'centralizado na coluna ' + (col + 1));
    assert.ok(largura(p) <= sl - 4 + 1e-6, 'cabe na largura da coluna: ' + p.t);
  });
  [0, 3].forEach(i => { assert.ok(L[i].y < L[i + 1].y && L[i + 1].y < L[i + 2].y, 'linhas de cima para baixo'); assert.ok(L[i].b && !L[i + 1].b && !L[i + 2].b, 'o mês em negrito') });
  assert.ok(L[0].y > BASE && L[5].y < CY + CH - 4, 'abaixo do eixo e dentro da caixa do gráfico');
});

test('CF · a legenda de baixo saiu (o período agora fica embaixo da coluna): nenhum quadradinho de legenda e o período não aparece duas vezes', () => {
  const T = dez(load()); T.gera('005/2026');
  assert.equal(T.PDF.retas.filter(r => r.pg == 1 && r.w == 6 && r.h == 6).length, 0, 'sem quadradinhos de legenda');
  assert.equal(T.PDF.pos.filter(p => p.pg == 1 && p.x >= CX && p.t == '01/12 - 15/12').length, 1, 'o período aparece uma vez no gráfico');
  assert.ok(T.PDF.textos.includes('COMPRAS PREVISTAS POR PERÍODO') && T.PDF.textos.includes('VALOR (R$)'), 'título e eixo continuam');
});

const MAIS = [{ id: 'm1', f: 'Fornecedor Zeta', i: 'Item 1ª de novembro', dt: '2026-11-05', vo: 100000, vn: 90000 }, { id: 'm2', f: 'Fornecedor Eta', i: 'Item 2ª de novembro', dt: '2026-11-20', vo: 100000, vn: 90000 },
  { id: 'm3', f: 'Fornecedor Teta', i: 'Item 1ª de dezembro', dt: '2026-12-03', vo: 100000, vn: 90000 }, { id: 'm4', f: 'Fornecedor Iota', i: 'Item 2ª de dezembro', dt: '2026-12-20', vo: 100000, vn: 90000 }];

test('CF · com várias colunas o mês vem abreviado (NOV/26) e todas as linhas continuam cabendo na coluna', () => {
  const T = load({ ref: '2026-11-01', hor: 61, compras: MAIS, pagamentos: [] }); T.gera('008/2026'); const L = rotulos(T), sl = PW / 4;
  assert.deepEqual(L.map(p => p.t), ['NOV/26', '1ª QUINZENA', '01/11 - 15/11', 'NOV/26', '2ª QUINZENA', '16/11 - 30/11', 'DEZ/26', '1ª QUINZENA', '01/12 - 15/12', 'DEZ/26', '2ª QUINZENA', '16/12 - 31/12']);
  L.forEach((p, k) => { assert.equal(Math.round(p.x * 100) / 100, Math.round((PX + sl * Math.floor(k / 3) + sl / 2) * 100) / 100); assert.ok(largura(p) <= sl - 4 + 1e-6, 'cabe: ' + p.t + ' (' + largura(p).toFixed(1) + ' de ' + (sl - 4).toFixed(1) + ')') })
});

test('CF · uma coluna só (a outra quinzena toda paga): o rótulo fica embaixo dessa coluna, que é a única', () => {
  const T = dez(load({ pagamentos: [...PAGAMENTOS, { id: 'p3', compra_id: 'c', data_pagamento: '2026-12-06', valor: 310000.35, tipo: 'pagamento' }] })); T.gera('005/2026'); const L = rotulos(T);
  assert.deepEqual(L.map(p => p.t), ['DEZEMBRO/2026', '1ª QUINZENA', '01/12 - 15/12'], 'só a 1ª quinzena tem algo a pagar'); assert.equal(Math.round(L[0].x), Math.round(PX + PW / 2), 'centralizado na única coluna');
});

test('CF · o gráfico da tela (Chart.js) já traz quinzena e datas embaixo de cada coluna e o do Excel usa o período no eixo (não mudaram)', () => {
  const src = fs.readFileSync(path.join(root, 'js/modulos/reidi.js'), 'utf8'), x = fs.readFileSync(path.join(root, 'js/core/reidi_xlsx.js'), 'utf8');
  assert.ok(src.includes('labels: GP.map(g => [g.q, g.per])'), 'tela: rótulo do eixo = [quinzena, período]');
  assert.ok(x.includes("<c:f>'Resumo Executivo'!$A$17:$A$18</c:f>"), 'Excel: categorias do gráfico = coluna do período');
});

test('CF · com 6 colunas (3 meses) as linhas encolhem para caber na coluna, sem passar para a coluna vizinha', () => {
  const C6 = [['10-05', 'out1'], ['10-20', 'out2'], ['11-05', 'nov1'], ['11-20', 'nov2'], ['12-03', 'dez1'], ['12-20', 'dez2']].map(([d, n], k) => ({ id: 'x' + k, f: 'Fornecedor ' + n, i: 'Item ' + n, dt: '2026-' + d, vo: 100000, vn: 90000 }));
  const T = load({ ref: '2026-10-01', hor: 92, compras: C6, pagamentos: [] }); T.gera('009/2026'); const L = rotulos(T), sl = PW / 6;
  assert.equal(L.length, 18, '6 colunas × 3 linhas'); assert.deepEqual(L.slice(0, 3).map(p => p.t), ['OUT/26', '1ª QUINZENA', '01/10 - 15/10']);
  L.forEach(p => assert.ok(largura(p) <= sl - 4 + 1e-6, 'cabe: ' + p.t + ' (' + largura(p).toFixed(1) + ' de ' + (sl - 4).toFixed(1) + ')'));
  assert.ok(L.some(p => p.sz < 7.5), 'o corpo da letra encolheu onde precisou'); assert.ok(L.every(p => p.sz >= 5), 'e nunca abaixo de 5 pt');
});

/* ===================== V65 · pedido CF: fornecedor em maiúscula e em minúscula = o mesmo fornecedor nas tabelas "por fornecedor" ===================== */
const FORN = [{ id: 'f1', f: 'Alfa Engenharia', i: 'Cabo', dt: '2026-12-03', vo: 110000, vn: 100000 }, { id: 'f2', f: 'ALFA ENGENHARIA', i: 'Eletroduto', dt: '2026-12-20', vo: 110000, vn: 100000 }, { id: 'f3', f: 'Beta Cabos', i: 'Fio', dt: '2026-12-04', vo: 110000, vn: 100000 },
  { id: 'f4', f: 'Gama Areia', i: 'Areia', dt: '2026-12-05', vo: 110000, vn: 100000 }, { id: 'f5', f: 'Delta Brita', i: 'Brita', dt: '2026-12-06', vo: 110000, vn: 100000 }, { id: 'f6', f: 'Épsilon Ferro', i: 'Ferro', dt: '2026-12-07', vo: 110000, vn: 100000 }];

test('CF · quadro "A pagar por fornecedor" e alerta de concentração: Alfa Engenharia (antigo, minúscula) e ALFA ENGENHARIA (novo, maiúscula) são UM fornecedor', () => {
  const T = dez(load({ compras: FORN, pagamentos: [] })), h = T.view.innerHTML, nomes = [...h.matchAll(/<td class="px-2 py-1 max-w-\[220px\] truncate" title="([^"]*)">/g)].map(m => m[1]);
  assert.deepEqual(nomes.slice().sort(), ['Alfa Engenharia', 'Beta Cabos', 'Delta Brita', 'Gama Areia', 'Épsilon Ferro'].sort(), 'cinco linhas (Alfa e ALFA juntos; aparece o nome da 1ª compra)');
  assert.match(h, /TOTAL \(5\)/); const al = T.r.alertas().map(x => x[1]).join(' | '); assert.match(al, /Concentração: <b>Alfa Engenharia<\/b> representa/, 'juntas, as duas são 2 de 6 compras (33%): passam de 30% do valor — separadas (17% cada) não passariam');
  const a = [...h.matchAll(/<tr class="border-t[^>]*"><td class="px-2 py-1 max-w-\[220px\] truncate" title="Alfa Engenharia">[\s\S]*?<\/tr>/g)][0][0]; assert.match(a, /R\$ 200000/, 'as duas somadas (100.000 + 100.000)');
});

test('CF · janela "A pagar aos fornecedores" (clique na coluna do gráfico): o mesmo fornecedor em caixas diferentes vira uma linha só', () => {
  const T = dez(load({ compras: [{ id: 'g1', f: 'Alfa Engenharia', i: 'Cabo', dt: '2026-12-03', vo: 110000, vn: 100000 }, { id: 'g2', f: 'ALFA ENGENHARIA', i: 'Eletroduto', dt: '2026-12-10', vo: 110000, vn: 100000 }, { id: 'g3', f: 'Beta Cabos', i: 'Fio', dt: '2026-12-04', vo: 110000, vn: 100000 }], pagamentos: [] }));
  T.els.mdb = { scrollTop: 0, style: {}, innerHTML: '' }; T.els['rap-sc'] = { scrollTop: 0 }; T.r.ap('res', '2026-12-15'); const h = T.MODAIS[T.MODAIS.length - 1], linhas = [...h.matchAll(/<tr [^>]*data-f="([^"]*)"/g)].map(m => m[1]);
  assert.deepEqual(linhas, ['Alfa Engenharia', 'Beta Cabos'], 'duas linhas: Alfa (as duas compras) e Beta'); assert.match(h, /TOTAL \(2 fornecedores\)/);
});


/* ===================== pedido CG · prazo da transferência no Termo e bloco de resumo da página 1 ===================== */
const dt = (T, ref, lim) => T.r.prazoTransf(ref, lim);
const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], dow = iso => new Date(iso + 'T12:00:00Z').getUTCDay(), soma = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) };
const FER = new Set(['2026-02-16', '2026-02-17', '2026-04-03', '2026-06-04', '2027-02-08', '2027-02-09', '2027-03-26', '2027-05-27'].concat([2026, 2027].flatMap(y => ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].map(k => y + '-' + k))));

test('CG · prazo da transferência: segunda ou quarta, perto de 10 dias e nunca além de 12 — conta feita à mão para cada dia da semana da data de referência', () => {
  const T = load(), caso = [
    // [referência, dia da semana dela, esperado, dias de prazo]
    ['2026-12-07', 'seg', '2026-12-16', 9],   // +10 = qui; +11 sex, +12 sáb: nenhuma; volta +9 = quarta
    ['2026-12-01', 'ter', '2026-12-09', 8],   // +10 = sex; +11 sáb, +12 dom: nenhuma; +9 qui; +8 = quarta
    ['2026-12-02', 'qua', '2026-12-14', 12],  // +10 = sáb; +11 dom; +12 = segunda (12 dias: no limite)
    ['2026-12-03', 'qui', '2026-12-14', 11],  // +10 = dom; +11 = segunda
    ['2026-12-04', 'sex', '2026-12-14', 10],  // +10 = segunda (exato)
    ['2026-12-05', 'sáb', '2026-12-16', 11],  // +10 = ter; +11 = quarta
    ['2026-12-06', 'dom', '2026-12-16', 10]   // +10 = quarta (exato)
  ];
  for (const [ref, ds, esp, n] of caso) { assert.equal(DSEM[dow(ref)], ds, 'a referência ' + ref + ' é ' + ds); const r = dt(T, ref, ''); assert.equal(r, esp, ref + ' (' + ds + ') → ' + esp); assert.equal((Date.parse(r) - Date.parse(ref)) / 864e5, n, 'prazo de ' + n + ' dias'); assert.ok([1, 3].includes(dow(r)), 'cai em segunda ou quarta'); }
});

test('CG · prazo da transferência: feriado não serve (Finados, segunda 02/11/2026) — pula para a quarta, ainda dentro dos 12 dias', () => {
  const T = load(); assert.equal(DSEM[dow('2026-11-02')], 'seg');
  assert.equal(dt(T, '2026-10-23', ''), '2026-11-04', '23/10 + 10 = segunda 02/11 (feriado); +11 terça; +12 quarta 04/11');
});

test('CG · prazo da transferência: nunca depois da data em que o primeiro pagamento exige o dinheiro (lim); sem segunda/quarta até lá, vale o próprio lim', () => {
  const T = load();
  assert.equal(dt(T, '2026-12-14', '2026-12-18'), '2026-12-16', 'regra daria 23/12; o pagamento exige até sexta 18/12 → a última segunda/quarta até lá: quarta 16/12');
  assert.equal(dt(T, '2026-12-03', '2026-12-04'), '2026-12-04', 'quinta→sexta: nenhuma segunda/quarta no caminho → o próprio limite');
  assert.equal(dt(T, '2026-12-14', '2026-12-10'), '2026-12-10', 'limite antes da referência: devolve o limite');
  assert.equal(dt(T, '2026-12-01', '2026-12-31'), '2026-12-09', 'limite folgado não muda nada');
  assert.equal(dt(T, '2026-12-01', '2026-12-09'), '2026-12-09', 'limite igual à data da regra');
});

test('CG · prazo da transferência: 420 datas de referência (nov/2026 a dez/2027) contra uma conta independente — segunda/quarta útil, de 1 a 12 dias, a 1ª de +10…+12 senão a última de +9…+1', () => {
  const T = load(); let n = 0;
  for (let i = 0; i < 420; i++) {
    const ref = soma('2026-11-01', i), util = d => [1, 3].includes(dow(d)) && !FER.has(d), cand = k => soma(ref, k);
    const fw = [10, 11, 12].map(cand).find(util), bw = [9, 8, 7, 6, 5, 4, 3, 2, 1].map(cand).find(util), esp = fw || bw, r = dt(T, ref, '');
    assert.equal(r, esp, ref + ' (' + DSEM[dow(ref)] + ')'); const dias = (Date.parse(r) - Date.parse(ref)) / 864e5; assert.ok(dias >= 1 && dias <= 12, ref + ' prazo ' + dias); assert.ok(util(r)); n++;
  }
  assert.equal(n, 420);
});

test('CG · prazo da transferência com lim: nunca passa do lim e é segunda/quarta útil sempre que existir uma entre a referência e o lim', () => {
  const T = load();
  for (let i = 0; i < 120; i++) for (const L of [2, 5, 9, 14, 20]) {
    const ref = soma('2026-11-20', i), lim = soma(ref, L), r = dt(T, ref, lim), util = d => [1, 3].includes(dow(d)) && !FER.has(d);
    assert.ok(r <= lim, ref + '+' + L + ' → ' + r + ' passou do limite'); const ex = Array.from({ length: L + 1 }, (_, k) => soma(ref, k)).filter(util); if (ex.length) assert.ok(util(r), ref + '+' + L + ' devia cair em segunda/quarta: ' + r); else assert.equal(r, lim);
  }
});

test('CG · Termo: a faixa amarela sai com a data do prazo (segunda/quarta) e o valor do Resumo continua o mesmo', () => {
  const T = dez(load({ saldo: 100000 })); T.gera('005/2026'); const C = T.r.calc();
  assert.equal(T.r.dtTermo(), '2026-12-09'); assert.ok(T.PDF.textos.includes('VALOR A TRANSFERIR PARA A BELOV OBRAS ATÉ 09/12 ==>'));
  assert.ok(T.PDF.textos.includes('R$ 475.000') && C.R.T === 475000, 'o valor a transferir não mudou (só o prazo)');
  const U = load({ saldo: 100000 }); U.r.per('de', '2026-12-02'); U.r.per('ate', '2027-01-01'); U.gera('005/2026');
  const g1 = U.r.calc().G.find(g => g.r.tf > 0), lim = g1.tr; assert.ok(U.r.dtTermo() <= lim, 'com a referência numa quarta (02/12) a regra daria 14/12, mas o pagamento exige antes (' + lim + '): ' + U.r.dtTermo()); assert.ok([1, 3].includes(dow(U.r.dtTermo())));
  const sem = load({ saldo: 100000 }); sem.r.per('de', '2026-12-02'); sem.r.per('ate', '2027-01-01'); assert.equal(sem.r.dtTermo(), U.r.dtTermo());
});

test('CG · página 1 do PDF: o bloco do topo tem só 3 linhas — total das compras, Economia tributária estimada (REIDI) e nº de processos/compras (a linha "teórica" e o "– real" saíram)', () => {
  const T = dez(load({ saldo: 100000 })); T.gera('005/2026'); const R = T.r.calc().R, p1 = T.PDF.pos.filter(p => p.pg == 1), tx = T.PDF.textos;
  const rot = ['Valor total das compras - próximos 31 dias', 'Economia tributária estimada (REIDI)', 'Nº de processos/compras'];
  assert.deepEqual(rot.map(t => p1.filter(p => p.t == t).length), [1, 1, 1], 'cada rótulo uma vez (o travessão sai como hífen, como em todo o Termo)');
  assert.ok(!tx.some(t => /teórica \(alíq|– real|- real/.test(t)), 'sem a linha da economia teórica nem o "- real"'); assert.ok(!tx.includes('Economia tributária estimada (REIDI) - real'));
  const y = t => p1.find(p => p.t == t).y; assert.deepEqual(rot.map(y), [200, 214, 228], 'três linhas coladas, de 14 em 14 pt');
  const vals = [m0(R.vn), m0(R.ec), String(R.nq)]; vals.forEach((v, i) => { const q = p1.find(p => p.t == v && p.y == [200, 214, 228][i]); assert.ok(q, 'valor ' + v + ' na linha ' + rot[i]); });
  assert.equal(p1.find(p => p.t == 'RESUMO POR QUINZENA').y, 258, 'o quadro por quinzena subiu 14 pt (sem a linha que saiu)'); assert.equal(T.PDF.tabelas[0].startY, 264);
  assert.deepEqual(Array.from(T.PDF.tabelas[0].head[0]), ['PERÍODO', 'Nº COMPRAS', 'VALOR DAS COMPRAS', 'ECONOMIA REIDI REAL', 'ECONOMIA REIDI TEÓRICA'], 'o quadro por quinzena não mudou');
});

test('CG · Páscoa (base de Carnaval, Sexta-feira Santa e Corpus Christi): datas conhecidas de 2024 a 2035 — a conta antiga errava vários anos (2027: dava 26/03 em vez de 28/03)', () => {
  const T = load(), esp = { 2024: '03-31', 2025: '04-20', 2026: '04-05', 2027: '03-28', 2028: '04-16', 2029: '04-01', 2030: '04-21', 2031: '04-13', 2032: '03-28', 2033: '04-17', 2034: '04-09', 2035: '03-25' };
  for (const [y, md] of Object.entries(esp)) { const e = T.r.pascoa(+y); assert.equal(e, y + '-' + md, 'Páscoa ' + y); assert.equal(dow(e), 0, 'domingo'); }
});

test('CG · prazo da transferência em 2027: Carnaval (seg 08/02), Sexta-feira Santa e Corpus Christi (qui 27/05) entram na conta como feriado com a Páscoa certa', () => {
  const T = load(); assert.equal(DSEM[dow('2027-02-08')], 'seg');
  assert.equal(dt(T, '2027-01-29', ''), '2027-02-10', '29/01 + 10 = segunda 08/02 (Carnaval): pula para a quarta 10/02 (+12)');
  assert.equal(dt(T, '2027-02-01', ''), '2027-02-10', '+10 = qui 11/02; +11, +12 sem segunda/quarta; volta: quarta 10/02');
});

/* ===================== V67 · saiu a coluna "% APLICADO (ALÍQ. REF.)" ===================== */
test('CE · V67 · Base detalhada sem a coluna "% APLICADO (ALÍQ. REF.)": 13 colunas, cabeçalho, corpo, TOTAL e larguras coerentes', () => {
  const T = dez(load()); T.gera('005/2026'); const det = T.PDF.tabelas[T.PDF.tabelas.length - 1];
  const h0 = Array.from(det.head[0]), h1 = Array.from(det.head[1], cel);
  assert.deepEqual(h1, ['Nº', 'FORNECEDOR', 'ITEM/DESCRIÇÃO', 'CATEGORIA', 'Nº PEDIDO / PROCESSO / NF', 'DATA PAGAMENTO PREVISTA', 'RESPONSÁVEL', 'VALOR ORIGINAL (R$)', 'VALOR APÓS NEGOCIAÇÃO REIDI (R$)', h1[9], h1[10], h1[11], h1[12]], 'cabeçalho sem o % aplicado');
  assert.ok(!h1.some(x => /APLICADO|AL[ÍI]Q/.test(x)), 'nenhuma coluna de alíquota de referência');
  assert.equal(h1.length, 13); assert.equal(h0[0].colSpan, 9, 'a faixa vazia à esquerda cobre as 9 colunas antes das economias'); assert.equal(h0.reduce((t, c) => t + (c.colSpan || 1), 0), 13);
  det.body.forEach(l => assert.equal(l.length, 13, 'toda linha tem 13 células'));
  const tudo = [].concat(...det.body).map(cel).join('|'); assert.ok(!/\(\d+(,\d+)?%\)/.test(tudo), 'a alíquota entre parênteses saiu do corpo');
  assert.deepEqual(Array.from(det.body[0], cel).slice(6, 7), [det.body[0][6] && cel(det.body[0][6])], 'a coluna 6 agora é o RESPONSÁVEL');
  const cs = det.columnStyles, fixas = Object.keys(cs).map(k => cs[k].cellWidth).reduce((a, b) => a + b, 0);
  assert.ok(!(13 in cs), 'nenhum estilo de coluna sobrando'); assert.ok(Object.keys(cs).every(k => k < 13));
  assert.ok(fixas < 762 && 762 - fixas >= 120, 'a coluna ITEM/DESCRIÇÃO (automática) ficou com o resto da largura útil: ' + (762 - fixas));
});
