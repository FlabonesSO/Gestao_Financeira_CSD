/* Módulo "Controle N.D. e Aportes" · Notas de Débito (NDs) das Consorciadas e aportes ao CSD (NPO itens 3.4, 3.8.10, 3.8.11, 4.1.1 e 4.1.3).
   • Duas abas de relatório: MÊS (pagamentos do mês no caixa · NDs da competência · aportes do mês) e ACUMULADO (período, posição por Consorciada, evolução mês a mês, NDs em aberto, aportes).
   • OS DOIS CRITÉRIOS DE DATA NUNCA SE MISTURAM e a data usada aparece em cada bloco: COMPETÊNCIA (mês da despesa da ND) × DATA DO PAGAMENTO (dia em que o dinheiro saiu do caixa).
     Uma ND de setembro paga em dezembro conta como emitida em setembro e como paga em dezembro.
   • O cálculo é todo de js/core/nd_calculo.js (NDC, em centavos, testado contra um cálculo independente); os dados são de js/core/nd_dados.js (NDD → Supabase, sempre por empresa); o Excel e o PDF são de js/core/nd_export.js (NDX).
   • Quem pode: nd.ver abre o módulo e o PDF da ND; as ABAS vêm de nd.mes (Mês) e nd.acumulado (Acumulado), marcadas pelo administrador em Usuários (pedido CF) · nd.lancar lança/edita NDs e pagamentos · nd.excluir exclui · nd.importar importa a planilha-mestre · SÓ O ADMINISTRADOR: aportes (chamado, depósito,
     compensação), simulador, Parâmetros (Consorciadas, participações, prazo, representantes) e exportações. O banco é quem barra de verdade (RLS); aqui só se mostra/esconde.
   • Aprovação da diretoria (pedido CK · V70, supabase/nd-aprovacao.sql): a ND nasce "Aguardando Aprovação" e só o administrador aprova, ESCOLHENDO o documento assinado do Doc Assinados (categoria Controle N.D. e Aportes) — o banco
     grava o vínculo com o documento e recusa aprovação sem ele. Vale para várias NDs de uma vez; mudar o valor da ND desfaz a aprovação; o documento em uso não pode ser excluído. Sem o SQL instalado, nada disso aparece e o status segue como antes.
   MÓDULO ISOLADO: usa de js/core: $, PERM, mo/closeMd/dlg (usuarios.js), aviso (main.js), NFV (nf_visualizador.js), NDC, NDD, NDX. */
(() => {
  'use strict';
  const VIEW = document.querySelector('[data-view="nd"]'); if (!VIEW) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
    dmy = iso => iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) + '/' + String(iso).slice(0, 4) : '—',
    dh = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) },
    mlong = iso => { const m = +String(iso).slice(5, 7); return MES[m - 1][0].toUpperCase() + MES[m - 1].slice(1) + '/' + String(iso).slice(0, 4) },
    mcurto = iso => MES[+String(iso).slice(5, 7) - 1].slice(0, 3) + '/' + String(iso).slice(2, 4),
    brl = c => NDD.brl(c), nbsp = s => s.replace(/R\$ /g, 'R$&nbsp;'), rs = c => nbsp(brl(c)),
    pctP = p => (+p).toFixed(2).replace('.', ',') + '%',          /* percentual comum (33.33 → 33,33%) */
    pctH = h => NDC.fmtH(h),                                       /* centésimos de ponto (5930 → 59,30%) */
    dias = n => n + (n == 1 ? ' dia' : ' dias'),
    fnum = c => (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    el = id => document.getElementById(id), g = id => (el(id) || {}).value || '', ck = id => !!(el(id) || {}).checked,
    can = k => PERM.tem(k), adm = () => typeof ROLE != 'undefined' && ROLE == 'admin',
    /* pedido CF: as ABAS que a pessoa enxerga são as que o administrador marcou em Usuários (nd.mes · nd.acumulado); o administrador vê as duas. Só controla o que a tela mostra: os dados seguem liberados pelo nd.ver no banco */
    abaOk = a => can(a == 'acum' ? 'nd.acumulado' : 'nd.mes'), algumaAba = () => abaOk('mes') || abaOk('acum'),
    cod = id => (NDD.cons(id) || {}).cod || '—', ord = id => (NDD.cons(id) || {}).ordem || 0;

  /* ---------- visual (o mesmo padrão dos outros módulos: cartões, chips de status, tabelas) ---------- */
  const SV = (d, s) => `<svg viewBox="0 0 24 24" width="${s || 14}" height="${s || 14}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="inline-block shrink-0">${d}</svg>`,
    IC = { caixa: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>', volta: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>', cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
      doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>', ok: '<circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/>', alerta: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.1"/>',
      pct: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>', rel: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', banco: '<path d="M3 10 12 4l9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>' },
    TONS = { verde: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400', amarelo: 'bg-yellow-400/20 text-yellow-700 dark:text-yellow-300', laranja: 'bg-orange-500/15 text-orange-700 dark:text-orange-400', vermelho: 'bg-rose-500/15 text-rose-700 dark:text-rose-400',
      cinza: 'bg-slate-500/15 text-slate-600 dark:text-slate-300', azul: 'bg-sky-500/15 text-sky-700 dark:text-sky-300', ind: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300' },
    STATUS_TOM = { 'Paga': 'verde', 'Paga parcialmente': 'amarelo', 'Aguardando Aprovação': 'ind', 'A pagar': 'laranja', 'Compensada em aporte': 'azul', 'Previsto': 'cinza', 'Depositado': 'verde', 'Em atraso': 'vermelho' },
    chip = (t, tom, ic, extra) => `<span class="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${TONS[tom]}" ${extra || ''}>${ic ? SV(IC[ic], 12) : ''}${t}</span>`,
    chipSt = s => chip(s, STATUS_TOM[s], s == 'Em atraso' ? 'alerta' : s == 'Aguardando Aprovação' ? 'rel' : null),
    kpi = (t, v, ic, tom, sub, dest, id) => `<div class="card py-4 min-w-0 flex flex-col justify-center ${dest ? 'ring-2 ring-orange-500/70 shadow-md shadow-orange-500/10' : ''}" data-kpi="${id || ''}"><div class="w-full" style="container-type:inline-size"><div class="flex items-center gap-2.5"><span class="shrink-0 w-10 h-10 rounded-xl grid place-items-center ${TONS[tom]}">${SV(IC[ic], 20)}</span><div class="min-w-0 break-words font-extrabold uppercase tracking-wide leading-tight text-slate-700 dark:text-slate-200" style="font-size:clamp(.74rem,6.4cqw,.98rem)">${t.replace(/NDs/g, '<span class="normal-case">NDs</span>')}</div></div><div class="font-bold mt-3 whitespace-nowrap tabular-nums leading-tight ${dest ? 'text-orange-600 dark:text-orange-400' : ''}" data-v style="font-size:clamp(.8rem,10.2cqw,1.6rem)">${v}</div>${sub ? `<div class="text-xs text-slate-500 dark:text-slate-400 mt-1">${sub}</div>` : ''}</div></div>`,
    criterio = (t, ic) => `<span class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-300" data-criterio>${SV(IC[ic || 'cal'], 13)}${t}</span>`,
    bloco = (titulo, crit, corpo, id, ic) => `<section class="card" data-bloco="${id}"><div class="flex flex-wrap items-center justify-between gap-2 mb-4"><h2 class="font-extrabold tracking-wide text-[15px]">${titulo}</h2>${criterio(crit, ic)}</div>${corpo}</section>`,
    sub = t => `<h3 class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1 mt-4 first:mt-0">${t}</h3>`,
    vazio = (t, id) => `<div class="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400" data-vazio="${id}">${t}</div>`,
    TH = 'px-2.5 py-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 align-bottom', TD = 'px-2.5 py-2 whitespace-nowrap',
    AL = { l: 'text-left', r: 'text-right tabular-nums', c: 'text-center' };
  /* tabela: cab = rótulos · linhas = [[células html], {grupo:'html'}, {c:[células], tr:'classes extra', a:'atributos'}] · alinha = 'l'|'r'|'c' por coluna · o.adm = a última coluna é de ações (só o administrador) · o.perm = idem para uma permissão */
  function tabela(cab, linhas, alinha, id, o) {
    o = o || {}; const n = alinha.length, ex = i => o.acao && i == n - 1 ? (o.acao == 'adm' ? ' adm' : '') : '', pm = i => o.acao && i == n - 1 && o.acao != 'adm' ? ` data-perm="${o.acao}"` : '';
    const h = cab.map((c, i) => `<th class="${TH} ${AL[alinha[i]].split(' ')[0]}${ex(i)}"${pm(i)}>${c}</th>`).join('');
    const tr = r => {
      if (!Array.isArray(r) && r.grupo != null) return `<tr data-grupo class="border-t border-slate-200 dark:border-slate-800 bg-slate-500/10"><td colspan="${n}" class="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200">${r.grupo}</td></tr>`;
      const c = Array.isArray(r) ? r : r.c; return `<tr class="border-t border-slate-200 dark:border-slate-800 ${r.tr || ''}" ${r.a || ''}>${c.map((x, i) => `<td class="${TD} ${AL[alinha[i]]}${ex(i)}"${pm(i)}>${x}</td>`).join('')}</tr>`
    };
    return `<div class="overflow-x-auto"><table class="w-full text-sm" data-t="${id || ''}"><thead><tr>${h}</tr></thead><tbody>${linhas.map(tr).join('')}</tbody></table></div>`
  }
  const sum = (o, ks) => (ks || Object.keys(o)).reduce((t, k) => t + (o[k] || 0), 0);

  /* ---------- estado da tela ---------- */
  let TAB = 'mes', MS = '', FC = '', DE = '', ATE = '', PEND = false, ABRE = new Set(), CARREGANDO = false, MSG = '', ERRO = false, MONTADO = false;
  const mesAtual = () => NDD.hoje().slice(0, 7) + '-01',
    /* meses oferecidos nas listas: do mais antigo (início do contrato, ND ou pagamento) até o mês atual ou o último com movimento */
    meses = () => {
      const datas = [mesAtual(), (NDD.PAR || {}).ini ? NDC.mesIni(NDD.PAR.ini) : '', ...NDD.NOTAS.map(n => n.comp), ...NDD.PAGS.map(p => NDC.mesIni(p.data)), ...NDD.APS.map(a => NDC.mesIni(a.prev)), ...NDD.PCS.filter(q => q.ddep).map(q => NDC.mesIni(q.ddep))].filter(Boolean).sort();
      const out = []; for (let m = datas[0]; m <= datas[datas.length - 1]; m = NDC.proxMes(m)) out.push(m); return out
    },
    inicioPadrao = () => { const ds = [(NDD.PAR || {}).ini ? NDC.mesIni(NDD.PAR.ini) : '', ...NDD.NOTAS.map(n => n.comp), ...NDD.PAGS.map(p => NDC.mesIni(p.data))].filter(Boolean).sort(); return ds[0] || mesAtual() },
    garante = () => { const L = meses(); if (!MS || !L.includes(MS)) MS = mesAtual(); if (!DE || !L.includes(DE)) DE = inicioPadrao(); if (!ATE || !L.includes(ATE)) ATE = mesAtual(); if (DE > ATE) DE = ATE; if (FC && !NDD.cons(FC)) FC = '' };
  const opMes = (sel, L) => L.slice().reverse().map(m => `<option value="${m}" ${m == sel ? 'selected' : ''}>${mlong(m)}</option>`).join(''),
    opCons = () => `<option value="">Todas as Consorciadas</option>` + NDD.CONS.filter(c => c.ativa || NDD.NOTAS.some(n => n.cid == c.id)).map(c => `<option value="${c.id}" ${c.id == FC ? 'selected' : ''}>${esc(c.cod)}</option>`).join('');

  /* ============================================================ ABA MÊS ============================================================ */
  function abaMes() {
    const E = NDD.estado(), r = NDC.mes(E, MS, FC || undefined), cs = r.cs, ml = mlong(MS), b1 = r.b1, b2 = r.b2;
    const cabC = p => [p, ...cs.map(c => esc(cod(c))), 'Total'], lin = (rot, por, f, o) => { o = o || {}; const v = cs.map(c => f(por[c], c)), t = v.reduce((a, b) => a + b, 0); return { c: [o.b ? `<b>${rot}</b>` : rot, ...v.map(x => o.fmt ? o.fmt(x) : rs(x)), o.b ? `<b>${(o.fmt || rs)(o.tot == null ? t : o.tot)}</b>` : (o.fmt || rs)(o.tot == null ? t : o.tot)], tr: o.tr || '' } };
    /* BLOCO 1 — PAGAMENTOS DO MÊS (CAIXA) · pela DATA DO PAGAMENTO */
    const k1 = `<div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">${kpi('Total pago no mês', rs(b1.total), 'caixa', 'azul', `${b1.lista.length} pagamento(s) saíram do caixa em ${ml.toLowerCase()}${b1.adiant ? ` · inclui ${rs(b1.adiant)} de competências posteriores (adiantado)` : ''}`, 0, 'b1-total')}${kpi('Pago referente a competências anteriores', rs(b1.ant), 'volta', 'amarelo', '', 0, 'b1-ant')}${kpi('Pago referente à competência do próprio mês', rs(b1.proprio), 'ok', 'verde', '', 0, 'b1-proprio')}</div>`;
    const t1 = tabela(cabC(''), [lin('Pago no mês', b1.por, x => x.tot, { b: 1 }), lin('das quais de competências anteriores', b1.por, x => x.ant)], ['l', ...cs.map(() => 'r'), 'r'], 'b1-cons');
    const ndDe = (cid, num) => NDD.NOTAS.find(n => n.cid == cid && n.num == num),
      l1 = tabela(['ND', 'Consorciada', 'Competência', 'Data do pagamento', 'Valor pago', 'Dias emissão → pagamento', ''],
        b1.lista.length ? b1.lista.map(x => { const n = ndDe(x.cid, x.num); return [ndLink(n, x.num), esc(cod(x.cid)), `${mlong(x.comp)} ${x.ant ? chip('anterior', 'amarelo') : ''}`, dmy(x.data), rs(x.v), dias(x.dias), btnPag(x.id)] }) : [{ c: ['Nenhum pagamento no mês', '', '', '', '', '', ''], tr: 'text-slate-500' }], ['l', 'l', 'l', 'l', 'r', 'r', 'r'], 'b1-lista');
    const blk1 = bloco('PAGAMENTOS DO MÊS (CAIXA)', 'por data do pagamento', k1 + sub('Por Consorciada') + t1 + sub('Pagamentos do mês') + l1, 'b1', 'caixa');
    /* BLOCO 2 — NDs DA COMPETÊNCIA · pela COMPETÊNCIA */
    const k2 = `<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-4">${kpi('NDs emitidas da competência', rs(b2.emit), 'doc', 'ind', `${b2.qtd} ND(s)`, 0, 'b2-emit')}${kpi('Já pagas', rs(b2.pago + b2.comp), 'ok', 'verde', b2.comp ? `inclui ${rs(b2.comp)} compensados em aporte` : 'pagas até hoje, mesmo em meses seguintes', 0, 'b2-pago')}${kpi('Ainda a pagar', rs(b2.apagar), 'alerta', 'laranja', '', 1, 'b2-apagar')}${kpi('% pago', pctH(b2.pctH), 'pct', 'azul', '', 0, 'b2-pct')}</div>`;
    const l2c = [lin('ND emitida', b2.por, x => x.emit), lin('(−) Paga', b2.por, x => x.pago)]; if (b2.comp) l2c.push(lin('(−) Compensada em aporte', b2.por, x => x.comp));
    l2c.push(lin('(=) A pagar', b2.por, x => x.emit - x.pago - x.comp, { b: 1, tr: 'bg-orange-500/5' }));
    const pcc = cs.map(c => NDC.pctH(b2.por[c].pago + b2.por[c].comp, b2.por[c].emit)); l2c.push({ c: ['% pago', ...pcc.map(pctH), pctH(b2.pctH)] });
    const t2 = tabela(cabC(''), l2c, ['l', ...cs.map(() => 'r'), 'r'], 'b2-cons'),
      nl = b2.lista.slice().sort((a, b) => ord(a.cid) - ord(b.cid) || a.num.localeCompare(b.num, 'pt-BR', { numeric: true })),
      l2 = tabela(['ND', 'Consorciada', 'Natureza', 'Valor', 'Pago', 'Data do pagamento', 'Saldo', 'Status'],
        nl.length ? nl.map(x => [ndLink(NDD.nd(x.id), x.num), esc(cod(x.cid)), esc(x.nat), rs(x.v), rs(x.pago + x.comp), x.ult ? dmy(x.ult) : (x.comp ? 'compensada' : '—'), rs(x.saldo), chipSt(x.status)]) : [{ c: ['Nenhuma ND nesta competência', '', '', '', '', '', '', ''], tr: 'text-slate-500' }], ['l', 'l', 'l', 'r', 'r', 'l', 'r', 'l'], 'b2-lista');
    const blk2 = bloco('NDs DA COMPETÊNCIA', 'por competência', k2 + outrasComp(E) + sub('Por Consorciada') + t2 + sub('NDs de ' + ml.toUpperCase()) + l2, 'b2', 'cal');
    /* BLOCO 3 — APORTES DO MÊS · pela DATA DO DEPÓSITO */
    const pt = cid => (NDD.cons(cid) || {}).part,
      corpo3 = r.b3.length ? tabela(['Consorciada', 'Participação', 'Guia', 'Previsto', 'ND compensada', 'Depositado', 'Data do depósito', 'Status', ''],
        r.b3.map(x => [esc(cod(x.cid)), pctP(x.part), esc(x.guia), rs(x.previsto), x.nd ? ndComp(x.ndnum, x.comp) : '—', rs(x.dep), x.ddep ? dmy(x.ddep) : '—', chipSt(x.status), btnDep(x.id)]), ['l', 'r', 'l', 'r', 'l', 'r', 'l', 'l', 'r'], 'b3-lista', { acao: 'adm' })
        : vazio('Sem chamado de aporte no mês', 'b3');
    return blk1 + blk2 + bloco('APORTES DO MÊS', 'por data do depósito', corpo3, 'b3', 'banco')
  }
  /* Este bloco mostra só as NDs cuja COMPETÊNCIA é o mês escolhido. Quem lançou uma ND com outra competência não a vê aqui: este aviso lista, por mês, as NDs que
     ainda têm saldo a pagar em OUTRAS competências (respeitando o filtro de Consorciada), cada mês com um atalho que abre aquela competência. */
  function outrasComp(E) {
    const X = NDC.prep(E), m0 = NDC.mesIni(MS), por = new Map();
    (E.nds || []).filter(n => (!FC || n.cid == FC) && NDC.mesIni(n.comp) != m0 && X.saldo(n) > 0).forEach(n => { const k = NDC.mesIni(n.comp), o = por.get(k) || { qtd: 0, saldo: 0 }; o.qtd++; o.saldo += X.saldo(n); por.set(k, o) });
    if (!por.size) return '';
    const L = [...por.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1), qtd = L.reduce((t, [, o]) => t + o.qtd, 0), tot = L.reduce((t, [, o]) => t + o.saldo, 0);
    return `<div class="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-sm mb-4" data-outras-comp role="note">
      <p class="mb-2"><b>Este bloco mostra só as NDs com competência em ${esc(mlong(MS))}.</b> Há ${qtd} ND${qtd == 1 ? '' : 's'} com saldo a pagar em outras competências (${rs(tot)}). Clique no mês para ver:</p>
      <div class="flex flex-wrap items-center gap-2">${L.map(([m, o]) => `<button type="button" class="btn2 !py-1 !px-2.5 text-xs" data-na="mes-ir" data-m="${m}" data-qtd="${o.qtd}" title="Ver as NDs da competência ${esc(mlong(m))}">${esc(mlong(m))} · ${o.qtd} ND${o.qtd == 1 ? '' : 's'} · ${rs(o.saldo)}</button>`).join('')}
        ${abaOk('acum') ? '<button type="button" class="text-xs underline text-indigo-700 dark:text-indigo-300" data-na="abertas-ir">Ver todas no Acumulado (NDs em aberto)</button>' : ''}</div></div>`
  }
  const ndComp = (num, v) => `<span class="font-semibold">${esc(num)}</span><br><span class="text-xs text-slate-500 dark:text-slate-400">${rs(v)}</span>`,
    ndLink = (n, num) => n ? `<button type="button" class="font-semibold text-indigo-700 dark:text-indigo-300 hover:underline" data-na="nd-ver" data-id="${n.id}" title="Abrir a ND">${esc(num)}</button>${n.path ? ` <span title="Tem PDF anexado" aria-label="Tem PDF anexado">📎</span>` : ''}` : esc(num),
    btnDep = id => `<button type="button" class="btn2 !py-1 !px-2 text-xs" data-na="dep" data-id="${id}" title="Lançar o depósito e a compensação desta parcela">Depósito</button>`,
    /* Editar / Excluir um pagamento direto da lista do mês (cada botão só aparece para quem tem a permissão: nd.lancar / nd.excluir) */
    btnPag = id => `<span class="inline-flex gap-1"><button type="button" class="btn2 !py-1 !px-2 text-xs" data-na="pag-ed" data-id="${id}" data-perm="nd.lancar" title="Editar a data, o valor ou a observação deste pagamento">Editar</button><button type="button" class="btn2 !py-1 !px-2 text-xs text-rose-600" data-na="pag-ex" data-id="${id}" data-perm="nd.excluir" title="Excluir este pagamento">Excluir</button></span>`;

  /* ============================================================ ABA ACUMULADO ============================================================ */
  function abaAcum() {
    const E = NDD.estado(), r = NDC.acumulado(E, DE, ATE, FC || undefined), cs = r.cs, hoje = NDD.hoje();
    const cabC = p => [p, ...cs.map(c => esc(cod(c))), 'Total'], lin = (rot, o, fmt, opt) => { opt = opt || {}; const v = cs.map(c => o[c]), t = opt.tot == null ? v.reduce((a, b) => a + b, 0) : opt.tot; return { c: [opt.b ? `<b>${rot}</b>` : rot, ...v.map(x => (fmt || rs)(x)), opt.b ? `<b>${(fmt || rs)(t)}</b>` : (fmt || rs)(t)], tr: opt.tr || '' } };
    const kp = `<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">${kpi('Total de NDs emitidas', rs(r.totE), 'doc', 'ind', 'por competência', 0, 'a-emit')}${kpi('Total pago', rs(r.totP), 'caixa', 'verde', 'por data do pagamento', 0, 'a-pago')}${kpi('Saldo a pagar (acumulado)', rs(r.totS), 'alerta', 'laranja', 'em ' + dmy(hoje), 1, 'a-saldo')}${kpi('Total aportado', rs(r.totA), 'banco', 'amarelo', 'depósitos em dinheiro', 0, 'a-aporte')}</div>`;
    const L = [lin('NDs emitidas', r.emi)]; if (cs.some(c => r.ant[c])) L.unshift(lin('Saldo anterior ao período', r.ant)); L.push(lin('(−) Pagas', r.pag)); if (cs.some(c => r.cmp[c])) L.push(lin('(−) Compensadas em aporte', r.cmp));
    L.push(lin('(=) Saldo a pagar', r.sal, rs, { b: 1, tr: 'bg-orange-500/5' }), lin('Aportes depositados', r.apo), { c: ['% das NDs emitidas', ...cs.map(c => pctH(r.part[c])), r.totE ? '100,00%' : '0,00%'] });
    const pa = cs.map(c => (NDD.cons(c) || {}).part || 0), sp = pa.reduce((a, b) => a + b, 0); L.push({ c: ['Participação no aporte', ...pa.map(pctP), pctP(sp)] });
    const pos = `<section class="card" data-bloco="pos"><h2 class="font-extrabold tracking-wide text-[15px] mb-3">POSIÇÃO ACUMULADA POR CONSORCIADA</h2>${tabela(cabC(''), L, ['l', ...cs.map(() => 'r'), 'r'], 'pos')}</section>`;
    /* evolução mês a mês (expansível por Consorciada) + gráfico */
    const ev = []; r.meses.forEach(x => {
      const ab = ABRE.has(x.m); ev.push({ c: [`<button type="button" class="inline-flex items-center gap-1 font-semibold" data-na="exp" data-m="${x.m}" aria-expanded="${ab}"><span class="text-slate-400" data-seta>${ab ? '▾' : '▸'}</span> ${mlong(x.m)}</button>`, rs(x.emi), rs(x.pag), `<b>${rs(x.saldo)}</b>`], tr: 'cursor-pointer', a: 'data-mes="' + x.m + '"' });
      if (ab) cs.forEach(c => { const mu = t => `<span class="text-slate-500 dark:text-slate-400">${t}</span>`; ev.push({ c: [`<span class="pl-6 text-slate-500 dark:text-slate-400">${esc(cod(c))}</span>`, mu(rs(x.e[c])), mu(rs(x.p[c])), mu(rs(x.s[c]))], tr: 'bg-slate-500/5', a: 'data-sub="' + x.m + '"' }) })
    });
    const evh = tabela(['Mês', '<span class="normal-case">NDs</span> emitidas <span class="normal-case font-medium">(por competência)</span>', 'Pago <span class="normal-case font-medium">(por data do pagamento)</span>', 'Saldo a pagar acumulado no fim do mês'], ev, ['l', 'r', 'r', 'r'], 'evolucao');
    const evo = `<section class="card" data-bloco="evolucao"><div class="flex flex-wrap items-center justify-between gap-2 mb-3"><h2 class="font-extrabold tracking-wide text-[15px]">EVOLUÇÃO MÊS A MÊS</h2>${criterio('emitido por competência · pago por data do pagamento')}</div>${evh}<div class="mt-5">${grafico(r.meses)}</div></section>`;
    /* NDs em aberto, com as faixas de dias desde a emissão */
    const FXA = NDC.prep(E).faixa, fx = d => chip(dias(d), d <= 30 ? 'verde' : d <= 60 ? 'amarelo' : 'vermelho', d > 60 ? 'alerta' : null, `data-faixa="${FXA(d)}"`),
      ab = tabela(['ND', 'Consorciada', 'Competência', 'Valor da ND', 'Saldo a pagar', 'Dias em aberto', 'Status'], r.abertas.length ? r.abertas.map(x => [ndLink(NDD.nd(x.id), x.num), esc(cod(x.cid)), mlong(x.comp), rs(x.v), `<b>${rs(x.saldo)}</b>`, fx(x.dias), chipSt(x.status)]) : [{ c: ['Nenhuma ND em aberto', '', '', '', '', '', ''], tr: 'text-slate-500' }], ['l', 'l', 'l', 'r', 'r', 'l', 'l'], 'abertas'),
      leg = `<div class="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2"><span>Dias em aberto (desde a emissão):</span>${chip('até 30', 'verde')}${chip('31 a 60', 'amarelo')}${chip('acima de 60', 'vermelho')}</div>`,
      nAw = NDD.APROV ? aguardandoAbertas().length : 0,   /* pedido CK: NDs aguardando a assinatura da diretoria (só o administrador vê o botão de aprovar) */
      btnApv = adm() && nAw ? `<button type="button" class="btn2 !py-1 !px-2.5 text-xs adm" data-na="apv-abrir" title="Escolha o documento assinado e marque as NDs que ele aprova">✔ Aprovar NDs · ${nAw} aguardando</button>` : '',
      aberto = `<section class="card" data-bloco="abertas"><div class="flex flex-wrap items-center justify-between gap-2 mb-3"><h2 class="font-extrabold tracking-wide text-[15px]">NDs EM ABERTO</h2><div class="flex flex-wrap items-center gap-2">${btnApv}${criterio('da competência mais antiga para a mais nova', 'rel')}</div></div>${leg}${ab}</section>`;
    /* aportes ao CSD: por guia (por data do depósito) */
    let ap; if (r.aportes.length) {
      const lin2 = []; r.aportes.forEach(a => {
        lin2.push({ grupo: `Guia ${esc(a.guia)} · chamado em ${dmy(a.ch)} · depósito previsto ${dmy(a.prev)} · total ${rs(a.tot)}` });
        a.pcs.forEach(q => lin2.push([esc(cod(q.cid)), pctP(q.part), rs(q.previsto), q.nd ? ndComp(q.ndnum, q.comp) : '—', rs(q.dep), q.ddep ? dmy(q.ddep) : '—', chipSt(q.status), btnDep(q.id)]))
      });
      ap = tabela(['Consorciada', 'Participação', 'Previsto', 'ND compensada', 'Depositado', 'Data do depósito', 'Status', ''], lin2, ['l', 'r', 'r', 'l', 'r', 'l', 'l', 'r'], 'aportes', { acao: 'adm' })
    } else ap = vazio('Nenhum aporte realizado até o momento', 'aportes');
    return kp + pos + evo + aberto + `<section class="card" data-bloco="aportes"><div class="flex flex-wrap items-center justify-between gap-2 mb-3"><h2 class="font-extrabold tracking-wide text-[15px]">APORTES AO CSD</h2>${criterio('por data do depósito', 'banco')}</div>${ap}</section>`
  }
  /* gráfico (SVG, sem biblioteca): barras = emitido (competência) e pago (data do pagamento) por mês; linha = saldo a pagar acumulado. Passar o mouse mostra o valor */
  function grafico(ms) {
    if (!ms.length) return '';
    const W = 760, H = 290, Lm = 64, R = 16, T = 30, B = 44, mx = Math.max(100000, ...ms.map(x => Math.max(x.emi, x.pag, x.saldo))) / 100;
    const mag = Math.pow(10, Math.floor(Math.log10(mx / 4))), passo = [1, 2, 5, 10].map(k => k * mag).find(p => mx / p <= 5) || 10 * mag, topo = Math.ceil(mx / passo) * passo;
    const xs = i => Lm + (W - Lm - R) * (i + .5) / ms.length, ys = v => T + (H - T - B) * (1 - v / 100 / topo), y0 = ys(0), ee = v => v >= 1e6 ? (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi' : v >= 1e3 ? (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : String(v);
    const o = []; for (let k = 0; k <= topo + 1e-9; k += passo) { const y = ys(k * 100); o.push(`<line x1="${Lm}" x2="${W - R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity=".12"/><text x="${Lm - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity=".65">${k ? ee(k) : '0'}</text>`) }
    const bw = (W - Lm - R) / ms.length * .28, passoL = Math.ceil(ms.length / 12);
    ms.forEach((x, i) => {
      const cx = xs(i);[[-bw - 1, 'emi', 'var(--c1)', 'Emitido (por competência)'], [1, 'pag', 'var(--c2)', 'Pago (por data do pagamento)']].forEach(([dx, k, cor, nome]) => {
        const v = x[k], y = ys(v), h = y0 - y, tt = `<title>${mcurto(x.m)} · ${nome}: ${rs(v).replace(/&nbsp;/g, ' ')}</title>`;
        o.push(h > 8 ? `<path d="M${(cx + dx).toFixed(1)} ${y0.toFixed(1)} V${(y + 4).toFixed(1)} a4 4 0 0 1 4 -4 h${(bw - 8).toFixed(1)} a4 4 0 0 1 4 4 V${y0.toFixed(1)} z" fill="${cor}">${tt}</path>` : `<rect x="${(cx + dx).toFixed(1)}" y="${Math.min(y, y0 - 1).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(h, 1).toFixed(1)}" fill="${cor}">${tt}</rect>`)
      });
      if (i % passoL == 0) o.push(`<text x="${cx.toFixed(1)}" y="${H - 20}" text-anchor="middle" font-size="12" fill="currentColor" fill-opacity=".8">${mcurto(x.m)}</text>`)
    });
    o.push(`<polyline points="${ms.map((x, i) => xs(i).toFixed(1) + ',' + ys(x.saldo).toFixed(1)).join(' ')}" fill="none" stroke="var(--c3)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`);
    ms.forEach((x, i) => o.push(`<circle cx="${xs(i).toFixed(1)}" cy="${ys(x.saldo).toFixed(1)}" r="4.5" fill="var(--c3)" stroke="var(--cf)" stroke-width="2"><title>${mcurto(x.m)} · Saldo a pagar acumulado: ${rs(x.saldo).replace(/&nbsp;/g, ' ')}</title></circle>`));
    const u = ms[ms.length - 1]; o.push(`<text x="${W - R}" y="${T - 12}" text-anchor="end" font-size="12" font-weight="700" fill="var(--c3)">Saldo em ${mcurto(u.m)}: ${rs(u.saldo).replace(/&nbsp;/g, ' ')}</text>`);
    const leg = `<div class="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 dark:text-slate-300 mb-2">${[['w-3 h-3 rounded-sm', 'var(--c1)', 'Emitido (por competência)'], ['w-3 h-3 rounded-sm', 'var(--c2)', 'Pago (por data do pagamento)'], ['w-4 h-0.5 rounded', 'var(--c3)', 'Saldo a pagar acumulado']].map(([f, c, n]) => `<span class="inline-flex items-center gap-1.5"><span class="inline-block ${f}" style="background:${c}"></span>${n}</span>`).join('')}</div>`;
    return `<div data-grafico class="[--c1:#6366f1] [--c2:#059669] [--c3:#d97706] dark:[--c2:#10b981] dark:[--c3:#f59e0b]">${leg}<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto text-slate-700 dark:text-slate-200 [--cf:#fff] dark:[--cf:#000]" role="img" aria-label="Emitido, pago e saldo a pagar acumulado por mês">${o.join('')}</svg></div>`
  }

  /* ============================================================ CASCA DA TELA ============================================================ */
  const BTN = (a, t, ex, cls) => `<button type="button" class="${cls || 'btn2'} ${ex && ex.c || ''}" data-na="${a}" ${ex && ex.p ? `data-perm="${ex.p}"` : ''}>${t}</button>`;
  function casca() {
    const abas = [['mes', '📅 Mês'], ['acum', '📊 Acumulado']].filter(([a]) => abaOk(a)),   /* uma aba só: não há o que alternar, a barra some */
      sel = NDD.EMPS.length > 1 ? `<label class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex items-center gap-2">Empresa<select id="nd-emp" class="inp normal-case tracking-normal font-normal text-sm" data-nc="emp">${NDD.EMPS.map(e => `<option value="${e.id}" ${e.id == NDD.emp ? 'selected' : ''}>${esc(e.nome)}</option>`).join('')}</select></label>` : '';
    VIEW.innerHTML = `<header class="flex flex-wrap items-center justify-between gap-3"><div><h1 class="text-xl font-extrabold">Controle N.D. e Aportes</h1><p class="text-sm text-slate-500 dark:text-slate-400">Notas de Débito das Consorciadas e aportes ao CSD${NDD.EMPRESA ? ' · ' + esc(NDD.EMPRESA.nome) : ''}</p></div>
      <div class="flex flex-wrap items-center gap-2" id="nd-botoes">${sel}${BTN('novo-nd', '＋ Lançar ND', { p: 'nd.lancar' })}${BTN('novo-pag', '＋ Pagamento', { p: 'nd.lancar' })}${BTN('aportes', 'Aportes', { c: 'adm' })}${BTN('importar', '⬆ Importar planilha', { p: 'nd.importar' })}${BTN('excel', '⬇ Excel', { c: 'adm' })}${BTN('pdf', '⬇ PDF', { c: 'adm' })}${BTN('params', '⚙ Parâmetros', { c: 'adm' })}${typeof docsBtn != 'undefined' ? docsBtn.html('controle_aportes') : ''}</div></header>
      <p id="nd-msg" role="status" class="hidden text-sm rounded-lg px-3 py-2"></p>
      <div role="tablist" class="flex gap-2${abas.length < 2 ? ' hidden' : ''}" data-abas="${abas.map(a => a[0]).join(',')}">${abas.map(([a, t]) => `<button type="button" role="tab" class="${a == 'mes' ? 'btn' : 'btn2'}" data-na="aba" data-aba="${a}" aria-selected="${a == 'mes'}">${t}</button>`).join('')}</div>
      <div class="card" id="nd-filtros"></div><div id="nd-painel" class="space-y-4"></div>
      <footer class="pt-2 pb-8 text-center text-xs text-slate-500 dark:text-slate-500">Base: NPO itens 3.4, 3.8.10, 3.8.11, 4.1.1 e 4.1.3</footer>`;
    MONTADO = true
  }
  function filtros() {
    if (!algumaAba()) { el('nd-filtros').className = 'hidden'; el('nd-filtros').innerHTML = ''; return } el('nd-filtros').className = 'card';
    const L = meses(), lb = 'text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex flex-col gap-1', cl = 'inp normal-case tracking-normal font-normal text-sm w-full';
    el('nd-filtros').innerHTML = TAB == 'mes'
      ? `<div class="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end"><label class="${lb}">Mês / ano<select id="nd-f-mes" class="${cl}" data-nc="mes">${opMes(MS, L)}</select></label><label class="${lb}">Consorciada<select id="nd-f-cons" class="${cl}" data-nc="cons">${opCons()}</select></label><span class="text-xs text-slate-500 dark:text-slate-400 self-center">padrão: mês atual</span></div>`
      : `<div class="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end"><label class="${lb}">De<select id="nd-f-de" class="${cl}" data-nc="de">${opMes(DE, L)}</select></label><label class="${lb}">Até<select id="nd-f-ate" class="${cl}" data-nc="ate">${opMes(ATE, L)}</select></label><label class="${lb}">Consorciada<select id="nd-f-cons" class="${cl}" data-nc="cons">${opCons()}</select></label><div class="flex gap-2 sm:justify-end adm"><button type="button" class="btn-dest" data-na="sim">Simulador de aporte</button></div></div>`;
    VIEW.querySelectorAll('[data-aba]').forEach(b => { const on = b.dataset.aba == TAB; b.className = on ? 'btn' : 'btn2'; b.setAttribute('aria-selected', on) })
  }
  function painel() {
    const P = el('nd-painel'); if (!P) return;
    if (NDD.falta || (!NDD.ok && NDD.erro)) { P.innerHTML = `<div class="card text-sm text-rose-600 dark:text-rose-400" data-estado="erro">⚠ ${esc(NDD.erro || 'Não consegui carregar os dados.')}</div>`; return }
    if (CARREGANDO && !NDD.ok) { P.innerHTML = `<div class="card text-sm text-slate-500" data-estado="carregando">Carregando…</div>`; return }
    if (!NDD.EMPS.length) { P.innerHTML = `<div class="card text-sm text-slate-600 dark:text-slate-300" data-estado="sem-empresa">Seu usuário ainda não está vinculado a nenhuma empresa. Peça ao administrador do sistema.</div>`; return }
    if (!NDD.CONS.length) { P.innerHTML = `<div class="card text-sm text-slate-600 dark:text-slate-300" data-estado="sem-cons">Ainda não há Consorciadas cadastradas. ${adm() ? 'Abra <b>⚙ Parâmetros</b> para cadastrar as Consorciadas e as participações.' : 'Aguarde o administrador cadastrar as Consorciadas.'}</div>`; return }
    if (!algumaAba()) { P.innerHTML = `<div class="card text-sm text-slate-600 dark:text-slate-300" data-estado="sem-aba">Seu acesso ao Controle N.D. e Aportes ainda não inclui nenhuma aba (Mês ou Acumulado). Peça ao administrador para marcá-las em Usuários.</div>`; return }
    garante(); P.innerHTML = TAB == 'mes' ? abaMes() : abaAcum()
  }
  let HDR = '';
  function pinta() { const h = NDD.emp + '|' + NDD.EMPS.length; if (!MONTADO || h != HDR) { casca(); HDR = h } if (!abaOk(TAB)) TAB = abaOk('mes') ? 'mes' : abaOk('acum') ? 'acum' : TAB; /* sem a aba do estado atual: vai para a que a pessoa pode ver */ filtros(); painel() }
  function msg(t, erro) { MSG = t; ERRO = !!erro; const e = el('nd-msg'); if (!e) return; e.textContent = t || ''; e.className = t ? 'text-sm rounded-lg px-3 py-2 ' + (erro ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300' : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300') : 'hidden' }

  /* ============================================================ AÇÕES (delegação de eventos) ============================================================ */
  const ACOES = {
    aba: b => { if (!abaOk(b.dataset.aba)) return; TAB = b.dataset.aba; filtros(); painel() },
    exp: b => { const m = b.dataset.m; ABRE.has(m) ? ABRE.delete(m) : ABRE.add(m); painel() },
    'nd-ver': b => ndVer(b.dataset.id), 'apv-abrir': b => apvAbrir(b.dataset.id || ''), dep: b => apDep(NDD.PCS.find(q => q.id == b.dataset.id)),
    'pag-ed': b => formPag(b.dataset.id, ''), 'pag-ex': b => ACTMOD['pag-ex'](b.dataset.id, 'lista'),
    'mes-ir': b => { MS = b.dataset.m; filtros(); painel() }, 'abertas-ir': () => { if (!abaOk('acum')) return; TAB = 'acum'; filtros(); painel() },
    'novo-nd': () => formND(null), 'novo-pag': () => formPag(null, ''), aportes: () => apLista(), importar: () => impAbrir(), params: () => parAbrir(), sim: () => simAbrir(),
    excel: () => exporta('excel'), pdf: () => exporta('pdf')
  };
  VIEW.addEventListener('click', ev => { const b = ev.target.closest('[data-na]'); if (b && VIEW.contains(b) && ACOES[b.dataset.na]) { ev.preventDefault(); ACOES[b.dataset.na](b) } });
  VIEW.addEventListener('change', ev => {
    const t = ev.target, k = t.dataset && t.dataset.nc; if (!k) return;
    if (k == 'mes') MS = t.value; else if (k == 'cons') FC = t.value; else if (k == 'de') { DE = t.value; if (DE > ATE) ATE = DE } else if (k == 'ate') { ATE = t.value; if (DE > ATE) DE = ATE } else if (k == 'emp') { NDD.trocarEmpresa(t.value).catch(e => msg(e.message, 1)); return }
    filtros(); painel()
  });
  window.ndAcao = (a, ...x) => (ACTMOD[a] || (() => { }))(...x);   /* botões das janelas (#md) chamam ndAcao('nome', ...) */
  const ACTMOD = {};
  /* Aviso curto + atualização */
  const toast = (t, erro) => { try { aviso(t, erro) } catch (e) { } };
  const erroEm = (id, e) => { const x = el(id); if (x) { x.textContent = e && e.message ? e.message : String(e); x.classList.remove('hidden') } };
  const modal = (h, w) => { mo(h); $('#mdb').style.maxWidth = w || '42rem' };
  const RODA = 'mt-4 flex flex-wrap items-center justify-end gap-2';
  const lbl = 'text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex flex-col gap-1', inp = 'inp normal-case tracking-normal font-normal text-sm w-full';
  const opCon = (sel, so) => NDD.CONS.filter(c => c.ativa || c.id == sel).map(c => `<option value="${c.id}" ${c.id == sel ? 'selected' : ''}>${esc(c.cod)}</option>`).join('');
  const NATS = n => NDD.NAT.map(x => `<option ${x == n ? 'selected' : ''}>${esc(x)}</option>`).join('');
  /* meses oferecidos para a competência de uma ND: 36 antes e 12 depois do mês atual (e o valor já gravado, se fora disso) */
  const opComp = sel => { let m = mesAtual(); for (let i = 0; i < 36; i++) { const [y, k] = m.split('-').map(Number); m = new Date(Date.UTC(y, k - 2, 1)).toISOString().slice(0, 10) } const l = []; for (let i = 0; i < 49; i++) { l.push(m); m = NDC.proxMes(m) } if (sel && !l.includes(sel)) { l.push(sel); l.sort() } return l.slice().reverse().map(x => `<option value="${x}" ${x == sel ? 'selected' : ''}>${mlong(x)}</option>`).join('') };

  /* ---------- ND: ver ---------- */
  function statusDe(n) { const X = NDC.prep(NDD.estado()), e = X.ndById.get(n.id); return e ? { st: X.status(e), pago: X.pago(e), comp: X.comp(e), saldo: X.saldo(e), dias: X.dias(e) } : { st: 'A pagar', pago: 0, comp: 0, saldo: n.v, dias: 0 } }
  function ndVer(id) {
    const n = NDD.nd(id); if (!n) return; const s = statusDe(n), ps = NDD.PAGS.filter(p => p.nd == id).sort((a, b) => a.data < b.data ? -1 : 1), cps = NDD.PCS.filter(q => q.nd == id && q.comp > 0);
    const campo = (t, v) => `<div><dt class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">${t}</dt><dd class="font-medium">${v}</dd></div>`;
    const pagL = ps.length ? `<div class="overflow-x-auto"><table class="w-full text-sm" data-t="nd-pagamentos"><thead><tr><th class="${TH} text-left">Data do pagamento</th><th class="${TH} text-right">Valor</th><th class="${TH} text-left">Observação</th><th class="${TH} text-left">Registrado por</th><th class="${TH}"></th></tr></thead><tbody>${ps.map(p => `<tr class="border-t border-slate-200 dark:border-slate-800"><td class="${TD}">${dmy(p.data)}</td><td class="${TD} text-right tabular-nums">${rs(p.v)}</td><td class="px-3 py-2">${esc(p.obs) || '—'}</td><td class="px-3 py-2 text-xs text-slate-500">${esc(p.cn)} ${dh(p.ce)}${p.orig == 'importacao' ? ' · importado' : ''}</td><td class="${TD} text-right"><button type="button" class="btn2 !py-1 !px-2 text-xs" data-perm="nd.lancar" onclick="ndAcao('pag-ed','${p.id}')">Editar</button> <button type="button" class="btn2 !py-1 !px-2 text-xs text-rose-600" data-perm="nd.excluir" onclick="ndAcao('pag-ex','${p.id}')">Excluir</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="text-sm text-slate-500">Nenhum pagamento registrado.</p>';
    const cpL = cps.length ? `<ul class="text-sm space-y-1">${cps.map(q => { const a = NDD.aporte(q.ap); return `<li>Guia ${esc(a ? a.guia : '')} · ${rs(q.comp)} ${q.ddep ? 'baixado em ' + dmy(q.ddep) : '<span class="text-slate-500">(aguardando o depósito da Consorciada)</span>'}</li>` }).join('')}</ul>` : '';
    let arq = '<p class="text-sm text-slate-500">Sem PDF anexado.</p>'; if (n.path) arq = `<div class="flex flex-wrap items-center gap-2 text-sm"><span>📎 ${esc(n.anome)} · ${NDD.tam(n.abytes)}${n.apor ? ' · por ' + esc(n.apor) : ''} ${n.aem ? dh(n.aem) : ''}</span><button type="button" class="btn2 !py-1 !px-2 text-xs" onclick="ndAcao('pdf-ver','${id}')">Visualizar</button><button type="button" class="btn2 !py-1 !px-2 text-xs" onclick="ndAcao('pdf-bx','${id}')">Baixar</button></div>`;
    if (n.ant.length) arq += `<details class="mt-2 text-sm"><summary class="cursor-pointer text-slate-600 dark:text-slate-300">🕘 PDFs anteriores (${n.ant.length})</summary><ul class="mt-1 space-y-1">${n.ant.map((h, i) => `<li>${esc(h.nome)} · ${NDD.tam(h.bytes)} · substituído ${h.sem ? dh(h.sem) : ''} <button type="button" class="underline" onclick="ndAcao('pdf-ver','${id}',${i})">visualizar</button> <button type="button" class="underline" onclick="ndAcao('pdf-bx','${id}',${i})">baixar</button></li>`).join('')}</ul></details>`;
    modal(`<div class="flex flex-wrap items-center gap-2 mb-3"><h2 class="text-lg font-bold">ND ${esc(n.num)} · ${esc(cod(n.cid))}</h2>${chipSt(s.st)}</div>
      <dl class="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm mb-4" data-nd-detalhe>${campo('Competência', mlong(n.comp))}${campo('Data de emissão', dmy(n.emi))}${campo('Natureza', esc(n.nat))}${campo('Valor da ND', rs(n.v))}${campo('Pago', rs(s.pago))}${campo('Compensado em aporte', rs(s.comp))}${campo('Saldo a pagar', `<b>${rs(s.saldo)}</b>`)}${campo('Data prevista de pagamento', dmy(n.prev))}${campo('Dias desde a emissão', s.saldo > 0 ? dias(s.dias) : '—')}</dl>
      ${n.desc ? `<p class="text-sm mb-4"><span class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Descrição</span><br>${esc(n.desc)}</p>` : ''}
      ${apvBloco(n, s)}
      <h3 class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1 ${n.apv === undefined ? '' : 'mt-4'}">Pagamentos</h3>${pagL}${cpL ? `<h3 class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1 mt-4">Compensação em aporte</h3>${cpL}` : ''}
      <h3 class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1 mt-4">PDF da ND</h3>${arq}
      <p class="mt-4 text-xs text-slate-500" data-lancado>Lançado por ${esc(n.cn) || '—'} em ${dh(n.ce)}${n.orig == 'importacao' ? ' (importação)' : ''}${n.an && n.ae != n.ce ? ` · alterado por ${esc(n.an)} em ${dh(n.ae)}` : ''}</p>
      <div class="${RODA}"><button type="button" class="btn2 text-rose-600" data-perm="nd.excluir" onclick="ndAcao('nd-ex','${id}')">Excluir ND</button><button type="button" class="btn2" data-perm="nd.lancar" onclick="ndAcao('nd-ed','${id}')">Editar</button>${s.saldo > 0 ? `<button type="button" class="btn2" data-perm="nd.lancar" onclick="ndAcao('pag-novo','${id}')">＋ Pagamento</button>` : ''}<button type="button" class="btn" onclick="closeMd()">Fechar</button></div>`, '48rem')
  }
  ACTMOD['nd-ed'] = id => formND(id); ACTMOD['pag-novo'] = id => formPag(null, id); ACTMOD['pag-ed'] = id => formPag(id, '');
  ACTMOD['pdf-ver'] = (id, i) => {
    let a; try { a = NDD.arq(id, i) } catch (e) { return NFV.abrirArquivo({ titulo: 'PDF da ND', erro: e, rotulo: 'Visualizar PDF da ND', t: TXT }) }
    NFV.abrirArquivo({ titulo: 'ND ' + a.n.num + ' · ' + a.nome, sub: [cod(a.n.cid), mlong(a.n.comp), brl(a.n.v), NDD.tam(a.bytes), a.vigente ? '' : 'PDF anterior (substituído)'].filter(Boolean).join(' · '), nome: a.nome, tipo: 'application/pdf', rotulo: 'Visualizar PDF da ND', t: TXT,
      bloqueio: can('nd.ver') ? '' : 'Você não tem permissão para ver os PDFs das NDs. Peça ao administrador.', obter: () => NDD.blob(a.path), baixar: () => NDD.baixar(a.path, a.nome) })
  };
  const TXT = { carregando: 'Carregando o PDF da ND…', falhaAbrir: 'Não foi possível abrir o PDF da ND', falhaBaixar: 'Não consegui baixar o PDF da ND', falhaCarregar: 'Não consegui carregar o PDF da ND' };
  ACTMOD['pdf-bx'] = async (id, i) => { try { const a = NDD.arq(id, i); await NDD.baixar(a.path, a.nome) } catch (e) { toast('Não consegui baixar o PDF: ' + e.message, 1) } };
  ACTMOD['nd-ex'] = id => {
    const n = NDD.nd(id); if (!n) return; const ps = NDD.PAGS.filter(p => p.nd == id), cps = NDD.PCS.filter(q => q.nd == id), tot = ps.reduce((t, p) => t + p.v, 0);
    if (cps.length) return dlg('Não dá para excluir a ND ' + esc(n.num), 'Ela está compensada em aporte' + (cps.length == 1 && NDD.aporte(cps[0].ap) ? ' (guia ' + esc(NDD.aporte(cps[0].ap).guia) + ')' : '') + '. Primeiro tire a compensação em <b>Aportes › Depósitos</b> e depois exclua a ND.', null);
    dlg('Excluir a ND ' + esc(n.num) + '?', 'A ND de ' + esc(cod(n.cid)) + ' (' + esc(brl(n.v)) + ') e o PDF dela serão apagados' + (ps.length ? ', <b>junto com ' + ps.length + ' pagamento' + (ps.length == 1 ? '' : 's') + ' (' + esc(brl(tot)) + ')</b> já lançado' + (ps.length == 1 ? '' : 's') + ' nela' : '') + '. Não dá para desfazer. A exclusão fica na Auditoria.',
      async () => { try { await NDD.excluirNDcompleta(id); toast('ND excluída' + (ps.length ? ' junto com ' + ps.length + ' pagamento' + (ps.length == 1 ? '' : 's') : '') + '.') } catch (e) { toast(e.message, 1); if (NDD.nd(id)) ndVer(id) } })
  };
  ACTMOD['pag-ex'] = (id, origem) => { const p = NDD.PAGS.find(x => x.id == id); if (!p) return; const n = NDD.nd(p.nd); dlg('Excluir o pagamento?', 'Pagamento de ' + esc(brl(p.v)) + ' em ' + dmy(p.data) + ' da ND ' + esc(n ? n.num : '') + (n ? ' (' + esc(cod(n.cid)) + ')' : '') + '. A ND volta a ter esse saldo a pagar. A exclusão fica na Auditoria.', async () => { try { await NDD.excluirPag(id); toast('Pagamento excluído.'); if (n && origem != 'lista') ndVer(n.id) } catch (e) { toast(e.message, 1) } }) };

  /* ---------- ND: aprovação da diretoria (pedido CK · supabase/nd-aprovacao.sql) ---------- */
  /* a fila de aprovação = NDs sem aprovação que ainda têm saldo a pagar (as já quitadas ou compensadas são históricas e não entram na fila; dá para aprovar uma delas pela janela dela) */
  const aguardandoAbertas = () => { const X = NDC.prep(NDD.estado()); return NDD.aguardando().filter(n => { const e = X.ndById.get(n.id); return e && X.saldo(e) > 0 }) };
  const podeDocs = () => typeof PERM != 'undefined' ? PERM.tem('docs.ver') : adm(),
    docsNd = () => (typeof DOCA != 'undefined' ? DOCA.L : []).filter(d => d.cat == 'controle_aportes' && !d.legado),
    usoDoc = id => NDD.NOTAS.filter(n => n.apvDoc == id).map(n => n.num),
    TXTDOC = { rotulo: 'Documento assinado', carregando: 'Carregando o documento…', falhaAbrir: 'Não foi possível abrir o documento', falhaBaixar: 'Não consegui baixar o documento', falhaCarregar: 'Não consegui carregar o documento' },
    H3 = 'text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1',
    abrirDoc = d => NFV.abrirArquivo({ titulo: d.nome, sub: ['Controle N.D. e Aportes', d.ref ? 'Ref.: ' + d.ref : '', 'Anexado' + (d.por ? ' por ' + d.por : '') + (d.em ? ' em ' + dh(d.em) : '')].filter(Boolean).join(' · '), nome: d.nome, tipo: d.tipo, obter: () => DOCA.blob(d), baixar: () => DOCA.baixar(d), rotulo: TXTDOC.rotulo, t: TXTDOC });
  /* bloco da janela da ND: aguardando (com o botão de aprovar para o administrador) ou aprovada (com o documento e o botão de desfazer) */
  function apvBloco(n, s) {
    if (n.apv === undefined) return adm() ? `<p class="mt-4 text-xs text-amber-700 dark:text-amber-400" data-apv="falta">Aprovação da diretoria: ainda não instalada no banco. Execute supabase/nd-aprovacao.sql no Supabase.</p>` : '';
    const T = `<h3 class="${H3} mt-4">Aprovação da diretoria</h3>`;
    if (!n.apv) return `${T}<div class="flex flex-wrap items-center gap-2 text-sm" data-apv="aguardando">${chip('Aguardando Aprovação', 'ind', 'rel')}<span class="text-slate-600 dark:text-slate-300">${s.pago + s.comp > 0 ? 'Sem aprovação registrada (a ND já tem pagamento ou compensação).' : 'Aguardando a assinatura da diretoria.'}</span>${adm() ? `<button type="button" class="btn2 !py-1 !px-2 text-xs" data-apv-btn="aprovar" onclick="ndAcao('apv-abrir','${n.id}')">✔ Aprovar esta ND…</button>` : ''}</div>`;
    return `${T}<div class="text-sm space-y-1" data-apv="aprovada"><p>✔ <b>Aprovada pela diretoria</b>${n.apvEm ? ' em ' + dh(n.apvEm) : ''}${n.apvPor ? ' · registrado por ' + esc(n.apvPor) : ''}</p><p class="text-slate-600 dark:text-slate-300">Documento assinado: <b data-apv-doc>${esc(n.apvNome) || '—'}</b></p>
      <div class="flex flex-wrap gap-2 pt-1">${podeDocs() ? `<button type="button" class="btn2 !py-1 !px-2 text-xs" data-apv-btn="abrir" onclick="ndAcao('apv-doc-ver','${n.id}')">👁 Abrir o documento</button>` : ''}${adm() ? `<button type="button" class="btn2 !py-1 !px-2 text-xs text-rose-600" data-apv-btn="desfazer" onclick="ndAcao('apv-desfazer','${n.id}')">Desfazer a aprovação</button>` : ''}</div></div>`
  }
  let APV = null;   /* { sel: ids marcados · modo: 'lista' | 'novo' · docNovo: id do documento acabado de anexar · comp: competência escolhida p/ o documento novo ('AAAA-MM') · compTocada: o usuário mexeu nela } */
  /* V71 · competência sugerida para o documento novo: a mais recente entre as NDs marcadas (sem marcadas: entre as que aguardam; sem NDs: o mês de hoje) */
  const apvCompPadrao = () => {
    const nds = NDD.aguardando(), mar = nds.filter(n => APV.sel.has(n.id)), ms = (mar.length ? mar : nds).map(n => String(n.comp).slice(0, 7)).filter(x => DOCA.compOk(x)).sort(), h = new Date();
    return ms.length ? ms[ms.length - 1] : h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0')
  };
  async function apvAbrir(id) {
    if (!adm()) return;
    if (!NDD.APROV) return dlg('Aprovação ainda não instalada', 'Execute supabase/nd-aprovacao.sql no Supabase e atualize a página.', null);
    if (!id && !aguardandoAbertas().length) return dlg('Nenhuma ND aguardando aprovação', 'Todas as NDs em aberto já estão aprovadas.', null);
    APV = { sel: new Set(id ? [id] : []), modo: '', docNovo: '', comp: '', compTocada: false };
    modal(`<h2 class="text-lg font-bold mb-2">Aprovar NDs</h2><p class="text-sm text-slate-500" data-apv-carregando>Carregando os documentos assinados…</p>`);
    try { if (typeof DOCA == 'undefined') throw new Error('O Doc Assinados não está disponível.'); await DOCA.carregar() }
    catch (e) { return modal(`<h2 class="text-lg font-bold mb-2">Aprovar NDs</h2><p class="text-sm text-rose-600 dark:text-rose-400" data-apv-erro>⚠ ${esc((e && e.message) || e)}</p><div class="${RODA}"><button type="button" class="btn" onclick="closeMd()">Fechar</button></div>`) }
    apvDesenha()
  }
  const apvLeSel = () => { if (APV) APV.sel = new Set([...document.querySelectorAll('#md [data-apv-nd]:checked')].map(x => x.value)) };
  function apvDesenha() {
    const fila = aguardandoAbertas(), aw = NDD.aguardando().filter(n => APV.sel.has(n.id) || fila.some(x => x.id == n.id)), ds = docsNd(), modo = APV.modo || (ds.length ? 'lista' : 'novo');   /* a ND aberta pela janela dela entra mesmo já quitada */
    const op = ds.map(d => { const u = usoDoc(d.id); return `<option value="${d.id}" ${d.id == APV.docNovo ? 'selected' : ''}>${esc(d.nome)}${d.ref ? ' · Ref.: ' + esc(d.ref) : ''}${DOCA.COMP && d.comp ? ' · Competência ' + esc(DOCA.fmtComp(d.comp)) : ''} · anexado em ${dmy(String(d.em).slice(0, 10))}${u.length ? ' · já aprova: ' + esc(u.join(', ')) : ''}</option>` }).join('');
    const cs = APV.comp && DOCA.compOk(APV.comp) ? APV.comp : apvCompPadrao(),
      compNovo = DOCA.COMP ? `<label class="${lbl}">Competência do documento<select id="ap-comp" class="${inp}" onchange="ndAcao('apv-comp')">${DOCA.mesesOpcoes(aw.map(n => String(n.comp).slice(0, 7)).concat([cs])).map(m => `<option value="${m}" ${m == cs ? 'selected' : ''}>${esc(DOCA.fmtComp(m))}</option>`).join('')}</select></label>` : '';
    const linhas = aw.map(n => `<label class="flex items-center gap-2 py-1 text-sm cursor-pointer"><input type="checkbox" onchange="ndAcao('apv-sel')" data-apv-nd value="${n.id}" ${APV.sel.has(n.id) ? 'checked' : ''}><span class="font-semibold">${esc(n.num)}</span><span class="text-slate-500 dark:text-slate-400">${esc(cod(n.cid))} · ${mlong(n.comp)}</span><span class="ml-auto tabular-nums">${rs(n.v)}</span></label>`).join('');
    modal(`<h2 class="text-lg font-bold mb-1">Aprovar NDs · aprovação da diretoria</h2>
      <p class="text-sm text-slate-600 dark:text-slate-300 mb-3">A aprovação só vale com o <b>documento assinado</b>. Escolha o documento e marque as NDs que ele aprova: o sistema guarda o vínculo, e o documento não poderá ser excluído enquanto houver ND aprovada com ele.</p>
      <h3 class="${H3}">1. Documento assinado</h3>
      <div class="flex flex-wrap gap-4 text-sm mb-2"><label class="inline-flex items-center gap-1.5"><input type="radio" name="ap-modo" value="lista" ${modo == 'lista' ? 'checked' : ''} ${ds.length ? '' : 'disabled'} onchange="ndAcao('apv-modo')"> Já está no Doc Assinados${ds.length ? '' : ' (nenhum ainda)'}</label><label class="inline-flex items-center gap-1.5"><input type="radio" name="ap-modo" value="novo" ${modo == 'novo' ? 'checked' : ''} onchange="ndAcao('apv-modo')"> Anexar um documento novo agora</label></div>
      <div id="ap-b-lista" class="${modo == 'lista' ? '' : 'hidden'}"><div class="flex flex-wrap items-center gap-2"><select id="ap-doc" class="${inp} flex-1 min-w-[16rem]" onchange="ndAcao('apv-modo')"><option value="">Escolha o documento…</option>${op}</select><button type="button" id="ap-ver" class="btn2 !py-1 !px-2 text-xs" onclick="ndAcao('apv-ver')" ${APV.docNovo ? '' : 'disabled'}>👁 Conferir o documento</button></div><p class="text-xs text-slate-500 mt-1">Confira o documento antes de aprovar: só aparecem os da categoria Controle N.D. e Aportes.</p></div>
      <div id="ap-b-novo" class="${modo == 'novo' ? '' : 'hidden'}"><div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="${lbl}">Arquivo assinado (PDF, PNG, JPG ou WEBP · até 10 MB)<input id="ap-arq" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp" class="${inp}"></label><label class="${lbl}">Referência (opcional)<input id="ap-ref" class="${inp}" maxlength="${DOCA.REFMAX}" placeholder="Em branco: número das NDs marcadas" autocomplete="off"></label>${compNovo}</div><p class="text-xs text-slate-500 mt-1">O arquivo também fica no relatório Doc Assinados, na categoria Controle N.D. e Aportes.</p></div>
      <h3 class="${H3} mt-4">2. NDs que este documento aprova</h3>
      <div class="flex items-center gap-3 text-xs mb-1"><button type="button" class="underline" onclick="ndAcao('apv-todas')">Marcar todas</button><button type="button" class="underline" onclick="ndAcao('apv-limpar')">Limpar</button><span class="text-slate-500 dark:text-slate-400">${aw.length} aguardando aprovação</span></div>
      <div class="max-h-64 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-1" data-apv-lista>${linhas}</div>
      <p id="ap-er" role="alert" class="hidden mt-3 text-sm text-rose-600 dark:text-rose-400"></p>
      <div class="${RODA}"><button type="button" class="btn2" onclick="closeMd()">Cancelar</button><button type="button" id="ap-ok" class="btn" onclick="ndAcao('apv-ok')">✔ Aprovar as NDs marcadas</button></div>`, '44rem')
  }
  ACTMOD['apv-abrir'] = id => apvAbrir(id || '');
  ACTMOD['apv-modo'] = () => { const m = (document.querySelector('input[name="ap-modo"]:checked') || {}).value || 'lista'; el('ap-b-lista').classList.toggle('hidden', m != 'lista'); el('ap-b-novo').classList.toggle('hidden', m != 'novo'); const v = el('ap-ver'); if (v) v.disabled = !g('ap-doc') };
  /* V71 · a competência sugerida acompanha as NDs marcadas, até o usuário escolher a dele */
  ACTMOD['apv-sel'] = () => { apvLeSel(); const s = el('ap-comp'); if (!s || !APV || APV.compTocada) return; const c = apvCompPadrao(); if (Array.from(s.options || []).some(o => o.value == c)) { s.value = c; APV.comp = c } };
  ACTMOD['apv-comp'] = () => { if (APV) { APV.compTocada = true; APV.comp = g('ap-comp') } };
  ACTMOD['apv-todas'] = () => { document.querySelectorAll('#md [data-apv-nd]').forEach(x => { x.checked = true }); ACTMOD['apv-sel']() };
  ACTMOD['apv-limpar'] = () => { document.querySelectorAll('#md [data-apv-nd]').forEach(x => { x.checked = false }); ACTMOD['apv-sel']() };
  ACTMOD['apv-ver'] = () => { const d = docsNd().find(x => x.id == g('ap-doc')); if (d) abrirDoc(d) };
  ACTMOD['apv-doc-ver'] = async id => {
    const n = NDD.nd(id); if (!n || !n.apvDoc) return;
    try { if (typeof DOCA == 'undefined') throw new Error('O Doc Assinados não está disponível.'); if (!DOCA.ok) await DOCA.carregar(); const d = DOCA.L.find(x => x.id == n.apvDoc && !x.legado); if (!d) throw new Error('Não encontrei o documento no Doc Assinados (ou você não tem permissão para vê-lo).'); abrirDoc(d) }
    catch (e) { toast((e && e.message) || String(e), 1) }
  };
  ACTMOD['apv-ok'] = async () => {
    apvLeSel(); const ids = [...APV.sel], modo = (document.querySelector('input[name="ap-modo"]:checked') || {}).value || 'lista', b = el('ap-ok'); b.disabled = true; el('ap-er').classList.add('hidden');
    let novo = null;
    try {
      if (!ids.length) throw new Error('Marque pelo menos uma ND que este documento aprova.');
      let doc = '';
      if (modo == 'lista') { doc = g('ap-doc'); if (!doc) throw new Error('Escolha o documento assinado na lista (ou anexe um novo).') }
      else {
        const f = el('ap-arq') && el('ap-arq').files[0]; if (!f) throw new Error('Escolha o arquivo do documento assinado.');
        const num = ids.map(i => (NDD.nd(i) || {}).num).filter(Boolean), auto = ('ND ' + num.join(', ')).slice(0, DOCA.REFMAX);
        const cmp = DOCA.COMP ? g('ap-comp') : undefined; if (cmp !== undefined && !DOCA.compOk(cmp)) throw new Error('Escolha a competência do documento (mês e ano).');
        novo = await DOCA.anexar(f, 'controle_aportes', g('ap-ref').trim() || auto, cmp); doc = novo.id
      }
      const q = await NDD.aprovar(ids, doc); closeMd(); toast(q == 1 ? 'ND aprovada.' : q + ' NDs aprovadas.'); if (q == 1 && NDD.nd(ids[0])) ndVer(ids[0])
    } catch (e) {
      if (novo) { APV.docNovo = novo.id; APV.modo = 'lista'; apvLeSel(); apvDesenha(); erroEm('ap-er', new Error('O documento foi anexado ao Doc Assinados, mas a aprovação não foi gravada: ' + ((e && e.message) || e) + ' Ele já está escolhido na lista: ajuste o que for preciso e aprove de novo.')); return }
      erroEm('ap-er', e); b.disabled = false
    }
  };
  ACTMOD['apv-desfazer'] = id => {
    const n = NDD.nd(id); if (!n) return;
    dlg('Desfazer a aprovação da ND ' + esc(n.num) + '?', 'A ND volta a “Aguardando Aprovação”. O documento assinado continua no Doc Assinados (e poderá ser excluído se nenhuma outra ND depender dele). Fica na Auditoria.',
      async () => { try { await NDD.desaprovar(id); toast('Aprovação desfeita: a ND voltou a aguardar aprovação.'); if (NDD.nd(id)) ndVer(id) } catch (e) { toast(e.message, 1); if (NDD.nd(id)) ndVer(id) } })
  };

  /* ---------- ND: lançar / editar ---------- */
  function formND(id) {
    const n = id ? NDD.nd(id) : null, ed = !!n, v = n || { cid: (FC || (NDD.CONS.find(c => c.ativa) || {}).id) || '', num: '', emi: NDD.hoje(), comp: mesAtual(), nat: '', desc: '', v: 0, prev: '' };
    let arq = ''; if (ed && n.path) arq = `<p class="text-sm" id="nd-arq-atual">📎 ${esc(n.anome)} · ${NDD.tam(n.abytes)} <label class="ml-2 inline-flex items-center gap-1 text-xs"><input type="checkbox" id="nd-arq-rem"> remover o PDF (fica no histórico)</label></p>`;
    modal(`<h2 class="text-lg font-bold mb-3">${ed ? 'Editar a ND ' + esc(n.num) : 'Lançar ND'}</h2>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label class="${lbl}">Consorciada<select id="nf-cid" class="${inp}">${opCon(v.cid)}</select></label>
        <label class="${lbl}">Nº da ND<input id="nf-num" class="${inp}" maxlength="40" value="${esc(v.num)}" autocomplete="off"></label>
        <label class="${lbl}">Data de emissão<input id="nf-emi" type="date" class="${inp}" value="${v.emi}"></label>
        <label class="${lbl}">Competência (mês da despesa)<select id="nf-comp" class="${inp}">${opComp(v.comp)}</select></label>
        <label class="${lbl}">Natureza<select id="nf-nat" class="${inp}"><option value="">Escolha…</option>${NATS(v.nat)}</select></label>
        <label class="${lbl}">Valor da ND (R$)<input id="nf-v" class="${inp} text-right tabular-nums" inputmode="decimal" value="${ed ? fnum(v.v) : ''}" placeholder="0,00" autocomplete="off"></label>
        <label class="${lbl}">Data prevista de pagamento<input id="nf-prev" type="date" class="${inp}" value="${v.prev || ''}"></label>
        <label class="${lbl}">PDF da ND (até 10 MB)<input id="nf-arq" type="file" accept="application/pdf,.pdf" class="${inp}"></label>
        <label class="${lbl} sm:col-span-2">Descrição<textarea id="nf-desc" rows="2" maxlength="300" class="${inp}">${esc(v.desc)}</textarea></label></div>
      ${ed && n.apv === true ? `<p class="text-xs mt-2 rounded-lg bg-amber-500/10 text-amber-800 dark:text-amber-300 px-3 py-2" data-apv-aviso>Esta ND está <b>aprovada pela diretoria</b>. Se você mudar o <b>valor</b>, a aprovação é desfeita (a assinatura vale para o valor atual) e será preciso aprovar de novo com o documento.</p>` : ''}
      ${arq}${ed ? `<p class="text-xs text-slate-500 mt-2">Lançado por ${esc(n.cn) || '—'} em ${dh(n.ce)}</p>` : '<p class="text-xs text-slate-500 mt-2">O “Lançado por” (seu nome, data e hora) é gravado automaticamente pelo sistema.</p>'}
      <p id="nf-er" role="alert" class="hidden mt-3 text-sm text-rose-600 dark:text-rose-400"></p>
      <div class="${RODA}"><button type="button" class="btn2" onclick="closeMd()">Cancelar</button><button type="button" id="nf-ok" class="btn" onclick="ndAcao('nd-salvar','${id || ''}')">Salvar</button></div>`, '44rem')
  }
  ACTMOD['nd-salvar'] = async id => {
    const f = el('nf-arq') && el('nf-arq').files[0], x = { cid: g('nf-cid'), num: g('nf-num'), emi: g('nf-emi'), comp: g('nf-comp'), nat: g('nf-nat'), desc: g('nf-desc'), v: NDD.num(g('nf-v')), prev: g('nf-prev'), file: f || null, remover: ck('nd-arq-rem') && !f };
    const b = el('nf-ok'), tinha = id && (NDD.nd(id) || {}).apv === true; b.disabled = true; try { const r = await NDD.salvarND(id || null, x); closeMd(); const nn = NDD.nd(r.id), fora = !id && nn && TAB == 'mes' && NDC.mesIni(nn.comp) != NDC.mesIni(MS), desfez = tinha && nn && nn.apv === false;   /* só ao LANÇAR: a ND nova pode estar em outro mês que não o da tela */ toast((id ? 'ND atualizada.' : 'ND lançada.') + (fora ? ' Competência ' + mlong(nn.comp) + ': ela aparece no relatório Mês quando esse mês é escolhido.' : '') + (desfez ? ' O valor mudou: a aprovação da diretoria foi desfeita (a ND volta a “Aguardando Aprovação”).' : '')); ndVer(r.id) } catch (e) { erroEm('nf-er', e); b.disabled = false }
  };
  /* ---------- pagamento: registrar / editar ---------- */
  function formPag(id, ndId) {
    const p = id ? NDD.PAGS.find(x => x.id == id) : null, ed = !!p, nd0 = ed ? p.nd : ndId, abertas = NDD.NOTAS.map(n => ({ n, s: statusDe(n) })).filter(x => x.s.saldo > 0 || x.n.id == nd0).sort((a, b) => ord(a.n.cid) - ord(b.n.cid) || a.n.comp.localeCompare(b.n.comp) || a.n.num.localeCompare(b.n.num, 'pt-BR', { numeric: true }));
    if (!abertas.length) return modal(`<h2 class="text-lg font-bold mb-2">Registrar pagamento</h2><p class="text-sm text-slate-600 dark:text-slate-300">Não há ND com saldo a pagar. Lance uma ND primeiro.</p><div class="${RODA}"><button type="button" class="btn" onclick="closeMd()">Fechar</button></div>`);
    const op = abertas.map(x => `<option value="${x.n.id}" data-saldo="${Math.max(x.n.v - NDD.baixado(x.n.id, ed && x.n.id == p.nd ? p.id : null), 0)}" ${x.n.id == nd0 ? 'selected' : ''}>${esc(cod(x.n.cid))} · ${esc(x.n.num)} · ${mcurto(x.n.comp)} · saldo ${esc(brl(x.s.saldo))}</option>`).join(''), sel = abertas.find(x => x.n.id == nd0) || abertas[0], sd0 = Math.max(sel.n.v - NDD.baixado(sel.n.id, ed && sel.n.id == p.nd ? p.id : null), 0);
    modal(`<h2 class="text-lg font-bold mb-3">${ed ? 'Editar o pagamento' : 'Registrar pagamento'}</h2>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><label class="${lbl} sm:col-span-2">ND<select id="pf-nd" class="${inp}" ${ed ? 'disabled' : ''} onchange="ndAcao('pag-nd')">${op}</select></label>
        <label class="${lbl}">Data do pagamento (dia em que o dinheiro saiu do caixa)<input id="pf-data" type="date" class="${inp}" value="${ed ? p.data : NDD.hoje()}" max="${NDD.hoje()}"></label>
        <label class="${lbl}">Valor pago (R$)<input id="pf-v" class="${inp} text-right tabular-nums" inputmode="decimal" value="${fnum(ed ? p.v : sd0)}" autocomplete="off"></label>
        <label class="${lbl} sm:col-span-2">Observação<input id="pf-obs" class="${inp}" maxlength="300" value="${esc(ed ? p.obs : '')}"></label></div>
      <p class="text-xs text-slate-500 mt-2" id="pf-dica">Pagamento parcial: informe o valor menor que o saldo; a ND passa a “Paga parcialmente”.</p>
      <p id="pf-er" role="alert" class="hidden mt-3 text-sm text-rose-600 dark:text-rose-400"></p>
      <div class="${RODA}"><button type="button" class="btn2" onclick="closeMd()">Cancelar</button><button type="button" id="pf-ok" class="btn" onclick="ndAcao('pag-salvar','${id || ''}')">Salvar</button></div>`)
  }
  ACTMOD['pag-nd'] = () => { const o = el('pf-nd').selectedOptions[0]; if (o) el('pf-v').value = fnum(+o.dataset.saldo) };
  ACTMOD['pag-salvar'] = async id => {
    const x = { nd: g('pf-nd'), data: g('pf-data'), v: NDD.num(g('pf-v')), obs: g('pf-obs') }, b = el('pf-ok'); b.disabled = true;
    try { if (id) await NDD.alterarPag(id, x); else await NDD.registrarPag(x); closeMd(); toast(id ? 'Pagamento atualizado.' : 'Pagamento registrado.') } catch (e) { erroEm('pf-er', e); b.disabled = false }
  };

  /* ============================================================ APORTES (só o administrador) ============================================================ */
  const stAporte = a => { const X = NDC.prep(NDD.estado()); return NDD.parcelas(a.id).map(q => ({ q, st: X.stParcela({ ...q, prev: a.prev }) })) };
  function apLista() {
    if (!adm()) return; const L = NDD.APS.slice().sort((a, b) => a.ch < b.ch ? 1 : a.ch > b.ch ? -1 : 0);
    const corpo = L.length ? tabela(['Guia', 'Chamado', 'Depósito previsto', 'Valor total', 'Situação por Consorciada', ''], L.map(a => [esc(a.guia), dmy(a.ch), dmy(a.prev), rs(a.tot),
      `<span class="inline-flex flex-wrap gap-1">${stAporte(a).sort((x, y) => ord(x.q.cid) - ord(y.q.cid)).map(x => chip(esc(cod(x.q.cid)) + ': ' + x.st, STATUS_TOM[x.st])).join('')}</span>`,
      `<button type="button" class="btn2 !py-1 !px-2 text-xs" onclick="ndAcao('ap-dep','${a.id}')">Depósitos</button> <button type="button" class="btn2 !py-1 !px-2 text-xs" onclick="ndAcao('ap-ed','${a.id}')">Editar</button> <button type="button" class="btn2 !py-1 !px-2 text-xs text-rose-600" onclick="ndAcao('ap-ex','${a.id}')">Excluir</button>`]), ['l', 'l', 'l', 'r', 'l', 'r'], 'ap-lista') : vazio('Nenhum chamado de aporte ainda.', 'ap-lista');
    modal(`<div class="flex items-center justify-between gap-2 mb-3"><h2 class="text-lg font-bold">Aportes ao CSD</h2><button type="button" class="btn-dest" onclick="ndAcao('sim')">＋ Novo chamado (simulador)</button></div>${corpo}<div class="${RODA}"><button type="button" class="btn" onclick="closeMd()">Fechar</button></div>`, '60rem')
  }
  ACTMOD['ap-dep'] = id => apDep(NDD.parcelas(id)[0]); ACTMOD.sim = () => simAbrir();
  ACTMOD['ap-ed'] = id => {
    const a = NDD.aporte(id); if (!a) return; const dep = NDD.parcelas(id).some(q => q.dep > 0 || q.ddep);
    modal(`<h2 class="text-lg font-bold mb-3">Editar o chamado · guia ${esc(a.guia)}</h2><div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label class="${lbl}">Guia de aporte (Anexo VII)<input id="af-guia" class="${inp}" maxlength="40" value="${esc(a.guia)}"></label>
      <label class="${lbl}">Valor total (R$)<input id="af-tot" class="${inp} text-right tabular-nums" inputmode="decimal" value="${fnum(a.tot)}" ${dep ? 'disabled title="Já há depósito: o valor total não pode mudar"' : ''}></label>
      <label class="${lbl}">Data do chamado<input id="af-ch" type="date" class="${inp}" value="${a.ch}"></label><label class="${lbl}">Data prevista do depósito<input id="af-prev" type="date" class="${inp}" value="${a.prev}"></label>
      <label class="${lbl} sm:col-span-2">Observação<input id="af-obs" class="${inp}" maxlength="300" value="${esc(a.obs)}"></label></div>
      ${dep ? '<p class="text-xs text-slate-500 mt-2">Já há depósito neste aporte: o valor total não pode mudar. Datas, guia e observação sim.</p>' : '<p class="text-xs text-slate-500 mt-2">Mudar o valor total refaz as partes pela participação da época do chamado.</p>'}
      <p id="af-er" role="alert" class="hidden mt-3 text-sm text-rose-600 dark:text-rose-400"></p><div class="${RODA}"><button type="button" class="btn2" onclick="ndAcao('aportes')">Voltar</button><button type="button" id="af-ok" class="btn" onclick="ndAcao('ap-salvar','${id}')">Salvar</button></div>`)
  };
  ACTMOD.aportes = () => apLista();
  ACTMOD['ap-salvar'] = async id => { const a = NDD.aporte(id), b = el('af-ok'); b.disabled = true; try { await NDD.alterarAporte(id, { guia: g('af-guia'), ch: g('af-ch'), prev: g('af-prev'), tot: el('af-tot').disabled ? a.tot / 100 : NDD.num(g('af-tot')), obs: g('af-obs') }); toast('Chamado atualizado.'); apLista() } catch (e) { erroEm('af-er', e); b.disabled = false } };
  ACTMOD['ap-ex'] = id => { const a = NDD.aporte(id); if (!a) return; dlg('Excluir o chamado de aporte?', 'Guia ' + esc(a.guia) + ' · ' + esc(brl(a.tot)) + '. As partes das Consorciadas também saem. Só é possível enquanto não há depósito. A exclusão fica na Auditoria.', async () => { try { await NDD.excluirAporte(id); toast('Chamado excluído.'); apLista() } catch (e) { toast(e.message, 1); apLista() } }) };
  /* depósitos e compensações de um aporte: uma linha por Consorciada, cada uma com o seu "Salvar" */
  function apDep(q0) {
    if (!adm() || !q0) return; const a = NDD.aporte(q0.ap), X = NDC.prep(NDD.estado()), pcs = NDD.parcelas(a.id).sort((x, y) => ord(x.cid) - ord(y.cid));
    const lin = pcs.map(q => {
      const abertas = NDD.NOTAS.filter(n => n.cid == q.cid && (statusDe(n).saldo > 0 || n.id == q.nd)), st = X.stParcela({ ...q, prev: a.prev });
      return `<tr class="border-t border-slate-200 dark:border-slate-800" data-q="${q.id}"><td class="${TD}"><b>${esc(cod(q.cid))}</b><div class="text-xs text-slate-500">${pctP(q.part)}</div></td><td class="${TD} text-right tabular-nums">${rs(q.previsto)}</td>
        <td class="px-2 py-2"><select class="${inp} min-w-[11rem]" id="q-nd-${q.id}" onchange="ndAcao('q-nd','${q.id}')"><option value="">— sem compensação —</option>${abertas.map(n => `<option value="${n.id}" data-saldo="${Math.max(n.v - NDD.baixado(n.id, q.id), 0)}" ${n.id == q.nd ? 'selected' : ''}>${esc(n.num)} · saldo ${esc(brl(statusDe(n).saldo))}</option>`).join('')}</select></td>
        <td class="px-2 py-2"><input id="q-comp-${q.id}" class="${inp} min-w-[8rem] text-right tabular-nums" inputmode="decimal" value="${q.comp ? fnum(q.comp) : ''}" placeholder="0,00" ${q.nd ? '' : 'disabled'}></td>
        <td class="px-2 py-2"><input id="q-dep-${q.id}" class="${inp} min-w-[8rem] text-right tabular-nums" inputmode="decimal" value="${q.dep ? fnum(q.dep) : ''}" placeholder="${fnum(Math.max(q.previsto - q.comp, 0))}"></td>
        <td class="px-2 py-2"><input id="q-data-${q.id}" type="date" class="${inp} min-w-[9rem]" value="${q.ddep || ''}" max="${NDD.hoje()}"></td><td class="${TD}">${chipSt(st)}</td>
        <td class="${TD} text-right"><button type="button" class="btn !py-1 !px-2 text-xs" onclick="ndAcao('q-salvar','${q.id}')">Salvar</button></td></tr>`
    }).join('');
    modal(`<h2 class="text-lg font-bold mb-1">Depósitos e compensações · guia ${esc(a.guia)}</h2><p class="text-xs text-slate-500 mb-3">Chamado em ${dmy(a.ch)} · depósito previsto ${dmy(a.prev)} · total ${rs(a.tot)}. O valor a depositar é o previsto menos o compensado; a ND só é baixada na data do depósito.</p>
      <div class="overflow-x-auto"><table class="w-full text-sm" data-t="ap-parcelas"><thead><tr><th class="${TH} text-left">Consorciada</th><th class="${TH} text-right">Previsto</th><th class="${TH} text-left">ND compensada</th><th class="${TH} text-right">Compensado</th><th class="${TH} text-right">Depositado</th><th class="${TH} text-left">Data do depósito</th><th class="${TH} text-left">Status</th><th class="${TH}"></th></tr></thead><tbody>${lin}</tbody></table></div>
      <p id="q-er" role="alert" class="hidden mt-3 text-sm text-rose-600 dark:text-rose-400"></p><div class="${RODA}"><button type="button" class="btn2" onclick="ndAcao('aportes')">Aportes</button><button type="button" class="btn" onclick="closeMd()">Fechar</button></div>`, '70rem')
  }
  ACTMOD['q-nd'] = id => { const s = el('q-nd-' + id), o = s.selectedOptions[0], q = NDD.PCS.find(x => x.id == id), c = el('q-comp-' + id); c.disabled = !s.value; if (!s.value) { c.value = ''; return } c.value = fnum(Math.min(+o.dataset.saldo, q.previsto)) };
  ACTMOD['q-salvar'] = async id => {
    const q = NDD.PCS.find(x => x.id == id), nd = g('q-nd-' + id), comp = nd ? NDD.num(g('q-comp-' + id)) : 0, depT = g('q-dep-' + id).trim(), ddep = g('q-data-' + id);
    const dep = depT ? NDD.num(depT) : (ddep ? Math.max(q.previsto - Math.round(comp * 100), 0) / 100 : 0);
    try { await NDD.salvarParcela(id, { nd, comp, dep, ddep }); toast('Parcela salva.'); apDep(NDD.PCS.find(x => x.id == id)) } catch (e) { erroEm('q-er', e) }
  };

  /* ---------- SIMULADOR de aporte ("Gerar chamado de aporte" grava pelo banco, que divide de novo e confere) ---------- */
  let SIM = { tot: '', esc: {} };
  function simAbrir() { if (!adm()) return; SIM = { tot: '', esc: {} }; simDesenha() }
  function simCalc() { const t = NDD.num(SIM.tot), E = NDD.estado(), r = NDC.simular(E, isNaN(t) || t <= 0 ? 0 : NDD.c(t), SIM.esc); return { t, r } }
  function simDesenha() {
    const { t, r } = simCalc(), ok = !isNaN(t) && t > 0, L = r.linhas;
    const tb = L.map(l => `<tr class="border-t border-slate-200 dark:border-slate-800" data-sim="${l.cid}"><td class="${TD}"><b>${esc(l.cod)}</b></td><td class="${TD} text-right tabular-nums">${pctP(l.part)}</td><td class="${TD} text-right tabular-nums">${rs(l.parte)}</td><td class="${TD} text-right tabular-nums">${rs(l.saldoTotal)}</td>
      <td class="px-2 py-2"><select class="${inp} min-w-[10.5rem]" onchange="ndAcao('sim-nd','${l.cid}',this.value)"><option value="">— não compensar —</option>${l.abertas.map(n => `<option value="${n.id}" ${n.id == l.nd ? 'selected' : ''}>${esc(n.num)} · saldo ${esc(brl(NDC.prep(NDD.estado()).saldo(n)))}</option>`).join('')}</select></td>
      <td class="px-2 py-2"><input class="${inp} min-w-[8rem] text-right tabular-nums" inputmode="decimal" value="${l.nd ? fnum(l.comp) : ''}" ${l.nd ? '' : 'disabled'} onchange="ndAcao('sim-v','${l.cid}',this.value)"></td>
      <td class="${TD} text-right tabular-nums"><b class="${l.efetivo < 0 ? 'text-rose-500' : ''}">${rs(l.efetivo)}</b>${l.erro ? `<div class="text-xs text-rose-500 whitespace-normal max-w-[14rem] ml-auto">${esc(l.erro)}</div>` : ''}</td></tr>`).join('');
    const neg = L.find(l => l.efetivo < 0), hoje = NDD.hoje();
    modal(`<div class="flex items-center justify-between mb-3"><h2 class="font-extrabold tracking-wide text-[15px]">SIMULADOR DE APORTE</h2></div>
      <label class="${lbl} max-w-xs mb-3">Valor total do aporte (R$)<input id="sm-tot" class="${inp} text-right tabular-nums" inputmode="decimal" value="${esc(SIM.tot)}" placeholder="0,00" autocomplete="off" onchange="ndAcao('sim-tot',this.value)"></label>
      ${ok ? `<div class="overflow-x-auto">${'<table class="w-full text-sm" data-t="sim"><thead><tr>' + ['Consorciada', 'Participação', 'Aporte pela participação', 'NDs a pagar dela', 'ND que compensa', 'Valor compensado', 'Depósito efetivo'].map((c, i) => `<th class="${TH} ${i > 3 && i < 5 ? 'text-left' : i ? 'text-right' : 'text-left'}">${c}</th>`).join('') + '</tr></thead><tbody>' + tb + '</tbody></table>'}</div>
      <div class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">${kpi('Dinheiro novo no caixa', rs(r.novo), 'banco', 'verde', '', 0, 'sim-novo')}${kpi('Compensado com NDs', rs(r.compensado), 'volta', 'azul', '', 0, 'sim-comp')}</div>
      ${neg ? `<div class="mt-3 text-sm rounded-lg px-3 py-2 bg-rose-500/10 text-rose-600 dark:text-rose-300" data-aviso>⚠ O depósito efetivo de ${esc(neg.cod)} ficou negativo: a compensação passa da parte dela no aporte. Reduza o valor compensado.</div>` : ''}
      <h3 class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mt-4 mb-1">Para gerar o chamado</h3><div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label class="${lbl}">Guia de aporte (Anexo VII)<input id="sm-guia" class="${inp}" maxlength="40" autocomplete="off"></label><label class="${lbl}">Data do chamado<input id="sm-ch" type="date" class="${inp}" value="${hoje}"></label><label class="${lbl}">Depósito previsto para<input id="sm-prev" type="date" class="${inp}" value="${NDC.diasUteis(hoje, 5)}"></label>
        <label class="${lbl} sm:col-span-3">Observação<input id="sm-obs" class="${inp}" maxlength="300"></label></div>` : '<p class="text-sm text-slate-500 dark:text-slate-400">Informe o valor total do aporte para ver como ele se divide entre as Consorciadas (as três com a mesma participação aportam o mesmo valor).</p>'}
      <p id="sm-er" role="alert" class="hidden mt-3 text-sm text-rose-600 dark:text-rose-400"></p>
      <div class="${RODA}"><button type="button" class="btn2" onclick="closeMd()">Só calcular (fechar)</button>${ok ? `<button type="button" class="btn" id="sm-gerar" ${r.ok ? '' : 'disabled'} onclick="ndAcao('sim-gerar')">Gerar chamado de aporte</button>` : ''}</div>`, '62rem')
  }
  ACTMOD['sim-tot'] = v => { SIM.tot = v; const t = NDD.num(v); if (!isNaN(t)) SIM.tot = t.toLocaleString('pt-BR', { minimumFractionDigits: 2 }); SIM.esc = {}; simDesenha() };
  ACTMOD['sim-nd'] = (cid, nd) => { if (!nd) delete SIM.esc[cid]; else SIM.esc[cid] = { nd }; simDesenha() };
  ACTMOD['sim-v'] = (cid, v) => { const e = SIM.esc[cid]; if (!e) return; const n = NDD.num(v); e.v = isNaN(n) ? -1 : NDD.c(n); simDesenha() };
  ACTMOD['sim-gerar'] = async () => {
    const { t, r } = simCalc(); if (!r.ok) return; const comp = {}; r.linhas.forEach(l => { if (l.nd && l.comp > 0) comp[l.cid] = { nd: l.nd, v: l.comp / 100 } });
    const b = el('sm-gerar'); b.disabled = true;
    try { await NDD.criarAporte({ guia: g('sm-guia'), ch: g('sm-ch'), prev: g('sm-prev'), tot: t, obs: g('sm-obs'), comp }); closeMd(); toast('Chamado de aporte gerado.'); apLista() } catch (e) { erroEm('sm-er', e); b.disabled = false }
  };

  /* ============================================================ PARÂMETROS (só o administrador) ============================================================ */
  let PL = [];
  function parAbrir() {
    if (!adm()) return; PL = NDD.CONS.map(c => ({ id: c.id, cod: c.cod, nome: c.nome, part: c.part, ordem: c.ordem, ativa: c.ativa })); if (!PL.length) PL = [{ id: '', cod: '', nome: '', part: 33.33, ordem: 1, ativa: true }, { id: '', cod: '', nome: '', part: 33.33, ordem: 2, ativa: true }, { id: '', cod: '', nome: '', part: 33.33, ordem: 3, ativa: true }]; parDesenha()
  }
  function parLer() { PL = PL.map((x, i) => ({ ...x, cod: g('pc-cod-' + i), nome: g('pc-nome-' + i), part: (v => isNaN(v) ? 0 : v)(NDD.num(g('pc-part-' + i))), ativa: ck('pc-at-' + i), ordem: i + 1, rn: el('pc-rn-' + i) ? g('pc-rn-' + i) : x.rn, rc: el('pc-rc-' + i) ? g('pc-rc-' + i) : x.rc })) }   /* o que foi digitado (inclusive o representante) sobrevive ao redesenho */
  function parDesenha() {
    const P = NDD.PAR || { ini: '', dias: 2 }, s = PL.filter(x => x.ativa).reduce((t, x) => t + Math.round(x.part * 100), 0), er = NDD.validaCons(PL.map(x => ({ ...x }))) , soma = (s / 100).toFixed(2).replace('.', ',');
    const lin = PL.map((x, i) => { const rp = x.id ? NDD.rep(x.id) : null; return `<tr class="border-t border-slate-200 dark:border-slate-800"><td class="px-2 py-2"><input id="pc-cod-${i}" class="${inp} min-w-[7rem]" maxlength="30" value="${esc(x.cod)}" placeholder="Nome curto"></td><td class="px-2 py-2"><input id="pc-nome-${i}" class="${inp} min-w-[11rem]" maxlength="120" value="${esc(x.nome)}" placeholder="Razão social (opcional)"></td>
      <td class="px-2 py-2"><input id="pc-part-${i}" class="${inp} text-right tabular-nums w-24" inputmode="decimal" value="${(x.part).toFixed(2).replace('.', ',')}" onchange="ndAcao('par-redesenha')"></td><td class="px-2 py-2 text-center"><input id="pc-at-${i}" type="checkbox" ${x.ativa ? 'checked' : ''} onchange="ndAcao('par-redesenha')" aria-label="Ativa"></td>
      <td class="px-2 py-2"><input id="pc-rn-${i}" class="${inp} min-w-[13rem]" maxlength="120" value="${esc(x.rn != null ? x.rn : rp ? rp.nome : '')}" placeholder="${x.id ? 'Representante legal (só no PDF)' : 'salve a Consorciada antes'}" ${x.id ? '' : 'disabled'}></td><td class="px-2 py-2"><input id="pc-rc-${i}" class="${inp} min-w-[11rem]" maxlength="80" value="${esc(x.rc != null ? x.rc : rp ? rp.cargo : '')}" placeholder="Cargo" ${x.id ? '' : 'disabled'}></td></tr>` }).join('');
    modal(`<h2 class="text-lg font-bold mb-1">Parâmetros · Controle N.D. e Aportes</h2><p class="text-xs text-slate-500 mb-3">As participações valem para os aportes NOVOS: cada chamado guarda a participação da época. Com 33,33% × 3 as três partes saem iguais (a soma 99,99% é aceita pelo arredondamento).</p>
      <div class="overflow-x-auto"><table class="w-full text-sm" data-t="par-cons"><thead><tr><th class="${TH} text-left">Nome curto</th><th class="${TH} text-left">Razão social</th><th class="${TH} text-right">Participação %</th><th class="${TH}">Ativa</th><th class="${TH} text-left">Representante (PDF)</th><th class="${TH} text-left">Cargo</th></tr></thead><tbody>${lin}</tbody></table></div>
      <div class="flex flex-wrap items-center justify-between gap-2 mt-2"><button type="button" class="btn2 !py-1 text-xs" onclick="ndAcao('par-add')">＋ Consorciada</button><span class="text-sm ${er && /soma/.test(er) ? 'text-rose-500' : 'text-slate-600 dark:text-slate-300'}" data-soma>Soma das participações ativas: <b>${soma}%</b></span></div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4"><label class="${lbl}">Início do contrato (começo do filtro do Acumulado)<input id="pp-ini" type="date" class="${inp}" value="${P.ini || ''}"></label>
        <label class="${lbl}">Aporte em atraso após quantos dias úteis da data prevista (NPO 17.1.1)<input id="pp-dias" type="number" min="0" max="10" class="${inp}" value="${P.dias}"></label></div>
      <p id="pp-er" role="alert" class="hidden mt-3 text-sm text-rose-600 dark:text-rose-400"></p><div class="${RODA}"><button type="button" class="btn2" onclick="closeMd()">Cancelar</button><button type="button" id="pp-ok" class="btn" onclick="ndAcao('par-salvar')">Salvar</button></div>`, '62rem')
  }
  ACTMOD['par-redesenha'] = () => { parLer(); parDesenha() };
  ACTMOD['par-add'] = () => { parLer(); PL.push({ id: '', cod: '', nome: '', part: 0, ordem: PL.length + 1, ativa: true }); parDesenha() };
  ACTMOD['par-salvar'] = async () => {
    parLer(); const b = el('pp-ok'); b.disabled = true;
    try {
      const reps = PL.map((x, i) => ({ id: x.id, nome: g('pc-rn-' + i), cargo: g('pc-rc-' + i) })); await NDD.definirParticipacoes(PL.map(x => ({ ...x })));
      await NDD.salvarParametros({ ini: g('pp-ini'), dias: parseInt(g('pp-dias'), 10) });
      for (const r of reps) if (r.id) await NDD.salvarRep(r.id, r.nome, r.cargo);
      await NDD.carregar(); closeMd(); toast('Parâmetros salvos.')
    } catch (e) { erroEm('pp-er', e); b.disabled = false; NDD.carregar().catch(() => { }) }
  };

  /* ============================================================ IMPORTAR A PLANILHA-MESTRE ============================================================ */
  let IMP = null;
  function impAbrir() {
    if (!can('nd.importar')) return; IMP = null;
    modal(`<h2 class="text-lg font-bold mb-1">Importar planilha-mestre</h2><p class="text-sm text-slate-600 dark:text-slate-300 mb-3">Duas abas: <b>NDs</b> (com a <b>competência</b>) e <b>Pagamentos</b> (com a <b>data do pagamento</b>) — as datas ficam em colunas separadas. NDs que já existem são atualizadas e pagamentos que já existem não duplicam; a importação nunca apaga nada.</p>
      <div class="flex flex-wrap items-center gap-2"><input id="im-arq" type="file" accept=".xlsx,.xlsm,.xls" class="inp text-sm" onchange="ndAcao('imp-ler')"><button type="button" class="btn2" onclick="ndAcao('imp-modelo')">Baixar modelo</button></div>
      <div id="im-res" class="mt-4"></div><p id="im-er" role="alert" class="hidden mt-3 text-sm text-rose-600 dark:text-rose-400"></p>
      <div class="${RODA}"><button type="button" class="btn2" onclick="closeMd()">Fechar</button><button type="button" id="im-ok" class="btn" disabled onclick="ndAcao('imp-ok')">Importar</button></div>`, '46rem')
  }
  ACTMOD['imp-modelo'] = async () => { try { await saveAs('modelo_controle_de_aportes.xlsx', new Blob([NDD.modelo()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })) } catch (e) { erroEm('im-er', e) } };
  ACTMOD['imp-ler'] = async () => {
    const f = el('im-arq').files[0], res = el('im-res'); IMP = null; el('im-ok').disabled = true; el('im-er').classList.add('hidden'); if (!f) { res.innerHTML = ''; return }
    res.innerHTML = '<p class="text-sm text-slate-500">Lendo a planilha…</p>';
    try {
      const R = await NDD.ler(await f.arrayBuffer()); IMP = R;
      if (R.erros.length) { res.innerHTML = `<div class="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-700 dark:text-rose-300" data-imp="erros"><b>${R.erros.length} erro(s): nada foi importado.</b><ul class="mt-1 list-disc pl-5 max-h-56 overflow-auto">${R.erros.slice(0, 200).map(x => `<li>${esc(x)}</li>`).join('')}</ul>${R.erros.length > 200 ? '<p class="mt-1">… e mais ' + (R.erros.length - 200) + '.</p>' : ''}</div>`; return }
      const s = R.resumo; res.innerHTML = `<div class="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-sm" data-imp="resumo"><b>Conferido: pode importar.</b><ul class="mt-1 space-y-0.5"><li>NDs na planilha: ${s.nds} — <b>${s.novas}</b> nova(s), <b>${s.alteradas}</b> a atualizar, ${s.iguais} igual(is)</li><li>Pagamentos na planilha: ${s.pagamentos} — <b>${s.pnovos}</b> novo(s), ${s.pexist} já registrado(s)</li></ul></div>`;
      el('im-ok').disabled = !(s.novas || s.alteradas || s.pnovos)
    } catch (e) { res.innerHTML = ''; erroEm('im-er', e) }
  };
  ACTMOD['imp-ok'] = async () => {
    if (!IMP || IMP.erros.length) return; const b = el('im-ok'); b.disabled = true;
    try { const r = await NDD.importar(IMP); closeMd(); toast(`Importação concluída: ${r.nds_novas} ND(s) nova(s), ${r.nds_alteradas} atualizada(s), ${r.pagamentos_novos} pagamento(s) novo(s).`) } catch (e) { erroEm('im-er', e); b.disabled = false }
  };

  /* ============================================================ EXPORTAR (só o administrador) ============================================================ */
  async function exporta(tipo) {
    if (!adm()) return; msg('');
    try {
      if (typeof NDX == 'undefined') throw new Error('Módulo de exportação não carregado.');
      const ctx = { TAB, MS, DE, ATE, FC }; if (tipo == 'excel') { await NDX.excel(ctx); msg('Excel gerado.') } else { await NDX.pdf(ctx); msg('PDF gerado.') }
    } catch (e) { msg('⚠ Não consegui gerar o ' + (tipo == 'excel' ? 'Excel' : 'PDF') + ': ' + (e.message || e), 1) }
  }

  /* ============================================================ CARGA E ATUALIZAÇÃO ============================================================ */
  async function show() {
    CARREGANDO = true; pinta();
    try { await NDD.carregar() } catch (e) { /* o erro já está em NDD.erro */ } finally { CARREGANDO = false }
    pinta()
  }
  function atual() {
    if (VIEW.classList.contains('hidden') || !MONTADO) return; const a = document.activeElement;
    if (a && VIEW.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) { PEND = true; return } pinta()
  }
  NDD.on(atual);
  VIEW.addEventListener('focusout', () => { if (PEND) setTimeout(() => { const a = document.activeElement; if (PEND && !(a && VIEW.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName))) { PEND = false; pinta() } }, 80) });
  window.nd = { show, pinta, _estado: () => ({ TAB, MS, DE, ATE, FC }), _set: o => { if (o.TAB) TAB = o.TAB; if ('MS' in o) MS = o.MS; if ('DE' in o) DE = o.DE; if ('ATE' in o) ATE = o.ATE; if ('FC' in o) FC = o.FC; pinta() } };
})();
