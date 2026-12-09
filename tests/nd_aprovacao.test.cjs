'use strict';
/* Pedido CK (V70) · Controle N.D. e Aportes: status "Aguardando Aprovação" e aprovação da diretoria comprovada por documento assinado (supabase/nd-aprovacao.sql).
   Confere: o cálculo do status (contra as NDs fictícias do oráculo, inclui a ND de SETEMBRO paga em DEZEMBRO), a leitura das colunas novas (e o site funcionando como antes se o SQL ainda não foi rodado),
   as chamadas de aprovar/desfazer, e a tela (NDs EM ABERTO, janela da ND, janela de aprovação com o documento, só o administrador). O banco real é conferido em t_sql_ck.py e no navegador (run1.py). Dados 100% fictícios. */
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(root, f), 'utf8');
const NDC = require(path.join(root, 'js/core/nd_calculo.js')), FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/nd_oraculo.json'), 'utf8'));
const limpa = o => JSON.parse(JSON.stringify(o));
const comApv = (E, v) => { const e = limpa(E); e.nds.forEach(n => { if (v === undefined) delete n.apv; else n.apv = v }); return e };
const stDe = E => { const X = NDC.prep(E); return Object.fromEntries(E.nds.map(n => [n.id, X.status(X.ndById.get(n.id))])) };

/* ---------------------------------------------------------------- cálculo ---------------------------------------------------------------- */
test('CK · status: sem pagamento nem compensação, apv=false é "Aguardando Aprovação"; apv=true ou ausente é "A pagar" (site antigo/banco sem o SQL segue como antes)', () => {
  const E = FX.estados.sem, base = stDe(comApv(E, undefined)), aguard = stDe(comApv(E, false)), aprov = stDe(comApv(E, true));
  const nAPagar = Object.values(base).filter(s => s == 'A pagar').length; assert.ok(nAPagar >= 2, 'o oráculo tem NDs sem pagamento');
  assert.deepEqual(aprov, base, 'aprovada = igual ao que sempre foi (A pagar quando nada foi pago)');
  Object.keys(base).forEach(id => assert.equal(aguard[id], base[id] == 'A pagar' ? 'Aguardando Aprovação' : base[id], id + ': só o "A pagar" vira "Aguardando Aprovação"; Paga e Paga parcialmente seguem iguais'));
  assert.equal(Object.values(aguard).filter(s => s == 'Aguardando Aprovação').length, nAPagar);
  assert.ok(Object.values(base).includes('Paga') && Object.values(base).includes('Paga parcialmente'), 'o oráculo tem NDs pagas e parciais');
});

test('CK · status: ND com pagamento ou compensação nunca volta para "Aguardando Aprovação" (a ND de setembro paga em dezembro continua "Paga")', () => {
  const E = comApv(FX.estados.sem, false), X = NDC.prep(E);
  assert.equal(X.status(X.ndById.get('Belov/B-0102')), 'Paga', 'B-0102 (competência setembro, paga em dezembro): paga, mesmo sem aprovação gravada');
  assert.equal(X.status(X.ndById.get('Belov/B-0103')), 'Paga parcialmente');
  const C = comApv(FX.estados.com, false), XC = NDC.prep(C);
  assert.equal(XC.status(XC.ndById.get('CTC/C-2051')), 'Compensada em aporte', 'compensada pelo depósito: segue Compensada em aporte');
  const c2 = limpa(C); c2.aps[0].pcs[1].ddep = ''; c2.aps[0].pcs[1].dep = 0; const X2 = NDC.prep(c2);
  assert.equal(X2.status(X2.ndById.get('CTC/C-2051')), 'Aguardando Aprovação', 'compensação ainda sem depósito não baixa a ND: segue aguardando');
});

test('CK · Acumulado e Mês: o status novo aparece nas listas; valores, saldos e ordem NÃO mudam (só o texto do status)', () => {
  const E0 = comApv(FX.estados.sem, undefined), E1 = comApv(FX.estados.sem, false), a0 = NDC.acumulado(E0, '2026-07-01', '2026-12-01'), a1 = NDC.acumulado(E1, '2026-07-01', '2026-12-01');
  assert.deepEqual(a1.abertas.map(x => ({ ...x, status: '' })), a0.abertas.map(x => ({ ...x, status: '' })), 'mesmas NDs em aberto, mesmos valores e saldos');
  assert.ok(a1.abertas.length >= 3);
  a1.abertas.forEach((x, i) => assert.equal(x.status, a0.abertas[i].status == 'A pagar' ? 'Aguardando Aprovação' : a0.abertas[i].status));
  assert.equal(a1.totS, a0.totS, 'o "Saldo a pagar" não muda: ND aguardando aprovação continua devendo'); assert.equal(a1.totE, a0.totE); assert.equal(a1.totP, a0.totP);
  const m0 = NDC.mes(E0, '2026-09-01'), m1 = NDC.mes(E1, '2026-09-01');
  assert.deepEqual(m1.b2.lista.map(l => ({ ...l, status: '' })), m0.b2.lista.map(l => ({ ...l, status: '' })), 'aba Mês: mesmas linhas');
  assert.ok(m1.b2.lista.some(l => l.status == 'Aguardando Aprovação'), 'aba Mês também mostra o status novo');
  assert.equal(NDC.mes(E1, '2026-09-01').b2.apagar, m0.b2.apagar, 'o "A pagar" em R$ do Mês não muda');
});

/* ---------------------------------------------------------------- dados (NDD) ---------------------------------------------------------------- */
const NDD = require(path.join(root, 'js/core/nd_dados.js'));
const linha = (id, extra) => Object.assign({ id, consorciada_id: 'k1', numero: id.toUpperCase(), data_emissao: '2026-09-10', competencia: '2026-09-01', natureza: 'Pessoal', descricao: '', valor: 1000, data_prevista: null, arquivo_path: null, arquivos_anteriores: [], origem: 'manual', criado_por_nome: 'Ana', criado_em: '2026-09-10T12:00:00Z', atualizado_por_nome: 'Ana', atualizado_em: '2026-09-10T12:00:00Z' }, extra || {});

test('CK · NDD.deND: lê a aprovação; sem as colunas (SQL ainda não rodado) fica indefinida; coluna vazia = aguardando', () => {
  const sem = NDD.deND(linha('n1')), aguard = NDD.deND(linha('n2', { aprovada_em: null, aprovada_por_nome: null, aprovacao_doc_id: null, aprovacao_doc_nome: null }));
  const ok = NDD.deND(linha('n3', { aprovada_em: '2026-12-01T15:00:00Z', aprovada_por_nome: 'Ana Admin', aprovacao_doc_id: 'doc-1', aprovacao_doc_nome: 'nd-assinada.pdf · Ref.: Termo 01' }));
  assert.equal(sem.apv, undefined, 'banco sem as colunas'); assert.equal(aguard.apv, false); assert.equal(aguard.apvDoc, '');
  assert.equal(ok.apv, true); assert.equal(ok.apvPor, 'Ana Admin'); assert.equal(ok.apvDoc, 'doc-1'); assert.equal(ok.apvNome, 'nd-assinada.pdf · Ref.: Termo 01'); assert.equal(ok.apvEm, '2026-12-01T15:00:00Z');
});

test('CK · NDD.estado entrega apv para o cálculo, e NDD.aguardando lista só as aguardando, da competência mais antiga para a mais nova', () => {
  Object.assign(NDD, { HOJE: '2026-12-04', emp: 'e1', ok: true });
  NDD.CONS = [{ id: 'k1', cod: 'Belov', nome: 'B', part: 100, ordem: 1, ativa: true }]; NDD.PAGS = []; NDD.APS = []; NDD.PCS = []; NDD.PAR = { ini: '2026-01-01', dias: 2 };
  NDD.NOTAS = [NDD.deND(linha('n3', { numero: 'B-0103', competencia: '2026-10-01', aprovada_em: null })), NDD.deND(linha('n1', { numero: 'B-0101', aprovada_em: '2026-12-01T10:00:00Z', aprovada_por_nome: 'x', aprovacao_doc_id: 'd', aprovacao_doc_nome: 'y' })),
    NDD.deND(linha('n2', { numero: 'B-0102', aprovada_em: null })), NDD.deND(linha('n10', { numero: 'B-0110', aprovada_em: null }))];
  assert.deepEqual(NDD.estado().nds.map(n => n.apv), [false, true, false, false]); assert.deepEqual(NDD.aguardando().map(n => n.num), ['B-0102', 'B-0110', 'B-0103'], 'competência, depois número (B-0102 antes de B-0110)');
  const X = NDC.prep(NDD.estado()); assert.deepEqual(NDD.NOTAS.map(n => X.status(X.ndById.get(n.id))), ['Aguardando Aprovação', 'A pagar', 'Aguardando Aprovação', 'Aguardando Aprovação']);
  NDD.NOTAS = NDD.NOTAS.map(n => NDD.deND(linha(n.id, { numero: n.num })));   /* banco sem as colunas */
  assert.deepEqual(NDD.estado().nds.map(n => n.apv), [undefined, undefined, undefined, undefined]); assert.equal(NDD.aguardando().length, 0, 'sem o SQL ninguém "aguarda": o site se comporta como antes');
});

function clienteFalso(linhasND) {
  const tabelas = { empresas: [{ id: 'e1', codigo: 'csd', nome: 'Empresa Fictícia', ativa: true }], nd_consorciadas: [{ id: 'k1', codigo: 'Belov', nome: 'B', participacao: 100, ordem: 1, ativa: true }], nd_notas: linhasND, nd_pagamentos: [], nd_aportes: [], nd_aporte_parcelas: [], nd_representantes: [], nd_parametros: [] };
  const q = nome => { const o = { select: () => o, eq: () => o, order: () => o, range: () => Promise.resolve({ data: tabelas[nome] || [], error: null }), maybeSingle: () => Promise.resolve({ data: null, error: null }), then: (a, b) => Promise.resolve({ data: tabelas[nome] || [], error: null }).then(a, b) }; return o };
  return { from: q };
}
test('CK · NDD.carregar descobre se o banco já tem as colunas (NDD.APROV) sem quebrar quando não tem', async () => {
  const velho = Object.create(NDD); velho.cli = () => clienteFalso([linha('n1'), linha('n2')]); velho.EMPS = []; velho.emp = ''; velho.APROV = false; velho.iniciar = () => { };
  await velho.carregar(); assert.equal(velho.NOTAS.length, 2); assert.equal(velho.APROV, false, 'sem as colunas: aprovação não instalada'); assert.deepEqual(velho.aguardando(), []);
  const novo = Object.create(NDD); novo.cli = () => clienteFalso([linha('n1', { aprovada_em: null }), linha('n2', { aprovada_em: '2026-12-01T10:00:00Z', aprovada_por_nome: 'a', aprovacao_doc_id: 'd', aprovacao_doc_nome: 'n' })]); novo.EMPS = []; novo.emp = ''; novo.APROV = false; novo.iniciar = () => { };
  await novo.carregar(); assert.equal(novo.APROV, true); assert.deepEqual(novo.aguardando().map(n => n.id), ['n1']);
  const vazio = Object.create(NDD); vazio.cli = () => clienteFalso([]); vazio.EMPS = []; vazio.emp = ''; vazio.APROV = true; vazio.iniciar = () => { };
  await vazio.carregar(); assert.equal(vazio.APROV, true, 'sem nenhuma ND não dá para saber: mantém o que já sabia');
});

function comRpc(respostas) {
  const N = Object.create(NDD), chamadas = []; Object.assign(N, { emp: 'e1', ok: true, HOJE: '2026-12-04', APROV: true, recarregou: 0 });
  N.NOTAS = [NDD.deND(linha('n1', { numero: 'B-0101', aprovada_em: null })), NDD.deND(linha('n2', { numero: 'B-0102', aprovada_em: '2026-12-01T10:00:00Z', aprovada_por_nome: 'x', aprovacao_doc_id: 'd', aprovacao_doc_nome: 'y' }))];
  N.cli = () => ({ rpc: (nome, args) => { chamadas.push({ nome, args }); return Promise.resolve(respostas[nome] || { data: 1, error: null }) } }); N.carregar = async function () { this.recarregou++; return true };
  return { N, chamadas };
}
test('CK · NDD.aprovar: manda empresa, documento e NDs ao banco (sem repetir NDs), recarrega, e recusa antes de chamar quando falta algo', async () => {
  const { N, chamadas } = comRpc({ nd_aprovar: { data: 1, error: null } });
  assert.equal(await N.aprovar(['n1', 'n1'], 'doc-9'), 1); assert.deepEqual(chamadas, [{ nome: 'nd_aprovar', args: { p_empresa: 'e1', p_doc: 'doc-9', p_nds: ['n1'] } }]); assert.equal(N.recarregou, 1);
  for (const [ids, doc, re] of [[[], 'd', /pelo menos uma ND/], [['n1'], '', /Escolha o documento assinado/], [['n1'], null, /Escolha o documento assinado/], [['zzz'], 'd', /ND não encontrada/], [['n2'], 'd', /B-0102 já está aprovada/]]) {
    await assert.rejects(() => N.aprovar(ids, doc), re); }
  assert.equal(chamadas.length, 1, 'nenhum pedido inválido chegou ao banco');
});
test('CK · NDD.aprovar / desaprovar: erro do banco vira mensagem (em português do banco, ou o aviso de instalar o SQL) e a tela recarrega', async () => {
  const a = comRpc({ nd_aprovar: { data: null, error: { message: 'Sem permissão: só o administrador aprova NDs.', code: '42501' } } });
  await assert.rejects(() => a.N.aprovar(['n1'], 'd'), /só o administrador aprova NDs/); assert.equal(a.N.recarregou, 1);
  const b = comRpc({ nd_aprovar: { data: null, error: { message: 'Could not find the function public.nd_aprovar(p_doc, p_empresa, p_nds) in the schema cache', code: 'PGRST202' } } });
  await assert.rejects(() => b.N.aprovar(['n1'], 'd'), /nd-aprovacao\.sql/);
  const c = comRpc({ nd_desaprovar: { data: null, error: { message: 'function public.nd_desaprovar(uuid, uuid) does not exist', code: '42883' } } });
  await assert.rejects(() => c.N.desaprovar('n2'), /nd-aprovacao\.sql/);
  const d = comRpc({}); await d.N.desaprovar('n2'); assert.deepEqual(d.chamadas, [{ nome: 'nd_desaprovar', args: { p_empresa: 'e1', p_nd: 'n2' } }]); await assert.rejects(() => d.N.desaprovar('nada'), /ND não encontrada/);
});

test('CK · Doc Assinados: a mensagem do banco "este documento comprova a aprovação de ND…" chega inteira ao administrador (não vira texto genérico)', () => {
  const ctx = { console }; vm.createContext(ctx);
  vm.runInContext(ler('js/core/reidi_docs_dados.js') + '\n;this.RDOC=RDOC;\n' + ler('js/core/docs_assinados_dados.js') + '\n;this.DOCA=DOCA', ctx);
  const m = 'Este documento comprova a aprovação de ND: B-0101 (Belov), B-0102 (Belov). Desfaça a aprovação dessas NDs (Controle N.D. e Aportes) antes de excluí-lo.';
  assert.equal(ctx.DOCA.msg({ message: m, code: '23503' }), m);
});

/* ---------------------------------------------------------------- tela ---------------------------------------------------------------- */
function permissoes() {
  const ctx = { document: { getElementById: () => null, createElement: () => ({}), head: { appendChild() { } } } }; vm.createContext(ctx);
  return vm.runInContext(ler('js/core/permissoes.js') + '\n;PERM', ctx);
}
const ROWS = () => [
  linha('n1', { numero: 'B-0101', competencia: '2026-09-01', data_emissao: '2026-09-10', valor: 1000, aprovada_em: null }),
  linha('n2', { numero: 'B-0102', competencia: '2026-10-01', data_emissao: '2026-10-10', valor: 2000, aprovada_em: '2026-12-01T15:00:00Z', aprovada_por_nome: 'Ana Admin', aprovacao_doc_id: 'dA', aprovacao_doc_nome: 'nd-assinada-A.pdf · Ref.: Termo 01' }),
  linha('n3', { numero: 'B-0103', competencia: '2026-11-01', data_emissao: '2026-11-10', valor: 3000, aprovada_em: null })];
function ui(papel, perms, opcoes) {
  opcoes = opcoes || {};
  const P = permissoes(); P.carregar({ papel, permissoes: perms || [] });
  const els = {}, ouvintes = {}, abertos = [], dlgs = [], avisos = [], anexos = [], chamadas = [];
  const view = { innerHTML: '', classList: { contains: () => false }, addEventListener(t, fn) { ouvintes[t] = fn }, contains: () => true, querySelectorAll: () => [] };
  const S = { modal: '', caixas: [], modo: null };
  const mkEl = id => els[id] || (els[id] = { innerHTML: '', className: '', classList: { add() { }, remove() { }, toggle() { } }, dataset: {}, setAttribute() { }, value: '', files: [], disabled: false });
  const doc = {
    querySelector: s => s == '[data-view="nd"]' ? view : /ap-modo/.test(s) ? (S.modo ? { value: S.modo } : null) : null,
    querySelectorAll: s => /data-apv-nd/.test(s) ? S.caixas.filter(c => !/:checked/.test(s) || c.checked) : [],
    getElementById: mkEl, addEventListener() { }, activeElement: null, createElement: () => ({}), head: { appendChild() { } } };
  const DOCA = { L: opcoes.docs || [], ok: true, REFMAX: 120, carregou: 0, async carregar() { this.carregou++; if (opcoes.docErro) throw new Error(opcoes.docErro) }, async anexar(f, cat, ref, comp) { anexos.push({ f, cat, ref, comp }); if (opcoes.anexarErro) throw new Error(opcoes.anexarErro); const d = { key: 'n:dNovo', id: 'dNovo', cat, ref, nome: f.name, tipo: 'application/pdf', por: 'Ana Admin', em: '2026-12-06T12:00:00Z', comp: comp || '', legado: false }; this.L = [d, ...this.L]; return d }, blob() { }, baixar() { },
    COMP: !!opcoes.comp };   /* V71: com opcoes.comp o DOCA do teste tem a competência (as funções puras vêm do DOCA de verdade) */
  { const R = {}; vm.createContext(R); vm.runInContext(ler('js/core/docs_assinados_dados.js') + '\n;this.D=DOCA', Object.assign(R, { RDOC: {}, BASE: {} })); ['usaComp', 'compOk', 'fmtComp', 'deData', 'mesesOpcoes', 'competencias', 'filtra', 'noPeriodo', 'noIntervalo', 'hojeComp', 'msgPeriodo'].forEach(k => { DOCA[k] = R.D[k] }); DOCA.MES = R.D.MES; DOCA.COMP_CATS = R.D.COMP_CATS; DOCA.PERIODO = R.D.PERIODO }
  const ctx = { window: {}, document: doc, PERM: P, ROLE: papel, NFV: { abrirArquivo: c => abertos.push(c) }, DOCA, console, setTimeout() { }, localStorage: { getItem: () => null, setItem() { } },
    mo: h => { S.modal = h; S.caixas = [...h.matchAll(/<input type="checkbox"(?: onchange="[^"]*")? data-apv-nd value="([^"]+)"\s*(checked)?\s*>/g)].map(m => ({ value: m[1], checked: !!m[2] })); const r = h.match(/<input type="radio" name="ap-modo" value="(\w+)" checked/); S.modo = r ? r[1] : null }, closeMd: () => { S.modal = '' }, $: () => ({ style: {} }),
    dlg: (t, x, fn) => dlgs.push({ t, x, fn }), aviso: (t, er) => avisos.push({ t, er: !!er }) };
  vm.createContext(ctx);
  vm.runInContext(ler('js/core/nd_calculo.js') + '\n;this.NDC=NDC', ctx); vm.runInContext(ler('js/core/nd_dados.js') + '\n;this.NDD=NDD', ctx);
  const NDDx = ctx.NDD; Object.assign(NDDx, { HOJE: '2026-12-04', emp: 'e1', ok: true, EMPS: [{ id: 'e1', nome: 'Empresa Fictícia' }], EMPRESA: { nome: 'Empresa Fictícia' }, APROV: opcoes.semSql ? false : true });
  NDDx.CONS = [{ id: 'k1', cod: 'Belov', nome: 'B', part: 100, ordem: 1, ativa: true }]; NDDx.PAGS = []; NDDx.APS = []; NDDx.PCS = []; NDDx.PAR = { ini: '2026-07-01', dias: 2 };
  NDDx.NOTAS = ROWS().map(r => { if (opcoes.semSql) ['aprovada_em', 'aprovada_por_nome', 'aprovacao_doc_id', 'aprovacao_doc_nome'].forEach(k => delete r[k]); return NDDx.deND(r) });
  NDDx.carregar = async () => true; NDDx.on = () => { };
  NDDx.aprovar = async (ids, doc) => { chamadas.push({ a: 'aprovar', ids, doc }); if (opcoes.aprovarErro) throw new Error(opcoes.aprovarErro); NDDx.NOTAS.filter(n => ids.includes(n.id)).forEach(n => { n.apv = true; n.apvDoc = doc; n.apvNome = 'doc'; n.apvEm = '2026-12-06T12:00:00Z'; n.apvPor = 'Ana Admin' }); return ids.length };
  NDDx.desaprovar = async id => { chamadas.push({ a: 'desaprovar', id }); const n = NDDx.nd(id); n.apv = false; n.apvDoc = ''; n.apvNome = '' };
  vm.runInContext(ler('js/modulos/nd_aportes.js'), ctx);
  const T = { nd: ctx.window.nd, ctx, NDD: NDDx, DOCA, view, els, abertos, dlgs, avisos, anexos, chamadas, S,
    clica: d => ouvintes.click({ target: { closest: () => ({ dataset: d }) }, preventDefault() { } }), ac: (a, ...x) => ctx.window.ndAcao(a, ...x),
    acum() { T.nd._set({ TAB: 'acum', DE: '2026-07-01', ATE: '2026-12-01' }); return els['nd-painel'].innerHTML }, get modal() { return S.modal } };
  return T;
}
const ADM = ['admin', []], VER = ['viewer', ['nd.ver', 'nd.mes', 'nd.acumulado']], LANC = ['lancador', ['nd.ver', 'nd.mes', 'nd.acumulado', 'nd.lancar']];
const DOCS = () => [
  { key: 'n:dA', id: 'dA', cat: 'controle_aportes', ref: 'Termo 01', nome: 'nd-assinada-A.pdf', tipo: 'application/pdf', por: 'Ana Admin', em: '2026-12-01T10:00:00Z', legado: false },
  { key: 'n:dB', id: 'dB', cat: 'controle_aportes', ref: '', nome: 'nd-assinada-B.pdf', tipo: 'application/pdf', por: 'Ana Admin', em: '2026-12-02T10:00:00Z', legado: false },
  { key: 'n:dR', id: 'dR', cat: 'reidi', ref: '', nome: 'termo-reidi.pdf', tipo: 'application/pdf', por: 'Ana Admin', em: '2026-12-03T10:00:00Z', legado: false },
  { key: 'l:dL', id: 'dL', cat: 'controle_aportes', ref: '', nome: 'legado.pdf', tipo: 'application/pdf', por: '', em: '2026-11-01T10:00:00Z', legado: true }];

test('CK · NDs EM ABERTO: as NDs sem aprovação mostram "Aguardando Aprovação"; a aprovada mostra "A pagar"; valores e saldos iguais', () => {
  const T = ui(...ADM); T.nd.pinta(); const h = T.acum(), aberto = h.slice(h.indexOf('data-bloco="abertas"'), h.indexOf('data-bloco="aportes"'));
  const lin = n => aberto.slice(aberto.indexOf('>' + n + '<'), aberto.indexOf('</tr>', aberto.indexOf('>' + n + '<')));
  assert.match(lin('B-0101'), /Aguardando Aprovação/); assert.match(lin('B-0103'), /Aguardando Aprovação/); assert.match(lin('B-0102'), /A pagar/); assert.doesNotMatch(lin('B-0102'), /Aguardando/);
  assert.match(lin('B-0101'), /R\$\s1\.000,00/); assert.match(lin('B-0103'), /R\$\s3\.000,00/);
  assert.match(aberto, /bg-indigo-500\/15/, 'cor própria (índigo) e com ícone de relógio, para não depender só da cor');
  assert.match(h, /data-kpi="a-saldo"[\s\S]*R\$\s6\.000,00/, 'o Saldo a pagar do Acumulado continua somando as NDs que aguardam');
});

test('CK · antes de rodar o SQL (colunas ausentes): tudo como era — "A pagar", sem botão de aprovar e sem bloco de aprovação para quem só vê', () => {
  const T = ui(...ADM, { semSql: true }); T.nd.pinta(); const h = T.acum(); assert.doesNotMatch(h, /Aguardando Aprovação/); assert.match(h, /A pagar/); assert.doesNotMatch(h, /data-na="apv-abrir"/);
  T.clica({ na: 'nd-ver', id: 'n1' }); assert.match(T.modal, /data-apv="falta"/); assert.match(T.modal, /nd-aprovacao\.sql/, 'o administrador é avisado de que falta rodar o SQL');
  const V = ui(...VER, { semSql: true }); V.nd.pinta(); V.clica({ na: 'nd-ver', id: 'n1' }); assert.doesNotMatch(V.modal, /data-apv|Aprovação da diretoria/);
});

test('CK · botão "Aprovar NDs · N aguardando": só o administrador; some quando não há ND aguardando', () => {
  const A = ui(...ADM); A.nd.pinta(); assert.match(A.acum(), /data-na="apv-abrir"[^>]*>✔ Aprovar NDs · 2 aguardando</);
  for (const [papel, perms] of [VER, LANC]) { const T = ui(papel, perms); T.nd.pinta(); const h = T.acum(); assert.doesNotMatch(h, /data-na="apv-abrir"/, papel + ' não vê o botão'); assert.match(h, /Aguardando Aprovação/, papel + ' vê o status'); }
  const Z = ui(...ADM); Z.NDD.NOTAS.forEach(n => { n.apv = true }); Z.nd.pinta(); assert.doesNotMatch(Z.acum(), /data-na="apv-abrir"/);
  assert.equal(ui(...ADM).nd.pinta(), undefined);
});

test('CK · janela da ND: aguardando → "Aguardando a assinatura da diretoria" + (administrador) "Aprovar esta ND…"; quem só vê não tem o botão', () => {
  const A = ui(...ADM); A.nd.pinta(); A.clica({ na: 'nd-ver', id: 'n1' });
  assert.match(A.modal, /data-apv="aguardando"/); assert.match(A.modal, /Aguardando a assinatura da diretoria/); assert.match(A.modal, /ndAcao\('apv-abrir','n1'\)/); assert.match(A.modal, /Aguardando Aprovação/);
  const V = ui(...VER); V.nd.pinta(); V.clica({ na: 'nd-ver', id: 'n1' }); assert.match(V.modal, /data-apv="aguardando"/); assert.doesNotMatch(V.modal, /apv-abrir/, 'sem botão para quem só vê');
  const L = ui(...LANC); L.nd.pinta(); L.clica({ na: 'nd-ver', id: 'n1' }); assert.doesNotMatch(L.modal, /apv-abrir/, 'lançar ND não dá o direito de aprovar');
});

test('CK · janela da ND aprovada: mostra quando, quem e o documento; "Abrir o documento" só com docs.ver/administrador; "Desfazer" só o administrador', () => {
  const A = ui(...ADM); A.nd.pinta(); A.clica({ na: 'nd-ver', id: 'n2' });
  assert.match(A.modal, /data-apv="aprovada"/); assert.match(A.modal, /Aprovada pela diretoria/); assert.match(A.modal, /registrado por Ana Admin/); assert.match(A.modal, /data-apv-doc>nd-assinada-A\.pdf · Ref\.: Termo 01</);
  assert.match(A.modal, /apv-doc-ver/); assert.match(A.modal, /apv-desfazer/);
  const V = ui(...VER); V.nd.pinta(); V.clica({ na: 'nd-ver', id: 'n2' }); assert.match(V.modal, /data-apv-doc>nd-assinada-A\.pdf/, 'quem só vê o relatório lê o nome do documento'); assert.doesNotMatch(V.modal, /apv-doc-ver/, 'mas não tem o botão de abrir sem docs.ver'); assert.doesNotMatch(V.modal, /apv-desfazer/);
  const D = ui('viewer', ['nd.ver', 'nd.mes', 'nd.acumulado', 'docs.ver']); D.nd.pinta(); D.clica({ na: 'nd-ver', id: 'n2' }); assert.match(D.modal, /apv-doc-ver/, 'com docs.ver abre o documento'); assert.doesNotMatch(D.modal, /apv-desfazer/, 'mas não desfaz');
});

test('CK · "Abrir o documento" da ND aprovada abre o arquivo certo (pelo vínculo, não pelo nome); sem permissão/arquivo mostra aviso', async () => {
  const T = ui(...ADM, { docs: DOCS() }); T.nd.pinta(); await T.ac('apv-doc-ver', 'n2'); assert.equal(T.abertos.length, 1); assert.equal(T.abertos[0].nome, 'nd-assinada-A.pdf'); assert.match(T.abertos[0].sub, /Controle N\.D\. e Aportes · Ref\.: Termo 01/);
  const U = ui(...ADM, { docs: DOCS().filter(d => d.id != 'dA') }); U.nd.pinta(); await U.ac('apv-doc-ver', 'n2'); assert.equal(U.abertos.length, 0); assert.ok(U.avisos.some(a => a.er && /Não encontrei o documento/.test(a.t)));
});

test('CK · janela de aprovar: só NDs aguardando; a ND de onde veio já vem marcada; documentos só do Controle N.D. e Aportes (sem REIDI nem legado); "já aprova" avisa o reuso', async () => {
  const T = ui(...ADM, { docs: DOCS() }); T.nd.pinta(); await T.ac('apv-abrir', 'n3'); const m = T.modal;
  assert.equal(T.DOCA.carregou, 1, 'a lista do Doc Assinados é lida ao abrir'); assert.match(m, /Aprovar NDs · aprovação da diretoria/);
  assert.deepEqual(T.S.caixas.map(c => [c.value, c.checked]), [['n1', false], ['n3', true]], 'só as 2 aguardando; a pré-marcada é a B-0103 (n3)');
  assert.doesNotMatch(m, /termo-reidi|legado\.pdf/); assert.match(m, /nd-assinada-A\.pdf · Ref\.: Termo 01 · anexado em 01\/12\/2026 · já aprova: B-0102/); assert.match(m, /nd-assinada-B\.pdf · anexado em 02\/12\/2026</);
  assert.match(m, /name="ap-modo" value="lista" checked/); assert.match(m, /Conferir o documento/); assert.match(m, /Escolha o documento…/, 'nenhum documento vem escolhido: a pessoa escolhe de propósito');
  assert.match(m, /não poderá ser excluído enquanto houver ND aprovada com ele/);
  const V = ui(...VER, { docs: DOCS() }); V.nd.pinta(); await V.ac('apv-abrir', 'n1'); assert.equal(V.modal, '', 'quem só vê não abre a janela de aprovar'); assert.equal(V.DOCA.carregou, 0);
});

test('CK · sem nenhum documento do Controle N.D. e Aportes: a janela abre em "Anexar um documento novo" e a lista fica desabilitada', async () => {
  const T = ui(...ADM, { docs: DOCS().filter(d => d.cat != 'controle_aportes' || d.legado) }); T.nd.pinta(); await T.ac('apv-abrir', 'n1');
  assert.match(T.modal, /name="ap-modo" value="novo" checked/); assert.match(T.modal, /value="lista"[^>]* disabled/); assert.match(T.modal, /\(nenhum ainda\)/); assert.match(T.modal, /id="ap-arq"/);
});

test('CK · falha ao ler o Doc Assinados (ex.: não instalado): a janela mostra o motivo e não deixa aprovar', async () => {
  const T = ui(...ADM, { docErro: 'O Doc Assinados ainda não foi instalado no banco: execute supabase/doc-assinados.sql no Supabase.' }); T.nd.pinta(); await T.ac('apv-abrir', '');
  assert.match(T.modal, /data-apv-erro/); assert.match(T.modal, /doc-assinados\.sql/); assert.doesNotMatch(T.modal, /apv-ok/);
});

test('CK · aprovar com documento da lista: manda o documento e as NDs marcadas; exige documento e ao menos uma ND; vários de uma vez', async () => {
  const T = ui(...ADM, { docs: DOCS() }); T.nd.pinta(); await T.ac('apv-abrir', ''); T.els['ap-doc'] = { value: '', classList: { add() { }, remove() { } } };
  await T.ac('apv-ok'); assert.match(T.els['ap-er'].textContent, /Marque pelo menos uma ND/); assert.equal(T.chamadas.length, 0);
  T.ac('apv-todas'); await T.ac('apv-ok'); assert.match(T.els['ap-er'].textContent, /Escolha o documento assinado na lista/); assert.equal(T.chamadas.length, 0, 'sem documento nada vai ao banco');
  T.els['ap-doc'].value = 'dB'; await T.ac('apv-ok');
  assert.deepEqual(limpa(T.chamadas), [{ a: 'aprovar', ids: ['n1', 'n3'], doc: 'dB' }]); assert.ok(T.avisos.some(a => !a.er && /2 NDs aprovadas/.test(a.t))); assert.equal(T.modal, '', 'a janela fecha');
  assert.equal(T.NDD.aguardando().length, 0, 'as duas passaram a aprovadas'); T.nd.pinta(); assert.doesNotMatch(T.acum(), /Aguardando Aprovação|apv-abrir/);
  const U = ui(...ADM, { docs: DOCS() }); U.nd.pinta(); await U.ac('apv-abrir', 'n1'); U.els['ap-doc'] = { value: 'dA' }; await U.ac('apv-ok');
  assert.deepEqual(limpa(U.chamadas), [{ a: 'aprovar', ids: ['n1'], doc: 'dA' }]); assert.ok(U.avisos.some(a => /^ND aprovada\.$/.test(a.t))); assert.match(U.modal, /data-apv="aprovada"/, 'uma ND só: volta para a janela dela, já aprovada');
});

test('CK · fila de aprovação: NDs já quitadas (históricas) não entram na fila nem na contagem do botão, mas dá para aprovar uma delas pela janela dela', async () => {
  const T = ui(...ADM, { docs: DOCS() }); T.NDD.PAGS = [{ id: 'p1', nd: 'n1', data: '2026-09-20', v: 100000, obs: '', cn: '', ce: '', an: '', ae: '', orig: 'manual' }];   /* B-0101 (R$ 1.000,00) quitada */
  T.nd.pinta(); const h = T.acum(); assert.match(h, /✔ Aprovar NDs · 1 aguardando</, 'só a B-0103 (aberta) conta');
  await T.ac('apv-abrir', ''); assert.deepEqual(T.S.caixas.map(c => c.value), ['n3'], 'a fila tem só a ND aberta');
  T.clica({ na: 'nd-ver', id: 'n1' }); assert.match(T.modal, /Sem aprovação registrada \(a ND já tem pagamento ou compensação\)/); assert.match(T.modal, /apv-abrir','n1'/);
  await T.ac('apv-abrir', 'n1'); assert.deepEqual(T.S.caixas.map(c => [c.value, c.checked]), [['n1', true], ['n3', false]], 'abrindo pela janela da ND quitada ela entra (já marcada)');
  const Z = ui(...ADM, { docs: DOCS() }); Z.NDD.NOTAS.forEach(n => { n.apv = true }); Z.nd.pinta(); await Z.ac('apv-abrir', ''); assert.match(Z.dlgs[0].t, /Nenhuma ND aguardando aprovação/); assert.equal(Z.modal, '');
});

test('CK · "Marcar todas" e "Limpar" na janela de aprovar', async () => {
  const T = ui(...ADM, { docs: DOCS() }); T.nd.pinta(); await T.ac('apv-abrir', 'n1'); assert.deepEqual(T.S.caixas.map(c => c.checked), [true, false]);
  T.ac('apv-todas'); assert.deepEqual(T.S.caixas.map(c => c.checked), [true, true]); T.ac('apv-limpar'); assert.deepEqual(T.S.caixas.map(c => c.checked), [false, false]);
});

test('CK · "Conferir o documento": abre o documento ESCOLHIDO na lista antes de aprovar (a pessoa confere se é o certo)', async () => {
  const T = ui(...ADM, { docs: DOCS() }); T.nd.pinta(); await T.ac('apv-abrir', 'n1'); T.els['ap-doc'] = { value: 'dB' }; T.ac('apv-ver'); assert.equal(T.abertos.length, 1); assert.equal(T.abertos[0].nome, 'nd-assinada-B.pdf');
  T.els['ap-doc'] = { value: '' }; T.ac('apv-ver'); assert.equal(T.abertos.length, 1, 'sem documento escolhido não abre nada');
});

test('CK · anexar um documento novo na própria aprovação: vai para o Doc Assinados (categoria Controle N.D. e Aportes) com a referência das NDs e aprova com ele', async () => {
  const T = ui(...ADM, { docs: [] }); T.nd.pinta(); await T.ac('apv-abrir', ''); T.ac('apv-todas'); T.els['ap-arq'] = { files: [{ name: 'assinada.pdf' }] }; T.els['ap-ref'] = { value: '' };
  await T.ac('apv-ok'); assert.equal(T.anexos.length, 1); assert.equal(T.anexos[0].cat, 'controle_aportes'); assert.equal(T.anexos[0].ref, 'ND B-0101, B-0103', 'referência automática = número das NDs marcadas');
  assert.deepEqual(limpa(T.chamadas), [{ a: 'aprovar', ids: ['n1', 'n3'], doc: 'dNovo' }], 'aprova com o documento recém-anexado (pelo id)');
  const U = ui(...ADM, { docs: [] }); U.nd.pinta(); await U.ac('apv-abrir', 'n1'); U.els['ap-arq'] = { files: [{ name: 'a.pdf' }] }; U.els['ap-ref'] = { value: '  Termo 09/2026  ' }; await U.ac('apv-ok'); assert.equal(U.anexos[0].ref, 'Termo 09/2026');
  const V = ui(...ADM, { docs: [] }); V.nd.pinta(); await V.ac('apv-abrir', 'n1'); V.els['ap-arq'] = { files: [] }; await V.ac('apv-ok'); assert.match(V.els['ap-er'].textContent, /Escolha o arquivo do documento assinado/); assert.equal(V.anexos.length, 0);
});

test('CK · se o documento novo subiu mas a aprovação falhou: avisa, não anexa de novo e deixa o documento já escolhido na lista', async () => {
  const T = ui(...ADM, { docs: [], aprovarErro: 'O banco recusou.' }); T.nd.pinta(); await T.ac('apv-abrir', 'n1'); T.els['ap-arq'] = { files: [{ name: 'a.pdf' }] }; T.els['ap-ref'] = { value: '' }; await T.ac('apv-ok');
  assert.equal(T.anexos.length, 1); assert.match(T.modal, /name="ap-modo" value="lista" checked/); assert.match(T.modal, /<option value="dNovo" selected>/); assert.match(T.els['ap-er'].textContent, /O documento foi anexado ao Doc Assinados, mas a aprovação não foi gravada: O banco recusou\./);
  assert.deepEqual(T.S.caixas.map(c => [c.value, c.checked]), [['n1', true], ['n3', false]], 'a marcação das NDs foi mantida');
  T.els['ap-doc'] = { value: 'dNovo' }; T.NDD.aprovar = async (ids, doc) => { T.chamadas.push({ a: 'ok', ids, doc }); return 1 }; await T.ac('apv-ok'); assert.equal(T.anexos.length, 1, 'o segundo clique não anexa de novo'); assert.equal(T.chamadas.at(-1).doc, 'dNovo');
});

test('CK · erro do banco ao aprovar fica na própria janela (ela continua aberta e o botão volta)', async () => {
  const T = ui(...ADM, { docs: DOCS(), aprovarErro: 'Sem permissão: só o administrador aprova NDs.' }); T.nd.pinta(); await T.ac('apv-abrir', 'n1'); T.els['ap-doc'] = { value: 'dA' }; T.els['ap-ok'] = { disabled: false }; await T.ac('apv-ok');
  assert.match(T.els['ap-er'].textContent, /só o administrador aprova NDs/); assert.match(T.modal, /Aprovar NDs/); assert.equal(T.els['ap-ok'].disabled, false);
});

test('CK · desfazer a aprovação: pede confirmação e só então chama o banco; a ND volta a aguardar', async () => {
  const T = ui(...ADM); T.nd.pinta(); T.ac('apv-desfazer', 'n2'); assert.equal(T.dlgs.length, 1); assert.match(T.dlgs[0].t, /Desfazer a aprovação da ND B-0102/); assert.match(T.dlgs[0].x, /O documento assinado continua no Doc Assinados/); assert.equal(T.chamadas.length, 0, 'nada antes de confirmar');
  await T.dlgs[0].fn(); assert.deepEqual(limpa(T.chamadas), [{ a: 'desaprovar', id: 'n2' }]); assert.equal(T.NDD.nd('n2').apv, false); assert.match(T.modal, /data-apv="aguardando"/);
});

test('CK · editar uma ND aprovada: aviso de que mudar o valor desfaz a aprovação; a ND não aprovada não tem o aviso; depois de salvar com outro valor a tela avisa', async () => {
  const T = ui(...ADM); T.nd.pinta(); T.ac('nd-ed', 'n2'); assert.match(T.modal, /data-apv-aviso/); assert.match(T.modal, /Se você mudar o <b>valor<\/b>, a aprovação é desfeita/);
  T.ac('nd-ed', 'n1'); assert.doesNotMatch(T.modal, /data-apv-aviso/);
  T.ac('nd-ed', 'n2'); ['nf-cid', 'nf-num', 'nf-emi', 'nf-comp', 'nf-nat', 'nf-v', 'nf-prev', 'nf-desc'].forEach(id => { T.els[id] = { value: '' } }); T.els['nf-ok'] = { disabled: false }; T.els['nf-arq'] = { files: [] };
  T.NDD.salvarND = async (id, x) => { const n = T.NDD.nd(id); n.apv = false; return { id } }; await T.ac('nd-salvar', 'n2'); assert.ok(T.avisos.some(a => /a aprovação da diretoria foi desfeita/.test(a.t)), JSON.stringify(T.avisos));
});

test('CK · o status novo tem tom e ícone próprios no código da tela, e o Excel/PDF usam o mesmo status (não há segundo cálculo)', () => {
  const src = ler('js/modulos/nd_aportes.js'); assert.match(src, /'Aguardando Aprovação': 'ind'/); assert.match(src, /s == 'Aguardando Aprovação' \? 'rel'/);
  assert.match(ler('js/core/nd_export.js'), /X\.status\(X\.ndById\.get\(n\.id\)\)/, 'a lista de NDs do Excel usa o mesmo cálculo de status');
  assert.doesNotMatch(ler('js/core/nd_export.js'), /Aguardando Aprovação/, 'o texto vem do cálculo, não é repetido na exportação');
});

test('CK · versão: scripts com o carimbo (nd_calculo/nd_dados da V70; nd_aportes foi atualizado de novo na V71); o SQL novo existe e não traz dado real nem chave secreta', () => {
  const idx = ler('index.html');
  ['nd_calculo.js', 'nd_dados.js'].forEach(f => assert.match(idx, new RegExp(f.replace('.', '\\.') + '\\?v=20261206-cq'), f));
  assert.match(idx, /nd_aportes\.js\?v=20261209-cs/, 'nd_aportes.js: carimbo da V72 (competência só no período da empresa)');
  const sql = ler('supabase/nd-aprovacao.sql'); assert.match(sql, /create or replace function public\.nd_aprovar/); assert.match(sql, /create or replace function public\.nd_desaprovar/); assert.doesNotMatch(sql, /eyJ[A-Za-z0-9_-]{20,}|sb_secret|service_role.*=|password\s*=/i);
});

/* ---------------------------------------------------------------- V71 · competência do documento anexado na janela de aprovação ---------------------------------------------------------------- */
const compSel = h => { const m = h.match(/<select id="ap-comp"[\s\S]*?<\/select>/); return m ? { opcoes: [...m[0].matchAll(/<option value="([^"]*)"/g)].map(x => x[1]), sel: (m[0].match(/<option value="([^"]*)" selected>/) || [])[1] } : null };

test('CL · janela de aprovação (documento novo): pede a competência do documento e sugere a mais recente entre as NDs marcadas', async () => {
  const A = ui(...ADM, { docs: [], comp: true }); A.nd.pinta(); await A.ac('apv-abrir', 'n1');
  let c = compSel(A.modal); assert.ok(c, 'campo Competência presente'); assert.equal(c.sel, '2026-09', 'aberta pela ND de setembro: sugere setembro'); assert.ok(c.opcoes.includes('2026-11') && c.opcoes.includes('2026-10'), 'o mês das NDs e os vizinhos estão na lista'); assert.equal(c.opcoes.length, 26, 'a lista é o período da empresa: 07/2026 a 08/2028'); assert.equal(c.opcoes[0], '2026-07'); assert.equal(c.opcoes.at(-1), '2028-08'); assert.ok(!c.opcoes.includes('2026-06') && !c.opcoes.includes('2023-12'), 'nenhuma data antiga'); assert.match(A.modal, /Competência do documento/);
  const B = ui(...ADM, { docs: [], comp: true }); B.nd.pinta(); await B.ac('apv-abrir', ''); c = compSel(B.modal); assert.equal(c.sel, '2026-11', 'sem ND marcada: a mais recente entre as que aguardam (a de outubro já está aprovada)');
  const C = ui(...ADM, { docs: [], comp: false }); C.nd.pinta(); await C.ac('apv-abrir', 'n1'); assert.equal(compSel(C.modal), null, 'sem o SQL docs-competencia.sql o campo não existe'); assert.doesNotMatch(C.modal, /ap-comp/);
});

test('CL · janela de aprovação: a competência sugerida acompanha as NDs marcadas, até o administrador escolher uma', async () => {
  const T = ui(...ADM, { docs: [], comp: true }); T.nd.pinta(); await T.ac('apv-abrir', 'n1');
  const ops = [{ value: '2026-08' }, { value: '2026-09' }, { value: '2026-10' }, { value: '2026-11' }, { value: '2026-12' }];
  T.els['ap-comp'] = { value: '2026-09', options: ops };
  T.S.caixas.find(x => x.value == 'n3').checked = true; T.ac('apv-sel'); assert.equal(T.els['ap-comp'].value, '2026-11', 'marcou a ND de novembro: a sugestão sobe para novembro');
  T.S.caixas.find(x => x.value == 'n3').checked = false; T.ac('apv-sel'); assert.equal(T.els['ap-comp'].value, '2026-09', 'desmarcou: volta para setembro');
  T.els['ap-comp'].value = '2026-12'; T.ac('apv-comp'); T.S.caixas.find(x => x.value == 'n3').checked = true; T.ac('apv-sel'); assert.equal(T.els['ap-comp'].value, '2026-12', 'depois que o administrador escolheu, a escolha dele não é trocada');
  T.ac('apv-todas'); T.ac('apv-limpar'); assert.equal(T.els['ap-comp'].value, '2026-12');
});

test('CL · janela de aprovação: ao aprovar com documento novo a competência vai junto; competência inválida/vazia bloqueia antes de enviar', async () => {
  const T = ui(...ADM, { docs: [], comp: true }); T.nd.pinta(); await T.ac('apv-abrir', 'n1'); T.els['ap-arq'] = { files: [{ name: 'assinada.pdf' }] }; T.els['ap-ref'] = { value: '' }; T.els['ap-comp'] = { value: '2026-10' };
  await T.ac('apv-ok'); assert.equal(T.anexos.length, 1); assert.equal(T.anexos[0].comp, '2026-10'); assert.equal(T.anexos[0].cat, 'controle_aportes'); assert.deepEqual(limpa(T.chamadas), [{ a: 'aprovar', ids: ['n1'], doc: 'dNovo' }]);
  for (const ruim of ['', '2026-13', 'lixo']) {
    const U = ui(...ADM, { docs: [], comp: true }); U.nd.pinta(); await U.ac('apv-abrir', 'n1'); U.els['ap-arq'] = { files: [{ name: 'a.pdf' }] }; U.els['ap-ref'] = { value: '' }; U.els['ap-comp'] = { value: ruim }; await U.ac('apv-ok');
    assert.match(U.els['ap-er'].textContent, /Escolha a competência do documento/, JSON.stringify(ruim)); assert.equal(U.anexos.length, 0, 'nada é anexado'); assert.equal(U.chamadas.length, 0, 'nem aprovado');
  }
  const V = ui(...ADM, { docs: [], comp: false }); V.nd.pinta(); await V.ac('apv-abrir', 'n1'); V.els['ap-arq'] = { files: [{ name: 'a.pdf' }] }; V.els['ap-ref'] = { value: '' }; await V.ac('apv-ok'); assert.equal(V.anexos[0].comp, undefined, 'sem o SQL: anexa como sempre, sem competência');
});

test('CL · janela de aprovação (documento da lista): cada opção mostra a competência do documento quando o recurso está instalado', async () => {
  const docs = DOCS().map(d => d.id == 'dA' ? { ...d, comp: '2026-09' } : d.id == 'dB' ? { ...d, comp: '' } : { ...d, comp: '' });
  const A = ui(...ADM, { docs, comp: true }); A.nd.pinta(); await A.ac('apv-abrir', 'n1');
  assert.match(A.modal, /nd-assinada-A\.pdf · Ref\.: Termo 01 · Competência Setembro\/2026 · anexado em/); assert.doesNotMatch(A.modal, /nd-assinada-B\.pdf[^<]*Competência/, 'sem competência: não mostra nada');
  const B = ui(...ADM, { docs, comp: false }); B.nd.pinta(); await B.ac('apv-abrir', 'n1'); assert.doesNotMatch(B.modal, /Competência Setembro/);
});

test('CL · janela de aprovação: NDs de competência fora do período da empresa não levam a sugestão para fora da lista (cai no mês de hoje, dentro de 07/2026–08/2028)', async () => {
  const T = ui(...ADM, { docs: [], comp: true }); T.NDD.NOTAS.forEach(n => { n.comp = '2026-05-01' }); T.nd.pinta(); await T.ac('apv-abrir', '');
  const h = new Date(), m = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0'), esperado = m < '2026-07' ? '2026-07' : m > '2028-08' ? '2028-08' : m, c = compSel(T.modal);
  assert.ok(c, 'o campo existe'); assert.equal(c.sel, esperado, 'sugere o mês de hoje (dentro do período) e não um mês antigo'); assert.ok(c.opcoes.includes(c.sel) && c.opcoes.length === 26 && !c.opcoes.includes('2026-05'));
});
