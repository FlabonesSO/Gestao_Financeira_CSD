/* Pedido DL (V97) · REIDI › "⬇ Planilha (modelo)": a exportação passa a seguir o PADRÃO da planilha-modelo que o usuário refez:
   (1) aba "Projeção de Compras": BORDA fina cinza em volta de cada célula do cabeçalho (A3:O3) e das linhas preenchidas (A:O), B e C sem quebra de linha, larguras de B, C e O ajustadas ao texto,
       coluna OBSERVAÇÃO RESUMIDA (uma linha, só o último evento: ver reidi_observacao.test.cjs), à esquerda, centralizada na vertical e sem quebra;
   (2) aba "Resumo Executivo": gráfico SEM linhas de grade, as DUAS colunas no azul forte do CSD (0F62AC), sem a caixa de legenda: o nome de cada período fica CENTRALIZADO embaixo da sua coluna.
   Roda o gerador de verdade (RDB.exportar) e lê o XML do .xlsx. TODOS OS DADOS SÃO FICTÍCIOS (fornecedores, itens, nomes e valores inventados); nenhum dado real, senha ou chave. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), JSZip = require('../js/vendor/jszip.min.js'), ler = f => fs.readFileSync(path.join(root, f), 'utf8');

function carga() {
  const ctx = { window: {}, document: { hidden: true, getElementById: () => null }, localStorage: { getItem: () => null, setItem() { } }, setInterval() { }, clearInterval() { }, setTimeout() { }, clearTimeout() { }, JSZip, BASE: { ler: async () => null }, f: n => String(n) };
  vm.createContext(ctx); vm.runInContext(ler('js/core/reidi_dados.js') + '\nwindow.RDB=RDB;', ctx);
  const rdb = ctx.window.RDB; ctx.RDB = rdb;
  for (const a of ['js/core/reidi_modelo.js', 'js/core/reidi_xlsx.js']) vm.runInContext(ler(a), ctx);
  return rdb;
}
const cp = (id, dt, vo, vn, hi, f, i) => ({ id, fornecedor: f || 'Forn ' + id, item: i || 'Item ' + id, categoria: 'Previsão', pedido: 'P' + id, data_prevista: dt, data_base: dt, responsavel: 'Ana', valor_original: vo, valor_negociado: vn, status: 'A pagar', historico: hi });
const NOVO = { tp: 'novo', em: '2026-12-10T12:00:00Z', por: 'Fulano Teste' }, ALT = { tp: 'alt', em: '2026-12-14T12:00:00Z', por: 'Beltrano Teste', vn: [100000, 95000] };
const COMPRAS = [cp('A', '2026-12-20', 110000, 100000, [NOVO, ALT]), cp('B', '2026-12-28', 50000, 45000, [NOVO]), cp('C', '2027-01-05', 70000, 65000, [])];   /* C sem histórico */
const OVER = { doc: '009/2026', ref: '2026-12-16', hor: 31, inclusivo: true, apagar: true, periodo: true, arquivo: 'x.xlsx', saldo: 3000000 };
async function gera(compras = COMPRAS, over = OVER) {
  const rdb = carga(); rdb.PGok = true; rdb.TPok = true; rdb.HIok = true; rdb.L = rdb.anexar(compras.map(r => rdb.de(r)), []);
  let out; await rdb.exportar(async (n, b) => { out = b }, { ...over }); const z = await JSZip.loadAsync(out), g = n => z.file(n).async('string');
  return { z, s1: await g('xl/worksheets/sheet1.xml'), s2: await g('xl/worksheets/sheet2.xml'), st: await g('xl/styles.xml'), ch: await g('xl/charts/chart1.xml'), rdb }
}
/* estilos: lê o styles.xml (xf, bordas) */
const cellXfs = st => st.match(/<cellXfs count="\d+">([\s\S]*?)<\/cellXfs>/)[1].match(/<xf [^>]*?\/>|<xf [^>]*?>[\s\S]*?<\/xf>/g);
const bordas = st => st.match(/<borders count="\d+">([\s\S]*?)<\/borders>/)[1].match(/<border>[\s\S]*?<\/border>|<border\/>/g);
const celula = (s1, ref) => { const m = s1.match(new RegExp('<c r="' + ref + '"([^>]*?)(?:/>|>([\\s\\S]*?)</c>)')); return m ? { s: (m[1].match(/ s="(\d+)"/) || [])[1], corpo: m[2] || '' } : null };
const xfDe = (g, ref) => { const c = celula(g.s1, ref); assert.ok(c && c.s !== undefined, ref + ' existe e tem estilo'); return cellXfs(g.st)[+c.s] };
const bordaDe = (g, ref) => bordas(g.st)[+xfDe(g, ref).match(/borderId="(\d+)"/)[1]];
const CINZA = '<color theme="0" tint="-0.249977111117893"/>', FINA = l => `<${l} style="thin">${CINZA}</${l}>`;
const GRADE = '<border>' + FINA('left') + FINA('right') + FINA('top') + FINA('bottom') + '<diagonal/></border>';
const attr = (x, a) => (x.match(new RegExp(' ' + a + '="([^"]*)"')) || [])[1];
const ST = x => x.replace(/ (applyBorder|applyAlignment|applyFont|applyFill|applyNumberFormat)="1"/g, '').replace(/borderId="\d+"/, '');   /* o estilo sem a borda: para comparar a cópia com o original do modelo */
function bemFormado(xml) {   /* confere que as tags abrem e fecham na ordem (sem biblioteca de XML) */
  const pil = []; for (const m of xml.matchAll(/<(\/?)([A-Za-z_][\w:.-]*)(?:\s[^>]*?)?(\/?)>/g)) { if (m[3]) continue; if (m[1]) { assert.equal(pil.pop(), m[2], 'fecha ' + m[2]) } else pil.push(m[2]) }
  assert.equal(pil.length, 0, 'tags abertas: ' + pil.join(',')); return true
}

test('DL(1) · cabeçalho A3:O3 e linhas preenchidas A:O têm a BORDA fina cinza do modelo nos 4 lados', async () => {
  const g = await gera();
  for (const k of 'ABCDEFGHIJKLMNO') for (const r of [3, 4, 5, 6]) { assert.equal(bordaDe(g, k + r), GRADE, k + r + ' com borda fina cinza nos 4 lados'); assert.match(xfDe(g, k + r), / applyBorder="1"/, k + r + ' marca applyBorder') }
  assert.equal(bordas(g.st)[0], '<border><left/><right/><top/><bottom/><diagonal/></border>', 'a borda "nenhuma" do modelo continua sendo a 0')
});
test('DL(2) · fora da tabela nada muda: linha em branco depois dos lançamentos sem borda; TOTAL só com a linha fina em cima; sem célula O', async () => {
  const g = await gera(); /* 3 compras: linhas 4–6, em branco 7, TOTAL 8 */
  for (const k of 'ABCDEFGHIJKLMN') assert.ok(!/<left style|<right style|<top style|<bottom style/.test(bordaDe(g, k + 7)), k + '7 em branco, sem borda');
  for (const k of 'ABCDEFGHIJKLMN') if (celula(g.s1, k + 8)) assert.ok(!/<left style|<right style|<bottom style/.test(bordaDe(g, k + 8)), k + '8 (TOTAL): só a linha de cima');
  for (const k of 'IJKM') assert.match(bordaDe(g, k + 8), /<top style="thin">/, k + '8 com a linha fina em cima'); assert.equal(celula(g.s1, 'O7'), null); assert.equal(celula(g.s1, 'O8'), null, 'o TOTAL e o espaço em branco não ganham a coluna O');
  assert.equal(celula(g.s1, 'B8').corpo.match(/<t[^>]*>([^<]*)</)[1], 'TOTAL')
});
test('DL(3) · só a borda mudou: cada estilo é cópia do original do modelo (cor, formato, fonte, alinhamento), e B/C ficam sem quebra de linha', async () => {
  const g = await gera(), X = cellXfs(g.st), orig = cellXfs(await (await JSZip.loadAsync(ler('js/core/reidi_modelo.js').match(/REIDI_MODELO = '([A-Za-z0-9+/=]+)'/)[1], { base64: true })).file('xl/styles.xml').async('string'));
  const par = { A: 11, D: 11, E: 11, H: 11, F: 18, G: 29, I: 12, J: 12, K: 47, L: 35, M: 38, N: 39 };
  for (const [k, o] of Object.entries(par)) assert.equal(ST(xfDe(g, k + '4')), ST(orig[o]), k + '4 é o estilo ' + o + ' do modelo, com borda');
  for (const k of 'BC') { const x = xfDe(g, k + '4'); assert.ok(!/wrapText/.test(x), k + '4 sem quebra de linha'); assert.match(x, /horizontal="center" vertical="center"/); assert.equal(ST(x).replace(' wrapText="1"', ''), ST(orig[11]).replace(' wrapText="1"', '')) }
  const cab = { A: 6, B: 6, C: 6, D: 6, E: 6, F: 6, G: 22, H: 6, I: 6, J: 22, K: 33, L: 33, M: 36, N: 36 };
  for (const [k, o] of Object.entries(cab)) assert.equal(ST(xfDe(g, k + '3')), ST(orig[o]), k + '3 é o cabeçalho ' + o + ' do modelo, com borda');
  assert.equal(xfDe(g, 'O3'), xfDe(g, 'A3'), 'o cabeçalho OBSERVAÇÃO é igual ao dos outros (branco em negrito sobre o azul do modelo)'); assert.equal(celula(g.s1, 'O3').corpo.match(/<t[^>]*>([^<]*)</)[1], 'OBSERVAÇÃO');
  assert.equal(celula(g.s1, 'K3').s, celula(g.s1, 'L3').s, 'K3/L3 mesma célula de estilo'); assert.equal(celula(g.s1, 'M3').s, celula(g.s1, 'N3').s)
});
test('DL(4) · OBSERVAÇÃO: à esquerda, centralizada na vertical, SEM quebra; a compra sem histórico fica com a célula vazia, mas com a borda', async () => {
  const g = await gera(), x = xfDe(g, 'O4');
  assert.match(x, /<alignment horizontal="left" vertical="center"\/>/); assert.ok(!/wrapText/.test(x), 'sem quebra de linha');
  const o = r => { const c = celula(g.s1, 'O' + r); return c.corpo.includes('<t') ? c.corpo.match(/<t[^>]*>([^<]*)</)[1] : '' };
  assert.equal(o(4), '14/12/2026 · Alteração de valor (Beltrano Teste)', 'só o último evento, sem antes/depois'); assert.equal(o(5), '10/12/2026 · Novo lançamento (Fulano Teste)'); assert.equal(o(6), '');
  assert.equal(celula(g.s1, 'O6').s, celula(g.s1, 'O4').s, 'célula vazia com o mesmo estilo (borda)'); assert.ok(!/\n|&#10;/.test(o(4) + o(5)), 'uma linha só')
});
test('DL(5) · larguras de B, C e O se ajustam ao texto (com piso e teto); sem compras, B e C voltam aos do modelo', async () => {
  const col = (g, n) => +g.s1.match(new RegExp('<col min="' + n + '" max="' + n + '" width="([\\d.]+)"'))[1];
  const curto = await gera(), longo = await gera([cp('A', '2026-12-20', 1, 1, [NOVO, { ...ALT, por: 'Beltrano Teste de Albuquerque e Souza Filho' }], 'COMERCIAL DE MATERIAIS ELÉTRICOS DO SUL LTDA', 'Eletrodutos e conexões galvanizados para a subestação principal')]);
  assert.ok(col(longo, 2) > col(curto, 2) + 8, 'B cresce com o fornecedor'); assert.ok(col(longo, 3) > col(curto, 3) + 15, 'C cresce com o item'); assert.ok(col(longo, 15) > col(curto, 15) + 8, 'O cresce com o texto da observação');
  const piso = await gera([cp('A', '2026-12-20', 1, 1, [])]); assert.equal(col(piso, 2), 14, 'piso de B'); assert.equal(col(piso, 3), 20, 'piso de C'); assert.equal(col(piso, 15), 30, 'piso de O (sem observação, só o cabeçalho)');
  const so = await gera([cp('A', '2026-12-20', 1, 1, [], 'COMERCIAL DE MATERIAIS ELÉTRICOS DO SUL LTDA', 'Cabo')]), si = await gera([cp('A', '2026-12-20', 1, 1, [], 'Forn', 'Eletrodutos e conexões galvanizados para a subestação principal')]);
  assert.ok(col(so, 2) > 35 && col(so, 3) == 20 && col(so, 15) == 30, 'fornecedor longo: só B cresce (C e O ficam no piso)'); assert.ok(col(si, 3) > 35 && col(si, 2) == 14 && col(si, 15) == 30, 'item longo: só C cresce (B e O ficam no piso)');
  const enorme = await gera([cp('A', '2026-12-20', 1, 1, [NOVO, { ...ALT, por: 'X'.repeat(300) }], 'F'.repeat(300), 'i'.repeat(400))]);
  assert.equal(col(enorme, 2), 50, 'teto de B'); assert.equal(col(enorme, 3), 60, 'teto de C'); assert.equal(col(enorme, 15), 80, 'teto de O');
  assert.ok(col(longo, 2) < 50 && col(longo, 3) < 60 && col(longo, 15) < 80, 'o texto longo comum cabe sem bater no teto');
  const vazio = await gera([]); assert.equal(col(vazio, 2), 26.109375); assert.equal(col(vazio, 3), 38.33203125); assert.equal(col(vazio, 15), 30);
  for (const g of [curto, longo, enorme, vazio]) for (const n of [2, 3, 15]) assert.equal(g.s1.split('<col min="' + n + '" max="' + n + '"').length, 2, 'coluna ' + n + ' definida uma vez só')
});
test('DL(6) · gráfico: sem linhas de grade, sem caixa de legenda, as DUAS colunas no azul forte do CSD (0F62AC)', async () => {
  const g = await gera(), ch = g.ch;
  assert.ok(!/majorGridlines/.test(ch), 'sem linhas de grade'); assert.ok(!/<c:legend>/.test(ch), 'sem a caixa de legenda');
  assert.match(ch, /<c:varyColors val="0"\/>/, 'uma cor só para a série (as duas colunas iguais)'); assert.ok(!/<c:varyColors val="1"\/>/.test(ch));
  assert.match(ch, /<c:ser>[\s\S]*?<c:spPr><a:solidFill><a:srgbClr val="0F62AC"\/><\/a:solidFill>[\s\S]*?<\/c:spPr>/, 'a série em 0F62AC'); assert.equal(ch.split('<a:srgbClr val="0F62AC"/>').length, 2, 'azul definido uma vez só');
  assert.ok(!/<c:dPt>/.test(ch), 'nenhuma coluna com cor própria'); assert.match(ch, /<c:invertIfNegative val="0"\/>/);
  assert.match(ch, /COMPRAS<\/a:t>[\s\S]*? PREVISTAS POR PERÍODO<\/a:t>/, 'o título do modelo continua')
});
test('DL(7) · gráfico: o período de cada coluna (a antiga legenda) fica CENTRALIZADO embaixo da coluna, e o valor em cima dela', async () => {
  const g = await gera(), ch = g.ch, cat = ch.match(/<c:catAx>[\s\S]*?<\/c:catAx>/)[0];
  assert.match(cat, /<c:delete val="0"\/><c:axPos val="b"\/>/, 'eixo das categorias visível, embaixo'); assert.match(cat, /<c:tickLblPos val="nextTo"\/>/); assert.match(cat, /<c:lblAlgn val="ctr"\/>/, 'rótulo centralizado');
  assert.match(cat, /<c:tickLblPos val="nextTo"\/><c:spPr><a:ln><a:noFill\/><\/a:ln><\/c:spPr><c:txPr>[\s\S]*?<\/c:txPr><c:crossAx val="100"\/>/, 'sem a linha do eixo, rótulo em negrito, na ordem certa do esquema');
  assert.match(ch, /<c:grouping val="clustered"\/>/); assert.ok(!/<c:overlap/.test(ch), 'sem sobreposição (série única)'); assert.match(ch, /<c:spPr><a:noFill\/><a:ln><a:noFill\/><\/a:ln><a:effectLst\/><\/c:spPr><c:dLblPos val="outEnd"\/><c:showLegendKey val="0"\/><c:showVal val="1"\/>/, 'valor fora da ponta, em cima da coluna');
  assert.match(ch, /<c:overlay val="0"\/><\/c:title><c:autoTitleDeleted/, 'o título não cobre o gráfico');
  const val = ch.match(/<c:valAx>[\s\S]*?<\/c:valAx>/)[0]; assert.match(val, /<c:delete val="1"\/>/, 'o eixo de valores continua escondido (os valores aparecem nas colunas)')
});
test('DL(8) · gráfico: os períodos e valores guardados no gráfico acompanham o Resumo (16/12–30/12 e 31/12–15/01)', async () => {
  const g = await gera(), ch = g.ch;
  assert.deepEqual(Array.from(ch.match(/<c:cat>[\s\S]*?<\/c:cat>/)[0].matchAll(/<c:v>([^<]*)<\/c:v>/g), m => m[1]), ['16/12 - 30/12', '31/12 - 15/01']);
  assert.deepEqual(Array.from(ch.match(/<c:val>[\s\S]*?<\/c:val>/)[0].matchAll(/<c:v>([^<]*)<\/c:v>/g), m => +m[1]), [145000, 65000], 'A + B na 1ª quinzena (R$ 100.000 + R$ 45.000); C na 2ª');
  assert.match(g.s2, /<c r="C17"[^>]*><f>[^<]*<\/f><v>145000<\/v>/)
});
test('DL(9) · o arquivo continua íntegro: XML bem formado, contagens do styles.xml certas, todo estilo usado existe', async () => {
  for (const compras of [COMPRAS, []]) {
    const g = await gera(compras);
    for (const x of [g.s1, g.s2, g.st, g.ch]) assert.ok(bemFormado(x));
    const xs = cellXfs(g.st), bs = bordas(g.st);
    assert.equal(+g.st.match(/<cellXfs count="(\d+)">/)[1], xs.length, 'cellXfs count'); assert.equal(+g.st.match(/<borders count="(\d+)">/)[1], bs.length, 'borders count');
    const nF = g.st.match(/<fonts count="(\d+)"/)[1], nFi = g.st.match(/<fills count="(\d+)"/)[1];
    xs.forEach((x, i) => { assert.ok(+attr(x, 'borderId') < bs.length, 'xf ' + i + ' borda'); assert.ok(+attr(x, 'fontId') < +nF, 'xf ' + i + ' fonte'); assert.ok(+attr(x, 'fillId') < +nFi, 'xf ' + i + ' preenchimento'); assert.equal((x.match(/ applyBorder=/g) || []).length <= 1, true, 'xf ' + i + ' sem applyBorder repetido') });
    for (const m of g.s1.matchAll(/<c r="[A-Z]+\d+" s="(\d+)"/g)) assert.ok(+m[1] < xs.length, 'estilo ' + m[1] + ' existe')
  }
});
test('DL(10) · sem compras: a planilha sai igual ao modelo vazio, com o cabeçalho com borda e sem linha de total', async () => {
  const g = await gera([]);
  for (const k of 'ABCDEFGHIJKLMNO') assert.equal(bordaDe(g, k + '3'), GRADE, k + '3');
  assert.ok(!/TOTAL/.test(g.s1), 'sem linha TOTAL'); assert.ok(!/majorGridlines/.test(g.ch) && !/<c:legend>/.test(g.ch))
});
test('DL(11) · saldo a pagar (parcial/quitada) e a base completa saem no mesmo padrão', async () => {
  const rdb = carga(); rdb.PGok = true; rdb.TPok = true; rdb.HIok = true;
  rdb.L = rdb.anexar(COMPRAS.map(r => rdb.de(r)), [{ id: 'p1', compra_id: 'A', data_pagamento: '2026-12-02', valor: 40000, tipo: 'pagamento', obs: '' }]);
  for (const over of [OVER, { ...OVER, apagar: false, periodo: false }]) {
    let out; await rdb.exportar(async (n, b) => { out = b }, { ...over }); const z = await JSZip.loadAsync(out), g = { s1: await z.file('xl/worksheets/sheet1.xml').async('string'), st: await z.file('xl/styles.xml').async('string'), ch: await z.file('xl/charts/chart1.xml').async('string') };
    for (const k of 'ABCDEFGHIJKLMNO') assert.equal(bordaDe(g, k + '4'), GRADE); assert.match(g.ch, /0F62AC/); assert.ok(!/<c:legend>/.test(g.ch))
  }
});
test('DL(12) · versão e documentação: v97, reidi_xlsx.js com sufixo novo, README e ALTERACOES_PEDIDO_DL_V97.txt', () => {
  const h = ler('index.html'), rd = ler('README.md'), al = ler('ALTERACOES_PEDIDO_DL_V97.txt'), cm = ler('js/core/reidi_xlsx.js');
  assert.match(h, /<meta name="csd-build" content="v97">/); assert.ok(h.includes('js/core/reidi_xlsx.js?v=20261216-dr"'), 'reidi_xlsx.js com o sufixo novo'); assert.ok(!/20261204-ci/.test(h), 'nenhum script ficou com o sufixo antigo do gerador');
  assert.match(rd, /pedido DL · V97/); assert.ok(rd.indexOf('pedido DL · V97') < rd.indexOf('pedido DK · V96'), 'o mais novo primeiro'); assert.match(rd, /borda fina cinza/); assert.match(rd, /azul forte do CSD/);
  for (const t of ['V97', 'COMO EU ENTENDI', 'O QUE MUDOU', 'O QUE NÃO MUDOU', 'COMO CONFERIR', 'TESTES', 'azul forte do CSD = #0F62AC', '(último evento, sem antes/depois)', 'Nenhum SQL novo']) assert.ok(al.includes(t), 'ALTERACOES cita ' + t);
  assert.match(cm, /pedido DL/, 'o gerador documenta o pedido'); assert.doesNotMatch(cm, /Uma linha por evento, do mais antigo para o mais novo/, 'a documentação do topo do gerador foi atualizada para o formato resumido')
});
