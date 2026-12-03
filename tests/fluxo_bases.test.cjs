/* Pedido BX · Programação Financeira Quadrimestral: bases em Excel anexadas (js/core/fluxo_bases_dados.js · FBA).
   A lista vem da MAIS RECENTE para a mais antiga; só planilha do Excel (.xlsx, .xlsm, .xls) de até 50 MB; anexar sobe o arquivo e grava o registro (se o registro falhar, o arquivo é desfeito);
   excluir tira o registro e depois o arquivo (este em melhor esforço); mensagens do banco/armazenamento em português. O banco é um cliente Supabase simulado em memória. */
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path'), { webcrypto } = require('node:crypto');
const root = path.join(__dirname, '..');

function carga({ linhas = [], errLista = null, errUpload = null, errInsert = null, errDelete = null, semLinhaNoDelete = false, errRemove = false, errDown = null } = {}) {
  const log = { up: [], ins: [], del: [], rm: [], down: [], saved: [], from: [] }, db = { linhas: linhas.map(r => ({ ...r })) }, arq = {};
  const cli = {
    from: t => {
      log.from.push(t); let op = 'sel', val = null, id = null;
      const b = {
        select() { return b }, order() { return b }, single() { return b }, eq(c, v) { id = v; return b }, insert(x) { op = 'ins'; val = x; return b }, delete() { op = 'del'; return b },
        then(res, rej) {
          let out;
          if (op == 'sel') out = errLista ? { data: null, error: errLista } : { data: db.linhas.map(r => ({ ...r })), error: null };
          else if (op == 'ins') { log.ins.push(val); if (errInsert) out = { data: null, error: errInsert }; else { const r = { id: 'id-' + (db.linhas.length + 1), criado_por_nome: 'Ana Admin', criado_em: '2026-12-02T10:00:00Z', ...val }; db.linhas.push(r); out = { data: { ...r }, error: null } } }
          else { log.del.push(id); if (errDelete) out = { data: null, error: errDelete }; else { const alvo = semLinhaNoDelete ? [] : db.linhas.filter(r => r.id == id); db.linhas = db.linhas.filter(r => semLinhaNoDelete || r.id != id); out = { data: alvo, error: null } } }
          return Promise.resolve(out).then(res, rej)
        }
      }; return b
    },
    storage: { from: bk => ({
      upload: async (p, f, o) => { log.up.push([bk, p, f, o]); if (errUpload) return { error: errUpload }; arq[p] = f; return { error: null } },
      remove: async ps => { log.rm.push([bk, ps]); if (errRemove) throw new Error('falha de rede'); ps.forEach(p => delete arq[p]); return { data: [], error: null } },
      download: async p => { log.down.push([bk, p]); return errDown ? { data: null, error: errDown } : arq[p] ? { data: arq[p], error: null } : { data: null, error: { message: 'Object not found' } } }
    }) }
  };
  const ctx = { window: {}, self: { crypto: webcrypto }, sb_: cli, saveAs: async (n, d) => { log.saved.push([n, d]) }, console };
  vm.createContext(ctx);
  for (const a of ['js/core/reidi_docs_dados.js', 'js/core/fluxo_bases_dados.js']) vm.runInContext(fs.readFileSync(path.join(root, a), 'utf8') + (a.includes('fluxo') ? '\nwindow.FBA=FBA;' : '\nwindow.RDOC=RDOC;'), ctx);
  return { FBA: ctx.window.FBA, RDOC: ctx.window.RDOC, log, db, arq };
}
const J = x => JSON.parse(JSON.stringify(x));   /* objetos criados dentro da VM têm outro protótipo: compara pelo JSON */
const F = (nome, size = 1000) => ({ name: nome, size });
const L = (id, nome, em, extra = {}) => ({ id, nome, path: '0'.repeat(32 - id.length) + id + '.xlsx', tipo: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: 100, criado_por_nome: 'Ana', criado_em: em, ...extra });
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', XLSM = 'application/vnd.ms-excel.sheet.macroEnabled.12', XLS = 'application/vnd.ms-excel';

test('BX · validar: só planilha do Excel (.xlsx .xlsm .xls), não vazia e de até 50 MB', () => {
  const { FBA } = carga();
  for (const n of ['a.xlsx', 'A.XLSX', 'Fluxo.xlsm', 'velha.xls', 'Base nov. 2026.xlsx']) assert.equal(FBA.validar(F(n)), '', n);
  for (const n of ['a.csv', 'a.pdf', 'a.xlsb', 'a.xlsx.exe', 'xlsx', 'a', '.xlsx.txt', 'a.xlsm.zip']) assert.match(FBA.validar(F(n)), /Tipo de arquivo não aceito.*\.xlsx, \.xlsm ou \.xls/, n);
  assert.equal(FBA.validar(null), 'Selecione o arquivo.');
  assert.equal(FBA.validar(F('a.xlsx', 0)), 'O arquivo está vazio.');
  assert.equal(FBA.validar(F('a.xlsx', 1)), '');
  assert.equal(FBA.validar(F('a.xlsx', 50 * 1024 * 1024)), '', 'exatamente 50 MB cabe');
  assert.match(FBA.validar(F('a.xlsx', 50 * 1024 * 1024 + 1)), /50,0 MB e passa do limite de 50 MB/, '50 MB + 1 byte não');
  assert.match(FBA.validar(F('a.xlsx', 80 * 1024 * 1024)), /80,0 MB e passa do limite de 50 MB/);
});

test('BX · mensagens do banco e do armazenamento em português', () => {
  const { FBA } = carga(), m = e => FBA.msg(e);
  assert.match(m({ code: 'PGRST205', message: "Could not find the table 'public.fluxo_bases_anexadas' in the schema cache" }), /fluxo-bases-anexadas\.sql/);
  assert.match(m({ code: '42P01', message: 'relation "public.fluxo_bases_anexadas" does not exist' }), /não foram instaladas.*fluxo-bases-anexadas\.sql/);
  assert.match(m({ message: 'Bucket not found' }), /armazenamento das bases.*fluxo-bases-anexadas\.sql/);
  assert.match(m({ message: 'violates check constraint "fluxo_bases_anexadas_nome_check"' }), /1 a 200 caracteres/);
  assert.match(m({ message: 'violates check constraint "fluxo_bases_anexadas_tipo_check"' }), /\.xlsx, \.xlsm ou \.xls/);
  assert.match(m({ message: 'violates check constraint "fluxo_bases_anexadas_path_check"' }), /\.xlsx, \.xlsm ou \.xls/);
  assert.match(m({ message: 'mime type text/plain is not supported' }), /\.xlsx, \.xlsm ou \.xls/);
  assert.match(m({ message: 'violates check constraint "fluxo_bases_anexadas_bytes_check"' }), /limite de 50 MB/);
  assert.match(m({ message: 'The object exceeded the maximum allowed size' }), /limite de 50 MB/);
  assert.match(m({ message: 'new row violates row-level security policy', code: '42501' }), /Sem permissão/);
  assert.match(m(new TypeError('Failed to fetch')), /Sem conexão/);
  assert.match(m({ message: 'JWT expired' }), /sessão expirou/);
  assert.equal(m('texto solto'), 'texto solto');
  assert.equal(m(null), 'Falha inesperada.');
});

test('BX · a lista sai da MAIS RECENTE para a mais antiga (mesmo que o banco devolva ao contrário) e o empate é estável', async () => {
  const { FBA, log } = carga({ linhas: [L('a', 'Antiga.xlsx', '2026-11-01T10:00:00Z'), L('c', 'Nova.xlsx', '2026-12-01T10:00:00Z'), L('b', 'Meio.xlsx', '2026-11-15T10:00:00Z'), L('e', 'Empate B.xlsx', '2026-12-01T10:00:00Z'), L('d', 'Empate A.xlsx', '2026-12-01T10:00:00Z')] });
  const r = await FBA.carregar();
  assert.deepEqual(r.map(x => x.nome), ['Empate A.xlsx', 'Empate B.xlsx', 'Nova.xlsx', 'Meio.xlsx', 'Antiga.xlsx'], 'mais recente primeiro; no mesmo instante: nome A→Z');
  assert.equal(FBA.ok, true); assert.equal(FBA.falta, false); assert.deepEqual(J(log.from), ['fluxo_bases_anexadas']);
  const x = r[2]; assert.deepEqual({ ...x }, { id: 'c', nome: 'Nova.xlsx', path: x.path, tipo: XLSX, bytes: 100, por: 'Ana', em: '2026-12-01T10:00:00Z' });
  const { FBA: F2 } = carga({ linhas: [L('x2', 'Mesmo.xlsx', '2026-12-01T10:00:00Z'), L('x1', 'Mesmo.xlsx', '2026-12-01T10:00:00Z')] });
  assert.deepEqual((await F2.carregar()).map(x => x.id), ['x1', 'x2'], 'mesmo nome e instante: pelo id');
});

test('BX · carregar: lista vazia é válida; erro vira mensagem em português e marca “falta o SQL”', async () => {
  const { FBA } = carga(); assert.deepEqual(await FBA.carregar(), []); assert.equal(FBA.ok, true);
  const { FBA: F2 } = carga({ errLista: { code: 'PGRST205', message: "Could not find the table 'public.fluxo_bases_anexadas'" } });
  await assert.rejects(() => F2.carregar(), /fluxo-bases-anexadas\.sql/); assert.equal(F2.ok, false); assert.equal(F2.falta, true); assert.match(F2.erro, /instaladas/);
  const { FBA: F3 } = carga({ errLista: new TypeError('Failed to fetch') });
  await assert.rejects(() => F3.carregar(), /Sem conexão/); assert.equal(F3.falta, false);
  const F4 = carga().FBA; F4.cli = () => null; await assert.rejects(() => F4.carregar(), /Supabase não configurado/);
});

test('BX · anexar: sobe o arquivo (nunca sobrescreve), grava o registro e a base nova fica no TOPO da lista', async () => {
  const { FBA, log, arq } = carga({ linhas: [L('a', 'Antiga.xlsx', '2026-11-01T10:00:00Z')] }); await FBA.carregar();
  const f1 = F('Fluxo de Caixa Quadrimestral.xlsm', 5000), d = await FBA.anexar(f1);
  assert.equal(log.up.length, 1); const [bk, p, arquivo, o] = log.up[0];
  assert.equal(bk, 'fluxo-bases'); assert.match(p, /^[0-9a-f]{32}\.xlsm$/); assert.equal(arquivo, f1); assert.deepEqual({ ...o }, { contentType: XLSM, cacheControl: '3600', upsert: false });
  assert.deepEqual({ ...log.ins[0] }, { nome: 'Fluxo de Caixa Quadrimestral.xlsm', path: p, tipo: XLSM, bytes: 5000 });
  assert.equal(d.nome, 'Fluxo de Caixa Quadrimestral.xlsm'); assert.equal(d.por, 'Ana Admin'); assert.ok(arq[p]);
  assert.deepEqual(FBA.L.map(x => x.nome), ['Fluxo de Caixa Quadrimestral.xlsm', 'Antiga.xlsx'], 'a recém-anexada é a primeira');
  await FBA.anexar(F('b.xlsx', 10)); await FBA.anexar(F('c.xls', 10));
  assert.deepEqual(log.up.slice(1).map(u => [u[3].contentType, /\.(xlsx|xls)$/.exec(u[1])[1]]), [[XLSX, 'xlsx'], [XLS, 'xls']], 'o tipo vem da extensão');
  assert.equal(new Set(log.up.map(u => u[1])).size, 3, 'um caminho novo a cada envio (nada é sobrescrito)');
  assert.equal(FBA.L.length, 4);
});

test('BX · anexar: nome limpo (barras e caracteres de controle), extensão em maiúsculas e arquivo inválido nem chega ao servidor', async () => {
  const { FBA, log } = carga();
  await FBA.anexar(F('pasta\\sub/Base\tnov.XLSX', 10)); assert.equal(log.ins[0].nome, 'pasta_sub_Base_nov.XLSX'); assert.match(log.up[0][1], /\.xlsx$/); assert.equal(log.ins[0].tipo, XLSX);
  await FBA.anexar(F('x'.repeat(300) + '.xlsx', 10)); assert.ok(log.ins[1].nome.length <= 150 && log.ins[1].nome.endsWith('.xlsx'), 'nome enorme: fica o final (com a extensão)');
  const n = log.up.length;
  await assert.rejects(() => FBA.anexar(F('a.pdf', 10)), /Tipo de arquivo não aceito/); await assert.rejects(() => FBA.anexar(F('a.xlsx', 0)), /vazio/); await assert.rejects(() => FBA.anexar(F('a.xlsx', 51 * 1024 * 1024)), /limite de 50 MB/); await assert.rejects(() => FBA.anexar(null), /Selecione/);
  assert.equal(log.up.length, n); assert.equal(log.ins.length, 2);
});

test('BX · anexar: se o registro falhar o arquivo enviado é desfeito; se o envio falhar nada é gravado', async () => {
  const a = carga({ errInsert: { message: 'new row violates row-level security policy', code: '42501' } });
  await assert.rejects(() => a.FBA.anexar(F('a.xlsx', 10)), /Sem permissão/);
  assert.equal(a.log.rm.length, 1); assert.deepEqual(J(a.log.rm[0][1]), [a.log.up[0][1]], 'o arquivo órfão foi removido'); assert.equal(Object.keys(a.arq).length, 0); assert.equal(a.FBA.L.length, 0);
  const b = carga({ errUpload: { message: 'The object exceeded the maximum allowed size' } });
  await assert.rejects(() => b.FBA.anexar(F('a.xlsx', 10)), /limite de 50 MB/); assert.equal(b.log.ins.length, 0, 'sem arquivo, sem registro'); assert.equal(b.log.rm.length, 0);
  const c = carga({ errUpload: new TypeError('Failed to fetch') }); await assert.rejects(() => c.FBA.anexar(F('a.xlsx', 10)), /Sem conexão/); assert.equal(c.log.ins.length, 0);
  const d = carga({ errInsert: { message: 'violates check constraint "fluxo_bases_anexadas_tipo_check"' }, errRemove: true });
  await assert.rejects(() => d.FBA.anexar(F('a.xlsx', 10)), /\.xlsx, \.xlsm ou \.xls/, 'a falha em desfazer o arquivo não esconde o erro verdadeiro');
});

test('BX · excluir: tira o registro e depois o arquivo; a lista fica sem ela', async () => {
  const { FBA, log } = carga({ linhas: [L('a', 'Antiga.xlsx', '2026-11-01T10:00:00Z'), L('b', 'Nova.xlsx', '2026-12-01T10:00:00Z')] }); await FBA.carregar();
  const alvo = FBA.L.find(x => x.id == 'b'); await FBA.excluir('b');
  assert.deepEqual(J(log.del), ['b']); assert.deepEqual(J(log.rm), [['fluxo-bases', [alvo.path]]]); assert.deepEqual(FBA.L.map(x => x.id), ['a']);
});

test('BX · excluir: base que já não existe (ou sem permissão = 0 linhas) avisa, relê a lista e NÃO mexe no arquivo; erro do banco aparece; falha ao apagar o arquivo não desfaz', async () => {
  const a = carga({ linhas: [L('a', 'A.xlsx', '2026-11-01T10:00:00Z')], semLinhaNoDelete: true }); await a.FBA.carregar();
  await assert.rejects(() => a.FBA.excluir('a'), /A base já tinha sido excluída ou você não tem permissão/); assert.equal(a.log.rm.length, 0);
  await assert.rejects(() => a.FBA.excluir('nao-existe'), /A base já tinha sido excluída/);
  const b = carga({ linhas: [L('a', 'A.xlsx', '2026-11-01T10:00:00Z')], errDelete: { message: 'permission denied for table', code: '42501' } }); await b.FBA.carregar();
  await assert.rejects(() => b.FBA.excluir('a'), /Sem permissão/); assert.equal(b.FBA.L.length, 1); assert.equal(b.log.rm.length, 0);
  const c = carga({ linhas: [L('a', 'A.xlsx', '2026-11-01T10:00:00Z')], errRemove: true }); await c.FBA.carregar();
  await c.FBA.excluir('a'); assert.equal(c.FBA.L.length, 0, 'o registro saiu mesmo que o arquivo não tenha podido ser apagado');
});

test('BX · baixar: entrega o arquivo com o nome da base; erro do armazenamento aparece em português', async () => {
  const x = carga(); const d = await x.FBA.anexar(F('Fluxo.xlsm', 10));
  await x.FBA.baixar(d); assert.equal(x.log.saved.length, 1); assert.equal(x.log.saved[0][0], 'Fluxo.xlsm'); assert.equal(x.log.down[0][0], 'fluxo-bases'); assert.equal(x.log.down[0][1], d.path);
  const y = carga({ errDown: { message: 'Object not found' } }); await assert.rejects(() => y.FBA.baixar({ nome: 'a.xlsx', path: 'z.xlsx' }), /Object not found/); assert.equal(y.log.saved.length, 0);
  const z = carga({ errDown: new TypeError('Failed to fetch') }); await assert.rejects(() => z.FBA.baixar({ nome: 'a.xlsx', path: 'z.xlsx' }), /Sem conexão/);
});
