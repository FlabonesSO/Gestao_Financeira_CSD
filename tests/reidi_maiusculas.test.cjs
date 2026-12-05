/* Pedido CF (V65) · Projeção de Compras REIDI: o que a pessoa lança em texto (Fornecedor, Item/descrição, Nº pedido/processo/NF e a Observação do pagamento) fica em MAIÚSCULAS,
   mesmo digitando em minúsculas: na hora da digitação (lanc.up), ao ler o formulário, na gravação (RDB.para/campos) e na importação do Excel. Dados 100% fictícios. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const unesc = s => String(s).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function load({ L = [] } = {}) {
  const els = {}, view = { innerHTML: '', classList: { contains: () => true, toggle() { } }, dataset: {} }, inc = [];
  const El = function (v) { this.value = v || ''; this.dataset = {}; this.innerHTML = ''; this.textContent = ''; this.disabled = false; this.className = ''; this.style = {}; this.classList = { add() { }, remove() { } }; this.focus = () => { }; this.select = () => { } };
  const ctx = {
    window: {}, document: { querySelector: () => view, documentElement: { classList: { contains: () => false } }, getElementById: id => els[id] || null, addEventListener() { }, activeElement: null }, localStorage: { getItem: () => null, setItem() { } },
    PERM: { tem: () => true }, ROLE: 'admin', PF: { id: 'u1', nome: 'Fulano', login: 'fulano' }, f: n => String(n), br: s => s,
    N: s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(), uLog() { }, closeMd() { }, setTimeout() { }, clearTimeout() { }, addEventListener() { }, removeEventListener() { },
    mo: h => {
      for (const k of Object.keys(els)) if (/^(lf|pg)-/.test(k)) delete els[k];
      (h.match(/<(input|select|div|p|button)[^>]*\sid="(lf|pg)-[a-z]+"[^>]*>/g) || []).forEach(t => { const id = t.match(/id="((?:lf|pg)-[a-z]+)"/)[1], v = t.match(/\svalue="([^"]*)"/); els[id] = new El(v ? unesc(v[1]) : ''); els[id].tag = t.match(/^<(\w+)/)[1]; els[id].html = t });
      (h.match(/<select id="lf-[a-z]+"[\s\S]*?<\/select>/g) || []).forEach(b => { const id = b.match(/id="(lf-[a-z]+)"/)[1], ops = [...b.matchAll(/<option value="([^"]*)"([^>]*)>([^<]*)<\/option>/g)].map(m => ({ v: unesc(m[1]), sel: /selected/.test(m[2]) })); els[id].value = (ops.find(o => o.sel) || ops[0] || { v: '' }).v });
      els.mdb = els.mdb || new El(); els.mdb.innerHTML = h; ctx.__html = h
    }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/core/reidi_dados.js'), 'utf8') + '\nwindow.RDB=RDB;', ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/core/reidi_importar.js'), 'utf8'), ctx);
  const rdb = ctx.window.RDB; rdb.PGok = true; rdb.ok = true; rdb.C = { ref: '2026-11-01', hor: 30 }; rdb.L = rdb.anexar(L, []); rdb.carregar = async () => { };
  rdb.cli = () => ({ from: () => ({ select: () => ({ order: async () => ({ data: [], error: null }) }) }) });
  rdb.incluir = async x => { inc.push({ ...x }); return x }; rdb.editar = async (id, x) => { inc.push({ id, ...x }); return x };
  vm.runInContext(fs.readFileSync(path.join(root, 'js/modulos/reidi_lanc.js'), 'utf8'), ctx);
  return { lanc: ctx.window.lanc, rdb, els, ctx, inc, get html() { return ctx.__html }, El };
}
const compra = (id, f, o = {}) => ({ id, f, i: 'cabo de cobre', cat: 'Previsão', ped: 'nf-' + id, dt: '2026-11-20', vo: 100000, vn: 95000, rp: 'Fulano', cp: 'u1', ba: '2026-11-01', st: 'A pagar', ...o });
/* "digitação": o evento do campo, com cursor */
const digita = (el, txt, pos) => { let v = txt; Object.defineProperty(el, 'value', { get: () => v, set: x => { v = x; el.selectionStart = el.selectionEnd = x.length }, configurable: true }); /* como no navegador: reescrever o valor leva o cursor para o fim */ el.selectionStart = el.selectionEnd = pos == null ? txt.length : pos; el.setSelectionRange = (a, b) => { el.selectionStart = a; el.selectionEnd = b }; return el };
const ev = (el, o = {}) => ({ target: el, isComposing: false, ...o });

test('CF · digitando em minúsculas o campo vira MAIÚSCULA na hora (com acento) e o cursor fica onde estava', () => {
  const T = load(), el = digita(new T.El(), 'alfa engenharia ltda', 4); T.lanc.up(ev(el));
  assert.equal(el.value, 'ALFA ENGENHARIA LTDA'); assert.equal(el.selectionStart, 4); assert.equal(el.selectionEnd, 4);
  const e2 = digita(new T.El(), 'serviços de elétrica e hidráulica – ção', 9); T.lanc.up(ev(e2)); assert.equal(e2.value, 'SERVIÇOS DE ELÉTRICA E HIDRÁULICA – ÇÃO'); assert.equal(e2.selectionStart, 9);
  const e3 = digita(new T.El(), 'nf-123/2026 a', 3); T.lanc.up(ev(e3)); assert.equal(e3.value, 'NF-123/2026 A'); assert.equal(e3.selectionStart, 3, 'digitando no meio do texto o cursor não pula para o fim');
});

test('CF · já em maiúscula: não mexe no campo (nem no cursor); durante a composição de acento (tecla morta) espera terminar; sem campo não quebra', () => {
  const T = load(), el = digita(new T.El(), 'ALFA 123', 2); let n = 0; Object.defineProperty(el, 'value', { get() { return this._v }, set(v) { n++; this._v = v } }); el._v = 'ALFA 123';
  T.lanc.up(ev(el)); assert.equal(n, 0, 'não reescreve o valor quando já está em maiúscula');
  const c = digita(new T.El(), 'a´', 2); T.lanc.up(ev(c, { isComposing: true })); assert.equal(c.value, 'a´', 'em composição não mexe (senão o acento se perde)');
  T.lanc.up(ev(c, { isComposing: undefined })); assert.equal(c.value, 'A´', 'terminada a composição (compositionend) vira maiúscula');
  T.lanc.up(null); T.lanc.up({}); T.lanc.up({ target: null })
});

test('CF · o formulário Incluir compra: Fornecedor, Item e Nº pedido têm o aviso visual (uppercase) e a conversão ao digitar; a lista de fornecedores já vem em maiúsculas e sem repetir', () => {
  const T = load({ L: [compra('1', 'Alfa Engenharia'), compra('2', 'ALFA ENGENHARIA'), compra('3', 'beta cabos')] }); T.lanc.f();
  for (const id of ['lf-f', 'lf-i', 'lf-p']) { const t = T.els[id].html; assert.match(t, /class="[^"]*\buppercase\b/, id + ' · visual'); assert.match(t, /oninput="lanc\.up\(event\)"/, id + ' · ao digitar'); assert.match(t, /oncompositionend="lanc\.up\(event\)"/, id + ' · fim da composição') }
  assert.deepEqual([...T.html.matchAll(/<datalist id="lf-fl">([\s\S]*?)<\/datalist>/g)][0][1].match(/value="([^"]*)"/g), ['value="ALFA ENGENHARIA"', 'value="BETA CABOS"'], 'sugestões em maiúsculas, sem repetir Alfa/ALFA');
  assert.ok(!/id="lf-(d|b|vo|vn)"[^>]*uppercase/.test(T.html), 'data e valores não são afetados');
});

test('CF · Salvar: o que foi digitado em minúsculas vai para a gravação em MAIÚSCULAS (fornecedor, item, pedido); categoria e responsável seguem como escolhidos', async () => {
  const T = load(); T.lanc.f();
  Object.assign(T.els['lf-f'], { value: '  beta equipamentos ltda ' }); T.els['lf-i'].value = 'eletroduto 3/4" galvanizado'; T.els['lf-p'].value = 'nf-4567/ab'; T.els['lf-d'].value = '2026-11-30'; T.els['lf-b'].value = '2026-11-12'; T.els['lf-vo'].value = '100.000,00'; T.els['lf-vn'].value = '95.000,00'; T.els['lf-r'].value = 'Fulano'; T.els['lf-ok'] = new T.El(); T.els['lf-e'] = new T.El();
  await T.lanc.sv();
  assert.equal(T.inc.length, 1, T.els['lf-e'].textContent); const x = T.inc[0];
  assert.equal(x.f, 'BETA EQUIPAMENTOS LTDA'); assert.equal(x.i, 'ELETRODUTO 3/4" GALVANIZADO'); assert.equal(x.ped, 'NF-4567/AB'); assert.equal(x.cat, 'Previsão', 'categoria (lista) não muda'); assert.equal(x.rp, 'Fulano', 'responsável não muda');
});

test('CF · RDB.para (incluir, editar, trocar o status, importar) grava fornecedor, item e pedido em MAIÚSCULAS; categoria e responsável ficam como vieram', () => {
  const { rdb } = load(), o = rdb.para({ f: ' gama sul areia ', i: 'areia média', cat: 'Doc Faturado', ped: 'nf-9', dt: '2026-11-20', rp: 'Ana Paula', vo: 110, vn: 100, ba: '2026-11-01', st: 'A pagar' });
  assert.equal(o.fornecedor, 'GAMA SUL AREIA'); assert.equal(o.item, 'AREIA MÉDIA'); assert.equal(o.pedido, 'NF-9'); assert.equal(o.categoria, 'Doc Faturado'); assert.equal(o.responsavel, 'Ana Paula');
  const v = rdb.para({ f: 'x', i: '', cat: '', ped: '', dt: '2026-11-20', rp: '', vo: 1, vn: 1, ba: '2026-11-01' }); assert.equal(v.item, ''); assert.equal(v.pedido, ''); assert.equal(v.categoria, 'Previsão');
  const w = rdb.para({ f: undefined, i: null, ped: undefined, dt: '2026-11-20', vo: 1, vn: 1, ba: '2026-11-01' }); assert.equal(w.fornecedor, ''); assert.equal(w.item, '');
});

test('CF · Observação do pagamento: campo com conversão ao digitar e gravada em MAIÚSCULAS (sem espaços nas pontas)', () => {
  const { rdb } = load(); assert.equal(rdb.campos({ d: '2026-11-01', v: 10, obs: '  parcela 2/3 · nf 998 ' }).obs, 'PARCELA 2/3 · NF 998'); assert.equal(rdb.campos({ d: '2026-11-01', v: 10 }).obs, '');
  const src = fs.readFileSync(path.join(root, 'js/modulos/reidi_lanc.js'), 'utf8'); assert.match(src, /<input id="pg-o" class="inp w-full mb-3 uppercase"[^>]*oninput="lanc\.up\(event\)"/);
});

test('CF · importar do Excel: a prévia já mostra (e o banco recebe) fornecedor, item e pedido em MAIÚSCULAS; comparar com o que já existe ignora maiúscula/minúscula (Alfa = ALFA)', async () => {
  const { rdb } = load({ L: [compra('1', 'Alfa Engenharia', { i: 'Cabo de cobre', dt: '2026-11-20', vo: 100000, vn: 95000 })] });
  const g = k => ({ f: 'alfa engenharia', i: 'cabo de cobre', cat: 'previsão', ped: 'nf-77', dt: '2026-11-20', rp: 'Ana', vo: 100000, vn: 95000, ba: '' })[k], l = rdb.linhaImp(g, 5, false);
  assert.equal(l.f, 'ALFA ENGENHARIA'); assert.equal(l.i, 'CABO DE COBRE'); assert.equal(l.ped, 'NF-77'); assert.equal(l.cat, 'Previsão');
  assert.equal(rdb.compara([l])[0].sit, 'dup', 'já existe (mesmo fornecedor/item/data/valores, só muda a caixa): não duplica');
  const num = rdb.linhaImp(k => ({ f: 'x', dt: '2026-11-20', vo: 10, vn: 9, ped: 12 })[k] || '', 6, false); assert.equal(num.ped, '12', 'pedido numérico segue como texto');
  const enviados = []; rdb.cli = () => ({ from: () => ({ insert: rows => { enviados.push(...rows); return { select: async () => ({ data: rows, error: null }) } } }) });
  await rdb.importar([{ ...l, f: 'nova obra', i: 'brita', ped: 'nf-1' }], true, 'Fulano'); assert.deepEqual([enviados[0].fornecedor, enviados[0].item, enviados[0].pedido], ['NOVA OBRA', 'BRITA', 'NF-1']);
});
