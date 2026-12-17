/* Pedido DK (V96) · REIDI › aba "Valor a transferir para a Belov Obras": a tela passa a mostrar a VARIAÇÃO = o que há em banco − o que há a pagar (sem o que já foi pago).
   Variação negativa = falta compor (o valor a transferir é essa falta arredondada para cima em múltiplos de R$ 5.000); positiva = sobra. Cada quinzena mostra a pagar, quanto o banco cobre e quanto falta; quinzena toda paga não aparece.
   O cálculo (calc().R.T, g.r.tf, Termo e Excel) NÃO muda: só a leitura da aba. TODOS OS DADOS SÃO FICTÍCIOS (fornecedores, datas e valores inventados); nenhum dado real, senha ou chave. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8');
const sp = s => String(s).replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
const texto = h => sp(String(h).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+([,.:)])/g, '$1').replace(/\(\s+/g, '('));

/* compras fictícias de dezembro/2026 — a: R$ 100.000 com R$ 40.000 pagos (a pagar 60.000) · g: R$ 45.000 já quitada · b: R$ 240.000 inteira na 2ª quinzena → a pagar total R$ 300.000, já pago R$ 85.000 */
const COMPRAS = [
  { id: 'a', f: 'Fornecedor Alfa', i: 'Cabo de cobre', dt: '2026-12-03', vo: 110000, vn: 100000 },
  { id: 'g', f: 'Fornecedor Gama', i: 'Areia (quitada)', dt: '2026-12-10', vo: 50000, vn: 45000 },
  { id: 'b', f: 'Fornecedor Beta', i: 'Eletroduto', dt: '2026-12-20', vo: 250000, vn: 240000 }];
const PAGAMENTOS = [{ id: 'p1', compra_id: 'a', data_pagamento: '2026-12-02', valor: 40000, tipo: 'pagamento' }, { id: 'p2', compra_id: 'g', data_pagamento: '2026-12-05', valor: 45000, tipo: 'pagamento' }];

function load({ ref = '2026-12-01', hor = 31, saldo = 0, pagamentos = PAGAMENTOS, compras = COMPRAS, role = 'admin' } = {}) {
  const view = { innerHTML: '', classList: { contains: () => true, toggle() { } }, dataset: {} }, els = {}, GRAVOU = [];
  const ctx = {
    window: {}, document: { querySelector: () => view, documentElement: { classList: { contains: () => false } }, getElementById: id => els[id] || null, addEventListener() { } }, localStorage: { getItem: () => null, setItem() { } },
    PERM: { tem: () => true }, ROLE: role, f: n => (+n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), p: n => String(n * 100) + '%', br: s => s, N: s => String(s || '').toLowerCase(),
    Chart: function () { this.destroy = () => { } }, BASE: { fdh: s => s, ler: async () => null, gravar: async () => { GRAVOU.push('gravar'); return {} } }, uLog() { }, mo() { }, closeMd() { }, setTimeout() { }, LOGO: 'logo', LR: 2, saveAs: async () => { }
  };
  vm.createContext(ctx); vm.runInContext(ler('js/core/cartoes.js'), ctx); vm.runInContext(ler('js/core/reidi_dados.js') + '\nwindow.RDB=RDB;', ctx);
  vm.runInContext(ler('js/core/reidi_xlsx.js'), ctx); vm.runInContext(ler('js/modulos/reidi.js'), ctx);
  const rdb = ctx.window.RDB; rdb.PGok = true; rdb.ok = true; rdb.C = { ref, hor, doc: '', saldo };
  rdb.L = rdb.anexar(compras.map(x => ({ ...x })), pagamentos.map(x => ({ ...x }))); ctx.window.reidi.montar();
  const r = ctx.window.reidi; r.per('de', '2026-12-01'); r.per('ate', '2026-12-31'); r.t('transf');
  return { r, view, ctx, GRAVOU, html: () => view.innerHTML };
}
const entre = (h, a, b) => { const i0 = h.indexOf(a), j0 = h.indexOf(b, i0 + 1); assert.ok(i0 >= 0 && j0 > i0, 'blocos ' + a + ' … ' + b); const i = h.lastIndexOf('<', i0), j = b.startsWith('id=') ? h.lastIndexOf('<', j0) : j0; return h.slice(i, j) }; /* quando o limite é um id, corta no começo da tag dele */
const tr = h => texto(entre(h, 'id="reidi-tr"', 'Saldo em C/C')), vr = h => entre(h, 'id="reidi-var"', 'id="reidi-trl"'), vtxt = h => texto(vr(h)), vval = h => sp((/data-v>([^<]*)</.exec(vr(h)) || [])[1]);
const linhas = h => h.slice(h.indexOf('id="reidi-trl"')).split('<div class="py-2 ').slice(1).map(seg => ({ pg: (/data-q="([^"]*)"/.exec(seg) || [])[1], v: (/data-var="(\w+)"/.exec(seg) || [])[1], t: texto(seg.slice(seg.indexOf('>') + 1)) }));
const sit = h => (/id="reidi-var" data-var="(\w+)"/.exec(h) || [])[1];

test('DK (1) · falta compor: banco R$ 100.000 − a pagar R$ 300.000 = −R$ 200.000; o cartão da variação fica vermelho e o valor a transferir é essa falta', () => {
  const T = load({ saldo: 100000 }), h = T.html();
  assert.equal(sit(h), 'falta'); assert.equal(vval(h), '-R$ 200.000,00'); assert.match(vtxt(h), /^Variação: banco − a pagar -R\$ 200\.000,00 Em banco R\$ 100\.000,00 − a pagar R\$ 300\.000,00 = -R\$ 200\.000,00 · falta compor R\$ 200\.000,00$/);
  assert.match(entre(h, 'id="reidi-var"', 'data-v>'), /border-rose-500\/40[\s\S]*bg-rose-500\/15/, 'cartão e selo vermelhos'); assert.match(entre(h, 'id="reidi-var"', 'data-v>'), /<path d="m16 16 3-8/, 'ícone da balança'); assert.match(h, /text-3xl font-extrabold mt-3 tabular-nums text-rose-600/);
  assert.equal(tr(h), 'Valor a transferir para a Belov Obras R$ 200.000,00 Falta compor R$ 200.000,00 → arredondado para cima em múltiplos de R$ 5.000,00');
  assert.match(h, /data-tr-txt/); assert.ok(h.indexOf('id="reidi-tr"') < h.indexOf('id="reidi-sd"') && h.indexOf('id="reidi-sd"') < h.indexOf('id="reidi-var"') && h.indexOf('id="reidi-var"') < h.indexOf('id="reidi-trl"'), 'ordem: transferir → saldo → variação → quinzenas');
});

test('DK (2) · arredondamento: a falta é R$ 199.999,50 e o valor a transferir sobe para o múltiplo de R$ 5.000 (com o “+R$ 0,50” de folga), enquanto a variação mostra os centavos reais', () => {
  const T = load({ saldo: 100000.5 }), h = T.html();
  assert.equal(vval(h), '-R$ 199.999,50'); assert.match(vtxt(h), /falta compor R\$ 199\.999,50$/);
  assert.equal(tr(h), 'Valor a transferir para a Belov Obras R$ 200.000,00 Falta compor R$ 199.999,50 → arredondado para cima em múltiplos de R$ 5.000,00 (+R$ 0,50)');
  assert.equal(T.r.calc().R.T, 200000); assert.equal(T.r.calc().R.folga, 0.5);
  const U = load({ saldo: 99999.99 }), g = U.html(); assert.equal(vval(g), '-R$ 200.000,01'); assert.match(tr(g), /^Valor a transferir para a Belov Obras R\$ 205\.000,00 Falta compor R\$ 200\.000,01 → .*\(\+R\$ 4\.999,99\)$/, 'um centavo a mais de falta: sobe para o próximo múltiplo');
});

test('DK (3) · sobra: banco R$ 350.000 − a pagar R$ 300.000 = +R$ 50.000 (verde); nada a transferir', () => {
  const T = load({ saldo: 350000 }), h = T.html();
  assert.equal(sit(h), 'sobra'); assert.equal(vval(h), '+R$ 50.000,00'); assert.match(vtxt(h), /Em banco R\$ 350\.000,00 − a pagar R\$ 300\.000,00 = R\$ 50\.000,00 · o banco cobre tudo e ainda sobra$/);
  assert.match(entre(h, 'id="reidi-var"', 'data-v>'), /border-emerald-500\/40[\s\S]*bg-emerald-500\/15/, 'cartão e selo verdes'); assert.match(h, /tabular-nums text-emerald-600/);
  assert.equal(tr(h), 'Valor a transferir para a Belov Obras R$ 0,00 Nada a transferir: o banco cobre tudo o que há a pagar.'); assert.ok(!/falta/i.test(vtxt(h)) && !/Falta compor/.test(tr(h)));
});

test('DK (4) · banco igual ao a pagar: variação R$ 0,00 sem sinal, cartão neutro e nada a transferir', () => {
  const T = load({ saldo: 300000 }), h = T.html();
  assert.equal(sit(h), 'zero'); assert.equal(vval(h), 'R$ 0,00'); assert.match(vtxt(h), /· o banco cobre exatamente o que há a pagar$/); assert.match(entre(h, 'id="reidi-var"', 'data-v>'), /border-slate-400\/40[\s\S]*bg-sky-500\/15/, 'cartão cinza e selo azul'); assert.ok(!/text-rose-600|text-emerald-600/.test(entre(h, 'data-v>', 'data-var-txt')), 'valor zero sem cor de alerta');
  assert.match(tr(h), /R\$ 0,00 Nada a transferir/); assert.equal(T.r.calc().R.T, 0);
});

test('DK (5) · sem nada em banco: a variação é −o a pagar e cada quinzena mostra quanto falta', () => {
  const T = load({ saldo: 0 }), h = T.html(); assert.equal(vval(h), '-R$ 300.000,00'); assert.match(vtxt(h), /Em banco R\$ 0,00 − a pagar R\$ 300\.000,00 = -R\$ 300\.000,00 · falta compor R\$ 300\.000,00$/); assert.equal(tr(h), 'Valor a transferir para a Belov Obras R$ 300.000,00 Falta compor R$ 300.000,00 → arredondado para cima em múltiplos de R$ 5.000,00');
  const L = linhas(h); assert.deepEqual(L.map(x => x.v), ['falta', 'falta']);
  assert.equal(L[0].t, '1ª quinzena · 01/12 – 15/12 R$ 60.000,00 A pagar R$ 60.000,00 · banco cobre R$ 0,00 · falta R$ 60.000,00'); assert.equal(L[1].t, '2ª quinzena · 16/12 – 31/12 R$ 240.000,00 A pagar R$ 240.000,00 · banco cobre R$ 0,00 · falta R$ 240.000,00');
});

test('DK (6) · o que já foi pago não aparece: nem “já pago”/“já quitado”, nem “Compras R$ …”, nem os R$ 85.000 pagos; a variação só depende do banco e do que falta pagar', () => {
  const T = load({ saldo: 100000 }), h = T.html(), t = texto(h.slice(h.indexOf('data-transf')));
  assert.ok(!/já pago|já quitado|Compras R\$|85\.000|45\.000/.test(t), 'a aba não fala do que já foi pago: ' + t);
  assert.equal(T.r.calc().R.pago, 85000, 'o valor pago existe nos dados (só não é mostrado aqui)');
  const mais = load({ saldo: 100000, pagamentos: [...PAGAMENTOS, { id: 'p3', compra_id: 'b', data_pagamento: '2026-12-08', valor: 10000, tipo: 'pagamento' }] });
  assert.equal(vval(mais.html()), '-R$ 190.000,00', 'mais R$ 10.000 pagos → a pagar R$ 290.000 → variação −R$ 190.000'); assert.match(vtxt(mais.html()), /a pagar R\$ 290\.000,00 = -R\$ 190\.000,00/); assert.equal(mais.r.calc().R.T, 190000);
  const sem = load({ saldo: 100000, pagamentos: [] }); assert.equal(vval(sem.html()), '-R$ 285.000,00', 'sem pagamento nenhum: a pagar R$ 385.000'); assert.ok(!/já pago|já quitado/.test(texto(sem.html())));
});

test('DK (7) · por quinzena: a pagar, quanto o banco cobre e quanto falta; o saldo cobre a 1ª quinzena primeiro e a transferência de cada uma segue sendo múltiplo de R$ 5.000', () => {
  const T = load({ saldo: 100000 }), L = linhas(T.html()); assert.equal(L.length, 2); assert.deepEqual(L.map(x => x.pg), ['2026-12-15', '2026-12-31']); assert.deepEqual(L.map(x => x.v), ['cobre', 'falta']);
  assert.equal(L[0].t, '1ª quinzena · 01/12 – 15/12 R$ 0,00 A pagar R$ 60.000,00 · banco cobre R$ 60.000,00 · o banco cobre tudo'); assert.equal(L[1].t, '2ª quinzena · 16/12 – 31/12 R$ 200.000,00 A pagar R$ 240.000,00 · banco cobre R$ 40.000,00 · falta R$ 200.000,00');
  const C = T.r.calc(); assert.equal(C.G.reduce((t, g) => t + g.r.tf, 0), C.R.T, 'as transferências somam o valor a transferir'); C.G.forEach(g => assert.equal(g.r.tf % 5000, 0));
  const U = load({ saldo: 59000 }), M = linhas(U.html()); assert.equal(M[0].t, '1ª quinzena · 01/12 – 15/12 R$ 5.000,00 A pagar R$ 60.000,00 · banco cobre R$ 59.000,00 · falta R$ 1.000,00', 'falta R$ 1.000 → transfere R$ 5.000'); assert.equal(M[1].t, '2ª quinzena · 16/12 – 31/12 R$ 240.000,00 A pagar R$ 240.000,00 · banco cobre R$ 0,00 · falta R$ 240.000,00');
  assert.equal(U.r.calc().R.T, 245000); assert.equal(vval(U.html()), '-R$ 241.000,00');
});

test('DK (8) · só aparece o que tem a pagar: quinzena toda paga some; tudo pago mostra o aviso verde; horizonte sem compras mostra “Nenhuma compra no horizonte.”', () => {
  const so2 = load({ saldo: 0, compras: [COMPRAS[1], COMPRAS[2]], pagamentos: [PAGAMENTOS[1]] }), L = linhas(so2.html());
  assert.deepEqual(L.map(x => x.pg), ['2026-12-31'], 'a 1ª quinzena (só a compra quitada) não aparece'); assert.equal(so2.r.calc().G.length, 2, 'ela existe no cálculo; só não é mostrada'); assert.equal(vval(so2.html()), '-R$ 240.000,00');
  const tudo = load({ saldo: 20000, compras: [COMPRAS[1]], pagamentos: [PAGAMENTOS[1]] }), h = tudo.html(); assert.deepEqual(linhas(h), []); assert.match(entre(h, 'id="reidi-trl"', '</div></div>'), /data-liq="quitado">✔ Tudo pago neste período: não há nada a pagar nem a transferir\./);
  assert.equal(sit(h), 'sobra'); assert.equal(vval(h), '+R$ 20.000,00'); assert.match(tr(h), /R\$ 0,00 Nada a transferir/);
  const vazio = load({ saldo: 0 }); vazio.r.per('de', '2027-02-01'); vazio.r.per('ate', '2027-02-28'); const v = vazio.html(); assert.deepEqual(linhas(v), []); assert.match(entre(v, 'id="reidi-trl"', '</div></div>'), /Nenhuma compra no horizonte\./); assert.ok(!/data-liq/.test(v)); assert.equal(vval(v), 'R$ 0,00'); assert.equal(sit(v), 'zero');
});

test('DK (9) · o saldo digitado muda a variação e o valor a transferir; só o administrador vê a aba', () => {
  const T = load({ saldo: 0 }); assert.equal(vval(T.html()), '-R$ 300.000,00');
  T.r.saldo('250.000,00'); assert.equal(vval(T.html()), '-R$ 50.000,00'); assert.equal(sit(T.html()), 'falta'); assert.match(tr(T.html()), /^Valor a transferir para a Belov Obras R\$ 50\.000,00 Falta compor R\$ 50\.000,00/); assert.match(T.html(), /id="reidi-sd"[^>]*value="250\.000,00"/);
  T.r.saldo('300.000,00'); assert.equal(sit(T.html()), 'zero'); T.r.saldo('310.000,50'); assert.equal(vval(T.html()), '+R$ 10.000,50'); assert.equal(sit(T.html()), 'sobra');
  const L = load({ saldo: 100000, role: 'leitor' }); assert.ok(!/id="reidi-var"/.test(L.html()) && !/data-transf/.test(L.html()), 'quem não é administrador volta ao Resumo Executivo'); assert.match(L.html(), /id="reidi-kpis"/);
});

test('DK (10) · o cálculo não mudou: valor a transferir, folga e transferências por quinzena são os de sempre (mesmos números do Resumo, do Termo e do Excel); a tela só lê e não grava nada', () => {
  const T = load({ saldo: 100000 }), C = T.r.calc(), { R } = C;
  assert.equal(R.vn, 300000); assert.equal(R.liq, 200000); assert.equal(R.T, 200000); assert.equal(R.folga, 0); assert.deepEqual(Array.from(C.G.map(g => g.r.tf)), [0, 200000]); assert.deepEqual(Array.from(C.G.map(g => g.r.sc)), [60000, 40000]);
  assert.equal(C.T % 5000, 0, 'a projeção completa (Termo/Excel) segue em múltiplos de R$ 5.000');
  T.r.t('res'); const res = T.html(); assert.match(res, /id="reidi-kpis"/); assert.ok(!/id="reidi-var"/.test(res), 'a variação fica só na aba “Valor a transferir”'); T.r.t('transf');
  assert.deepEqual(T.GRAVOU, [], 'nada foi gravado na base');
  const src = ler('js/modulos/reidi.js'), fn = src.slice(src.indexOf('  function transf() {'), src.indexOf('  function tema() {')); assert.ok(!/\.(from|rpc|insert|update|upsert)\(|gravar|salva\(/.test(fn), 'a função da aba só lê'); assert.ok(!/já pago|já quitado|R\.tt|R\.pago/.test(fn), 'o código da aba não usa o já pago');
  assert.equal(fs.readdirSync(path.join(root, 'supabase')).filter(f => /transf|variacao/i.test(f)).length, 0, 'nenhum SQL novo');
});

test('DK (11) · versão e documentação: v96 na entrega (v97 desde o pedido DL), os 3 scripts do REIDI com sufixo novo, README e ALTERACOES_PEDIDO_DK_V96.txt', () => {
  const h = ler('index.html'), rd = ler('README.md'), al = ler('ALTERACOES_PEDIDO_DK_V96.txt');
  assert.match(h, /<meta name="csd-build" content="v97">/); for (const f of ['core/reidi_dados.js', 'modulos/reidi.js', 'modulos/reidi_lanc.js']) assert.ok(h.includes('js/' + f + '?v=20261216-dq"'), f); assert.equal((h.match(/\?v=20261216-dq"/g) || []).length, 3);
  assert.ok(!/20261215-dg/.test(h), 'nenhum script ficou com o sufixo antigo do REIDI');
  assert.match(rd, /pedido DK · V96/); assert.ok(rd.indexOf('pedido DK · V96') < rd.indexOf('pedido DJ · V95'), 'o mais novo primeiro'); assert.match(rd, /Variação: banco − a pagar/);
  assert.match(al, /V96/); assert.match(al, /COMO EU ENTENDI/); assert.match(al, /banco − a pagar/); assert.match(al, /Termo/); assert.match(al, /Excel/); assert.match(al, /Nenhum SQL novo/);
});
