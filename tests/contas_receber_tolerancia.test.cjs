/* Pedido DJ (V95) · Contas a Receber: recebido a mais OU a menos em até R$ 1,00 conta como RECEBIDO (sem “recebido a maior”, sem “parcial”) e a coluna A RECEBER mostra “-” em vez de R$ 0,00 quando está quitado.
   Cobre o cálculo (js/core/receber_dados.js: RCB.sit / RCB.linhas, em centavos, limites de R$ 1,00 inclusive, faturamento pequeno) e a tela (js/modulos/contas_receber.js: tabela, rodapé, cartão A Receber, aviso da janela de recebimento).
   TODOS OS DADOS SÃO FICTÍCIOS (datas, DOC FISCAL e valores inventados). Nenhum dado real, senha ou chave: o módulo só usa a chave pública do Supabase (não é carregada aqui: o banco é simulado em memória). */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8'), arr = a => Array.from(a), dup = o => JSON.parse(JSON.stringify(o));
const sp = s => String(s).replace(/ /g, ' ').replace(/\s+/g, ' ').trim();   /* o formato de moeda do navegador usa espaço sem quebra */
const N = v => String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/* faturamentos fictícios, um para cada situação (sal = Valor Líquido = A receber; r = o que foi recebido) */
const FAT = [
  ['2026-07-31', 'NF000001', 1000000.00, 1000000.00, 'exato'],
  ['2026-08-31', 'NF000002', 2000000.00, 2000000.01, 'um centavo a mais'],
  ['2026-09-30', 'NF000003', 3000000.00, 2999999.50, 'cinquenta centavos a menos'],
  ['2026-10-31', 'NF000004', 4000000.00, 4000001.00, 'exatamente R$ 1,00 a mais'],
  ['2026-11-30', 'NF000005', 5000000.00, 5000001.01, 'R$ 1,01 a mais'],
  ['2026-12-31', 'NF000006', 6000000.00, 5999998.99, 'R$ 1,01 a menos'],
  ['2027-01-31', 'NF000007', 700000.00, 0, 'nada recebido'],
  ['2027-02-28', 'NF000008', 0, 0, 'sem valor'],
  ['2027-03-31', 'NF000009', 3000000.00, 2999999.00, 'exatamente R$ 1,00 a menos']];
const base = FAT.map(([d, titulo, sal, , o], i) => ({ d, titulo, tf: sal + 1000, ret: 0, liq: sal, adi: 0, sal, rc: 0, iss: 0, inss: 0, dp: d.slice(0, 8) + '28', o }));
const recs = FAT.filter(x => x[3] > 0).map(([d, , , v], i) => ({ id: 'r' + i, d, d0: d, dr: d.slice(0, 8) + '28', v, obs: '', cn: 'Teste', ce: '2026-12-01T10:00:00Z', ant: [], path: '', nome: '' }));

function mundo(opt = {}) {
  const els = {}, el = id => els[id] || (els[id] = { id, innerHTML: '', value: '', textContent: '', className: '', style: {}, dataset: {}, tagName: 'DIV', classList: { contains: () => false, add() { }, remove() { } }, contains: () => false, addEventListener() { }, focus() { }, querySelector: () => null, querySelectorAll: () => [] });
  const VIEW = el('VIEW'), ctx = { document: { querySelector: s => /data-view="receber"/.test(s) ? VIEW : null, getElementById: id => id == 'VIEW' ? null : el(id), activeElement: null, createElement: () => el('x' + Math.random()), body: el('body') }, console, setTimeout: fn => { if (typeof fn == 'function') fn() }, setInterval() { }, N, Date, Math, JSON };
  ctx.window = ctx; ctx.PERM = { tem: k => k == 'receber.lancar' || k == 'receber.ver' }; ctx.PER = { fix: (f, ms) => f || { de: ms[0], ate: ms[ms.length - 1] }, bar: () => '', set: (p, k, v) => ({ ...p, [k]: v }), igual: () => true, lb: x => x };
  ctx.saveAs = async () => { }; ctx.mo = () => { }; ctx.closeMd = () => { }; ctx.dlg = () => { }; ctx.sb_ = null; ctx.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
  vm.createContext(ctx); vm.runInContext(ler('js/core/receber_dados.js'), ctx, { filename: 'receber_dados.js' });
  ctx.__F = opt.F || base; ctx.__R = opt.R || recs; vm.runInContext("RCB.F = { L: __F, ok: true, erro: '', em: '', novo: true }; RCB.R = __R; RCB.ok = true;", ctx);
  vm.runInContext(ler('js/modulos/contas_receber.js'), ctx, { filename: 'contas_receber.js' });
  return { ctx, els, rcb: vm.runInContext('RCB', ctx), rec: ctx.receber, html: () => els['rc-t'].innerHTML, kpis: () => els['rc-k'].innerHTML, linhas: () => vm.runInContext("RCB.linhas('saldo')", ctx) };
}
const celulas = h => arr(h.matchAll(/<tr class="border-t border-slate-200 dark:border-slate-800 align-top" data-d="([^"]+)">([\s\S]*?)<\/tr>/g)).map(m => {
  const ab = /<td class="([^"]*)" data-c="ab"([^>]*)>([^<]*)<\/td>/.exec(m[2]) || [], st = /data-st="(\w+)"/.exec(m[2]) || [], sit = />\s*(?:<svg[\s\S]*?<\/svg>)?([^<]+)<\/span>/.exec(m[2].slice(m[2].indexOf('data-st')));
  return { d: m[1], cls: ab[1] || '', title: (/title="([^"]*)"/.exec(ab[2] || '') || [, ''])[1], ab: sp(ab[3] || ''), st: st[1], rotulo: sp((sit || [, ''])[1]), recebe: /＋ Receber/.test(m[2]) }
});
const cartao = (h, k) => sp(((h.match(new RegExp('<div class="card[^"]*" data-kpi="' + k + '"[\\s\\S]*?</div></div></div>')) || [''])[0]).replace(/<[^>]+>/g, ' '));
const porD = h => Object.fromEntries(celulas(h).map(x => [x.d, x]));

test('DJ (1) · RCB.sit em centavos: R$ 1,00 a mais OU a menos (inclusive) é Recebido; R$ 1,01 deixa de ser; nada recebido segue “em aberto”; faturamento de até R$ 1,00 só quita no valor exato', () => {
  const { rcb } = mundo(), s = (dev, rec) => rcb.sit(dev, rec), D = 100000000;
  assert.equal(rcb.TOL, 100, 'a tolerância é de R$ 1,00 (100 centavos)');
  assert.deepEqual([s(D, D), s(D, D + 1), s(D, D - 1), s(D, D + 50), s(D, D - 50), s(D, D + 100), s(D, D - 100)], Array(7).fill('quitado'), 'dentro da tolerância, dos dois lados, com R$ 1,00 exato incluído');
  assert.equal(s(D, D + 101), 'maior', 'R$ 1,01 a mais'); assert.equal(s(D, D - 101), 'parcial', 'R$ 1,01 a menos'); assert.equal(s(D, D + 500000), 'maior'); assert.equal(s(D, D / 2), 'parcial');
  assert.equal(s(D, 0), 'aberto'); assert.equal(s(0, 0), 'zero'); assert.equal(s(-500, 0), 'zero', 'valor negativo sem recebimento'); assert.equal(s(100, 0), 'aberto', 'a tolerância não transforma “nada recebido” em Recebido');
  assert.equal(s(80, 80), 'quitado'); assert.equal(s(80, 100), 'maior', 'faturamento de R$ 0,80: o valor exato é o que quita'); assert.equal(s(80, 50), 'parcial'); assert.equal(s(100, 99), 'parcial', 'faturamento de exatamente R$ 1,00 também'); assert.equal(s(100, 100), 'quitado'); assert.equal(s(101, 1), 'quitado', 'primeiro faturamento acima de R$ 1,00 já entra na regra (a diferença é de R$ 1,00)');
  assert.equal(s(0, 100), 'maior', 'faturamento zero com recebimento: a tolerância só vale para faturamento acima de R$ 1,00');
});
test('DJ (2) · RCB.linhas: situação, “tol” e valores exatos — a tolerância muda só a situação (recebido e a receber seguem com os centavos reais)', () => {
  const L = dup(mundo().linhas()), p = Object.fromEntries(L.map(r => [r.d, r]));
  assert.deepEqual(L.map(r => r.st), ['quitado', 'quitado', 'quitado', 'quitado', 'maior', 'parcial', 'aberto', 'zero', 'quitado']);
  assert.deepEqual(L.map(r => r.tol), [false, true, true, true, false, false, false, false, true], 'tol = quitado COM diferença');
  assert.equal(p['2026-08-31'].ab, -0.01); assert.equal(p['2026-08-31'].rec, 2000000.01); assert.equal(p['2026-09-30'].ab, 0.5); assert.equal(p['2026-10-31'].ab, -1); assert.equal(p['2026-11-30'].ab, -1.01); assert.equal(p['2026-12-31'].ab, 1.01); assert.equal(p['2027-03-31'].ab, 1);
  assert.equal(p['2026-07-31'].ab, 0); assert.equal(p['2027-01-31'].ab, 700000); assert.equal(p['2026-07-31'].pct, 1); assert.ok(Math.abs(p['2026-12-31'].pct - 0.99999983) < 1e-7, 'o % recebido segue real');
});
test('DJ (3) · tabela: A RECEBER mostra “-” (e não R$ 0,00) nas linhas quitadas, inclusive nas com diferença tolerada, e o valor real só nas que têm saldo ou passaram da tolerância', () => {
  const T = mundo(); T.rec._r(); const c = porD(T.html());
  assert.deepEqual(['2026-07-31', '2026-08-31', '2026-09-30', '2026-10-31', '2027-03-31'].map(d => c[d].ab), ['-', '-', '-', '-', '-']); assert.equal(c['2027-02-28'].ab, '-', 'sem valor a receber: também “-”');
  assert.equal(c['2026-11-30'].ab, '-R$ 1,01'); assert.equal(c['2026-12-31'].ab, 'R$ 1,01'); assert.equal(c['2027-01-31'].ab, 'R$ 700.000,00');
  const col = arr(T.html().matchAll(/data-c="ab"[^>]*>([^<]*)</g)).map(m => sp(m[1])); assert.ok(!col.includes('R$ 0,00') && !col.includes('-R$ 0,01') && !col.includes('-R$ 1,00'), 'nenhum zero nem diferença tolerada aparece na coluna: ' + col.join(' | '));
});
test('DJ (4) · situação na tela: Recebido (sem sinal) até R$ 1,00 dos dois lados; só passa de R$ 1,00 a mais vira “Recebido a maior” (laranja); R$ 1,01 a menos é Parcial', () => {
  const T = mundo(); T.rec._r(); const c = porD(T.html());
  ['2026-07-31', '2026-08-31', '2026-09-30', '2026-10-31', '2027-03-31'].forEach(d => { assert.equal(c[d].st, 'quitado', d); assert.equal(c[d].rotulo, 'Recebido', d); assert.ok(!/amber/.test(c[d].cls), d + ': sem laranja'); assert.ok(!c[d].recebe, d + ': sem botão “Receber”') });
  assert.equal(c['2026-11-30'].st, 'maior'); assert.equal(c['2026-11-30'].rotulo, 'Recebido a maior'); assert.match(c['2026-11-30'].cls, /amber/); assert.ok(!c['2026-11-30'].recebe);
  assert.equal(c['2026-12-31'].st, 'parcial'); assert.match(c['2026-12-31'].rotulo, /^Parcial/); assert.ok(c['2026-12-31'].recebe, 'saldo de verdade: continua podendo receber'); assert.equal(c['2027-01-31'].st, 'aberto'); assert.ok(c['2027-01-31'].recebe); assert.equal(c['2027-02-28'].rotulo, 'Sem valor a receber');
  assert.equal((T.html().match(/Recebido a maior/g) || []).length, 1, 'só uma linha é “a maior”');
});
test('DJ (5) · dica da célula: a diferença tolerada fica só ao passar o mouse (a mais ou a menos), e quem está exato ou fora da tolerância não ganha dica', () => {
  const T = mundo(); T.rec._r(); const c = porD(T.html());
  assert.equal(c['2026-07-31'].title, ''); assert.equal(c['2026-11-30'].title, ''); assert.equal(c['2026-12-31'].title, '');
  assert.equal(sp(c['2026-08-31'].title), 'Recebido R$ 0,01 a maior, dentro da tolerância de R$ 1,00: a Data_Base é considerada Recebida'); assert.equal(sp(c['2026-09-30'].title), 'Faltam R$ 0,50, dentro da tolerância de R$ 1,00: a Data_Base é considerada Recebida');
  assert.match(sp(c['2026-10-31'].title), /^Recebido R\$ 1,00 a maior/); assert.match(sp(c['2027-03-31'].title), /^Faltam R\$ 1,00/);
});
test('DJ (6) · contadores e filtro: tolerância conta como recebido; o filtro Situação “Recebido” traz as linhas toleradas e “Recebido a maior” só a que passou de R$ 1,00', () => {
  const T = mundo(); T.rec._r(); const cap = (/data-janela>([^<]*)</.exec(T.html()) || [])[1]; assert.equal(cap, '9 faturamentos · 6 recebidos · 2 em aberto ou parcial', 'recebidos = Recebido + a maior (5 + 1); em aberto = parcial + aberto');
  T.rec.fl('st', 'quitado'); assert.deepEqual(celulas(T.html()).map(x => x.d), ['2026-07-31', '2026-08-31', '2026-09-30', '2026-10-31', '2027-03-31']); T.rec.fl('st', 'maior'); assert.deepEqual(celulas(T.html()).map(x => x.d), ['2026-11-30']); T.rec.fl('st', 'parcial'); assert.deepEqual(celulas(T.html()).map(x => x.d), ['2026-12-31']);
  const f = ler('js/modulos/contas_receber.js'); assert.match(f, /\['aberto', 'parcial', 'quitado', 'maior'\]\.map/, 'as 4 opções do filtro continuam');
});
test('DJ (7) · rodapé “Total” e cartão “A Receber”: viram “-” quando todas as linhas mostradas são “-”; com saldo ou excesso de verdade mostram o valor real (centavos incluídos)', () => {
  const T = mundo(); T.rec._r(); T.rec.fl('st', 'quitado'); let h = T.html(); assert.equal(sp((/data-t="ab">([^<]*)</.exec(h) || [])[1]), '-', 'só linhas quitadas (a soma real é de R$ -0,01 + 0,50 − 1,00 + 1,00 = R$ 0,49)'); assert.match(cartao(T.kpis(), 'ab'), /A Receber\s*-\s*0 Data_Base com saldo/); assert.ok(!/recebido a maior/.test(T.kpis()));
  T.rec.fl('st', 'maior'); h = T.html(); assert.equal(celulas(h).length, 1); assert.match(cartao(T.kpis(), 'ab'), /A Receber\s*-R\$ 1,01\s*recebido a maior/, 'uma linha “a maior” de verdade: o cartão mostra o valor e o aviso');
  T.rec.fl('st', ''); h = T.html(); const tot = FAT.reduce((t, x) => t + Math.round(x[2] * 100) - Math.round(x[3] * 100), 0) / 100; assert.equal(tot, 700000.49, 'soma real do que falta (centavos: −0,01 +0,50 −1,00 −1,01 +1,01 +700.000,00 +1,00)'); const real = sp((/data-t="ab">([^<]*)</.exec(h) || [])[1]); assert.equal(real, 'R$ ' + tot.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), 'com linhas em aberto: o total é o valor real'); assert.match(cartao(T.kpis(), 'ab'), new RegExp('A Receber\\s*R\\$ ' + tot.toLocaleString('pt-BR', { minimumFractionDigits: 2 }).replace(/\./g, '\\.')));
  const U = mundo(); U.rec._r(); U.rec.fl('st', 'quitado'); assert.ok(!/data-t="ab">R\$/.test(U.html()), 'sem “R$ 0,49” no rodapé');
});
test('DJ (8) · cartão “A Receber” com tudo recebido e sem filtro de nada na base (lista vazia ou só quitados): “-” no lugar de R$ 0,00', () => {
  const T = mundo({ F: base.slice(0, 1), R: recs.slice(0, 1) }); T.rec._r(); assert.match(cartao(T.kpis(), 'ab'), /A Receber\s*-\s*0 Data_Base com saldo/); assert.ok(!/R\$ 0,00/.test(cartao(T.kpis(), 'ab')));
  const V = mundo({ F: base.slice(0, 1), R: [] }); V.rec._r(); assert.match(cartao(V.kpis(), 'ab'), /A Receber\s*R\$ 1\.000\.000,00\s*1 Data_Base com saldo/, 'em aberto: o valor');
  const Z = mundo({ F: [], R: [] }); Z.rec._r(); assert.match(cartao(Z.kpis(), 'ab'), /A Receber\s*-/);
  const E = mundo({ F: [base[1]], R: [recs.find(r => r.d == '2026-08-31')] }); E.rec._r(); assert.match(cartao(E.kpis(), 'ab'), /A Receber\s*-\s*0 Data_Base com saldo/); assert.ok(!/recebido a maior/.test(E.kpis()), 'tudo quitado (mesmo com R$ 0,01 a mais): o cartão não avisa “a maior”');
  const S = mundo({ F: [base[7], base[2]], R: [recs.find(r => r.d == '2026-09-30')] }); S.rec._r(); assert.equal(celulas(S.html()).length, 2); assert.equal(sp((/data-t="ab">([^<]*)</.exec(S.html()) || [])[1]), '-', 'linha sem valor + linha quitada com R$ 0,50 a menos: tudo “-”, então o total também'); assert.match(cartao(S.kpis(), 'ab'), /A Receber\s*-\s*0 Data_Base com saldo/);
  const mk = (d, sal) => ({ ...base[0], d, titulo: 'NF' + d.slice(5, 7), tf: sal + 1000, liq: sal, sal }), rc = (d, v) => ({ ...recs[0], id: 'x' + d, d, d0: d, dr: d.slice(0, 8) + '28', v });
  const Y = mundo({ F: [mk('2026-07-31', 100), mk('2026-08-31', 200)], R: [rc('2026-07-31', 95), rc('2026-08-31', 205)] }); Y.rec._r(); assert.deepEqual(celulas(Y.html()).map(x => x.ab), ['R$ 5,00', '-R$ 5,00']); assert.equal(sp((/data-t="ab">([^<]*)</.exec(Y.html()) || [])[1]), '-', 'saldo de R$ 5,00 e excesso de R$ 5,00 se anulam: o total é zero, e zero é “-”'); assert.match(cartao(Y.kpis(), 'ab'), /A Receber\s*-\s*1 Data_Base com saldo/);
});
test('DJ (9) · janela “Registrar recebimento”: o aviso só diz “recebido a maior” se passar de R$ 1,00; dentro da tolerância avisa que a Data_Base fica Recebida', () => {
  const T = mundo(), e = id => T.ctx.document.getElementById(id), campo = (d, v) => { e('rr-d').value = d; e('rr-v').value = v; e('rr-dr').value = '2026-12-10'; T.rec.inf(false); return { t: sp(e('rr-i').textContent), c: e('rr-i').className } };
  let r = campo('2027-01-31', '699.999,50'); assert.match(r.t, /a diferença de R\$ 0,50 a menos está dentro da tolerância de R\$ 1,00: a Data_Base fica Recebida\./); assert.ok(!/⚠|recebido a maior/.test(r.t)); assert.ok(!/amber/.test(r.c));
  r = campo('2027-01-31', '700.000,50'); assert.match(r.t, /a diferença de R\$ 0,50 a maior está dentro da tolerância/); assert.ok(!/⚠/.test(r.t) && !/amber/.test(r.c));
  r = campo('2027-01-31', '700.001,00'); assert.match(r.t, /a diferença de R\$ 1,00 a maior está dentro da tolerância/, 'R$ 1,00 exato ainda é tolerado');
  r = campo('2027-01-31', '700.001,01'); assert.match(r.t, /⚠ com este valor o recebido passa do Total Faturado Líquido em R\$ 1,01 \(fica “recebido a maior”\)\./); assert.match(r.c, /amber/);
  r = campo('2027-01-31', '700.000,00'); assert.match(r.t, /depois deste recebimento: R\$ 0,00 a receber\./, 'valor exato: mensagem de sempre'); assert.ok(!/tolerância/.test(r.t));
  r = campo('2027-01-31', '600.000,00'); assert.match(r.t, /depois deste recebimento: R\$ 100\.000,00 a receber\./); assert.ok(!/tolerância/.test(r.t));
  r = campo('2027-01-31', '699.998,99'); assert.match(r.t, /depois deste recebimento: R\$ 1,01 a receber\./, 'R$ 1,01 a menos: continua com saldo');
  r = campo('2026-08-31', '0,01'); assert.match(r.t, /já recebido R\$ 2\.000\.000,01/); assert.match(r.t, /a diferença de R\$ 0,02 a maior está dentro da tolerância/, 'já passava R$ 0,01; com mais R$ 0,01 a diferença é de R$ 0,02: tolerada');
});
test('DJ (10) · só leitura e sem SQL: o cálculo não grava nada, a tolerância fica num lugar só (RCB.TOL) e o Fundo de Reserva continua lendo “quitado”/“maior” como Recebida', () => {
  const T = mundo(); T.rec._r(); T.rec.fl('st', 'quitado'); T.rec.lm(); const nucleo = ler('js/core/receber_dados.js'), tela = ler('js/modulos/contas_receber.js'), fr = ler('js/modulos/fundo_reserva.js');
  assert.equal((nucleo.match(/TOL: 100/g) || []).length, 1); assert.ok(!/\b100\b.*tolerância|tolerância.*\b100\b/.test(tela.replace(/\* 100|\/ 100|, 100|\(100\)|100\)/g, '')), 'a tela não repete o número da tolerância'); assert.ok(!/\.(from|rpc|insert|update|upsert)\(/.test(tela.slice(tela.indexOf('const abTxt'), tela.indexOf('const abTxt') + 600)));
  assert.match(fr, /r\.st=='quitado'\|\|r\.st=='maior'/); assert.equal(arr(fs.readdirSync(path.join(root, 'supabase'))).filter(f => /receber|tolerancia/.test(f)).sort().join(), 'contas-receber-comprovante.sql,contas-receber-medicao.sql,contas-receber.sql', 'nenhum SQL novo');
});
test('DJ (11) · versão e documentação: a V95 trouxe a tolerância (marcador v96 desde o pedido DK), scripts do Contas a Receber com token novo, README e ALTERACOES_PEDIDO_DJ_V95.txt', () => {
  const h = ler('index.html'), rd = ler('README.md'), al = ler('ALTERACOES_PEDIDO_DJ_V95.txt');
  assert.match(h, /name="csd-build" content="[^"]*v96/); const tk = f => (h.match(new RegExp(f.replace(/[./]/g, '\\$&') + '\\?v=([\\w-]+)')) || [])[1];
  assert.equal(tk('js/core/receber_dados.js'), '20261216-dp'); assert.equal(tk('js/modulos/contas_receber.js'), '20261216-dp'); assert.equal(tk('js/modulos/fluxo_caixa.js'), '20261216-dp', 'o grupo segue o mesmo token');
  assert.match(rd, /pedido DJ · V95/); assert.ok(rd.indexOf('pedido DJ · V95') < rd.indexOf('pedido DI · V94'), 'o mais novo primeiro'); assert.match(rd, /R\$ 1,00/); assert.match(rd, /A RECEBER/);
  assert.match(al, /V95/); assert.match(al, /COMO EU ENTENDI/); assert.match(al, /R\$ 1,00/); assert.match(al, /“-”/); assert.match(al, /Excel/); assert.match(al, /Fundo de Reserva/); assert.match(al, /Nenhum SQL novo/);
});
