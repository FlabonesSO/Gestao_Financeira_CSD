/* Controle N.D. e Aportes · CÁLCULOS (sem tela e sem banco) — usado por js/modulos/nd_aportes.js e testado em tests/nd_calculo.test.cjs contra um cálculo independente (Python).
   TODO valor aqui é em CENTAVOS INTEIROS (nunca em decimal): somar, dividir e arredondar em centavos não deixa resíduo (zero é zero). Datas são texto AAAA-MM-DD.
   Os DOIS CRITÉRIOS DE DATA NUNCA SE MISTURAM:
     • COMPETÊNCIA = o mês da despesa da ND (nd.comp, sempre o dia 1). Define "NDs emitidas" e "NDs da competência".
     • DATA DO PAGAMENTO = o dia em que o dinheiro saiu do caixa (pag.data). Define "pagamentos do mês" e "pago" na evolução.
   Uma ND de SETEMBRO paga em DEZEMBRO conta como emitida em setembro e como paga em dezembro; na competência de setembro ela já aparece como PAGA (o pagamento é de qualquer data).
   A compensação em aporte (NPO 4.1.3) só baixa a ND na DATA DO DEPÓSITO do aporte; antes disso a ND segue com o saldo.
   Estado E = { cons:[{id,cod,part,ordem,ativa}], nds:[{id,cid,num,emi,comp,nat,v,prev,apv}], pags:[{id,nd,data,v}], aps:[{id,guia,ch,prev,tot,pcs:[{id,cid,part,previsto,nd,comp,dep,ddep}]}], par:{ini,dias}, hoje }
   (apv = aprovação da diretoria: true aprovada · false aguardando · ausente = recurso não instalado no banco · part = percentual com 2 casas · nd = id da ND · cid = id da Consorciada · previsto/comp/dep/v/tot em centavos). */
const NDC = (() => {
  'use strict';
  const ISO = /^\d{4}-\d{2}-\d{2}$/,
    ms = d => { const [y, m, x] = String(d).slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, x) },
    iso = t => new Date(t).toISOString().slice(0, 10),
    mesIni = d => String(d).slice(0, 7) + '-01',
    fimMes = d => { const [y, m] = String(d).split('-').map(Number); return iso(Date.UTC(y, m, 0)) },
    proxMes = d => { const [y, m] = String(d).split('-').map(Number); return iso(Date.UTC(y, m, 1)) },
    diasEntre = (a, b) => Math.round((ms(b) - ms(a)) / 864e5),
    /* soma n DIAS ÚTEIS (segunda a sexta; sem feriados — a lista de feriados não faz parte do contrato) */
    diasUteis = (d, n) => { let t = ms(d), k = 0; while (k < n) { t += 864e5; const w = new Date(t).getUTCDay(); if (w != 0 && w != 6) k++ } return iso(t) },
    soma = (l, f) => l.reduce((t, x) => t + f(x), 0),
    /* percentual em CENTÉSIMOS (ex.: 59,30% → 5930), arredondando "meio para cima" (numerador/denominador ≥ 0) */
    pctH = (num, den) => den > 0 ? Number((BigInt(num) * 20000n + BigInt(den)) / (2n * BigInt(den))) : 0,
    /* rateio de um total (centavos) pela participação de cada Consorciada, sem perder centavo — a MESMA regra do banco (nd_ratear): cada parte = total × participação ÷ soma das
       participações (com 3 × 33,33% as três partes saem IGUAIS); o que sobra em centavos vai para o maior resto, depois a maior participação, depois a ordem do cadastro.
       lista = [{id, part (percentual com 2 casas), ordem}] → { id: centavos } */
    ratear = (total, lista) => {
      const T = BigInt(Math.round(total)), P = lista.map(x => BigInt(Math.round(x.part * 100))), S = P.reduce((a, b) => a + b, 0n), out = {};
      if (!lista.length || S <= 0n) return out;
      const b = lista.map((x, i) => ({ id: x.id, base: (T * P[i]) / S, resto: (T * P[i]) % S, part: P[i], ordem: x.ordem, i })), falta = Number(T - b.reduce((a, x) => a + x.base, 0n));
      const ord = b.slice().sort((x, y) => x.resto < y.resto ? 1 : x.resto > y.resto ? -1 : x.part < y.part ? 1 : x.part > y.part ? -1 : (x.ordem - y.ordem) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
      ord.forEach((x, k) => { x.base += k < falta ? 1n : 0n });
      b.forEach(x => { out[x.id] = Number(x.base) });
      return out
    };

  /* índices do estado (por ND: pago, compensado — só com depósito feito —, último pagamento) */
  function prep(E) {
    const pago = new Map(), comp = new Map(), ult = new Map(), pcs = [];
    (E.pags || []).forEach(p => { pago.set(p.nd, (pago.get(p.nd) || 0) + p.v); if (!ult.get(p.nd) || p.data > ult.get(p.nd)) ult.set(p.nd, p.data) });
    (E.aps || []).forEach(a => (a.pcs || []).forEach(q => { pcs.push(Object.assign({ guia: a.guia, ch: a.ch, prev: a.prev, apId: a.id }, q)); if (q.nd && q.ddep) comp.set(q.nd, (comp.get(q.nd) || 0) + q.comp) }));
    const nds = E.nds || [], ndById = new Map(nds.map(n => [n.id, n]));
    const R = {
      E, pcs, ndById, pago: n => pago.get(n.id) || 0, comp: n => comp.get(n.id) || 0, ult: n => ult.get(n.id) || '',
      saldo: n => n.v - (pago.get(n.id) || 0) - (comp.get(n.id) || 0),
      /* "Compensada em aporte" quando o saldo zerou e há compensação · "Paga" zerou só com pagamento · "Paga parcialmente" · e, com nada pago nem compensado:
         "Aguardando Aprovação" (n.apv === false: a diretoria ainda não assinou) ou "A pagar" (aprovada — ou n.apv indefinido: banco sem o nd-aprovacao.sql, o site se comporta como antes) */
      status: n => { const p = pago.get(n.id) || 0, c = comp.get(n.id) || 0, s = n.v - p - c; return s == 0 && c > 0 ? 'Compensada em aporte' : s == 0 ? 'Paga' : p + c > 0 ? 'Paga parcialmente' : n.apv === false ? 'Aguardando Aprovação' : 'A pagar' },
      dias: n => diasEntre(n.emi, E.hoje),
      faixa: d => d <= 30 ? 'ate30' : d <= 60 ? '31a60' : 'mais60',
      /* aporte: Depositado (depositou ao menos o que faltava depois da compensação) · Em atraso (passou o prazo em dias úteis da data prevista) · Previsto */
      stParcela: q => { const dev = q.previsto - q.comp; if (q.ddep && q.dep >= dev) return 'Depositado'; return E.hoje > diasUteis(q.prev, (E.par && E.par.dias != null) ? E.par.dias : 2) ? 'Em atraso' : 'Previsto' },
      cs: filtro => (E.cons || []).filter(c => !filtro || c.id == filtro),
      cod: id => { const c = (E.cons || []).find(x => x.id == id); return c ? c.cod : '' }
    };
    return R;
  }

  /* ---------- ABA MÊS ---------- */
  function mes(E, m, filtro) {
    const X = prep(E); m = mesIni(m); const fim = fimMes(m), cs = X.cs(filtro).map(c => c.id), ok = id => cs.includes(id);
    const pm = (E.pags || []).filter(p => { const n = X.ndById.get(p.nd); return n && ok(n.cid) && p.data >= m && p.data <= fim }).map(p => ({ p, n: X.ndById.get(p.nd) }));
    const por1 = {}; cs.forEach(c => { const l = pm.filter(x => x.n.cid == c); por1[c] = { tot: soma(l, x => x.p.v), ant: soma(l.filter(x => x.n.comp < m), x => x.p.v) } });
    const b1 = {
      total: soma(pm, x => x.p.v), ant: soma(pm.filter(x => x.n.comp < m), x => x.p.v), proprio: soma(pm.filter(x => x.n.comp == m), x => x.p.v), adiant: soma(pm.filter(x => x.n.comp > m), x => x.p.v), por: por1,
      lista: pm.map(x => ({ id: x.p.id, num: x.n.num, cid: x.n.cid, comp: x.n.comp, data: x.p.data, v: x.p.v, dias: diasEntre(x.n.emi, x.p.data), ant: x.n.comp < m })).sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : a.cid < b.cid ? -1 : a.cid > b.cid ? 1 : a.num < b.num ? -1 : a.num > b.num ? 1 : 0)
    };
    const nm = (E.nds || []).filter(n => ok(n.cid) && n.comp == m), emit = soma(nm, n => n.v), pg = soma(nm, n => X.pago(n)), cp = soma(nm, n => X.comp(n)), por2 = {};
    cs.forEach(c => { const l = nm.filter(n => n.cid == c); por2[c] = { emit: soma(l, n => n.v), pago: soma(l, n => X.pago(n)), comp: soma(l, n => X.comp(n)) } });
    const b2 = {
      emit, qtd: nm.length, pago: pg, comp: cp, apagar: emit - pg - cp, pctH: pctH(pg + cp, emit), por: por2,
      lista: nm.slice().sort((a, b) => a.cid < b.cid ? -1 : a.cid > b.cid ? 1 : a.num < b.num ? -1 : a.num > b.num ? 1 : 0).map(n => ({ id: n.id, num: n.num, cid: n.cid, nat: n.nat, v: n.v, pago: X.pago(n), comp: X.comp(n), ult: X.ult(n), saldo: X.saldo(n), status: X.status(n) }))
    };
    /* aportes do mês: depositados no mês (data do depósito) + os ainda não depositados cuja data prevista é até o fim do mês */
    const b3 = X.pcs.filter(q => ok(q.cid) && ((q.ddep && q.ddep >= m && q.ddep <= fim) || (!q.ddep && q.prev <= fim)))
      .map(q => ({ id: q.id, guia: q.guia, cid: q.cid, part: q.part, previsto: q.previsto, nd: q.nd, ndnum: q.nd && X.ndById.get(q.nd) ? X.ndById.get(q.nd).num : '', comp: q.comp, dep: q.dep, ddep: q.ddep, prev: q.prev, status: X.stParcela(q) }));
    return { m, fim, cs, b1, b2, b3 }
  }

  /* ---------- ABA ACUMULADO ---------- */
  /* de/ate = AAAA-MM-DD (ate no dia 1 vale o mês inteiro, até o último dia) */
  function acumulado(E, de, ate, filtro) {
    const X = prep(E), cs = X.cs(filtro).map(c => c.id); de = mesIni(de); const ateD = String(ate).slice(8, 10) == '01' ? fimMes(ate) : String(ate).slice(0, 10);
    const nds = (E.nds || []).filter(n => cs.includes(n.cid)), pg = E.pags || [], pcs = X.pcs, ndc = id => (X.ndById.get(id) || {}).cid;
    const por = f => { const o = {}; cs.forEach(c => { o[c] = f(c) }); return o }, tot = o => soma(Object.values(o), x => x);
    const emi = por(c => soma(nds.filter(n => n.cid == c && n.comp >= de && n.comp <= ateD), n => n.v));
    const pgs = pg.filter(p => cs.includes(ndc(p.nd)) && p.data >= de && p.data <= ateD);
    const pag = por(c => soma(pgs.filter(p => ndc(p.nd) == c), p => p.v));
    const cmp = por(c => soma(pcs.filter(q => q.cid == c && q.ddep && q.ddep >= de && q.ddep <= ateD), q => q.comp));
    const ant = por(c => soma(nds.filter(n => n.cid == c && n.comp < de), n => n.v) - soma(pg.filter(p => ndc(p.nd) == c && p.data < de), p => p.v) - soma(pcs.filter(q => q.cid == c && q.ddep && q.ddep < de), q => q.comp));
    const sal = por(c => ant[c] + emi[c] - pag[c] - cmp[c]);
    const apo = por(c => soma(pcs.filter(q => q.cid == c && q.ddep && q.ddep >= de && q.ddep <= ateD), q => q.dep));
    const totE = tot(emi), part = por(c => pctH(emi[c], totE)), vp = soma(pgs, p => p.v);
    let prazo = null; if (vp) { const s = pgs.reduce((t, p) => t + BigInt(diasEntre(X.ndById.get(p.nd).emi, p.data)) * BigInt(p.v), 0n); prazo = Number(s * 1000000n / BigInt(vp)) / 1e6 }
    const meses = []; for (let m = de; m <= ateD; m = proxMes(m)) {
      const fm = fimMes(m), e = por(c => soma(nds.filter(n => n.cid == c && n.comp == m), n => n.v)), p = por(c => soma(pg.filter(x => ndc(x.nd) == c && x.data >= m && x.data <= fm), x => x.v)),
        s = por(c => soma(nds.filter(n => n.cid == c && n.comp <= m), n => n.v) - soma(pg.filter(x => ndc(x.nd) == c && x.data <= fm), x => x.v) - soma(pcs.filter(q => q.cid == c && q.ddep && q.ddep <= fm), q => q.comp));
      meses.push({ m, emi: tot(e), pag: tot(p), saldo: tot(s), e, p, s })
    }
    const abertas = nds.filter(n => X.saldo(n) > 0).sort((a, b) => a.comp < b.comp ? -1 : a.comp > b.comp ? 1 : a.emi < b.emi ? -1 : a.emi > b.emi ? 1 : a.cid < b.cid ? -1 : a.cid > b.cid ? 1 : a.num < b.num ? -1 : a.num > b.num ? 1 : 0)
      .map(n => { const d = X.dias(n); return { id: n.id, num: n.num, cid: n.cid, comp: n.comp, emi: n.emi, v: n.v, saldo: X.saldo(n), dias: d, faixa: X.faixa(d), status: X.status(n) } });
    const aportes = (E.aps || []).map(a => ({ id: a.id, guia: a.guia, ch: a.ch, prev: a.prev, tot: a.tot, pcs: a.pcs.filter(q => cs.includes(q.cid)).map(q => ({ id: q.id, cid: q.cid, part: q.part, previsto: q.previsto, nd: q.nd, ndnum: q.nd && X.ndById.get(q.nd) ? X.ndById.get(q.nd).num : '', comp: q.comp, dep: q.dep, ddep: q.ddep, status: X.stParcela(Object.assign({ prev: a.prev }, q)) })) })).filter(a => a.pcs.length);
    return { de, ate: ateD, cs, emi, pag, cmp, ant, sal, apo, part, totE, totP: tot(pag), totS: tot(sal), totA: tot(apo), prazo, meses, abertas, aportes }
  }

  /* ---------- SIMULADOR (só cálculo; "Gerar chamado" grava no banco, que divide de novo e confere) ----------
     total = centavos · escolha = { cid: { nd: id da ND compensada | '', v: centavos compensados (padrão: o menor entre o saldo da ND e a parte) } }
     → { linhas:[{cid, cod, part, parte, saldoTotal, nd, comp, efetivo, erro}], novo (dinheiro novo no caixa), compensado, ok } */
  function simular(E, total, escolha) {
    const X = prep(E), at = (E.cons || []).filter(c => c.ativa !== false).sort((a, b) => a.ordem - b.ordem), r = ratear(total, at.map(c => ({ id: c.id, part: c.part, ordem: c.ordem }))), escolha_ = escolha || {};
    const linhas = at.map(c => {
      const parte = r[c.id] || 0, abertas = (E.nds || []).filter(n => n.cid == c.id && X.saldo(n) > 0), saldoTotal = soma(abertas, n => X.saldo(n)), e = escolha_[c.id] || {}, nd = e.nd ? X.ndById.get(e.nd) : null;
      let comp = 0, erro = '';
      if (nd) {
        const lim = Math.min(X.saldo(nd), parte); comp = e.v == null ? lim : e.v;
        if (nd.cid != c.id) erro = 'A ND escolhida é de outra Consorciada.'; else if (comp < 0) erro = 'O valor compensado não pode ser negativo.';
        else if (comp > X.saldo(nd)) erro = 'O valor compensado passa do saldo da ND (' + (X.saldo(nd) / 100).toFixed(2).replace('.', ',') + ').'; else if (comp > parte) erro = 'A compensação passa da parte da Consorciada no aporte.'
      }
      return { cid: c.id, cod: c.cod, part: c.part, parte, saldoTotal, nd: nd ? nd.id : '', comp, efetivo: parte - comp, erro, abertas }
    });
    return { linhas, novo: soma(linhas, l => Math.max(l.efetivo, 0)), compensado: soma(linhas, l => l.comp), ok: linhas.length > 0 && linhas.every(l => !l.erro && l.efetivo >= 0) }
  }

  /* percentual com 2 casas para a tela: 5930 → "59,30%" */
  const fmtH = h => (h / 100).toFixed(2).replace('.', ',') + '%';
  return { ISO, ms, iso, mesIni, fimMes, proxMes, diasEntre, diasUteis, pctH, ratear, prep, mes, acumulado, simular, fmtH }
})();
if (typeof module != 'undefined' && module.exports) module.exports = NDC;
