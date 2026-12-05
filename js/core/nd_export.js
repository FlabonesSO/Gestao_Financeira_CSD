/* Controle N.D. e Aportes · EXPORTAÇÕES (só o administrador): Excel e PDF. Chamado por js/modulos/nd_aportes.js com o estado da tela { TAB, MS, DE, ATE, FC }.
   • Excel "CONTROLE_ND_E_APORTES_CSD.xlsx" no padrão visual dos outros relatórios (js/core/xlsx_rel.js): abas Mês, Acumulado, NDs, Pagamentos e Aportes. Mês e Acumulado trazem os mesmos blocos da tela, cada um dizendo
     a data usada (competência × data do pagamento × data do depósito); NDs, Pagamentos e Aportes são as listas completas (com filtro) e respeitam o filtro de Consorciada da tela.
   • PDF "Demonstrativo de NDs e Aportes", no estilo do Termo do Fundo de Reserva (faixa azul com o logo, seções numeradas, tabelas com grade) para o período do Acumulado, e a página de assinaturas dos representantes
     legais das Consorciadas. OS NOMES DOS REPRESENTANTES SÓ APARECEM NESTE PDF (cadastrados em Parâmetros): nunca nas telas, no Excel ou nos relatórios.
   Depende de: NDD (nd_dados.js), NDC (nd_calculo.js), XP/XR (Excel), jsPDF + autoTable, LOGOD/LDR (logo_doc.js), saveAs (app.js). */
const NDX = (() => {
  'use strict';
  const ARQ = 'CONTROLE_ND_E_APORTES_CSD', MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
    dmy = iso => iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) + '/' + String(iso).slice(0, 4) : '',
    mlong = iso => MES[+String(iso).slice(5, 7) - 1][0].toUpperCase() + MES[+String(iso).slice(5, 7) - 1].slice(1) + '/' + String(iso).slice(0, 4),
    r2 = c => Math.round(c) / 100, pctP = p => (+p).toFixed(2).replace('.', ',') + '%', pctH = h => NDC.fmtH(h),
    cod = id => (NDD.cons(id) || {}).cod || '', ord = id => (NDD.cons(id) || {}).ordem || 0, nome = id => (NDD.cons(id) || {}).nome || '',
    pt = (a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' }),
    ds = iso => iso ? XP.serial(iso) : null, hojeBR = () => dmy(NDD.hoje()),
    filtroTxt = FC => FC ? 'Consorciada: ' + cod(FC) : 'Todas as Consorciadas';

  /* ================================================================= EXCEL ================================================================= */
  async function excel(ctx) {
    if (typeof XP == 'undefined' || typeof XR == 'undefined') throw new Error('Biblioteca de Excel não carregada.');
    const FC = ctx.FC || '', E = NDD.estado(), X = NDC.prep(E), wb = XP.book({ titulo: ARQ }), C = XR.C, rod = 'Consórcio Santa Dulce · Controle N.D. e Aportes';
    const nds = NDD.NOTAS.filter(n => !FC || n.cid == FC).sort((a, b) => ord(a.cid) - ord(b.cid) || (a.comp < b.comp ? -1 : a.comp > b.comp ? 1 : 0) || pt(a.num, b.num));
    const cons = id => X.cod(id);
    /* ---------- aba MÊS ---------- */
    {
      const m = NDC.mes(E, ctx.MS, FC || undefined), cs = m.cs, ws = wb.sheet('Mês', { tab: C.blue, grid: false, rod, land: true }), last = 8;
      ws.width(2, 30); for (let c = 3; c <= last; c++) ws.width(c, 19);
      let r = XR.cab(ws, last, { titulo: 'Controle N.D. e Aportes · ' + mlong(ctx.MS), sub: 'Consórcio Irmã Santa Dulce · ' + filtroTxt(FC) + ' · Gerado em ' + XR.hoje() });
      const colsC = (rot) => [{ h: rot, g: x => x.rot, b: 1 }, ...cs.map(c => ({ h: cons(c), g: x => x.v[c], nf: 'contabil' })), { h: 'Total', g: x => cs.reduce((t, c) => t + x.v[c], 0), nf: 'contabil', b: 1 }],
        linha = (rot, f) => ({ rot, v: Object.fromEntries(cs.map(c => [c, f(c)])) });
      r = XR.sec(ws, r, 2, last, 'PAGAMENTOS DO MÊS (CAIXA) · por DATA DO PAGAMENTO');
      let t = XR.tabela(ws, r, 2, colsC(''), [linha('Pago no mês', c => r2(m.b1.por[c].tot)), linha('das quais de competências anteriores', c => r2(m.b1.por[c].ant))], { cent: 1, total: false, zebra: false }); r = t.end + 1;
      r = XR.alerta(ws, r, 2, last, 'info', 'Total pago no mês: ' + NDD.brl(m.b1.total) + ' · de competências anteriores: ' + NDD.brl(m.b1.ant) + ' · da competência do próprio mês: ' + NDD.brl(m.b1.proprio) + (m.b1.adiant ? ' · adiantado (competências posteriores): ' + NDD.brl(m.b1.adiant) : '')) + 1;
      if (m.b1.lista.length) { t = XR.tabela(ws, r, 2, [{ h: 'ND', g: x => x.num, nf: 'texto' }, { h: 'Consorciada', g: x => cons(x.cid) }, { h: 'Competência', g: x => ds(x.comp), nf: 'mes', al: 'center' }, { h: 'Data do pagamento', g: x => ds(x.data), nf: 'data' }, { h: 'Valor pago', g: x => r2(x.v), nf: 'contabil', tot: 'sum' }, { h: 'Dias emissão → pagamento', g: x => x.dias, nf: 'int', al: 'center' }], m.b1.lista, { cent: 1 }); r = t.end + 1 }
      else { r = XR.alerta(ws, r, 2, last, 'info', 'Nenhum pagamento no mês.') + 1 }
      r = XR.sec(ws, r, 2, last, 'NDs DA COMPETÊNCIA · por COMPETÊNCIA');
      const l2 = [linha('ND emitida', c => r2(m.b2.por[c].emit)), linha('(−) Paga', c => r2(m.b2.por[c].pago))]; if (m.b2.comp) l2.push(linha('(−) Compensada em aporte', c => r2(m.b2.por[c].comp)));
      l2.push(linha('(=) A pagar', c => r2(m.b2.por[c].emit - m.b2.por[c].pago - m.b2.por[c].comp)));
      t = XR.tabela(ws, r, 2, colsC(''), l2, { cent: 1, total: false, zebra: false }); r = t.end;
      r = XR.alerta(ws, r, 2, last, 'ok', m.b2.qtd + ' ND(s) emitida(s) na competência · ' + pctH(m.b2.pctH) + ' pago · ainda a pagar: ' + NDD.brl(m.b2.apagar)) + 1;
      const l2b = m.b2.lista.slice().sort((a, b) => ord(a.cid) - ord(b.cid) || pt(a.num, b.num));
      if (l2b.length) { t = XR.tabela(ws, r, 2, [{ h: 'ND', g: x => x.num, nf: 'texto' }, { h: 'Consorciada', g: x => cons(x.cid) }, { h: 'Natureza', g: x => x.nat }, { h: 'Valor', g: x => r2(x.v), nf: 'contabil', tot: 'sum' }, { h: 'Pago + compensado', g: x => r2(x.pago + x.comp), nf: 'contabil', tot: 'sum' }, { h: 'Data do pagamento', g: x => x.ult ? ds(x.ult) : null, nf: 'data' }, { h: 'Saldo', g: x => r2(x.saldo), nf: 'contabil', tot: 'sum' }, { h: 'Status', g: x => x.status, al: 'center' }], l2b, { cent: 1 }); r = t.end + 1 }
      else r = XR.alerta(ws, r, 2, last, 'info', 'Nenhuma ND nesta competência.') + 1;
      r = XR.sec(ws, r, 2, last, 'APORTES DO MÊS · por DATA DO DEPÓSITO');
      if (m.b3.length) XR.tabela(ws, r, 2, [{ h: 'Consorciada', g: x => cons(x.cid) }, { h: 'Participação', g: x => x.part / 100, nf: 'pct2', al: 'center' }, { h: 'Guia', g: x => x.guia, nf: 'texto' }, { h: 'Previsto', g: x => r2(x.previsto), nf: 'contabil', tot: 'sum' }, { h: 'ND compensada', g: x => x.nd ? x.ndnum + ' · ' + NDD.brl(x.comp) : '' }, { h: 'Depositado', g: x => r2(x.dep), nf: 'contabil', tot: 'sum' }, { h: 'Data do depósito', g: x => ds(x.ddep), nf: 'data' }, { h: 'Status', g: x => x.status, al: 'center' }], m.b3, { cent: 1 });
      else XR.alerta(ws, r, 2, last, 'info', 'Sem chamado de aporte no mês');
      ws.o.zoom = 90
    }
    /* ---------- aba ACUMULADO ---------- */
    {
      const a = NDC.acumulado(E, ctx.DE, ctx.ATE, FC || undefined), cs = a.cs, ws = wb.sheet('Acumulado', { tab: C.blue, grid: false, rod, land: true }), last = 8;
      ws.width(2, 32); for (let c = 3; c <= last; c++) ws.width(c, 19);
      let r = XR.cab(ws, last, { titulo: 'Controle N.D. e Aportes · Acumulado', sub: 'Período: ' + mlong(a.de) + ' a ' + mlong(a.ate) + ' · ' + filtroTxt(FC) + ' · Gerado em ' + XR.hoje() });
      const colsC = [{ h: '', g: x => x.rot, b: 1 }, ...cs.map(c => ({ h: cons(c), g: x => x.v[c], nf: 'contabil' })), { h: 'Total', g: x => x.tot != null ? x.tot : cs.reduce((t, c) => t + x.v[c], 0), nf: 'contabil', b: 1 }],
        linha = (rot, o, nfp) => ({ rot, v: Object.fromEntries(cs.map(c => [c, nfp ? o[c] : r2(o[c])])) });
      r = XR.sec(ws, r, 2, last, 'INDICADORES DO PERÍODO');
      let t = XR.tabela(ws, r, 2, [{ h: 'Indicador', g: x => x[0], b: 1 }, { h: 'Valor', g: x => x[1], nf: 'contabil' }, { h: 'Critério de data', g: x => x[2] }],
        [['Total de NDs emitidas', r2(a.totE), 'competência'], ['Total pago', r2(a.totP), 'data do pagamento'], ['Saldo a pagar (acumulado) em ' + hojeBR(), r2(a.totS), 'posição na data'], ['Total aportado', r2(a.totA), 'data do depósito']], { cent: 1, total: false }); r = t.end;
      r = XR.alerta(ws, r, 2, last, 'info', 'Prazo médio de pagamento (emissão → pagamento): ' + (a.prazo == null ? '—' : Math.round(a.prazo) + ' dias')) + 1;
      r = XR.sec(ws, r, 2, last, 'POSIÇÃO ACUMULADA POR CONSORCIADA');
      const L = []; if (cs.some(c => a.ant[c])) L.push(linha('Saldo anterior ao período', a.ant)); L.push(linha('NDs emitidas', a.emi), linha('(−) Pagas', a.pag)); if (cs.some(c => a.cmp[c])) L.push(linha('(−) Compensadas em aporte', a.cmp));
      const pa = Object.fromEntries(cs.map(c => [c, (NDD.cons(c) || {}).part || 0]));
      L.push(linha('(=) Saldo a pagar', a.sal), linha('Aportes depositados', a.apo),
        { rot: '% das NDs emitidas', v: Object.fromEntries(cs.map(c => [c, pctH(a.part[c])])), tot: a.totE ? '100,00%' : '0,00%' },
        { rot: 'Participação no aporte', v: Object.fromEntries(cs.map(c => [c, pctP(pa[c])])), tot: pctP(cs.reduce((s, c) => s + pa[c], 0)) });
      t = XR.tabela(ws, r, 2, colsC, L, { cent: 1, total: false, zebra: false }); r = t.end + 1;
      r = XR.sec(ws, r, 2, last, 'EVOLUÇÃO MÊS A MÊS · emitido por competência · pago por data do pagamento');
      t = XR.tabela(ws, r, 2, [{ h: 'Mês', g: x => ds(x.m), nf: 'mes', al: 'center' }, { h: 'NDs emitidas', g: x => r2(x.emi), nf: 'contabil', tot: 'sum' }, { h: 'Pago', g: x => r2(x.pag), nf: 'contabil', tot: 'sum' }, { h: 'Saldo a pagar acumulado no fim do mês', g: x => r2(x.saldo), nf: 'contabil' }], a.meses, { cent: 1 }); r = t.end + 1;
      r = XR.sec(ws, r, 2, last, 'NDs EM ABERTO · da competência mais antiga para a mais nova');
      const fx = { ate30: 'até 30 dias', '31a60': '31 a 60 dias', mais60: 'acima de 60 dias' };
      if (a.abertas.length) { t = XR.tabela(ws, r, 2, [{ h: 'ND', g: x => x.num, nf: 'texto' }, { h: 'Consorciada', g: x => cons(x.cid) }, { h: 'Competência', g: x => ds(x.comp), nf: 'mes', al: 'center' }, { h: 'Valor da ND', g: x => r2(x.v), nf: 'contabil', tot: 'sum' }, { h: 'Saldo a pagar', g: x => r2(x.saldo), nf: 'contabil', tot: 'sum' }, { h: 'Dias em aberto', g: x => x.dias, nf: 'int', al: 'center' }, { h: 'Faixa', g: x => fx[x.faixa], al: 'center' }, { h: 'Status', g: x => x.status, al: 'center' }], a.abertas, { cent: 1 }); r = t.end + 1 }
      else r = XR.alerta(ws, r, 2, last, 'ok', 'Nenhuma ND em aberto.') + 1;
      r = XR.sec(ws, r, 2, last, 'APORTES AO CSD · por data do depósito');
      if (a.aportes.length) { const rows = []; a.aportes.forEach(ap => ap.pcs.forEach(q => rows.push({ ap, q }))); XR.tabela(ws, r, 2, [{ h: 'Guia', g: x => x.ap.guia, nf: 'texto' }, { h: 'Chamado em', g: x => ds(x.ap.ch), nf: 'data' }, { h: 'Consorciada', g: x => cons(x.q.cid) }, { h: 'Previsto', g: x => r2(x.q.previsto), nf: 'contabil', tot: 'sum' }, { h: 'ND compensada', g: x => x.q.nd ? x.q.ndnum + ' · ' + NDD.brl(x.q.comp) : '' }, { h: 'Depositado', g: x => r2(x.q.dep), nf: 'contabil', tot: 'sum' }, { h: 'Data do depósito', g: x => ds(x.q.ddep), nf: 'data' }, { h: 'Status', g: x => x.q.status, al: 'center' }], rows, { cent: 1 }) }
      else XR.alerta(ws, r, 2, last, 'info', 'Nenhum aporte realizado até o momento');
      ws.o.zoom = 90
    }
    const sub = 'Consórcio Irmã Santa Dulce · ' + filtroTxt(FC) + ' · Gerado em ' + XR.hoje();
    /* ---------- aba NDs ---------- */
    const cn = [{ h: 'CONSORCIADA', g: n => cons(n.cid), tot: 'TOTAL' }, { h: 'Nº DA ND', g: n => n.num, nf: 'texto' }, { h: 'DATA DE EMISSÃO', g: n => ds(n.emi), nf: 'data' }, { h: 'COMPETÊNCIA', g: n => ds(n.comp), nf: 'mes', al: 'center' }, { h: 'NATUREZA', g: n => n.nat }, { h: 'DESCRIÇÃO', g: n => n.desc, w: 1, maxW: 46 },
      { h: 'VALOR DA ND', g: n => r2(n.v), nf: 'contabil', k: 'v', tot: 'sum' }, { h: 'PAGO', g: n => r2(X.pago(X.ndById.get(n.id))), nf: 'contabil', k: 'p', tot: 'sum' }, { h: 'COMPENSADO EM APORTE', g: n => r2(X.comp(X.ndById.get(n.id))), nf: 'contabil', k: 'c', tot: 'sum' },
      { h: 'SALDO A PAGAR', g: n => r2(X.saldo(X.ndById.get(n.id))), f: (r, i, L) => `${L.v}${r}-${L.p}${r}-${L.c}${r}`, nf: 'contabil', tot: 'sum' }, { h: 'ÚLTIMO PAGAMENTO', g: n => ds(X.ult(X.ndById.get(n.id))), nf: 'data' }, { h: 'DATA PREVISTA DE PAGAMENTO', g: n => ds(n.prev), nf: 'data' },
      { h: 'STATUS', g: n => X.status(X.ndById.get(n.id)), al: 'center' }, { h: 'LANÇADO POR', g: n => n.cn }, { h: 'LANÇADO EM', g: n => n.ce ? XP.serial(String(n.ce).slice(0, 10)) : null, nf: 'data' }];
    const a1 = XR.dados(wb, 'NDs', { titulo: ARQ + ' · NDs', sub: nds.length + ' ND(s) · ' + sub, rod, rows: nds, hr: 8, fz: 2, cent: 1, total: nds.length > 1, cols: cn }); a1.ws.o.zoom = 90;
    /* ---------- aba Pagamentos ---------- */
    const pg = NDD.PAGS.filter(p => { const n = NDD.nd(p.nd); return n && (!FC || n.cid == FC) }).sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : 0 || ord(NDD.nd(a.nd).cid) - ord(NDD.nd(b.nd).cid));
    const cp = [{ h: 'DATA DO PAGAMENTO', g: p => ds(p.data), nf: 'data', tot: 'TOTAL' }, { h: 'CONSORCIADA', g: p => cons(NDD.nd(p.nd).cid) }, { h: 'Nº DA ND', g: p => NDD.nd(p.nd).num, nf: 'texto' }, { h: 'COMPETÊNCIA DA ND', g: p => ds(NDD.nd(p.nd).comp), nf: 'mes', al: 'center' }, { h: 'VALOR PAGO', g: p => r2(p.v), nf: 'contabil', tot: 'sum' },
      { h: 'OBSERVAÇÃO', g: p => p.obs, w: 1, maxW: 46 }, { h: 'REGISTRADO POR', g: p => p.cn }, { h: 'REGISTRADO EM', g: p => p.ce ? XP.serial(String(p.ce).slice(0, 10)) : null, nf: 'data' }];
    const a2 = XR.dados(wb, 'Pagamentos', { titulo: ARQ + ' · Pagamentos', sub: pg.length + ' pagamento(s) · ' + sub, rod, rows: pg, hr: 8, fz: 1, cent: 1, total: pg.length > 1, cols: cp }); a2.ws.o.zoom = 90;
    /* ---------- aba Aportes ---------- */
    const pcs = []; NDD.APS.slice().sort((a, b) => a.ch < b.ch ? -1 : a.ch > b.ch ? 1 : 0).forEach(ap => NDD.parcelas(ap.id).filter(q => !FC || q.cid == FC).sort((a, b) => ord(a.cid) - ord(b.cid)).forEach(q => pcs.push({ ap, q, st: X.stParcela({ ...q, prev: ap.prev }) })));
    const ca = [{ h: 'GUIA DE APORTE', g: x => x.ap.guia, nf: 'texto', tot: 'TOTAL' }, { h: 'DATA DO CHAMADO', g: x => ds(x.ap.ch), nf: 'data' }, { h: 'DEPÓSITO PREVISTO', g: x => ds(x.ap.prev), nf: 'data' }, { h: 'CONSORCIADA', g: x => cons(x.q.cid) }, { h: 'PARTICIPAÇÃO', g: x => x.q.part / 100, nf: 'pct2', al: 'center' }, { h: 'VALOR PREVISTO', g: x => r2(x.q.previsto), nf: 'contabil', tot: 'sum' },
      { h: 'ND COMPENSADA', g: x => x.q.nd ? (NDD.nd(x.q.nd) || {}).num : null, nf: 'texto' }, { h: 'VALOR COMPENSADO', g: x => r2(x.q.comp), nf: 'contabil', tot: 'sum' }, { h: 'VALOR DEPOSITADO', g: x => r2(x.q.dep), nf: 'contabil', tot: 'sum' }, { h: 'DATA DO DEPÓSITO', g: x => ds(x.q.ddep), nf: 'data' }, { h: 'STATUS', g: x => x.st, al: 'center' }];
    const a3 = XR.dados(wb, 'Aportes', { titulo: ARQ + ' · Aportes', sub: pcs.length + ' parte(s) de aporte · ' + sub, rod, rows: pcs, hr: 8, fz: 1, cent: 1, total: pcs.length > 1, cols: ca }); a3.ws.o.zoom = 90;
    await saveAs(ARQ + '_' + NDD.hoje().slice(0, 7) + '.xlsx', await wb.save())
  }

  /* ================================================================= PDF ================================================================= */
  async function pdf(ctx) {
    if (typeof jspdf == 'undefined') throw new Error('Biblioteca de PDF não carregada.');
    const FC = ctx.FC || '', E = NDD.estado(), a = NDC.acumulado(E, ctx.DE, ctx.ATE, FC || undefined), cs = a.cs, d = new jspdf.jsPDF('p', 'pt', 'a4'), X = 40, W = 515, HB = [180, 198, 231], LB = [217, 225, 242], brl = c => NDD.brl(c);
    const T = (t, x, y, sz, b, al) => d.setFont('helvetica', b ? 'bold' : 'normal').setFontSize(sz).setTextColor(0).text(String(t), x, y, { align: al || 'left' }),
      P = (t, y, sz) => { const l = d.splitTextToSize(t, W); d.setFont('helvetica', 'normal').setFontSize(sz).setTextColor(0).text(l, X, y); return y + l.length * sz * 1.3 },
      Sx = (t, y) => { if (y > 760) { d.addPage(); y = 50 } T(t, X, y, 9.5, 1); return y + 8 },
      tabela = (head, body, o) => { d.autoTable({ startY: o.y, head: [head], body, theme: 'grid', margin: { left: X, right: X, bottom: 50 }, styles: { font: 'helvetica', fontSize: o.sz || 8.5, textColor: 0, lineColor: [128, 128, 128], lineWidth: .5, cellPadding: 3, overflow: 'linebreak' }, headStyles: { fillColor: LB, textColor: 0, fontStyle: 'bold', halign: 'center' }, columnStyles: o.cs || {}, didParseCell: h => { if (o.negrito && h.section == 'body' && o.negrito(h.row.index)) h.cell.styles.fontStyle = 'bold' } }); return d.lastAutoTable.finalY + 16 };
    const R = { halign: 'right' }, Cc = { halign: 'center' };
    d.addImage(LOGOD, 'PNG', X + 4, 22, 84, 84 / LDR);
    d.setFillColor(...HB).rect(X, 76, W, 42, 'F'); T('DEMONSTRATIVO DE NDs E APORTES', X + W / 2, 94, 12.5, 1, 'center'); T('CONSÓRCIO IRMÃ SANTA DULCE', X + W / 2, 110, 12.5, 1, 'center');
    T('Período:', X + W - 150, 132, 9, 1, 'right'); T(mlong(a.de) + ' a ' + mlong(a.ate), X + W - 146, 132, 9.5, 1); T('Data:', X + W - 150, 144, 9, 1, 'right'); T(dmy(NDD.hoje()), X + W - 146, 144, 9.5, 1);
    T(FC ? 'Consorciada: ' + cod(FC) : 'Todas as Consorciadas', X, 144, 9, 0);
    let y = Sx('1. OBJETIVO', 166); y = P('Demonstrar, por Consorciada, as Notas de Débito (NDs) emitidas — por COMPETÊNCIA —, os pagamentos realizados — por DATA DO PAGAMENTO — e os aportes ao CSD — por DATA DO DEPÓSITO —, conforme os itens 3.4, 3.8.10, 3.8.11, 4.1.1 e 4.1.3 da NPO. Posição em ' + dmy(NDD.hoje()) + '.', y + 6, 9.5) + 12;
    y = Sx('2. POSIÇÃO ACUMULADA POR CONSORCIADA', y); const row = (rot, o, tot) => [rot, ...cs.map(c => brl(o[c])), brl(tot == null ? cs.reduce((t, c) => t + o[c], 0) : tot)], body = [];
    if (cs.some(c => a.ant[c])) body.push(row('Saldo anterior ao período', a.ant)); body.push(row('NDs emitidas', a.emi), row('(-) Pagas', a.pag)); if (cs.some(c => a.cmp[c])) body.push(row('(-) Compensadas em aporte', a.cmp));
    const iS = body.length; body.push(row('(=) Saldo a pagar', a.sal), row('Aportes depositados', a.apo)); body.push(['% das NDs emitidas', ...cs.map(c => pctH(a.part[c])), a.totE ? '100,00%' : '0,00%'], ['Participação no aporte', ...cs.map(c => pctP((NDD.cons(c) || {}).part || 0)), pctP(cs.reduce((s, c) => s + ((NDD.cons(c) || {}).part || 0), 0))]);
    y = tabela(['', ...cs.map(cod), 'Total'], body, { y: y + 6, cs: Object.fromEntries([...cs, 'T'].map((c, i) => [i + 1, R])), negrito: i => i == iS });
    y = Sx('3. EVOLUÇÃO MÊS A MÊS', y); y = tabela(['Mês', 'NDs emitidas (competência)', 'Pago (data do pagamento)', 'Saldo a pagar acumulado'], a.meses.map(m => [mlong(m.m), brl(m.emi), brl(m.pag), brl(m.saldo)]), { y: y + 6, cs: { 1: R, 2: R, 3: R } });
    y = Sx('4. NDs EM ABERTO (da competência mais antiga para a mais nova)', y); const fx = { ate30: 'até 30', '31a60': '31 a 60', mais60: 'acima de 60' };
    y = a.abertas.length ? tabela(['ND', 'Consorciada', 'Competência', 'Valor da ND', 'Saldo a pagar', 'Dias', 'Faixa'], a.abertas.map(x => [x.num, cod(x.cid), mlong(x.comp), brl(x.v), brl(x.saldo), String(x.dias), fx[x.faixa]]), { y: y + 6, cs: { 3: R, 4: R, 5: Cc, 6: Cc } }) : (P('Nenhuma ND em aberto.', y + 14, 9.5) + 12);
    y = Sx('5. APORTES AO CSD', y);
    if (a.aportes.length) { const rows = []; a.aportes.forEach(ap => ap.pcs.forEach(q => rows.push([ap.guia, cod(q.cid), brl(q.previsto), q.nd ? q.ndnum + ' · ' + brl(q.comp) : '—', brl(q.dep), q.ddep ? dmy(q.ddep) : '—', q.status]))); y = tabela(['Guia', 'Consorciada', 'Previsto', 'ND compensada', 'Depositado', 'Data do depósito', 'Status'], rows, { y: y + 6, cs: { 2: R, 4: R, 5: Cc, 6: Cc } }) }
    else y = P('Nenhum aporte realizado até o momento.', y + 14, 9.5) + 12;
    /* assinaturas: o nome e o cargo do representante vêm de Parâmetros e só existem neste documento */
    if (y > 640) { d.addPage(); y = 50 }
    y = Sx('6. CIÊNCIA E ASSINATURA DOS REPRESENTANTES LEGAIS', y); y = P('Os representantes legais das Consorciadas declaram ciência da posição acima, apurada na data indicada.', y + 6, 9.5) + 8;
    const sig = NDD.CONS.filter(c => c.ativa && (!FC || c.id == FC)).sort((p, q) => p.ordem - q.ordem).map(c => { const r = NDD.rep(c.id); return [c.cod + (c.nome ? '\n' + c.nome : ''), r ? r.nome + (r.cargo ? '\n' + r.cargo : '') : '', ''] });
    d.autoTable({ startY: y, head: [['EMPRESA CONSORCIADA', 'REPRESENTANTE LEGAL', 'ASSINATURA']], body: sig, theme: 'grid', margin: { left: X, right: X, bottom: 50 }, styles: { font: 'helvetica', fontSize: 8.5, textColor: 0, lineColor: [128, 128, 128], lineWidth: .5, cellPadding: 4, minCellHeight: 44, valign: 'middle' }, headStyles: { fillColor: LB, textColor: 0, fontStyle: 'bold', halign: 'center', minCellHeight: 16 }, columnStyles: { 0: { cellWidth: 160 }, 1: { cellWidth: 175 } } });
    const n = d.internal.getNumberOfPages(); for (let i = 1; i <= n; i++) { d.setPage(i); T('Base: NPO itens 3.4, 3.8.10, 3.8.11, 4.1.1 e 4.1.3', X, 820, 7.5, 0); T('Página ' + i + ' de ' + n, X + W, 820, 7.5, 0, 'right') }
    await saveAs('Demonstrativo_NDs_e_Aportes_' + NDD.hoje() + '.pdf', d.output('arraybuffer'))
  }
  return { excel, pdf }
})();
