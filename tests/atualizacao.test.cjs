'use strict';
/* Atualização do site · js/core/atualizacao.js (sem navegador e sem rede): ordem das versões, leitura da versão do index.html, a DECISÃO (o que fazer diante da última atualização publicada)
   e o fluxo de conferência (primeira visita, aviso, "Depois", contagem, espera pelo servidor, falta do SQL), com um Supabase e um armazenamento de mentira. Nenhum dado real. */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const ATU = require(path.join(__dirname, '..', 'js/core/atualizacao.js'));

test('cmp: ordem natural das versões', () => {
  const c = ATU.cmp.bind(ATU);
  assert.equal(c('v61', 'v61'), 0); assert.equal(c('v61', 'v62'), -1); assert.equal(c('v62', 'v61'), 1);
  assert.equal(c('v9', 'v10'), -1, 'número, não texto'); assert.equal(c('v100', 'v99'), 1);
  assert.equal(c('v61', 'v61.2'), -1); assert.equal(c('20261204-cf', '20261204-cg'), -1); assert.equal(c('20261205-aa', '20261204-zz'), 1);
  assert.equal(c('', 'v1'), -1); assert.equal(c(null, undefined), 0);
});

test('lerBuild: acha a versão no index.html (aspas simples ou duplas, qualquer posição)', () => {
  assert.equal(ATU.lerBuild('<head><meta charset="utf-8">\n<meta name="csd-build" content="v61">\n<title>x</title>'), 'v61');
  assert.equal(ATU.lerBuild("<META NAME='csd-build' CONTENT=' v7 '>"), 'v7', 'aspas simples, maiúsculas e espaços nas pontas');
  assert.equal(ATU.lerBuild('<html><head></head>'), ''); assert.equal(ATU.lerBuild(null), ''); assert.equal(ATU.lerBuild('<meta name="outra" content="v1">'), '');
});

const U = (id, o = {}) => ({ id, versao: 'v61', forcar: false, mensagem: '', ...o });
const D = (o) => ATU.decidir({ tent: 0, inicio: false, build: 'v61', base: 5, ...o });

test('decidir: nada a fazer', () => {
  assert.deepEqual(D({ ult: null }), { a: 'nada' }, 'sem publicação nenhuma');
  assert.deepEqual(D({ ult: U(5) }), { a: 'nada' }, 'já aplicou a última');
  assert.deepEqual(D({ ult: U(4) }), { a: 'nada' }, 'base maior que a última (linha antiga apagada): nada');
  assert.deepEqual(D({ ult: U(5), build: 'v62' }), { a: 'nada' }, 'página MAIS NOVA que a publicada (deploy sem clicar no botão) está em dia');
  assert.deepEqual(D({ ult: U(5, { versao: '' }), build: '' }), { a: 'nada' }, 'sem informação de versão e já aplicada');
});

test('decidir: primeira visita deste navegador já nasce em dia (e só guarda o número)', () => {
  assert.deepEqual(D({ ult: U(9), base: null }), { a: 'nada', gravar: 9 });
  assert.deepEqual(D({ ult: U(9), base: null, inicio: true }), { a: 'nada', gravar: 9 });
  assert.deepEqual(D({ ult: U(9), base: null, build: 'v60' }), { a: 'avisar' }, 'primeira visita com página mais antiga que a publicada NÃO é "em dia"');
  assert.deepEqual(D({ ult: U(9), base: null, build: 'v60', inicio: true }), { a: 'auto' });
});

test('decidir: atualização nova', () => {
  assert.deepEqual(D({ ult: U(6), inicio: true }), { a: 'auto' }, 'ao abrir o site: atualiza direto');
  assert.deepEqual(D({ ult: U(6) }), { a: 'avisar' }, 'em uso: aviso com botão');
  assert.deepEqual(D({ ult: U(6, { forcar: true }) }), { a: 'contagem' }, 'em uso e automática: contagem');
  assert.deepEqual(D({ ult: U(6, { forcar: true }), inicio: true }), { a: 'auto' });
  assert.deepEqual(D({ ult: U(6, { versao: '' }), build: '' }), { a: 'avisar' }, 'sem versão: vale só o número');
  assert.deepEqual(D({ ult: U(6), build: 'v62' }), { a: 'avisar' }, 'nova pelo número mesmo com página mais nova (o administrador pediu)');
});

test('decidir: página mais antiga que a publicada (cache) e o servidor atrasado', () => {
  assert.deepEqual(D({ ult: U(5), build: 'v60' }), { a: 'avisar' }, 'em uso, mesmo número mas versão velha: avisa');
  assert.deepEqual(D({ ult: U(5), build: 'v60', inicio: true }), { a: 'auto' });
  assert.deepEqual(D({ ult: U(6), build: 'v60', tent: 1 }), { a: 'aguardar' }, 'recarregou e continua velha: o servidor ainda não publicou');
  assert.deepEqual(D({ ult: U(6), build: 'v60', tent: 2 }), { a: 'aguardar' });
  assert.deepEqual(D({ ult: U(6), build: 'v60', tent: 3 }), { a: 'desistir' }, 'depois de 3 tentativas: avisa e para (sem laço)');
  assert.deepEqual(D({ ult: U(6), build: 'v61', tent: 3, base: 6 }), { a: 'nada' }, 'depois que a versão chega, acabou');
  assert.deepEqual(D({ ult: U(6), build: 'v61', tent: 1, base: 6 }), { a: 'nada' });
});

/* ---------- fluxo de conferência, com Supabase e armazenamento de mentira ---------- */
function ambiente(rows, opt = {}) {
  const ls = {}, ss = {}, log = { atualizar: 0, mostra: [], oculta: 0 };
  global.localStorage = { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v) } };
  global.sessionStorage = { getItem: k => (k in ss ? ss[k] : null), setItem: (k, v) => { ss[k] = String(v) } };
  global.performance = { now: opt.agora || (() => 1e6) };
  let consultas = 0;
  global.sb_ = { from: () => { const b = { select: () => b, order: () => b, limit: () => b, then: (res, rej) => { consultas++; return Promise.resolve(opt.erro ? { data: null, error: opt.erro } : { data: (typeof rows == 'function' ? rows() : rows).slice(0, 1), error: null }).then(res, rej) } }; return b }, channel: () => ({ on() { return this }, subscribe() { return this } }), removeChannel() { } };
  const a = Object.create(ATU); a._on = true; a._k = ''; a.build = () => opt.build || 'v61'; a.CAP = 3;
  a.atualizar = async function () { log.atualizar++; this.gravaBase(this.ult.id); this.contaTentativa(this.ult) };
  a.mostra = o => log.mostra.push(o); a.oculta = () => { log.oculta++ };
  return { a, ls, ss, log, consultas: () => consultas };
}
const dorme = ms => new Promise(r => setTimeout(r, ms));

test('fluxo: primeira visita guarda o número e não avisa; a próxima publicação avisa', async () => {
  const rows = [{ id: 7, versao: 'v61', forcar: false, mensagem: '' }], e = ambiente(() => rows);
  await e.a.verificar(true, true); assert.equal(e.ls.csd_atu_visto, '7'); assert.equal(e.log.atualizar, 0); assert.equal(e.log.mostra.length, 0);
  e.a.base = e.a.lerBase(); rows.unshift({ id: 8, versao: 'v61', forcar: false, mensagem: 'Novo módulo' });
  await e.a.verificar(false, true); assert.deepEqual(e.log.mostra, [{ tipo: 'avisar', msg: 'Novo módulo' }]); assert.equal(e.log.atualizar, 0, 'em uso: só avisa');
});

test('fluxo: ainda não existe publicação → base 0 → a primeira publicação é "nova"', async () => {
  const rows = [], e = ambiente(() => rows);
  await e.a.verificar(true, true); assert.equal(e.ls.csd_atu_visto, '0'); assert.equal(e.log.mostra.length, 0);
  rows.unshift({ id: 1, versao: 'v61', forcar: false, mensagem: '' }); await e.a.verificar(false, true); assert.equal(e.log.mostra[0].tipo, 'avisar');
});

test('fluxo: site aberto depois da publicação atualiza direto (e não entra em laço)', async () => {
  const rows = [{ id: 9, versao: 'v61', forcar: false, mensagem: '' }], e = ambiente(() => rows); e.ls.csd_atu_visto = '8'; e.a.base = e.a.lerBase();
  await e.a.verificar(true, true); assert.equal(e.log.atualizar, 1); assert.equal(e.ls.csd_atu_visto, '9');
  const e2 = ambiente(() => rows); e2.ls.csd_atu_visto = '9'; e2.a.base = e2.a.lerBase(); await e2.a.verificar(true, true); assert.equal(e2.log.atualizar, 0, 'depois de atualizar, a próxima abertura não recarrega');
});

test('fluxo: servidor atrasado → espera, tenta de novo e desiste depois de 3', async () => {
  const rows = [{ id: 9, versao: 'v61', forcar: false, mensagem: '' }], e = ambiente(() => rows, { build: 'v60' }); e.ls.csd_atu_visto = '8'; e.a.base = e.a.lerBase(); e.a.ESPERA = 20;
  await e.a.verificar(true, true); assert.equal(e.log.atualizar, 1, '1ª: ao abrir');
  await e.a.verificar(true, true); assert.equal(e.log.mostra.at(-1).tipo, 'aguardar'); await dorme(60); assert.equal(e.log.atualizar, 2, '2ª: depois da espera');
  e.a._busy = false; await e.a.verificar(true, true); assert.equal(e.log.mostra.at(-1).tipo, 'aguardar'); await dorme(60); assert.equal(e.log.atualizar, 3, '3ª');
  await e.a.verificar(true, true); assert.equal(e.log.mostra.at(-1).tipo, 'desistir'); await dorme(60); assert.equal(e.log.atualizar, 3, 'depois da 3ª não tenta mais sozinho');
});

test('fluxo: "atualizar sozinho" faz contagem regressiva e atualiza no fim; nova publicação reinicia', async () => {
  const rows = [{ id: 9, versao: 'v61', forcar: true, mensagem: 'x' }], e = ambiente(() => rows); e.ls.csd_atu_visto = '8'; e.a.base = e.a.lerBase(); e.a.CONTAGEM = 2;
  await e.a.verificar(false, true); const n0 = e.log.mostra.length; assert.equal(e.log.mostra[0].tipo, 'contagem'); assert.equal(e.log.mostra[0].n, 2);
  await e.a.verificar(false, true); assert.equal(e.log.mostra.length, n0, 'conferir de novo não reinicia a contagem');
  await dorme(2300); assert.deepEqual(e.log.mostra.map(m => m.n), [2, 1, 0]); assert.equal(e.log.atualizar, 1);
});

test('fluxo: "Depois" silencia o aviso daquela atualização por um tempo; outra atualização avisa na hora', async () => {
  let t = 1e6; const rows = [{ id: 9, versao: 'v61', forcar: false, mensagem: '' }], e = ambiente(() => rows, { agora: () => t }); e.ls.csd_atu_visto = '8'; e.a.base = e.a.lerBase();
  await e.a.verificar(false, true); assert.equal(e.log.mostra.length, 1);
  e.a._sil = { id: 9, ate: t + 600000 }; await e.a.verificar(false, true); assert.equal(e.log.mostra.length, 1, 'silenciado');
  t += 600001; await e.a.verificar(false, true); assert.equal(e.log.mostra.length, 2, 'passado o tempo, volta');
  e.a._sil = { id: 9, ate: t + 600000 }; rows.unshift({ id: 10, versao: 'v61', forcar: false, mensagem: '' }); await e.a.verificar(false, true); assert.equal(e.log.mostra.length, 3, 'outra atualização não fica silenciada');
});

test('fluxo: sem o SQL (tabela inexistente) tudo fica quieto e não consulta mais', async () => {
  const e = ambiente([], { erro: { code: '42P01', message: 'relation "public.app_atualizacoes" does not exist' } });
  await e.a.verificar(true, true); assert.equal(e.a.falta, true); const n = e.consultas(); await e.a.verificar(false, true); assert.equal(e.consultas(), n); assert.equal(e.log.atualizar + e.log.mostra.length, 0);
  const e2 = ambiente([], { erro: { code: 'PGRST205', message: "Could not find the table 'public.app_atualizacoes' in the schema cache" } }); await e2.a.verificar(true, true); assert.equal(e2.a.falta, true);
  const e3 = ambiente([], { erro: { code: '', message: 'Failed to fetch' } }); await e3.a.verificar(true, true); assert.equal(e3.a.falta, false, 'erro de rede é passageiro: tenta de novo depois');
});

test('fluxo: aviso que chega durante uma conferência não se perde', async () => {
  const rows = [{ id: 7, versao: 'v61', forcar: false, mensagem: '' }], e = ambiente(() => rows); e.ls.csd_atu_visto = '7'; e.a.base = 7;
  const p = e.a.verificar(false, true); rows.unshift({ id: 8, versao: 'v61', forcar: false, mensagem: '' }); e.a.verificar(false, true); await p; await dorme(20);
  assert.equal(e.consultas(), 2, 'conferiu de novo ao terminar'); assert.equal(e.log.mostra.at(-1).tipo, 'avisar');
});

test('texto do aviso: mensagem em linha própria, explicação por caso e HTML escapado', () => {
  assert.deepEqual(ATU.texto({ tipo: 'avisar', msg: '' }), { t: 'Nova versão do site disponível.', m: '', d: 'Atualize para usar a versão mais recente.' });
  assert.equal(ATU.texto({ tipo: 'avisar', msg: 'Novo módulo' }).m, 'Novo módulo');
  const c = ATU.texto({ tipo: 'contagem', msg: 'Novo', n: 42 }); assert.equal(c.m, 'Novo'); assert.match(c.d, /será atualizada em 42 s/);
  assert.match(ATU.texto({ tipo: 'aguardar' }).d, /chegando ao servidor/); assert.match(ATU.texto({ tipo: 'desistir' }).d, /Aguarde alguns minutos/); assert.equal(ATU.texto({ tipo: 'atualizando' }).d, '');
  assert.equal(ATU.esc('<img src=x onerror="a">&\''), '&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;');
});
