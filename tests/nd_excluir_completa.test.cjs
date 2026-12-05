'use strict';
/* Controle N.D. e Aportes · NDD.excluirNDcompleta (js/core/nd_dados.js): excluir a ND JUNTO com os pagamentos lançados nela.
   O banco de mentira reproduz a regra de verdade: a ND com pagamento NÃO sai (chave estrangeira "restrict"), então os pagamentos têm de sair primeiro.
   Dados 100% fictícios. */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
global.XLSX = { read: b => b, utils: { sheet_to_json: ws => ws } };
global.NDC = require(path.join(__dirname, '..', 'js/core/nd_calculo.js'));
const NDD = require(path.join(__dirname, '..', 'js/core/nd_dados.js'));

const nd = (id, cid, num, comp, v, extra) => ({ id, cid, num, emi: comp, comp, nat: 'Pessoal', desc: '', v, prev: '', path: '', anome: '', abytes: 0, aem: '', apor: '', ant: [], cn: '', ce: '', an: '', ae: '', orig: 'manual', ...extra });

/* banco de mentira: db = { notas: [{id}], pags: [{id, nd_id}] } · opt.pagMax = quantas linhas o DELETE dos pagamentos "consegue" apagar (simula RLS/outra pessoa) · opt.falhaNota = erro ao apagar a ND */
function fake(db, log, opt = {}) {
  return {
    from(t) {
      const q = { t, op: '', f: [] };
      const b = {
        delete() { q.op = 'delete'; return b }, eq(c, v) { q.f.push([c, v]); return b }, select() { return b },
        then(res, rej) {
          log.push({ t: q.t, op: q.op, f: q.f.map(x => x.join('=')).join('&') });
          const casa = r => q.f.every(([c, v]) => c == 'empresa_id' ? v == 'e-csd' : String(r[c]) === String(v)); let out;   /* empresa_id: o banco de mentira tem uma empresa só */
          if (q.t == 'nd_pagamentos') {
            let rows = db.pags.filter(casa); if (opt.pagMax != null) rows = rows.slice(0, opt.pagMax);
            db.pags = db.pags.filter(r => !rows.includes(r)); out = { data: rows, error: null }
          } else if (q.t == 'nd_notas') {
            if (opt.falhaNota) out = { data: null, error: { message: opt.falhaNota } };
            else {
              const rows = db.notas.filter(casa);
              if (rows.some(n => db.pags.some(p => p.nd_id == n.id))) out = { data: null, error: { message: 'update or delete on table "nd_notas" violates foreign key constraint "nd_pagamentos_nd_id_empresa_id_fkey" on table "nd_pagamentos"' } };
              else { db.notas = db.notas.filter(r => !rows.includes(r)); out = { data: rows, error: null } }
            }
          } else out = { data: [], error: null };
          return Promise.resolve(out).then(res, rej)
        }
      };
      return b
    }
  }
}
function prepara(db, opt) {
  const log = [], carga = [], limpou = [];
  Object.assign(NDD, { emp: 'e-csd', ok: true, erro: '' });
  NDD.NOTAS = [nd('n1', 'k1', 'B-0101', '2026-09-01', 100000, { path: 'a/n1.pdf', ant: [{ path: 'a/n1-velho.pdf', nome: 'v.pdf', bytes: 1, sem: '' }] }), nd('n2', 'k2', 'C-2051', '2026-09-01', 200000), nd('n3', 'k3', 'R-0510', '2026-10-01', 50000)];
  NDD.PAGS = db.pags.map(p => ({ id: p.id, nd: p.nd_id, data: '2026-12-02', v: 1000, obs: '', cn: '', ce: '', an: '', ae: '', orig: 'manual' }));
  NDD.PCS = db.pcs || [];
  NDD.cli = () => fake(db, log, opt); NDD.carregar = async () => { carga.push(1) }; NDD.limpar = async p => { limpou.push(p) };
  return { log, carga, limpou }
}
const msgDe = async p => { try { await p } catch (e) { return e.message } return '' };

test('ND com 2 pagamentos: apaga os pagamentos (um só comando, por ND e empresa) e DEPOIS a ND; limpa os PDFs e recarrega', async () => {
  const db = { notas: [{ id: 'n1' }, { id: 'n2' }, { id: 'n3' }], pags: [{ id: 'p1', nd_id: 'n1' }, { id: 'p2', nd_id: 'n1' }, { id: 'p3', nd_id: 'n2' }] }, T = prepara(db);
  await NDD.excluirNDcompleta('n1');
  assert.deepEqual(T.log.map(x => x.t + ':' + x.op + ':' + x.f), ['nd_pagamentos:delete:nd_id=n1&empresa_id=e-csd', 'nd_notas:delete:id=n1&empresa_id=e-csd'], 'pagamentos primeiro, ND depois');
  assert.deepEqual(db.notas.map(n => n.id), ['n2', 'n3']); assert.deepEqual(db.pags.map(p => p.id), ['p3'], 'só os pagamentos da ND excluída saem; os das outras NDs ficam');
  assert.deepEqual(T.limpou, [['a/n1.pdf', 'a/n1-velho.pdf']], 'o PDF vigente e os anteriores são removidos do armazenamento'); assert.equal(T.carga.length, 1, 'recarrega a tela uma vez');
});

test('ND sem pagamento: só apaga a ND (nenhum comando nos pagamentos)', async () => {
  const db = { notas: [{ id: 'n1' }, { id: 'n3' }], pags: [] }, T = prepara(db);
  await NDD.excluirNDcompleta('n3');
  assert.deepEqual(T.log.map(x => x.t), ['nd_notas']); assert.deepEqual(db.notas.map(n => n.id), ['n1']);
});

test('ND compensada em aporte continua protegida: nada é apagado (nem os pagamentos)', async () => {
  const db = { notas: [{ id: 'n1' }], pags: [{ id: 'p1', nd_id: 'n1' }], pcs: [{ id: 'q1', ap: 'a1', cid: 'k1', nd: 'n1', comp: 20000 }] }, T = prepara(db);
  const m = await msgDe(NDD.excluirNDcompleta('n1'));
  assert.match(m, /compensada em um aporte/); assert.equal(T.log.length, 0, 'nenhuma chamada ao banco'); assert.equal(db.pags.length, 1); assert.equal(db.notas.length, 1);
});

test('os pagamentos não saíram (permissão/outra pessoa): a ND NÃO é apagada e a mensagem diz o motivo', async () => {
  const db = { notas: [{ id: 'n1' }], pags: [{ id: 'p1', nd_id: 'n1' }, { id: 'p2', nd_id: 'n1' }] }, T = prepara(db, { pagMax: 0 });
  assert.match(await msgDe(NDD.excluirNDcompleta('n1')), /Não excluí a ND: os pagamentos não saíram/); assert.deepEqual(T.log.map(x => x.t), ['nd_pagamentos'], 'não tenta apagar a ND'); assert.equal(db.notas.length, 1); assert.ok(T.carga.length >= 1, 'a tela é atualizada');
  const db2 = { notas: [{ id: 'n1' }], pags: [{ id: 'p1', nd_id: 'n1' }, { id: 'p2', nd_id: 'n1' }] }; prepara(db2, { pagMax: 1 });
  assert.match(await msgDe(NDD.excluirNDcompleta('n1')), /só 1 de 2 pagamentos saíram/); assert.equal(db2.notas.length, 1);
});

test('os pagamentos saíram mas a ND falhou: a mensagem avisa exatamente isso (e atualiza a tela)', async () => {
  const db = { notas: [{ id: 'n1' }], pags: [{ id: 'p1', nd_id: 'n1' }, { id: 'p2', nd_id: 'n1' }] }, T = prepara(db, { falhaNota: 'Failed to fetch' });
  const m = await msgDe(NDD.excluirNDcompleta('n1')); assert.match(m, /^Os 2 pagamento\(s\) foram excluídos, mas a ND não: /); assert.match(m, /Sem conexão/);
  assert.equal(db.pags.length, 0); assert.equal(db.notas.length, 1); assert.ok(T.carga.length >= 1); assert.equal(T.limpou.length, 0, 'o PDF só sai quando a ND sai');
});

test('alguém incluiu um pagamento depois que a tela carregou: o banco barra a ND e a mensagem é a de sempre (nada some em silêncio)', async () => {
  const db = { notas: [{ id: 'n3' }], pags: [{ id: 'novo', nd_id: 'n3' }] }, T = prepara(db); NDD.PAGS = [];   /* a tela ainda não sabe do pagamento */
  const m = await msgDe(NDD.excluirNDcompleta('n3')); assert.match(m, /tem pagamento\(s\) registrado\(s\) e não pode ser excluída/); assert.equal(db.notas.length, 1); assert.equal(db.pags.length, 1); assert.ok(T.carga.length >= 1);
});

test('ND inexistente na tela: erro claro, nenhuma chamada', async () => {
  const db = { notas: [], pags: [] }, T = prepara(db);
  assert.match(await msgDe(NDD.excluirNDcompleta('zzz')), /ND não encontrada/); assert.equal(T.log.length, 0);
});

test('excluirND (a antiga) continua recusando ND com pagamento — quem exclui com pagamentos usa excluirNDcompleta', async () => {
  const db = { notas: [{ id: 'n1' }], pags: [{ id: 'p1', nd_id: 'n1' }] }, T = prepara(db);
  assert.match(await msgDe(NDD.excluirND('n1')), /tem pagamento/); assert.equal(T.log.length, 0);
});
