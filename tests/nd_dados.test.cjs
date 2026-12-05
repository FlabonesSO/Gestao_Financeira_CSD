'use strict';
/* Controle N.D. e Aportes · js/core/nd_dados.js (camada de dados, sem rede): leitura da planilha-mestre (competência e data do pagamento em colunas separadas), validações iguais às do banco,
   mensagens do banco em português e a conversão para o estado do cálculo. O SheetJS (biblioteca de terceiros) é trocado por um leitor de mentira que devolve as linhas prontas — aqui se testa a NOSSA leitura.
   Dados 100% fictícios (inclui a ND de SETEMBRO paga em DEZEMBRO). */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
global.XLSX = { read: b => b, utils: { sheet_to_json: ws => ws } };       /* "arquivo" = { SheetNames, Sheets: { aba: linhas } } */
global.NDC = require(path.join(__dirname, '..', 'js/core/nd_calculo.js'));
const NDD = require(path.join(__dirname, '..', 'js/core/nd_dados.js'));
const serial = iso => Math.round((Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5);
const wb = (nds, pags) => ({ SheetNames: pags ? ['NDs', 'Pagamentos', 'Instruções'] : ['NDs'], Sheets: { NDs: nds, ...(pags ? { Pagamentos: pags } : {}), 'Instruções': [['x']] } });
const CN = ['Consorciada', 'Nº da ND', 'Data de emissão', 'Competência', 'Natureza', 'Descrição', 'Valor (R$)', 'Data prevista de pagamento'], CP = ['Consorciada', 'Nº da ND', 'Data do pagamento', 'Valor pago (R$)', 'Observação'];

function base() {
  Object.assign(NDD, { HOJE: '2026-12-04', emp: 'e-csd', ok: true, erro: '' });
  NDD.CONS = [{ id: 'k1', cod: 'Belov', nome: 'Belov Engenharia', part: 33.33, ordem: 1, ativa: true }, { id: 'k2', cod: 'CTC', nome: 'CTC', part: 33.33, ordem: 2, ativa: true }, { id: 'k3', cod: 'Carioca', nome: 'Carioca', part: 33.33, ordem: 3, ativa: true }];
  NDD.PAR = { ini: '2026-01-01', dias: 2, em: '', por: '' };
  const nd = (id, cid, num, emi, comp, v, nat = 'Pessoal') => ({ id, cid, num, emi, comp, nat, desc: '', v, prev: '', path: '', anome: '', abytes: 0, aem: '', apor: '', ant: [], cn: '', ce: '', an: '', ae: '', orig: 'manual' });
  NDD.NOTAS = [nd('n1', 'k1', 'B-0101', '2026-07-10', '2026-07-01', 100000), nd('n2', 'k2', 'C-2051', '2026-09-12', '2026-09-01', 200000), nd('n3', 'k3', 'R-0510', '2026-10-05', '2026-10-01', 50000)];
  NDD.PAGS = [{ id: 'p1', nd: 'n1', data: '2026-08-05', v: 60000, obs: '', cn: '', ce: '', an: '', ae: '', orig: 'manual' }, { id: 'p2', nd: 'n1', data: '2026-08-20', v: 10000, obs: '', cn: '', ce: '', an: '', ae: '', orig: 'manual' }];
  NDD.APS = [{ id: 'a1', guia: 'AP-001', ch: '2026-11-20', prev: '2026-11-27', tot: 300000, obs: '', cn: '', ce: '' }];
  NDD.PCS = [{ id: 'q1', ap: 'a1', cid: 'k1', part: 33.33, previsto: 100000, nd: 'n1', comp: 20000, dep: 0, ddep: '' }, { id: 'q2', ap: 'a1', cid: 'k2', part: 33.33, previsto: 100000, nd: '', comp: 0, dep: 0, ddep: '' }, { id: 'q3', ap: 'a1', cid: 'k3', part: 33.33, previsto: 100000, nd: '', comp: 0, dep: 0, ddep: '' }];
  NDD.REPS = []; return NDD
}

test('valor digitado em reais: formatos BR e internacional; lixo vira NaN', () => {
  base();
  assert.equal(NDD.num('12.160.667,52'), 12160667.52); assert.equal(NDD.num('12160667,52'), 12160667.52); assert.equal(NDD.num('12160667.52'), 12160667.52); assert.equal(NDD.num('R$ 1.234,56'), 1234.56);
  assert.equal(NDD.num('1.234'), 1234, '"1.234" é mil duzentos e trinta e quatro (ponto de milhar)'); assert.equal(NDD.num('0,5'), 0.5); assert.equal(NDD.num(1234.5), 1234.5); assert.equal(NDD.num(0.1 + 0.2), 0.3);
  for (const x of ['', null, undefined, 'abc', '1,2,3', '--5', NaN, Infinity]) assert.ok(Number.isNaN(NDD.num(x)), String(x));
});

test('datas da planilha: série do Excel, dd/mm/aaaa, dd/mm/aa, aaaa-mm-dd; competência: mm/aaaa, set/2026, setembro de 2026', () => {
  base();
  assert.equal(NDD.lerData(serial('2026-09-10')), '2026-09-10'); assert.equal(NDD.lerData('10/09/2026'), '2026-09-10'); assert.equal(NDD.lerData('1/9/26'), '2026-09-01'); assert.equal(NDD.lerData('2026-12-01'), '2026-12-01'); assert.equal(NDD.lerData('2026-12-01T00:00:00'), '2026-12-01');
  for (const x of ['31/02/2026', '00/01/2026', '2026-13-01', 'ontem', '', null, 12, '10-13-2026x']) assert.equal(NDD.lerData(x), '', String(x));
  assert.equal(NDD.lerComp('09/2026'), '2026-09-01'); assert.equal(NDD.lerComp('9/2026'), '2026-09-01'); assert.equal(NDD.lerComp('2026-09'), '2026-09-01'); assert.equal(NDD.lerComp(serial('2026-09-17')), '2026-09-01', 'qualquer dia do mês → dia 1');
  assert.equal(NDD.lerComp('set/2026'), '2026-09-01'); assert.equal(NDD.lerComp('Setembro de 2026'), '2026-09-01'); assert.equal(NDD.lerComp('mar-26'), '2026-03-01', 'março sem cedilha/acentos'); assert.equal(NDD.lerComp('Março/2026'), '2026-03-01');
  for (const x of ['13/2026', 'xyz/2026', '', null, '2026']) assert.equal(NDD.lerComp(x), '', String(x));
  assert.equal(NDD.lerNat('pessoal'), 'Pessoal'); assert.equal(NDD.lerNat(' EQUIPAMENTO/LOCAÇÃO '), 'Equipamento/Locação'); assert.equal(NDD.lerNat('Locacao'), 'Equipamento/Locação'); assert.equal(NDD.lerNat('Outros'), 'Outras'); assert.equal(NDD.lerNat('Viagem'), ''); assert.equal(NDD.lerNat(''), '');
  assert.equal(NDD.compIso('2026-09'), '2026-09-01'); assert.equal(NDD.compIso('2026-09-17'), '2026-09-01'); assert.equal(NDD.compIso('2026-13'), ''); assert.equal(NDD.compIso(''), '');
  assert.ok(NDD.dataOk('2026-02-28') && !NDD.dataOk('2026-02-30') && !NDD.dataOk('1999-12-31') && !NDD.dataOk('26-01-01'));
});

test('mensagens do banco em português', () => {
  base(); const m = x => NDD.msg(typeof x == 'string' ? { message: x } : x);
  assert.match(m('duplicate key value violates unique constraint "nd_notas_numero_uq"'), /Já existe uma ND com este número/);
  assert.match(m('duplicate key value violates unique constraint "nd_aportes_guia_uq"'), /mesmo número de guia|número de guia/);
  assert.match(m('new row for relation "nd_notas" violates check constraint "nd_notas_competencia_check"'), /primeiro dia do mês/);
  assert.match(m('violates foreign key constraint "nd_pagamentos_nd_id_empresa_id_fkey"'), /tem pagamento/); assert.match(m('violates foreign key constraint "nd_aporte_parcelas_nd_id_empresa_id_fkey"'), /compensada em um aporte/);
  assert.match(m('violates foreign key constraint "nd_notas_consorciada_id_empresa_id_fkey"'), /inativa/);
  assert.match(m({ message: 'new row violates row-level security policy for table "nd_notas"', code: '42501' }), /^Sem permissão/); assert.equal(m({ message: 'Sem permissão: só o administrador cria o chamado de aporte.', code: '42501' }), 'Sem permissão: só o administrador cria o chamado de aporte.', 'a mensagem do próprio banco (em português) passa como está');
  assert.match(m({ message: 'Could not find the table \'public.nd_notas\' in the schema cache', code: 'PGRST205' }), /execute supabase\/nd-aportes\.sql/); assert.match(m({ message: 'Could not find the function public.nd_criar_aporte', code: 'PGRST202' }), /execute supabase\/nd-aportes\.sql/);
  assert.match(m('Bucket not found'), /armazenamento dos PDFs/); assert.match(m('Failed to fetch'), /Sem conexão/); assert.match(m('The object exceeded the maximum allowed size'), /10 MB/);
  assert.equal(m('O valor pago (R$ 1,00) passa do saldo da ND (R$ 0,50).'), 'O valor pago (R$ 1,00) passa do saldo da ND (R$ 0,50).'); assert.equal(m(null), 'Falha inesperada.');
  assert.match(m('violates check constraint "xyz"'), /O banco recusou os dados/);
});

test('validação da ND: o que o banco também confere', () => {
  base(); const ok = { cid: 'k1', num: 'B-0200', emi: '2026-11-05', comp: '2026-11', nat: 'Pessoal', desc: '', v: 1500.5, prev: '' };
  assert.equal(NDD.validaND(ok), '');
  const er = (o, id) => NDD.validaND({ ...ok, ...o }, id);
  assert.match(er({ cid: 'zz' }), /Consorciada/); assert.match(er({ num: '  ' }), /número da ND/); assert.match(er({ num: 'x'.repeat(41) }), /40 caracteres/); assert.match(er({ emi: '' }), /emissão/); assert.match(er({ comp: '' }), /competência/); assert.match(er({ comp: '2026-13' }), /competência/);
  assert.match(er({ nat: 'Viagem' }), /natureza/); assert.match(er({ desc: 'x'.repeat(301) }), /300/); assert.match(er({ v: 0 }), /maior que zero/); assert.match(er({ v: -5 }), /maior que zero/); assert.match(er({ v: NaN }), /maior que zero/); assert.match(er({ v: '10' }), /maior que zero/);
  assert.match(er({ prev: '31/12/2026' }), /prevista/); assert.equal(er({ prev: '2026-12-31' }), '');
  assert.match(er({ num: ' b-0101 ' }), /Já existe a ND B-0101 para Belov/, 'número repetido na mesma Consorciada (sem diferenciar maiúscula/espaços)'); assert.equal(er({ cid: 'k2', num: 'B-0101' }), '', 'o mesmo número em OUTRA Consorciada vale');
  assert.equal(er({ cid: 'k1', num: 'B-0101', v: 100000 }, 'n1'), '', 'editar a própria ND não conta como repetida');
  assert.match(er({ cid: 'k1', num: 'B-0101', v: 899.99 }, 'n1'), /não pode ficar abaixo do que já foi pago e compensado \(R\$\s*900,00\)/, 'valor menor que pago (700,00) + compensado (200,00)');
  assert.equal(er({ cid: 'k1', num: 'B-0101', v: 900 }, 'n1'), '', '900,00 = o que já foi baixado');
  assert.match(er({ cid: 'k2', num: 'B-0101', v: 100000 }, 'n1'), /não pode mudar/, 'trocar a Consorciada de ND com baixa');
  assert.equal(er({ cid: 'k3', num: 'C-2051', v: 2000 }, 'n2'), '', 'ND sem baixa pode trocar de Consorciada');
  assert.match(er({ file: { name: 'nd.txt', size: 10 } }), /Só PDF/); assert.match(er({ file: { name: 'nd.pdf', size: 0 } }), /vazio/); assert.match(er({ file: { name: 'nd.pdf', size: 11 * 1048576 } }), /10 MB/); assert.equal(er({ file: { name: 'ND.PDF', size: 2048 } }), '');
});

test('validação do pagamento: data não futura e saldo livre (pagamentos + compensações marcadas, como os gatilhos do banco)', () => {
  base(); const ok = { nd: 'n1', data: '2026-12-01', v: 10000, obs: '' };
  assert.equal(NDD.baixado('n1'), 70000 + 20000); assert.equal(NDD.baixado('n1', 'p1'), 10000 + 20000, 'exceto o próprio pagamento'); assert.equal(NDD.baixado('n1', 'q1'), 70000, 'exceto a própria compensação'); assert.equal(NDD.pagos('n1'), 70000);
  assert.equal(NDD.validaPag({ ...ok, v: 100 }), '', 'saldo livre = 1.000,00 − 900,00 (pagos + compensados) = 100,00');
  assert.match(NDD.validaPag({ ...ok, v: 100.01 }), /passa do saldo da ND \(R\$\s*100,00\)/); assert.equal(NDD.validaPag({ ...ok, v: 100.00 }), '');
  assert.equal(NDD.validaPag({ ...ok, v: 700 }, 'p1'), '', 'editar p1 (600,00) para 700,00: livre = 1.000 − 100 − 200 = 700,00');
  assert.match(NDD.validaPag({ ...ok, v: 700.01 }, 'p1'), /passa do saldo/);
  assert.match(NDD.validaPag({ ...ok, nd: 'zz' }), /Escolha a ND/); assert.match(NDD.validaPag({ ...ok, data: '' }), /data do pagamento/); assert.match(NDD.validaPag({ ...ok, data: '2026-12-05' }), /não pode ser futura/); assert.equal(NDD.validaPag({ ...ok, data: '2026-12-04', v: 1 }), '');
  assert.match(NDD.validaPag({ ...ok, v: 0 }), /maior que zero/); assert.match(NDD.validaPag({ ...ok, obs: 'x'.repeat(301) }), /300/);
  /* a ND de SETEMBRO paga em DEZEMBRO: competência e data do pagamento são campos distintos e nenhuma regra os mistura */
  assert.equal(NDD.validaPag({ nd: 'n2', data: '2026-12-01', v: 2000, obs: '' }), ''); assert.equal(NDD.nd('n2').comp, '2026-09-01');
});

test('validação do aporte, da parcela e das participações', () => {
  base(); const ap = { guia: 'AP-002', ch: '2026-12-01', prev: '2026-12-10', tot: 3000, obs: '' }, er = o => NDD.validaAporte({ ...ap, ...o });
  assert.equal(er({}), ''); assert.match(er({ guia: ' ' }), /guia/); assert.match(er({ guia: 'g'.repeat(41) }), /40/); assert.match(er({ guia: 'ap-001' }), /Já existe um aporte com a guia AP-001/); assert.equal(NDD.validaAporte({ ...ap, guia: 'ap-001' }, 'a1'), '', 'a própria guia ao editar');
  assert.match(er({ ch: '' }), /data do chamado/); assert.match(er({ prev: '' }), /prevista/); assert.match(er({ prev: '2026-11-30' }), /anterior à data do chamado/); assert.match(er({ tot: 0 }), /maior que zero/); assert.match(er({ obs: 'x'.repeat(301) }), /300/);
  NDD.CONS.forEach(c => c.ativa = false); assert.match(er({}), /Cadastre as Consorciadas/); base();
  const q1 = NDD.PCS[0], pc = o => NDD.validaParcela(q1, { nd: 'n1', comp: 200, dep: 0, ddep: '', ...o });
  assert.equal(pc({}), ''); assert.match(pc({ comp: 0 }), /Informe o valor compensado/); assert.equal(pc({ nd: '', comp: 55, dep: 0 }), '', 'sem ND a compensação é ignorada');
  assert.match(pc({ nd: 'n2' }), /mesma Consorciada/); assert.match(pc({ comp: 1000.01 }), /passa da parte da Consorciada/); assert.equal(pc({ comp: 300 }), ''); assert.match(pc({ comp: 300.01 }), /passa do saldo da ND \(R\$\s*300,00\)/, 'livre = 1.000 − 700 (pagos) = 300,00 (a própria compensação não conta contra ela)');
  assert.match(pc({ dep: 50, ddep: '' }), /Informe a data do depósito/); assert.match(pc({ dep: 50, ddep: '2026-12-05' }), /não pode ser futura/); assert.equal(pc({ dep: 50, ddep: '2026-12-04' }), ''); assert.match(pc({ dep: -1 }), /inválido/);
});

test('participações: 3 × 33,33% valem (tolerância só de arredondamento); qualquer outra soma não', () => {
  base(); const L = (...p) => p.map((x, i) => ({ cod: 'C' + i + 'x', nome: '', part: x, ativa: true })), er = l => NDD.validaCons(l);
  assert.equal(er(L(33.33, 33.33, 33.33)), '', 'as três com o MESMO valor — a Belov não pode ficar com 33,34'); assert.equal(er(L(50, 50)), ''); assert.equal(er(L(40, 30, 30)), '');
  assert.equal(er(L(33.33, 33.33, 33.34)), '', '99,99% e 100,00% valem (±0,005 pp por Consorciada)'); assert.match(er(L(33.33, 33.33, 33.40)), /soma das participações deve ser 100,00%/); assert.match(er(L(33, 33, 33)), /soma atual: 99,00%/); assert.match(er(L(50)), /soma atual: 50,00%/);
  assert.match(er(L(0, 100)), /maior que 0/); assert.match(er([]), /ao menos uma/); assert.match(er([{ cod: 'A', part: 100 }]), /2 a 30 caracteres/); assert.match(er([{ cod: 'Aa', part: 50 }, { cod: ' aa ', part: 50 }]), /repetido/);
  assert.match(er([{ cod: 'Aa', part: 100, ativa: false }]), /ao menos uma Consorciada ativa/); assert.equal(er([{ cod: 'Aa', part: 100 }, { cod: 'Bb', part: 40, ativa: false }]), '', 'a inativa não entra na soma');
});

test('estado para o cálculo: centavos, datas ISO, parcelas por aporte; Consorciada inativa só aparece se tiver histórico', () => {
  base(); NDD.CONS.push({ id: 'k4', cod: 'Antiga', nome: '', part: 0.01, ordem: 4, ativa: false }, { id: 'k5', cod: 'Velha', nome: '', part: 0.01, ordem: 5, ativa: false });
  NDD.NOTAS.push({ ...NDD.NOTAS[0], id: 'n9', cid: 'k4', num: 'A-1' });
  const e = NDD.estado(); assert.deepEqual(e.cons.map(c => c.cod), ['Belov', 'CTC', 'Carioca', 'Antiga']); assert.equal(e.nds.length, 4); assert.equal(e.pags[0].v, 60000);
  assert.equal(e.aps[0].pcs.length, 3); assert.deepEqual(e.aps[0].pcs[0], { id: 'q1', cid: 'k1', part: 33.33, previsto: 100000, nd: 'n1', comp: 20000, dep: 0, ddep: '' }); assert.deepEqual(e.par, { ini: '2026-01-01', dias: 2 }); assert.equal(e.hoje, '2026-12-04');
  const m = NDC.mes(e, '2026-12-01'); assert.equal(typeof m.b1.total, 'number');
  NDD.PAR = null; assert.deepEqual(NDD.estado().par, { ini: '', dias: 2 });
  assert.equal(NDD.deND({ id: 'x', consorciada_id: 'k1', numero: ' N ', data_emissao: '2026-01-02T00:00:00', competencia: '2026-01-01', natureza: 'Pessoal', valor: '1234.56', arquivos_anteriores: [{ path: 'e/a.pdf', nome: 'a.pdf' }, null, {}] }).v, 123456);
  assert.equal(NDD.deND({ id: 'x', valor: 1, arquivos_anteriores: [{ path: 'e/a.pdf' }, null, {}] }).ant.length, 1); assert.equal(NDD.deND({ id: 'x', valor: 1, arquivos_anteriores: 'lixo' }).ant.length, 0);
  assert.equal(NDD.tam(500), '1 KB'); assert.equal(NDD.tam(1572864), '1,5 MB'); assert.equal(NDD.nomeArq('a/b\\c.pdf'), 'a_b_c.pdf'); assert.equal(NDD.consPor('belov').id, 'k1'); assert.equal(NDD.consPor(' BELOV ENGENHARIA ').id, 'k1'); assert.equal(NDD.consPor('inexistente'), null);
});

test('importação: planilha-mestre com cabeçalho na 3ª linha, datas em série/texto, ND de setembro paga em dezembro', async () => {
  base();
  const nds = [['Planilha-mestre (fictícia)'], [], CN,
    ['Belov', 'B-0102', serial('2026-09-10'), '09/2026', 'Pessoal', 'Folha de setembro', 1000.5, '10/10/2026'],
    ['CTC', 'C-2060', '15/09/2026', 'set/2026', 'Material', '', '2.500,00', ''],
    ['carioca', 'R-0511', serial('2026-11-03'), serial('2026-11-17'), 'locação', 'Locação de máquinas', 750, serial('2026-12-03')]];
  const pags = [CP, ['Belov', 'B-0102', serial('2026-12-01'), 400.5, 'parcial — pago em dezembro'], ['Belov', 'B-0102', '02/12/2026', 600, ''], ['CTC', 'C-2051', '01/12/2026', 100, 'ND já lançada']];
  const R = await NDD.ler(wb(nds, pags)); assert.deepEqual(R.erros, []);
  assert.deepEqual(R.notas[0], { linha: 4, consorciada: 'Belov', numero: 'B-0102', data_emissao: '2026-09-10', competencia: '2026-09-01', natureza: 'Pessoal', descricao: 'Folha de setembro', valor: 1000.5, data_prevista: '2026-10-10' });
  assert.equal(R.notas[1].valor, 2500); assert.equal(R.notas[1].competencia, '2026-09-01'); assert.equal(R.notas[1].data_prevista, null); assert.equal(R.notas[2].competencia, '2026-11-01'); assert.equal(R.notas[2].natureza, 'Equipamento/Locação'); assert.equal(R.notas[2].consorciada, 'Carioca', 'nome curto do cadastro');
  assert.deepEqual(R.pagamentos.map(p => [p.consorciada, p.numero, p.data_pagamento, p.valor]), [['Belov', 'B-0102', '2026-12-01', 400.5], ['Belov', 'B-0102', '2026-12-02', 600], ['CTC', 'C-2051', '2026-12-01', 100]]);
  assert.deepEqual(R.resumo, { nds: 3, novas: 3, alteradas: 0, iguais: 0, pagamentos: 3, pnovos: 3, pexist: 0 });
  assert.equal(R.notas[0].competencia, '2026-09-01'); assert.equal(R.pagamentos[0].data_pagamento, '2026-12-01', 'competência (setembro) e data do pagamento (dezembro) seguem separadas');
});

test('importação: reimportar não duplica (ND igual, pagamento existente); ND alterada conta como alterada; nunca apaga', async () => {
  base(); NDD.NOTAS[0].desc = 'Folha'; NDD.NOTAS[0].prev = '';
  const nds = [CN, ['Belov', 'B-0101', '2026-07-10', '07/2026', 'Pessoal', 'Folha', 1000, ''], ['CTC', 'C-2051', '2026-09-12', '09/2026', 'Pessoal', '', 2000, ''], ['Carioca', 'R-0510', '2026-10-05', '10/2026', 'Pessoal', 'descrição nova', 500, '']];
  const pags = [CP, ['Belov', 'B-0101', '2026-08-05', 600, ''], ['Belov', 'B-0101', '2026-08-20', 100, ''], ['Belov', 'B-0101', '2026-08-20', 100, 'segundo pagamento IGUAL ao anterior']];
  const R = await NDD.ler(wb(nds, pags)); assert.deepEqual(R.erros, []);
  assert.deepEqual(R.resumo, { nds: 3, novas: 0, alteradas: 1, iguais: 2, pagamentos: 3, pnovos: 1, pexist: 2 }, 'duas linhas iguais: a 1ª já existe, a 2ª é um pagamento novo (multiconjunto, como no banco)');
  assert.equal(R.pagamentos.length, 3);
});

test('importação: cada erro aponta aba e linha; uma linha ruim barra tudo; pagamento de ND que falhou não repete o erro', async () => {
  base(); const bom = ['Belov', 'B-0150', '2026-09-10', '09/2026', 'Pessoal', '', 100, ''];
  const run = async (nds, pags) => (await NDD.ler(wb([CN, ...nds], pags ? [CP, ...pags] : null)));
  const um = async (linhaND, trecho, pags) => { const R = await run([linhaND], pags); assert.equal(R.erros.length, 1, trecho + ' → ' + JSON.stringify(R.erros)); assert.match(R.erros[0], trecho); assert.match(R.erros[0], /^Aba (NDs|Pagamentos), linha \d+:/); return R };
  await um(['Zeta', 'Z-1', '2026-09-10', '09/2026', 'Pessoal', '', 100, ''], /Consorciada "Zeta" não está cadastrada/);
  await um(['Belov', '', '2026-09-10', '09/2026', 'Pessoal', '', 100, ''], /número da ND/); await um(['Belov', 'x'.repeat(41), '2026-09-10', '09/2026', 'Pessoal', '', 100, ''], /passa de 40/);
  await um(['Belov', 'B-1', '31/02/2026', '09/2026', 'Pessoal', '', 100, ''], /emissão inválida/); await um(['Belov', 'B-1', '2026-09-10', '13/2026', 'Pessoal', '', 100, ''], /competência inválida/);
  await um(['Belov', 'B-1', '2026-09-10', '09/2026', 'Viagem', '', 100, ''], /natureza "Viagem" inválida/); await um(['Belov', 'B-1', '2026-09-10', '09/2026', 'Pessoal', '', 0, ''], /valor inválido/); await um(['Belov', 'B-1', '2026-09-10', '09/2026', 'Pessoal', '', 'abc', ''], /valor inválido/);
  await um(['Belov', 'B-1', '2026-09-10', '09/2026', 'Pessoal', '', 100, 'amanhã'], /prevista de pagamento inválida/); await um(['Belov', 'B-1', '2026-09-10', '09/2026', 'Pessoal', 'x'.repeat(301), 100, ''], /descrição passa de 300/);
  await um(['Belov', 'B-0101', '2026-07-10', '07/2026', 'Pessoal', '', 500, ''], /não pode ficar abaixo do que já foi pago e compensado \(R\$\s*900,00\)/);
  let R = await run([bom, bom]); assert.equal(R.erros.length, 1); assert.match(R.erros[0], /Aba NDs, linha 3: a ND B-0150 de Belov está repetida na planilha \(também na linha 2\)/);
  R = await run([['Belov', 'B-0150', '2026-09-10', '09/2026', 'Pessoal', '', 0, '']], [['Belov', 'B-0150', '2026-12-01', 50, '']]); assert.equal(R.erros.length, 1, 'ND com erro: o pagamento dela não gera um segundo erro');
  await um(bom, /a ND "B-9999" da Consorciada "Belov" não foi encontrada/, [['Belov', 'B-9999', '2026-12-01', 50, '']]);
  await um(bom, /data do pagamento inválida/, [['Belov', 'B-0150', 'dezembro', 50, '']]); await um(bom, /não pode ser futura/, [['Belov', 'B-0150', '2026-12-05', 50, '']]); await um(bom, /valor pago inválido/, [['Belov', 'B-0150', '2026-12-01', 0, '']]);
  await um(bom, /passa do saldo da ND B-0150 \(R\$\s*100,00\)/, [['Belov', 'B-0150', '2026-12-01', 100.01, '']]);
  R = await run([bom], [['Belov', 'B-0150', '2026-12-01', 60, ''], ['Belov', 'B-0150', '2026-12-02', 60, '']]); assert.equal(R.erros.length, 1); assert.match(R.erros[0], /Aba Pagamentos, linha 3: .*passa do saldo da ND B-0150 \(R\$\s*40,00\)/, 'a soma dos pagamentos novos da planilha também respeita o saldo');
  R = await run([bom], [['Belov', 'B-0150', '2026-12-04', 100, '']]); assert.deepEqual(R.erros, [], 'pagar no próprio dia vale (data = hoje)');
  await assert.rejects(NDD.importar({ erros: ['x'], notas: [], pagamentos: [] }), /Corrija os erros/);
});

test('importação: estrutura da planilha (abas e colunas)', async () => {
  base(); const R1 = await NDD.ler({ SheetNames: ['Outra'], Sheets: { Outra: [['a']] } }); assert.match(R1.erros[0], /Não encontrei a aba "NDs"/);
  const R2 = await NDD.ler(wb([['Consorciada', 'Nº da ND', 'Valor (R$)'], ['Belov', 'x', 1]])); assert.match(R2.erros[0], /Aba NDs: não encontrei a\(s\) coluna\(s\) “Data de emissão”, “Competência”, “Natureza”/);
  const R3 = await NDD.ler(wb([CN, ['Belov', 'B-0150', '2026-09-10', '09/2026', 'Pessoal', '', 100, '']], [['Consorciada', 'Nº da ND'], ['Belov', 'B-0150']])); assert.match(R3.erros[0], /Aba Pagamentos: não encontrei a\(s\) coluna\(s\) “Data do pagamento”, “Valor pago \(R\$\)”/);
  const R4 = await NDD.ler(wb([CN, ['Belov', 'B-0150', '2026-09-10', '09/2026', 'Pessoal', '', 100, '']])); assert.deepEqual(R4.erros, [], 'a aba Pagamentos é opcional'); assert.equal(R4.resumo.pagamentos, 0);
  const R5 = await NDD.ler({ SheetNames: ['nds', 'PAGAMENTOS'], Sheets: { nds: [['CONSORCIADA', 'nd', 'emissão', 'competencia', 'natureza', 'valor'], ['Belov', 'B-0150', '10/09/2026', '09/2026', 'Pessoal', 100]], PAGAMENTOS: [] } }); assert.deepEqual(R5.erros, [], 'nomes de abas e cabeçalhos sem diferenciar maiúscula/acento/pontuação, com aliases');
  const R6 = await NDD.ler(wb([CN, [], ['', '', '', '', '', '', '', ''], ['Belov', 'B-0150', '2026-09-10', '09/2026', 'Pessoal', '', 100, '']])); assert.equal(R6.resumo.nds, 1, 'linhas em branco são ignoradas'); assert.equal(R6.notas[0].linha, 4, 'a linha do erro/registro é a do Excel');
  global.XLSX = undefined; await assert.rejects(NDD.ler({}), /SheetJS/); global.XLSX = { read: () => { throw new Error('x') }, utils: {} }; await assert.rejects(NDD.ler({}), /Não consegui abrir/);
});

test('modelo para baixar: o que o próprio modelo traz é lido sem erro depois de apagar os exemplos? e as linhas de exemplo são aceitas', async () => {
  base(); const guarda = global.XLSX; let aoas = {};
  global.XLSX = { utils: { book_new: () => ({ SheetNames: [], Sheets: {} }), aoa_to_sheet: a => a, book_append_sheet: (w, s, n) => { w.SheetNames.push(n); w.Sheets[n] = s }, sheet_to_json: ws => ws }, write: w => { aoas = w; return new Uint8Array(1) }, read: b => aoas };
  NDD.modelo(); assert.deepEqual(aoas.SheetNames, ['NDs', 'Pagamentos', 'Instruções']); assert.deepEqual(aoas.Sheets.NDs[0], NDD.MODELO.nds); assert.deepEqual(aoas.Sheets.Pagamentos[0], NDD.MODELO.pags);
  assert.match(aoas.Sheets['Instruções'].flat().join(' '), /COMPETÊNCIA = mês da despesa/); assert.match(aoas.Sheets['Instruções'].flat().join(' '), /DATA DO PAGAMENTO = o dia em que o dinheiro saiu do caixa/); assert.ok(aoas.Sheets['Instruções'].flat().join(' ').includes('Belov, CTC, Carioca'), 'lista as Consorciadas cadastradas');
  const R = await NDD.ler(aoas); assert.deepEqual(R.erros, [], 'as linhas de EXEMPLO do modelo passam na leitura (o usuário só troca pelos dados dele)'); assert.equal(R.resumo.novas, 2); assert.equal(R.pagamentos.length, 1);
  assert.equal(R.notas.find(n => n.numero == 'EXEMPLO-001').competencia, '2026-09-01'); assert.equal(R.pagamentos[0].data_pagamento, '2026-12-01', 'o exemplo já mostra a ND de setembro paga em dezembro');
  global.XLSX = guarda;
});
