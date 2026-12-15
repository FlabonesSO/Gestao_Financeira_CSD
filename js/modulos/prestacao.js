/* Módulo "Prestação de Contas" (pedido DB · V87) · adiantamentos (PA) do Dashboard vinculados a comprovantes, devoluções e anexos.
   • De onde vêm os PA: dos LANÇAMENTOS do Dashboard Financeiro, tipo PA (pagamento antecipado / adiantamento). O FORNECEDOR do PA é o RESPONSÁVEL, quem recebeu o dinheiro e precisa prestar contas.
     Cada PA é VINCULADO uma vez ("＋ Vincular PA": lista os PA do Dashboard que ainda não estão acompanhados; quem tem o vínculo vê tudo mesmo sem acesso ao Dashboard). Quando o Dashboard
     publica um PA novo de um responsável que já tem prestação, um aviso oferece "Vincular e abrir prestação". Se o valor/data do PA mudar no Dashboard (ou ele sumir), o PA ganha um selo de divergência e,
     havendo mudança, "↻ Atualizar do Dashboard".
   • Prestação: em cada PA o responsável apresenta COMPROVANTES (título/documento, favorecido, descrição, categoria, valor, data e o ANEXO em PDF/PNG/JPG/WEBP até 10 MB, que abre na tela sem baixar)
     e DEVOLUÇÕES (dinheiro que voltou à conta, também com anexo). Lançamento sem anexo fica pendente e entra no alerta "sem anexo" do resumo. Trocar o anexo não apaga o anterior (histórico 🕘).
   • Saldo a prestar = valor do PA − comprovantes − devoluções. Gastos acima do adiantado NÃO são barrados: o excesso aparece como "A REEMBOLSAR" (saldo negativo, em destaque). Situação do PA:
     Em aberto (nada lançado) · Parcial · Prestado (saldo zero) · A reembolsar. Não há prazo: a tela não cobra data de entrega.
   • Filtros: Responsável · Período do PA (data do pagamento do PA) · Situação (Todos / Em aberto / Prestados / A reembolsar). O resumo, a tabela e as exportações (Excel e PDF) seguem os filtros.
   Dados em js/core/prestacao_dados.js (PRC → public.prestacao_adiantamentos, public.prestacao_lancamentos e o bucket privado prestacao-comprovantes). Regras reais no banco (RLS, supabase/prestacao-contas.sql):
   prest.ver vê/visualiza/baixa/exporta · prest.lancar vincula PA e lança/edita comprovantes, devoluções e anexos · prest.excluir exclui lançamentos e desvincula PA sem lançamentos. A Auditoria é gravada pelo banco.
   A lista de PA vem de window.dash.pa() (só leitura; exige dash.ver). MÓDULO ISOLADO: usa de js/core: $, N, PERM, mo/closeMd/dlg (usuarios.js), saveAs, PRC, NFV (nf_visualizador.js), XR/XP (Excel), jsPDF. */
(() => {
  'use strict';
  const VIEW = document.querySelector('[data-view="prest"]'); if (!VIEW) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    dmy = iso => iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) + '/' + String(iso).slice(0, 4) : '',
    dh = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) },
    brl = n => ((+n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
    brc = c => brl((+c || 0) / 100),                                  /* centavos → R$ */
    fnum = n => n == null || isNaN(n) ? '' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    /* valor digitado em reais ("12.160,52", "12160,52", "12160.52", "R$ 1.234,56") → número com 2 casas; NaN se não for um valor */
    num = t => { let x = String(t == null ? '' : t).replace(/R\$|\s/g, ''); if (!x) return NaN; if (x.includes(',')) x = x.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, ''); return /^\d+(\.\d+)?$/.test(x) ? Math.round(parseFloat(x) * 100) / 100 : NaN },
    pc = x => (Math.round(x * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%',   /* 58,9% · 100% · 0% */
    pt = (a, b) => String(a == null ? '' : a).localeCompare(String(b == null ? '' : b), 'pt-BR', { numeric: true, sensitivity: 'base' }),
    pl = (n, s, p) => n + ' ' + (n == 1 ? s : p),
    el = id => document.getElementById(id), g = id => (el(id) || {}).value || '';

  /* ---------- situação do PA: ícone + rótulo (a cor nunca é o único sinal) ---------- */
  const SI = d => `<svg viewBox="0 0 16 16" width="12" height="12" class="inline-block align-[-1px] mr-0.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`,
    SIT = {
      prestado: { t: 'Prestado', i: SI('<path d="m3 8.6 3.2 3.2L13 4.8"/>'), c: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' },
      parcial: { t: 'Parcial', i: SI('<path d="M8 2.5a5.5 5.5 0 1 0 0 11z" fill="currentColor"/><circle cx="8" cy="8" r="5.5"/>'), c: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300' },
      aberto: { t: 'Em aberto', i: SI('<circle cx="8" cy="8" r="5.5"/>'), c: 'bg-slate-500/15 text-slate-700 dark:text-slate-300' },
      reembolsar: { t: 'A reembolsar', i: SI('<path d="M5 6.5h6.5a2.5 2.5 0 0 1 0 5H6"/><path d="M7 4 4.5 6.5 7 9"/>'), c: 'bg-amber-500/20 text-amber-800 dark:text-amber-300' }
    },
    chipSit = s => `<span class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${SIT[s].c}" data-sit="${s}">${SIT[s].i}${SIT[s].t}</span>`,
    AMB = 'text-amber-600 dark:text-amber-400',
    SV = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`,
    IP = {
      pa: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/><path d="M6 15h4"/>',
      ok: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="m9 11 2 2 4-4"/>',
      saldo: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
      volta: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
      alerta: '<path d="M21.7 18 13.7 4a2 2 0 0 0-3.4 0L2.3 18a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>'
    },
    TOM = { ver: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400', azul: 'bg-sky-500/15 text-sky-600 dark:text-sky-300', amb: 'bg-amber-500/15 text-amber-600 dark:text-amber-400', ind: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300' },
    kp = (id, t, v, ic, tom, s, tt) => `<div class="card py-4 min-w-0 flex flex-col justify-center" data-kpi="${id}"${tt ? ` title="${esc(tt)}"` : ''}><div class="w-full" style="container-type:inline-size"><div class="flex items-center gap-2 sm:gap-2.5"><span class="shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-xl grid place-items-center ${TOM[tom]}">${SV(IP[ic])}</span><div class="min-w-0 font-extrabold uppercase tracking-wide leading-tight text-[13px] text-slate-700 dark:text-slate-200" style="font-size:clamp(.68rem,7.4cqw,1.04rem);overflow-wrap:anywhere;hyphens:none">${t}</div></div><div class="font-bold mt-3 whitespace-nowrap tabular-nums leading-tight text-xl" data-v style="font-size:clamp(.8rem,10.2cqw,1.6rem)">${v}</div>${s ? `<div class="text-xs text-slate-500 mt-1" data-s>${s}</div>` : ''}</div></div>`,
    CATS = ['Materiais', 'Serviços', 'Locação', 'Frete', 'Combustível', 'Hospedagem', 'Transporte', 'Alimentação', 'EPI', 'Escritório'],
    TXT_ANX = { carregando: 'Carregando o anexo…', falhaAbrir: 'Não foi possível abrir o anexo', falhaBaixar: 'Não consegui baixar o anexo', falhaCarregar: 'Não consegui carregar o anexo' },
    ARQ = 'PRESTACAO_DE_CONTAS_CSD';

  /* FR responsável · FD1/FD2 período do PA (data do PA) · FS situação (todos|aberto|prestado|reembolsar) · SEL = PA aberto no detalhe · ABRE = lançamentos com o histórico de anexos aberto
     EDIT = lançamento aberto na janela · DASH = leitura dos PA do Dashboard { st: 'sem'|'carregando'|'ok'|'vazio'|'erro', L, em, erro } */
  let FR = '', FD1 = '', FD2 = '', FS = 'todos', SEL = '', MSG = '', ERR = false, EDIT = null, EDPA = '', EDTIPO = '', PEND = false, ABRE = {}, VQ = '', VSEL = {}, VLIST = [];
  let DASH = { st: 'sem', L: [], em: '', erro: '' };
  const lanca = () => PERM.tem('prest.lancar'), exclui = () => PERM.tem('prest.excluir'), pode = () => PERM.tem('prest.ver'), temDash = () => PERM.tem('dash.ver');

  /* ---------- dados filtrados ---------- */
  const todos = () => PRC.A.map(a => PRC.calc(a)),
    resps = () => [...new Set(PRC.A.map(a => a.resp))].sort(pt);
  /* os PA que passam em Responsável e Período (sem a Situação: os botões de situação contam em cima deste conjunto) */
  const base = () => todos().filter(c => (!FR || N(c.a.resp) == N(FR)) && (!FD1 || c.a.dp >= FD1) && (!FD2 || c.a.dp <= FD2)),
    vis = () => base().filter(c => FS == 'todos' || (FS == 'aberto' ? c.saldoC > 0 : FS == 'prestado' ? c.saldoC <= 0 && c.sit != 'reembolsar' : c.sit == 'reembolsar'))
      .sort((a, b) => a.a.dp < b.a.dp ? -1 : a.a.dp > b.a.dp ? 1 : pt(a.a.ti, b.a.ti));
  const selCalc = L => { const c = L.find(x => x.a.id == SEL); if (c) return c; return L.length ? L[L.length - 1] : null };
  /* PA novos no Dashboard de responsáveis que JÁ têm prestação (os de outros fornecedores só aparecem na janela "＋ Vincular PA") */
  const semVinc = () => { if (DASH.st != 'ok') return []; const rs = new Set(PRC.A.map(a => N(a.resp))); return PRC.pendentes(DASH.L).filter(d => rs.has(N(d.f))) };

  /* ---------- leitura dos PA do Dashboard (só leitura; sem dash.ver não há como listar: o que já está vinculado continua visível) ---------- */
  async function lerDash() {
    if (!temDash() || !window.dash || typeof dash.pa != 'function') { DASH = { st: 'sem', L: [], em: '', erro: '' }; return }
    if (DASH.st != 'ok') DASH = { ...DASH, st: 'carregando' };
    try {
      const r = await dash.pa();
      if (!r || !r.ok) DASH = { st: 'erro', L: [], em: '', erro: (r && (r.erro || (r.motivo == 'fornecedores' ? 'Seu acesso ao Dashboard é só da aba Saída · Fornecedores.' : ''))) || 'Não consegui ler o Dashboard.' };
      else if (r.vazio) DASH = { st: 'vazio', L: [], em: '', erro: '' };
      else DASH = { st: 'ok', L: r.lanc || [], em: r.em || '', erro: '' }
    } catch (e) { DASH = { st: 'erro', L: [], em: '', erro: (e && e.message) || String(e) } }
  }

  /* ---------- tela ---------- */
  function head() {
    return `<div class="flex flex-wrap items-center gap-2"><div class="mr-auto min-w-0"><div class="text-xs font-semibold uppercase tracking-wider text-slate-500">Relatórios · Controle de adiantamentos</div><h1 class="text-2xl font-bold leading-tight">Prestação de Contas</h1>
      <p class="text-sm text-slate-500 max-w-3xl">Adiantamentos (PA) pagos, vinculados aos comprovantes (título/documento), às devoluções e aos anexos que o responsável apresenta.</p></div>
      <div class="flex flex-wrap items-center gap-2 ml-auto">
        ${lanca() ? `<button class="btn" data-act="vincular" onclick="prest.vn()">＋ Vincular PA</button>` : ''}
        ${pode() ? `<button class="btn2" data-act="excel" onclick="prest.xl()">Exportar Excel</button><button class="btn2" data-act="pdf" onclick="prest.pdf()">Exportar PDF</button>` : ''}</div></div>
      <div id="pc-msg"></div>`
  }
  function filtros() {
    const B = base(), n = { todos: B.length, aberto: B.filter(c => c.saldoC > 0).length, prestado: B.filter(c => c.saldoC <= 0 && c.sit != 'reembolsar').length, reembolsar: B.filter(c => c.sit == 'reembolsar').length };
    const ring = on => on ? 'ring-2 ring-amber-500' : '', R = resps();
    if (FR && !R.some(x => N(x) == N(FR))) R.push(FR);
    const chip = (k, t) => { const on = FS == k; return `<button type="button" class="${on ? 'btn' : 'btn2'}" aria-pressed="${on}" data-sit-btn="${k}" onclick="prest.fl('s','${k}')">${t} · <span class="tabular-nums">${n[k]}</span></button>` };
    return `<div class="card"><div class="flex flex-wrap items-end gap-x-5 gap-y-3">
      <div><label for="pc-fr" class="block text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1">Responsável</label>
        <select id="pc-fr" class="inp ${ring(FR)}" style="min-width:12.5rem;max-width:20rem" aria-label="Responsável" onchange="prest.fl('r',this.value)"><option value="">Todos os responsáveis</option>${R.map(x => `<option value="${esc(x)}" ${N(x) == N(FR) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
      <div><span class="block text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1">Período do PA</span>
        <div class="flex items-center gap-1.5 text-xs text-slate-500"><input id="pc-d1" type="date" class="inp ${ring(FD1)}" style="width:9.25rem" title="Data do PA: de" aria-label="Data do PA: de" value="${esc(FD1)}" onchange="prest.fl('d1',this.value)">até<input id="pc-d2" type="date" class="inp ${ring(FD2)}" style="width:9.25rem" title="Data do PA: até" aria-label="Data do PA: até" value="${esc(FD2)}" onchange="prest.fl('d2',this.value)"></div></div>
      <div><span class="block text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1">Situação</span>
        <div class="flex flex-wrap gap-1.5" role="group" aria-label="Situação">${chip('todos', 'Todos')}${chip('aberto', 'Em aberto')}${chip('prestado', 'Prestados')}${n.reembolsar || FS == 'reembolsar' ? chip('reembolsar', 'A reembolsar') : ''}</div></div>
      <div class="ml-auto flex items-center gap-2 text-sm text-slate-500"><span>Posição em <b class="text-slate-700 dark:text-slate-200">${dmy(PRC.hoje())}</b></span><button class="btn2" data-act="limpar" onclick="prest.lm()">Limpar</button></div></div></div>`
  }
  function render() {
    VIEW.innerHTML = head() + '<div id="pc-f"></div><div id="pc-corpo" class="space-y-5"></div>';
    atualiza()
  }
  function atualiza() {
    const c = el('pc-corpo'); if (!c) return;
    const msg = el('pc-msg'); if (msg) msg.innerHTML = MSG ? `<div class="text-sm rounded-lg px-3 py-2 mt-2 ${ERR ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'}" data-msg>${esc(MSG)}</div>` : '';
    if (!PRC.ok) {
      const f = el('pc-f'); if (f) f.innerHTML = '';
      c.innerHTML = `<div class="card">${PRC.erro ? vazio('⚠️', 'Não consegui carregar a Prestação de Contas', esc(PRC.erro)).replace('class="py-10', 'data-erro class="py-10') : '<div class="py-10 text-center text-slate-500">Carregando…</div>'}</div>`; return
    }
    const f = el('pc-f'); if (f && !f.contains(document.activeElement)) f.innerHTML = filtros();
    const L = vis(), s = selCalc(L); if (s) SEL = s.a.id;
    c.innerHTML = semVincHtml() + resumoHtml(L) + (PRC.A.length ? tabelaHtml(L) : '') + (s ? detalheHtml(s) : '')
  }
  const vazio = (ic, t, x, btn) => `<div class="py-10 text-center text-slate-500"><div class="text-4xl mb-2">${ic}</div><p class="font-semibold">${t}</p><p class="text-sm mt-1 max-w-xl mx-auto">${x}</p>${btn || ''}</div>`;

  /* aviso: PA novo no Dashboard de um responsável que já tem prestação */
  function semVincHtml() {
    const S = semVinc(); if (!S.length) return '';
    const top = S.slice(0, 3).map(d => `<div>Título <b>${esc(d.ti)}</b>${d.pa ? '/' + esc(d.pa) : ''} · ${dmy(d.d)} · ${esc(d.h || '—')} · fornecedor ${esc(d.f)} · <b>${brl(d.v)}</b></div>`).join('') + (S.length > 3 ? `<div class="text-xs mt-0.5">+ ${pl(S.length - 3, 'outro PA', 'outros PA')}</div>` : '');
    return `<section aria-label="PA sem vínculo" data-sem-vinculo class="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center gap-3">
      <span class="shrink-0 w-9 h-9 rounded-xl grid place-items-center ${TOM.amb}">${SV(IP.alerta)}</span>
      <div class="mr-auto min-w-0 text-sm"><div class="font-semibold text-amber-800 dark:text-amber-300">${pl(S.length, 'PA novo no Dashboard ainda não está vinculado', 'PA novos no Dashboard ainda não estão vinculados')} a uma prestação</div><div class="text-slate-700 dark:text-slate-300">${top}</div></div>
      ${lanca() ? `<button class="btn" data-act="vincular-novos" onclick="prest.vm()">${S.length == 1 ? 'Vincular e abrir prestação' : 'Vincular os ' + S.length + ' PA'}</button>` : ''}</section>`
  }

  /* resumo: quatro cartões (cinco quando há valor a reembolsar) e a barra de composição do adiantado */
  function resumoHtml(L) {
    if (!PRC.A.length) {
      return `<div class="card">${vazio('🧮', 'Nenhum adiantamento vinculado ainda', lanca() ? 'Clique em “＋ Vincular PA”: a lista traz os PA (tipo PA) dos lançamentos do Dashboard Financeiro. O fornecedor do PA é o responsável pela prestação de contas.' : 'Quando os PA forem vinculados à Prestação de Contas, eles aparecem aqui.', lanca() ? '<div class="mt-4"><button class="btn" onclick="prest.vn()">＋ Vincular PA do Dashboard</button></div>' : '')}</div>`
    }
    if (!L.length) return ''
    const R = PRC.resumo(L), p = x => R.paC ? x * 100 / R.paC : 0, tot = Math.max(R.paC, R.compC + R.devC) || 1, w = x => (x * 100 / tot).toFixed(2);
    const cinco = R.reembC > 0;
    const k = kp('adiantado', 'Adiantado (PA)', brc(R.paC), 'pa', 'ind', pl(R.n, 'adiantamento vinculado', 'adiantamentos vinculados'), 'Soma do valor dos PA mostrados')
      + kp('prestado', 'Prestado', brc(R.compC), 'ok', 'ver', pc(p(R.compC)) + ' do adiantado' + (R.devC ? ' · + ' + brc(R.devC) + ' devolvido' : ''), 'Soma dos comprovantes lançados nos PA mostrados')
      + kp('saldo', 'Saldo a prestar', brc(R.aprC), 'saldo', 'azul', pc(p(R.aprC)) + ' do adiantado', 'Quanto ainda falta o responsável comprovar ou devolver (só dos PA com saldo positivo)')
      + (cinco ? kp('reembolsar', 'A reembolsar', `<span class="${AMB}">${brc(R.reembC)}</span>`, 'volta', 'amb', pl(R.nReemb, 'PA com gastos acima do adiantado', 'PA com gastos acima do adiantado'), 'Comprovantes + devoluções que passam do valor do PA: o excesso é devido ao responsável') : '')
      + kp('atencao', 'Atenção', R.sem ? `<span class="${AMB}">${R.sem} sem anexo</span>` : 'tudo anexado', 'alerta', 'amb', R.sem ? `lançamentos aguardando anexo, em ${pl(R.nSemPA, 'adiantamento', 'adiantamentos')}` : 'todos os lançamentos têm anexo', 'Comprovantes e devoluções sem arquivo anexado');
    const seg = (cls, x) => x > 0 ? `<div class="h-full ${cls}" style="width:${w(x)}%"></div>` : '',
      leg = (cls, t, x) => `<span class="inline-flex items-center gap-1.5"><span class="inline-block w-2.5 h-2.5 rounded-sm ${cls}"></span>${t} <b class="tabular-nums">${fnum(x / 100)}</b></span>`;
    return `<section aria-label="Resumo" class="space-y-3"><div class="grid grid-cols-2 ${cinco ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-3">${k}</div>
      <div class="card py-3"><div role="img" aria-label="Composição do adiantado: ${pc(p(R.compC))} prestado, ${pc(p(R.devC))} devolvido, ${pc(p(R.aprC))} a prestar" class="flex h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">${seg('bg-emerald-500', R.compC)}${seg('bg-teal-400', R.devC)}${seg('bg-amber-500', R.aprC)}</div>
      <div class="flex flex-wrap gap-x-5 gap-y-1 mt-2 text-xs text-slate-600 dark:text-slate-300">${leg('bg-emerald-500', 'Prestado', R.compC)}${leg('bg-teal-400', 'Devolvido', R.devC)}${leg('bg-amber-500', 'A prestar', R.aprC)}</div></div></section>`
  }

  /* tabela "Adiantamentos (PA)" */
  function tabelaHtml(L) {
    const P = 'px-3 py-2.5', R = PRC.resumo(L), sel = SEL;
    const rows = L.map(c => {
      const a = c.a, on = a.id == sel, bar = `<div class="flex h-2 w-28 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" role="img" aria-label="${pc(c.pct)} apresentado">${c.compC ? `<div class="h-full bg-emerald-500" style="width:${(c.pctComp).toFixed(2)}%"></div>` : ''}${c.devC ? `<div class="h-full bg-teal-400" style="width:${(c.pctDev).toFixed(2)}%"></div>` : ''}</div>`;
      return `<tr class="border-t border-slate-200 dark:border-slate-800 ${on ? 'bg-indigo-500/5' : ''}" data-pa="${esc(a.id)}">
        <td class="${P}"><button type="button" class="inline-flex items-center gap-2 font-semibold tabular-nums text-indigo-700 dark:text-indigo-300 hover:underline" aria-pressed="${on}" title="Ver a prestação deste PA" onclick="prest.sel('${esc(a.id)}')"><span class="inline-block w-2 h-2 rounded-full ${on ? 'bg-indigo-600' : 'bg-transparent border border-slate-400'}" aria-hidden="true"></span>${esc(a.ti)}${a.pa ? '<span class="text-xs font-normal text-slate-500">/' + esc(a.pa) + '</span>' : ''}</button></td>
        <td class="${P} whitespace-nowrap tabular-nums">${dmy(a.dp)}</td>
        <td class="${P} min-w-[180px]"><div class="font-medium break-words">${esc(a.h || '—')}</div><div class="text-xs text-slate-500">PA · ${esc(a.resp)}</div></td>
        <td class="${P} text-right whitespace-nowrap tabular-nums" data-c="v">${fnum(a.v)}</td>
        <td class="${P} text-right whitespace-nowrap tabular-nums" data-c="prest"><div>${fnum(c.compC / 100)}</div>${c.devC ? `<div class="text-xs text-teal-700 dark:text-teal-300">+ ${fnum(c.devC / 100)} devolvido</div>` : ''}</td>
        <td class="${P} text-right whitespace-nowrap tabular-nums font-semibold" data-c="saldo">${c.reembC ? `<span class="${AMB}">− ${fnum(c.reembC / 100)}</span><div class="text-xs font-normal ${AMB}">a reembolsar</div>` : fnum(c.aprC / 100)}</td>
        <td class="${P}">${bar}<div class="text-xs text-slate-500 mt-1 tabular-nums">${pc(c.pct)}</div></td>
        <td class="${P}">${chipSit(c.sit)}${c.sem ? `<div class="text-[11px] mt-1 ${AMB}">${c.sem} sem anexo</div>` : ''}</td></tr>`
    }).join('');
    return `<section aria-label="Adiantamentos" class="card"><div class="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-2"><h2 class="font-semibold text-lg">Adiantamentos (PA)</h2>
      <span class="text-xs text-slate-500">vêm do Dashboard: tipo PA · o fornecedor do PA é o responsável · clique no título para ver os comprovantes</span></div>
      <div class="overflow-x-auto"><table class="w-full text-sm" data-tab="pa"><thead class="text-xs uppercase text-slate-600 dark:text-slate-300 text-left"><tr><th class="${P}">Título</th><th class="${P}">Data do PA</th><th class="${P}">Histórico</th><th class="${P} text-right whitespace-nowrap">Valor do PA</th><th class="${P} text-right">Prestado</th><th class="${P} text-right whitespace-nowrap">Saldo a prestar</th><th class="${P}">Prestação</th><th class="${P}">Situação</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="8" class="px-3 py-6 text-center text-slate-500">Nenhum PA encontrado com esses filtros. <button class="underline" onclick="prest.lm()">Limpar filtros</button></td></tr>`}</tbody>
      ${L.length ? `<tfoot><tr class="border-t-2 border-slate-300 dark:border-slate-700 font-semibold"><td class="${P}">Total</td><td class="${P}"></td><td class="${P}" data-t="n">${pl(L.length, 'adiantamento', 'adiantamentos')}</td><td class="${P} text-right whitespace-nowrap tabular-nums" data-t="v">${fnum(R.paC / 100)}</td>
        <td class="${P} text-right whitespace-nowrap tabular-nums" data-t="prest"><div>${fnum(R.compC / 100)}</div>${R.devC ? `<div class="text-xs font-normal text-teal-700 dark:text-teal-300">+ ${fnum(R.devC / 100)} devolvido</div>` : ''}</td>
        <td class="${P} text-right whitespace-nowrap tabular-nums" data-t="saldo">${fnum(R.aprC / 100)}${R.reembC ? `<div class="text-xs font-normal ${AMB}">e ${fnum(R.reembC / 100)} a reembolsar</div>` : ''}</td><td class="${P}"></td><td class="${P}"></td></tr></tfoot>` : ''}</table></div></section>`
  }

  /* detalhe do PA selecionado: situação, divergência com o Dashboard, comprovantes e devoluções com os anexos */
  function detalheHtml(c) {
    const a = c.a, cf = DASH.st == 'ok' ? PRC.confere(a, DASH.L) : null, P = 'px-3 py-2.5', TX = 'text-xs text-slate-500';
    let div = '';
    if (cf && cf.st == 'sumiu') div = `<div class="text-xs rounded-lg px-3 py-2 bg-amber-500/10 ${AMB}" data-div="sumiu">⚠ Este PA não aparece mais no Dashboard publicado (a base pode ter mudado ou o PA foi estornado). Os valores abaixo são os do vínculo.</div>`;
    else if (cf && cf.st == 'dif') div = `<div class="text-xs rounded-lg px-3 py-2 bg-amber-500/10 ${AMB} flex flex-wrap items-center gap-2" data-div="dif"><span>⚠ O Dashboard hoje mostra ${cf.dif.includes('valor') ? 'valor ' + brl(cf.d.v) + ' (vínculo: ' + brl(a.v) + ')' : ''}${cf.dif.includes('data') ? ' data ' + dmy(cf.d.d) + ' (vínculo: ' + dmy(a.dp) + ')' : ''}${cf.dif.includes('responsável') ? ' fornecedor ' + esc(cf.d.f) + ' (vínculo: ' + esc(a.resp) + ')' : ''}.</span>${lanca() ? `<button class="btn2 !py-1 !text-xs" data-act="atualizar-pa" onclick="prest.ua('${esc(a.id)}')">↻ Atualizar do Dashboard</button>` : ''}</div>`;
    const lin = c.L.slice().sort((x, y) => x.dl < y.dl ? -1 : x.dl > y.dl ? 1 : x.ce < y.ce ? -1 : x.ce > y.ce ? 1 : 0).map(l => linhaL(l, P)).join('');
    const tl = (c.compC + c.devC) / 100;
    const botoes = lanca() ? `<button class="btn2" data-act="devolucao" onclick="prest.nl('devolucao')">Registrar devolução</button><button class="btn" data-act="comprovante" onclick="prest.nl('comprovante')">Lançar comprovante</button>` : '';
    const sec = [exclui() && !c.n ? `<button class="btn2 !text-rose-500" data-act="desvincular" onclick="prest.dv('${esc(a.id)}')">Desvincular PA</button>` : ''].join('');
    return `<section aria-label="Prestação do PA selecionado" class="card space-y-3" data-detalhe="${esc(a.id)}">
      <div class="flex flex-wrap items-start gap-3"><div class="mr-auto min-w-0"><div class="text-xs font-semibold uppercase tracking-wider text-slate-500">Prestação do adiantamento selecionado</div>
        <div class="flex flex-wrap items-center gap-2"><h2 class="text-lg font-bold break-words">PA ${esc(a.ti)}${a.pa ? '/' + esc(a.pa) : ''} · ${esc(a.h || a.resp)}</h2>${chipSit(c.sit)}</div>
        <div class="text-sm text-slate-600 dark:text-slate-300">Responsável <b>${esc(a.resp)}</b> · Pago em <b>${dmy(a.dp)}</b>${a.co ? ' · Conta ' + esc(a.co) : ''} · valor <b>${brl(a.v)}</b></div>
        <div class="${TX}">vinculado ao Dashboard · Lançamentos · tipo PA${a.cn ? ' · vinculado por ' + esc(a.cn) + ' em ' + dh(a.ce) : ''}</div></div>
        <div class="flex flex-wrap items-center gap-2">${sec}${botoes}</div></div>
      ${div}
      <div class="text-sm" data-saldo>${c.reembC ? `<span class="${AMB} font-semibold">A reembolsar ao responsável: ${brc(c.reembC)}</span> <span class="${TX}">(comprovantes + devoluções ${brc(c.compC + c.devC)} passam do valor do PA ${brc(c.paC)}; o lançamento não é barrado)</span>`
        : c.saldoC == 0 ? '<span class="text-emerald-600 dark:text-emerald-400 font-semibold">✔ Prestação completa: saldo zero.</span>' : `Saldo a prestar: <b>${brc(c.aprC)}</b> <span class="${TX}">(${pc(100 - c.pct)} do adiantado)</span>`}</div>
      <div><h3 class="font-semibold mb-1">Comprovantes e anexos</h3>
      <div class="overflow-x-auto"><table class="w-full text-sm" data-tab="lanc"><thead class="text-xs uppercase text-slate-600 dark:text-slate-300 text-left"><tr><th class="${P}">Data</th><th class="${P}">Título / doc.</th><th class="${P}">Favorecido e descrição</th><th class="${P}">Categoria</th><th class="${P} text-right">Valor</th><th class="${P}">Anexo</th>${lanca() || exclui() ? `<th class="${P}"></th>` : ''}</tr></thead>
        <tbody>${lin}</tbody>
        ${c.n ? `<tfoot><tr class="border-t-2 border-slate-300 dark:border-slate-700 font-semibold"><td class="${P}">Total</td><td class="${P}" data-t="n">${pl(c.n, 'lançamento', 'lançamentos')}</td><td class="${P}"></td><td class="${P}"></td><td class="${P} text-right whitespace-nowrap tabular-nums" data-t="v">${fnum(tl)}</td><td class="${P}" data-t="sem">${c.sem ? `<span class="${AMB}">${c.sem} sem anexo</span>` : 'todos com anexo'}</td>${lanca() || exclui() ? `<td class="${P}"></td>` : ''}</tr></tfoot>` : ''}</table></div>
      ${c.n ? '' : `<div class="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-4 py-5 text-center text-sm" data-vazio><b>Nenhum comprovante lançado ainda neste PA</b><div class="${TX} mt-1">Cada comprovante precisa de título/documento, favorecido, valor e anexo (PDF ou imagem).</div></div>`}
      <p class="${TX} mt-2">Os anexos abrem em visualização, sem baixar o arquivo. Lançamento sem anexo fica pendente e entra no alerta do resumo. O total inclui comprovantes e devoluções.</p></div></section>`
  }
  function linhaL(l, P) {
    const dev = l.tipo == 'devolucao', sub = [l.fav, l.desc].filter(Boolean);
    const anx = l.path ? `<div class="flex flex-wrap items-center gap-1"><button type="button" class="btn2 !py-0.5 !px-2 !text-xs max-w-[190px]" data-act="ver" aria-label="Visualizar anexo ${esc(l.nome)}" title="Visualizar sem baixar" onclick="prest.ver('${esc(l.id)}')"><span class="block truncate">📎 ${esc(l.nome)}</span></button><button type="button" class="btn2 !py-0.5 !px-1.5 !text-xs" data-act="baixar" title="Baixar o arquivo" aria-label="Baixar ${esc(l.nome)}" onclick="prest.dl('${esc(l.id)}')">⬇</button>${l.ant.length ? `<button type="button" class="btn2 !py-0.5 !px-1.5 !text-xs" data-act="hist" title="Anexos anteriores (substituídos)" onclick="prest.hist('${esc(l.id)}')">🕘 ${l.ant.length}</button>` : ''}</div>`
      : (lanca() ? `<button type="button" class="btn2 !py-0.5 !px-2 !text-xs ${AMB}" data-act="anexar" onclick="prest.el('${esc(l.id)}',1)">Sem anexo · anexar</button>` : `<span class="text-xs ${AMB}">Sem anexo</span>`);
    const hist = ABRE[l.id] && l.ant.length ? `<tr data-hist="${esc(l.id)}"><td colspan="7" class="px-3 pb-2"><div class="rounded-lg bg-slate-500/5 px-3 py-2 text-xs"><div class="font-semibold text-slate-500 mb-1">Anexos anteriores (${l.ant.length})</div>${l.ant.map((h, i) => ({ h, i })).reverse().map(({ h, i }) => `<div class="flex flex-wrap items-center gap-2 py-0.5"><span class="min-w-0 truncate max-w-[260px]" title="${esc(h.nome)}">${esc(h.nome)}</span><span class="text-slate-500">${PRC.tam(h.bytes)}${h.sem ? ' · substituído em ' + dh(h.sem) : ''}${h.sub ? ' por ' + esc(h.sub) : ''}</span><button class="btn2 !py-0.5 !px-1.5 !text-[11px]" onclick="prest.ver('${esc(l.id)}',${i})">👁 Visualizar</button><button class="btn2 !py-0.5 !px-1.5 !text-[11px]" onclick="prest.dl('${esc(l.id)}',${i})">⬇ Baixar</button></div>`).join('')}</div></td></tr>` : '';
    return `<tr class="border-t border-slate-200 dark:border-slate-800" data-lanc="${esc(l.id)}" data-tipo="${l.tipo}">
      <td class="${P} whitespace-nowrap tabular-nums">${dmy(l.dl)}</td><td class="${P} font-medium">${esc(l.doc)}</td>
      <td class="${P} min-w-[170px]">${sub.length ? `<div class="break-words">${esc(sub[0])}</div>${sub[1] ? `<div class="text-xs text-slate-500 break-words">${esc(sub[1])}</div>` : ''}` : '<span class="text-slate-400">—</span>'}</td>
      <td class="${P}">${dev ? `<span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-teal-500/15 text-teal-700 dark:text-teal-300">↩ Devolução</span>` : l.cat ? `<span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-slate-500/15 text-slate-700 dark:text-slate-300">${esc(l.cat)}</span>` : '<span class="text-slate-400">—</span>'}</td>
      <td class="${P} text-right whitespace-nowrap tabular-nums font-semibold" data-c="v">${fnum(l.v)}</td><td class="${P}" data-c="anexo">${anx}</td>
      ${lanca() || exclui() ? `<td class="${P} text-right"><div class="flex flex-wrap justify-end gap-1">${lanca() ? `<button class="btn2 !py-1 !text-xs" data-act="editar" onclick="prest.el('${esc(l.id)}')">✎ Editar</button>` : ''}${exclui() ? `<button class="btn2 !py-1 !text-xs !text-rose-500" data-act="excluir" onclick="prest.xe('${esc(l.id)}')">Excluir</button>` : ''}</div></td>` : ''}</tr>${hist}`
  }

  /* ---------- visualizar / baixar o anexo (o arquivo só chega para quem tem prest.ver: regra do armazenamento) ---------- */
  function ver(id, i) {
    let a; try { a = PRC.arq(id, i) } catch (e) { return NFV.abrirArquivo({ titulo: 'Anexo', erro: e, rotulo: 'Visualizar anexo', t: TXT_ANX }) }
    const l = a.l, pa = PRC.pa(l.pa);
    NFV.abrirArquivo({
      titulo: 'Anexo · ' + a.nome,
      sub: [pa ? 'PA ' + pa.ti : '', l.doc, l.tipo == 'devolucao' ? 'devolução' : l.fav, brl(l.v), dmy(l.dl), PRC.tam(a.bytes), a.vigente ? '' : 'anexo anterior (substituído)'].filter(Boolean).join(' · '),
      nome: a.nome, tipo: a.tipo, rotulo: 'Visualizar anexo', t: TXT_ANX,
      bloqueio: pode() ? '' : 'Você não tem permissão para ver os anexos. Peça ao administrador.',
      obter: () => PRC.blob(a.path), baixar: () => PRC.baixar(a.path, a.nome)
    })
  }
  async function dl(id, i) {
    try { const a = PRC.arq(id, i); await PRC.baixar(a.path, a.nome) }
    catch (e) { MSG = '⚠ Não consegui baixar o anexo: ' + (e.message || e); ERR = true; atualiza() }
  }

  /* ---------- janelas ---------- */
  const lb = (t, h, f) => `<label${f ? ` for="${f}"` : ''} class="block text-xs text-slate-500 mb-1">${t}${h ? ' <span class="text-slate-400">' + h + '</span>' : ''}</label>`,
    erroEm = id => m => { const e = el(id); if (e) { e.textContent = m; e.classList.remove('hidden') } },
    bt = 'btn2 !py-0.5 !px-1.5 !text-[11px]';
  /* categorias oferecidas (as já usadas + sugestões), sem repetir */
  const catLista = () => { const v = new Set(), o = []; [...PRC.L.filter(l => l.cat).map(l => l.cat), ...CATS].forEach(c => { const k = N(c); if (!v.has(k)) { v.add(k); o.push(c) } }); return o.sort(pt) };

  /* lançar / editar comprovante ou devolução do PA selecionado */
  function formL(tipo, id, foco) {
    const x = id ? PRC.L.find(l => l.id == id) : null; if (!lanca() || (id && !x)) return;
    if (!PRC.ok) { dlg('Prestação de Contas', esc(PRC.erro || 'Os dados ainda estão carregando. Tente de novo em instantes.')); return }
    const a = PRC.pa(x ? x.pa : SEL); if (!a) return;
    tipo = x ? x.tipo : tipo; const dev = tipo == 'devolucao', hoje = PRC.hoje();
    EDIT = id || null; EDPA = a.id; EDTIPO = tipo;
    mo(`<h2 class="text-lg font-bold mb-1">${x ? (dev ? 'Editar devolução' : 'Editar comprovante') : (dev ? 'Registrar devolução' : 'Lançar comprovante')}</h2>
      <p class="text-xs text-slate-500 mb-3">PA ${esc(a.ti)}${a.pa ? '/' + esc(a.pa) : ''} · ${esc(a.resp)} · ${brl(a.v)}</p>
      <div class="max-h-[72vh] overflow-y-auto pr-1">
      <div class="grid grid-cols-2 gap-3 mb-3"><div>${lb('Data ' + (dev ? 'da devolução' : 'do comprovante') + ' *', '', 'pl-dl')}<input id="pl-dl" type="date" class="inp w-full" min="2000-01-01" max="${hoje}" value="${esc(x ? x.dl : hoje)}" oninput="prest.li()"></div>
        <div>${lb('Valor *', '(R$)', 'pl-v')}<input id="pl-v" class="inp w-full text-right tabular-nums" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${x ? esc(fnum(x.v)) : ''}" oninput="prest.li()" onblur="prest.vf(this)"></div></div>
      <div class="grid grid-cols-2 gap-3 mb-3"><div>${lb('Título / documento *', dev ? '(ex.: Depósito)' : '(ex.: NF 004512)', 'pl-doc')}<input id="pl-doc" class="inp w-full" maxlength="60" autocomplete="off" value="${esc(x ? x.doc : dev ? 'Depósito' : '')}" oninput="prest.li()"></div>
        <div>${dev ? lb('Devolvido para', '(opcional)', 'pl-fav') : lb('Favorecido *', '(quem recebeu o dinheiro)', 'pl-fav')}<input id="pl-fav" class="inp w-full" maxlength="120" autocomplete="off" value="${esc(x ? x.fav : '')}" oninput="prest.li()"></div></div>
      ${dev ? '' : `<div class="mb-3">${lb('Categoria', '(opcional)', 'pl-cat')}<input id="pl-cat" class="inp w-full" maxlength="40" list="pl-cats" autocomplete="off" value="${esc(x ? x.cat : '')}"><datalist id="pl-cats">${catLista().map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>`}
      <div class="mb-1">${lb('Descrição', '(opcional)', 'pl-desc')}<input id="pl-desc" class="inp w-full" maxlength="200" autocomplete="off" value="${esc(x ? x.desc : '')}"></div>
      <p id="pl-i" class="text-xs mb-3 min-h-[1rem]"></p>
      <div class="rounded-xl border border-slate-200 dark:border-slate-700 p-3 mb-3" data-anexo><div class="text-sm font-semibold mb-1">Anexo <span class="text-xs font-normal text-slate-400">(opcional agora · PDF, PNG, JPG ou WEBP · até 10 MB)</span></div>
        ${x && x.path ? `<div class="flex flex-wrap items-center gap-2 text-sm mb-2" data-atual><span class="min-w-0 truncate max-w-[270px]" title="${esc(x.nome)}">📎 ${esc(x.nome)} <span class="text-xs text-slate-500">· ${PRC.tam(x.bytes)}</span></span><button type="button" class="${bt}" onclick="prest.ver('${esc(x.id)}')">👁 Visualizar</button><button type="button" class="${bt}" onclick="prest.dl('${esc(x.id)}')">⬇ Baixar</button></div>
          <label class="flex items-center gap-2 text-xs mb-2 cursor-pointer"><input id="pl-rem" type="checkbox"> Remover este anexo (ele continua guardado no histórico)</label>` : ''}
        <input id="pl-arq" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp" class="inp w-full" aria-label="Arquivo do anexo" onchange="prest.pa(this)">
        <p id="pl-arq-i" class="text-xs text-slate-500 mt-1 min-h-[1rem]">${x && x.path ? 'Escolha um arquivo só se for trocar: o anexo atual vai para o histórico.' : ''}</p>
        ${x && x.ant.length ? `<div class="mt-2 border-t border-slate-200 dark:border-slate-700 pt-2" data-ant><div class="text-xs font-semibold text-slate-500 mb-1">Anexos anteriores (${x.ant.length})</div>${x.ant.map((h, i) => ({ h, i })).reverse().map(({ h, i }) => `<div class="flex flex-wrap items-center gap-2 text-xs py-0.5"><span class="min-w-0 truncate max-w-[230px]" title="${esc(h.nome)}">${esc(h.nome)}</span><span class="text-slate-500">${PRC.tam(h.bytes)}${h.sem ? ' · substituído em ' + dh(h.sem) : ''}</span><button type="button" class="${bt}" onclick="prest.ver('${esc(x.id)}',${i})">👁</button><button type="button" class="${bt}" onclick="prest.dl('${esc(x.id)}',${i})">⬇</button></div>`).join('')}</div>` : ''}
      </div>
      <p id="pl-e" class="hidden text-sm text-rose-500 mb-3"></p></div>
      <div class="flex justify-end gap-2"><button class="btn2" onclick="closeMd()">Cancelar</button><button id="pl-ok" class="btn" onclick="prest.sl()">${x ? 'Salvar alterações' : dev ? 'Registrar devolução' : 'Lançar comprovante'}</button></div>`);
    $('#mdb').style.maxWidth = '38rem'; lancInfo();
    if (foco) setTimeout(() => { const f = el('pl-arq'); if (f) f.focus() }, 0)
  }
  /* o que este lançamento faz com o saldo do PA (só informa; nunca barra) + aviso de duplicidade e de data anterior ao PA */
  function lancInfo() {
    const p = el('pl-i'); if (!p) return; const a = PRC.pa(EDPA), dev = EDTIPO == 'devolucao'; if (!a) return;
    const x = EDIT ? PRC.L.find(l => l.id == EDIT) : null, c = PRC.calc(a), v = num(g('pl-v')), nov = isFinite(v) && v > 0 ? PRC.c(v) : 0, antes = c.saldoC + (x ? PRC.c(x.v) : 0), depois = antes - nov;
    let t = 'Saldo do PA ' + (x ? 'sem este lançamento' : 'hoje') + ': ' + brc(antes), k = 'text-slate-500';
    if (nov) { if (depois < 0) { t += ' → com este valor passa do adiantado em ' + brc(-depois) + ': o excesso fica “a reembolsar” (o lançamento não é barrado).'; k = AMB } else t += ' → com este valor o saldo fica ' + brc(depois) + (depois == 0 ? ' (prestação completa)' : '') + '.' }
    else if (antes < 0) { t += ' (já passou do adiantado)'; k = AMB }
    const dup = PRC.duplicado({ pa: a.id, tipo: EDTIPO, doc: g('pl-doc'), fav: g('pl-fav'), v: nov / 100 }, EDIT);
    if (dup && PRC.txt(g('pl-doc'))) { t = `⚠ Já existe ${dev ? 'uma devolução igual' : 'um comprovante igual'} neste PA (mesmo documento, ${dev ? 'destino' : 'favorecido'} e valor), lançado em ${dmy(dup.dl)}: confira para não lançar em duplicidade. ` + t; k = AMB }
    const d = g('pl-dl'); if (d && d < a.dp) { t += ' ⚠ A data é anterior ao pagamento do PA (' + dmy(a.dp) + '): confira.'; k = AMB }
    p.className = 'text-xs mb-3 min-h-[1rem] ' + k; p.textContent = t
  }
  function arqSel(inp) {   /* arquivo escolhido: mostra nome e tamanho (ou o problema, antes de enviar) */
    const a = el('pl-arq-i'), f0 = inp && inp.files && inp.files[0], rem = el('pl-rem'), x = EDIT ? PRC.L.find(r => r.id == EDIT) : null; if (!a) return;
    if (!f0) { a.className = 'text-xs text-slate-500 mt-1 min-h-[1rem]'; a.textContent = x && x.path ? 'Escolha um arquivo só se for trocar: o anexo atual vai para o histórico.' : ''; if (rem) rem.disabled = false; return }
    const v = PRC.validar(f0); a.className = 'text-xs mt-1 min-h-[1rem] ' + (v ? 'text-rose-500' : 'text-slate-500');
    a.textContent = v || '📎 ' + f0.name + ' · ' + PRC.tam(f0.size) + (x && x.path ? ' — substitui o anexo atual (que fica no histórico)' : '');
    if (rem) { rem.checked = false; rem.disabled = true }
  }
  async function saveL() {
    const er = erroEm('pl-e'), id = EDIT, inp = el('pl-arq'), file = (inp && inp.files && inp.files[0]) || null, vt = g('pl-v').trim(), v = num(vt), dev = EDTIPO == 'devolucao';
    const x = { pa: EDPA, tipo: EDTIPO, dl: g('pl-dl'), doc: g('pl-doc'), fav: g('pl-fav'), desc: g('pl-desc'), cat: dev ? '' : g('pl-cat'), v, file, remover: !file && !!(el('pl-rem') || {}).checked };
    if (!x.dl) return er('Informe a data do ' + (dev ? 'devolução' : 'comprovante') + '.');
    if (!isFinite(v)) return er(vt ? 'Valor inválido: informe um valor em reais (ex.: 1.250,00).' : 'Informe o valor.');
    const m = PRC.validaLanc(x, id); if (m) return er(m);
    const b = el('pl-ok'), t0 = b.textContent; b.disabled = true; b.textContent = file ? 'Enviando…' : 'Salvando…';
    try {
      if (id) await PRC.alterar(id, x); else await PRC.lancar(x);
      closeMd(); ERR = false; SEL = EDPA;
      MSG = id ? '✔ Lançamento atualizado.' : '✔ ' + (dev ? 'Devolução' : 'Comprovante') + ' de ' + brl(v) + ' lançado' + (file ? '.' : '. Anexo pendente: anexe o arquivo depois em “Sem anexo · anexar”.');
      render()
    } catch (e) { b.disabled = false; b.textContent = t0; er('Não foi possível salvar: ' + (e.message || e)) }
  }
  function delL(id) {
    const l = PRC.L.find(r => r.id == id); if (!exclui() || !l) return; const n = (l.path ? 1 : 0) + l.ant.length;
    dlg(l.tipo == 'devolucao' ? 'Excluir devolução' : 'Excluir comprovante', `Excluir ${l.tipo == 'devolucao' ? 'a devolução' : 'o comprovante'} <b>${esc(l.doc)}</b> de <b>${brl(l.v)}</b> (${dmy(l.dl)})? ${n ? (n == 1 ? 'O anexo também será apagado. ' : 'Os ' + n + ' anexos (o atual e os anteriores) também serão apagados. ') : ''}O saldo do PA volta a considerar esse valor. Esta ação não pode ser desfeita e fica registrada na Auditoria.`, async () => {
      try { await PRC.excluir(id); MSG = '✔ Lançamento excluído.'; ERR = false } catch (e2) { MSG = '⚠ ' + (e2.message || e2); ERR = true } render()
    })
  }
  function delPA(id) {
    const a = PRC.pa(id); if (!exclui() || !a) return;
    if (PRC.lancs(id).length) { dlg('Este PA não pode ser desvinculado', `O PA <b>${esc(a.ti)}</b> tem comprovantes ou devoluções lançados. Exclua antes os lançamentos dele.`); return }
    dlg('Desvincular PA', `Desvincular o PA <b>${esc(a.ti)}</b> de <b>${esc(a.resp)}</b> (${brl(a.v)}) da Prestação de Contas? O PA continua no Dashboard e pode ser vinculado de novo. Fica registrado na Auditoria.`, async () => {
      try { await PRC.desvincular(id); MSG = '✔ PA desvinculado.'; ERR = false; if (SEL == id) SEL = '' } catch (e2) { MSG = '⚠ ' + (e2.message || e2); ERR = true } render()
    })
  }
  async function atualizaPA(id) {
    const a = PRC.pa(id); if (!lanca() || !a || DASH.st != 'ok') return; const cf = PRC.confere(a, DASH.L); if (cf.st != 'dif') return;
    try { await PRC.atualizarPA(id, cf.d); MSG = '✔ PA atualizado com o que o Dashboard mostra hoje.'; ERR = false } catch (e) { MSG = '⚠ ' + (e.message || e); ERR = true } render()
  }

  /* ---------- vincular PA do Dashboard ---------- */
  async function formV() {
    if (!lanca()) return;
    if (!PRC.ok) { dlg('Prestação de Contas', esc(PRC.erro || 'Os dados ainda estão carregando. Tente de novo em instantes.')); return }
    if (!temDash()) { dlg('Vincular PA', 'A lista de PA vem do Dashboard Financeiro. Para vincular, a sua conta também precisa da permissão “Dashboard Financeiro · Visualizar o relatório”. Peça ao administrador.'); return }
    VQ = ''; VSEL = {}; VLIST = [];
    mo('<h2 class="text-lg font-bold mb-2">Vincular PA do Dashboard</h2><p class="text-sm text-slate-500" data-carregando>Lendo os PA do Dashboard…</p>'); $('#mdb').style.maxWidth = '48rem';
    await lerDash();
    if (!el('pv-q') && !document.querySelector('#mdb [data-carregando]')) return;   /* a janela foi fechada ou trocada enquanto lia */
    if (DASH.st == 'erro') { mo(`<h2 class="text-lg font-bold mb-2">Vincular PA do Dashboard</h2><p class="text-sm text-rose-500 mb-4" data-erro>${esc(DASH.erro)}</p><div class="flex justify-end"><button class="btn" onclick="closeMd()">OK</button></div>`); return }
    if (DASH.st == 'vazio') { mo('<h2 class="text-lg font-bold mb-2">Vincular PA do Dashboard</h2><p class="text-sm text-slate-500 mb-4">O Dashboard Financeiro ainda não tem uma base publicada.</p><div class="flex justify-end"><button class="btn" onclick="closeMd()">OK</button></div>'); return }
    VLIST = PRC.pendentes(DASH.L).sort((a, b) => pt(a.f, b.f) || (a.d < b.d ? 1 : a.d > b.d ? -1 : pt(a.ti, b.ti)));
    if (!VLIST.length) { mo(`<h2 class="text-lg font-bold mb-2">Vincular PA do Dashboard</h2><p class="text-sm text-slate-500 mb-4" data-nada>${DASH.L.length ? 'Todos os PA do Dashboard já estão vinculados.' : 'O Dashboard não tem lançamentos do tipo PA (adiantamento) nas saídas.'}</p><div class="flex justify-end"><button class="btn" onclick="closeMd()">OK</button></div>`); return }
    mo(`<h2 class="text-lg font-bold mb-1">Vincular PA do Dashboard</h2><p class="text-xs text-slate-500 mb-3">PA (tipo PA) dos lançamentos do Dashboard que ainda não estão na Prestação de Contas. O fornecedor do PA passa a ser o responsável pela prestação.${DASH.em ? ' Base: ' + esc(DASH.em) + '.' : ''}</p>
      <input id="pv-q" class="inp w-full mb-2" placeholder="🔍 Buscar fornecedor, título ou histórico" aria-label="Buscar PA" oninput="prest.vb(this.value)">
      <div id="pv-l" class="max-h-[52vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-200 dark:divide-slate-800"></div>
      <p id="pv-e" class="hidden text-sm text-rose-500 mt-3"></p>
      <div class="flex items-center justify-end gap-2 mt-3"><span id="pv-n" class="mr-auto text-xs text-slate-500"></span><button class="btn2" onclick="closeMd()">Cancelar</button><button id="pv-ok" class="btn" onclick="prest.vs()" disabled>Vincular</button></div>`);
    $('#mdb').style.maxWidth = '48rem'; vLista()
  }
  const vKey = d => PRC.chave(d.ti, d.pa, d.co);
  function vLista() {
    const l = el('pv-l'); if (!l) return; const q = N(VQ), L = VLIST.filter(d => !q || N([d.f, d.ti, d.pa, d.h, d.co, d.bk, fnum(d.v)].join(' ')).includes(q)), MAX = 200;
    l.innerHTML = L.slice(0, MAX).map(d => `<label class="flex items-start gap-3 px-3 py-2 cursor-pointer hover:bg-slate-500/5" data-pv="${esc(vKey(d))}"><input type="checkbox" class="mt-1" ${VSEL[vKey(d)] ? 'checked' : ''} onchange="prest.vc(this.dataset.k,this.checked)" data-k="${esc(vKey(d))}">
      <span class="min-w-0 flex-1"><span class="block font-medium break-words">${esc(d.f)}</span><span class="block text-xs text-slate-500 break-words">Título <b>${esc(d.ti)}</b>${d.pa ? '/' + esc(d.pa) : ''} · ${dmy(d.d)} · ${esc(d.h || '—')}${d.co ? ' · conta ' + esc(d.co) : ''}</span></span><span class="shrink-0 font-semibold tabular-nums">${fnum(d.v)}</span></label>`).join('')
      + (L.length > MAX ? `<div class="px-3 py-2 text-xs text-slate-500">Mostrando ${MAX} de ${L.length}: refine a busca.</div>` : '') + (L.length ? '' : '<div class="px-3 py-6 text-sm text-center text-slate-500">Nenhum PA encontrado.</div>');
    vCont()
  }
  function vCont() { const n = Object.keys(VSEL).filter(k => VSEL[k]).length, b = el('pv-ok'), t = el('pv-n'); if (b) { b.disabled = !n; b.textContent = n > 1 ? 'Vincular ' + n + ' PA' : 'Vincular' } if (t) t.textContent = n ? pl(n, 'PA marcado', 'PA marcados') + ' · ' + brl(VLIST.filter(d => VSEL[vKey(d)]).reduce((s, d) => s + PRC.c(d.v), 0) / 100) : pl(VLIST.length, 'PA disponível', 'PA disponíveis') }
  async function vincula(lista, abrir) {
    try {
      const v = await PRC.vincular(lista); ERR = false; closeMd();
      if (v.length) { const u = v.slice().sort((a, b) => a.dp < b.dp ? -1 : a.dp > b.dp ? 1 : 0).pop(); SEL = u.id; if (FR && N(FR) != N(u.resp)) FR = ''; if (FD1 && u.dp < FD1) FD1 = ''; if (FD2 && u.dp > FD2) FD2 = ''; FS = 'todos' }
      MSG = '✔ ' + pl(v.length, 'PA vinculado', 'PA vinculados') + ' à Prestação de Contas' + (abrir && v.length ? ': a prestação do PA ' + (PRC.pa(SEL) || {}).ti + ' está aberta abaixo.' : '.'); render()
    } catch (e) { const m = e.message || String(e); if (el('pv-e')) { el('pv-e').textContent = 'Não foi possível vincular: ' + m; el('pv-e').classList.remove('hidden') } else { MSG = '⚠ ' + m; ERR = true; render() } }
  }

  /* ---------- exportar: Excel (padrão visual do Consórcio, js/core/xlsx_rel.js) e PDF ---------- */
  const filtroTxt = () => [FR && 'Responsável: ' + FR, FD1 || FD2 ? 'PA de ' + (FD1 ? dmy(FD1) : '…') + ' a ' + (FD2 ? dmy(FD2) : '…') : '', FS != 'todos' && 'Situação: ' + ({ aberto: 'Em aberto', prestado: 'Prestados', reembolsar: 'A reembolsar' }[FS])].filter(Boolean);
  async function xl() {
    try {
      const L = vis(); if (!L.length) { MSG = 'Não há adiantamentos para exportar com os filtros atuais.'; ERR = true; atualiza(); return }
      const E = XR, R = PRC.resumo(L), LS = [].concat(...L.map(c => c.L.map(l => ({ l, a: c.a })))).sort((x, y) => x.a.dp < y.a.dp ? -1 : x.a.dp > y.a.dp ? 1 : pt(x.a.ti, y.a.ti) || (x.l.dl < y.l.dl ? -1 : x.l.dl > y.l.dl ? 1 : 0));
      const f = filtroTxt(), sub = [pl(L.length, 'adiantamento', 'adiantamentos'), pl(LS.length, 'lançamento', 'lançamentos'), f.length ? 'Filtros: ' + f.join(' · ') : '', 'Saldo a prestar = valor do PA − comprovantes − devoluções (negativo = a reembolsar)', 'Gerado em ' + E.hoje()].filter(Boolean).join(' · '), wb = XP.book({ titulo: ARQ });
      const ca = [
        { h: 'TÍTULO', g: c => c.a.ti, nf: 'texto', al: 'center', tot: 'TOTAL' },
        { h: 'PARCELA', g: c => c.a.pa || null, nf: 'texto', al: 'center' },
        { h: 'DATA DO PA', g: c => XP.serial(c.a.dp), nf: 'data' },
        { h: 'RESPONSÁVEL', g: c => c.a.resp, w: 1, maxW: 40 },
        { h: 'HISTÓRICO', g: c => c.a.h || null, w: 1, maxW: 48 },
        { h: 'CONTA', g: c => c.a.co || null, nf: 'texto', al: 'center' },
        { h: 'VALOR DO PA', g: c => c.a.v, nf: 'contabil', tot: 'sum' },
        { h: 'PRESTADO', g: c => c.compC / 100, nf: 'contabil', tot: 'sum' },
        { h: 'DEVOLVIDO', g: c => c.devC / 100, nf: 'contabil', tot: 'sum' },
        { h: 'SALDO A PRESTAR', g: c => c.aprC / 100, nf: 'contabil', tot: 'sum' },
        { h: 'A REEMBOLSAR', g: c => c.reembC / 100, nf: 'contabil', tot: 'sum' },
        { h: '% APRESENTADO', g: c => Math.round(c.pct * 10) / 1000, nf: 'pct', al: 'center' },
        { h: 'SITUAÇÃO', g: c => SIT[c.sit].t, al: 'center' },
        { h: 'SEM ANEXO', g: c => c.sem, nf: 'int', al: 'center', tal: 'center', tot: 'sum' }];
      const a1 = E.dados(wb, 'Adiantamentos', { titulo: ARQ, sub, rod: 'Consórcio Santa Dulce · Prestação de Contas', rows: L, hr: 8, fz: 1, cent: 1, total: L.length > 1, cols: ca }); a1.ws.o.zoom = 90;
      const cl = [
        { h: 'PA (TÍTULO)', g: x => x.a.ti, nf: 'texto', al: 'center', tot: 'TOTAL' },
        { h: 'RESPONSÁVEL', g: x => x.a.resp, w: 1, maxW: 40 },
        { h: 'DATA', g: x => XP.serial(x.l.dl), nf: 'data' },
        { h: 'TIPO', g: x => x.l.tipo == 'devolucao' ? 'Devolução' : 'Comprovante', al: 'center' },
        { h: 'TÍTULO / DOC.', g: x => x.l.doc, w: 1, maxW: 40 },
        { h: 'FAVORECIDO', g: x => x.l.fav || null, w: 1, maxW: 40 },
        { h: 'DESCRIÇÃO', g: x => x.l.desc || null, w: 1, maxW: 52 },
        { h: 'CATEGORIA', g: x => x.l.tipo == 'devolucao' ? 'Devolução' : x.l.cat || null, al: 'center' },
        { h: 'VALOR', g: x => x.l.v, nf: 'contabil', tot: 'sum' },
        { h: 'ANEXO', g: x => x.l.path ? x.l.nome : 'SEM ANEXO', w: 1, maxW: 40 }];
      const a2 = E.dados(wb, 'Lançamentos', { titulo: ARQ, sub, rod: 'Consórcio Santa Dulce · Prestação de Contas', rows: LS, hr: 8, fz: 1, cent: 1, total: LS.length > 1, cols: cl }); a2.ws.o.zoom = 90;
      void R; await saveAs(ARQ + '.xlsx', await wb.save())
    } catch (e) { MSG = '⚠ Não consegui gerar o Excel: ' + (e.message || e); ERR = true; atualiza() }
  }
  function pdf() {
    try {
      const L = vis(); if (!L.length) { MSG = 'Não há adiantamentos para exportar com os filtros atuais.'; ERR = true; atualiza(); return }
      if (typeof jspdf == 'undefined') throw new Error('Biblioteca de PDF não carregada.');
      const R = PRC.resumo(L), d = new jspdf.jsPDF('l', 'pt', 'a4'), W = d.internal.pageSize.getWidth(), X = 36, asc = s => String(s == null ? '' : s).replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018-\u201D\u2022\u20AC]/g, ''),   /* só o que as fontes padrão do PDF desenham */ f = filtroTxt(), m = c => 'R$ ' + fnum(c / 100);
      try { d.addImage(LOGO, 'PNG', X, 22, 36 * LR, 36) } catch (e) { }
      d.setFontSize(16).text('Gestão Financeira CSD · Prestação de Contas', X + 36 * LR + 14, 38);
      d.setFontSize(9).text('Posição em ' + dmy(PRC.hoje()) + (f.length ? ' · ' + f.join(' · ') : '') + ' · Gerado em ' + new Date().toLocaleString('pt-BR'), X + 36 * LR + 14, 54);
      d.autoTable({ startY: 76, theme: 'grid', margin: { left: X, right: X }, tableWidth: 520, styles: { fontSize: 8.5, cellPadding: 3 }, headStyles: { fillColor: [79, 70, 229] },
        head: [['Adiantado (PA)', 'Prestado', 'Devolvido', 'Saldo a prestar', 'A reembolsar', 'Lançamentos sem anexo']], body: [[m(R.paC), m(R.compC), m(R.devC), m(R.aprC), m(R.reembC), String(R.sem)]] });
      d.autoTable({ startY: d.lastAutoTable.finalY + 14, theme: 'grid', margin: { left: X, right: X, bottom: 40 }, styles: { fontSize: 8, cellPadding: 2.5, valign: 'middle' }, headStyles: { fillColor: [79, 70, 229] }, showFoot: 'lastPage', footStyles: { fillColor: [241, 245, 249], textColor: 0, fontStyle: 'bold' },
        head: [['Título', 'Data do PA', 'Responsável', 'Histórico', 'Valor do PA', 'Prestado', 'Devolvido', 'Saldo a prestar', '% apres.', 'Situação']],
        body: L.map(c => [c.a.ti + (c.a.pa ? '/' + c.a.pa : ''), dmy(c.a.dp), asc(c.a.resp), asc(c.a.h), fnum(c.a.v), fnum(c.compC / 100), fnum(c.devC / 100), c.reembC ? '-' + fnum(c.reembC / 100) + ' (reembolsar)' : fnum(c.aprC / 100), pc(c.pct), SIT[c.sit].t]),
        foot: [['Total', '', pl(L.length, 'adiantamento', 'adiantamentos'), '', fnum(R.paC / 100), fnum(R.compC / 100), fnum(R.devC / 100), fnum(R.aprC / 100) + (R.reembC ? ' + ' + fnum(R.reembC / 100) + ' a reembolsar' : ''), '', '']],
        columnStyles: { 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' }, 7: { halign: 'right' }, 8: { halign: 'right' } } });
      const LS = [].concat(...L.map(c => c.L.slice().sort((x, y) => x.dl < y.dl ? -1 : x.dl > y.dl ? 1 : 0).map(l => ({ l, a: c.a }))));
      if (LS.length) {
        d.addPage(); d.setFontSize(13).text('Comprovantes e devoluções', X, 40);
        d.autoTable({ startY: 52, theme: 'grid', margin: { left: X, right: X, bottom: 40 }, styles: { fontSize: 7.5, cellPadding: 2.2, valign: 'middle' }, headStyles: { fillColor: [79, 70, 229] }, showFoot: 'lastPage', footStyles: { fillColor: [241, 245, 249], textColor: 0, fontStyle: 'bold' },
          head: [['PA', 'Responsável', 'Data', 'Tipo', 'Título / doc.', 'Favorecido / descrição', 'Categoria', 'Valor', 'Anexo']],
          body: LS.map(x => [x.a.ti, asc(x.a.resp), dmy(x.l.dl), x.l.tipo == 'devolucao' ? 'Devolução' : 'Comprovante', asc(x.l.doc), asc([x.l.fav, x.l.desc].filter(Boolean).join(' — ')), asc(x.l.tipo == 'devolucao' ? 'Devolução' : x.l.cat), fnum(x.l.v), x.l.path ? 'Sim' : 'SEM ANEXO']),
          foot: [['Total', '', '', '', pl(LS.length, 'lançamento', 'lançamentos'), '', '', fnum(LS.reduce((s, x) => s + PRC.c(x.l.v), 0) / 100), R.sem ? R.sem + ' sem anexo' : '']],
          columnStyles: { 7: { halign: 'right' } } })
      }
      d.setFontSize(7).setTextColor(100).text('Saldo a prestar = valor do PA − comprovantes − devoluções. Comprovantes acima do valor do PA aparecem como “a reembolsar”. Os anexos ficam no sistema (Supabase) e abrem na tela do relatório.', X, d.internal.pageSize.getHeight() - 22, { maxWidth: W - 2 * X });
      saveAs(ARQ + '.pdf', d.output('arraybuffer'))
    } catch (e) { MSG = '⚠ Não consegui gerar o PDF: ' + ((e && e.message) || e); ERR = true; atualiza() }
  }

  /* ---------- atualização automática (outro usuário vinculou, lançou, anexou...) ---------- */
  function atual() {
    if (VIEW.classList.contains('hidden')) return; const a = document.activeElement;
    if (a && VIEW.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) { PEND = true; return } atualiza()
  }
  try {
    PRC.on(atual);
    VIEW.addEventListener('focusout', () => { if (PEND) setTimeout(() => { const a = document.activeElement; if (PEND && !(a && VIEW.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName))) { PEND = false; atualiza() } }, 80) })
  } catch (e) { }

  window.prest = {
    show() { MSG = ''; ERR = false; render(); PRC.carregar().catch(e => { if (!PRC.erro) PRC.erro = e.message || String(e) }).then(atualiza).then(() => lerDash()).then(atualiza) },
    fl(k, v) { if (k == 'r') FR = v; else if (k == 'd1') FD1 = v; else if (k == 'd2') FD2 = v; else if (k == 's') FS = v; render() },
    lm() { FR = FD1 = FD2 = ''; FS = 'todos'; render() },
    sel(id) { if (!PRC.pa(id)) return; SEL = id; atualiza(); const e = VIEW.querySelector('[data-detalhe]'); if (e && e.scrollIntoView) { try { e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) } catch (x) { } } },
    hist(id) { ABRE[id] = !ABRE[id]; atualiza() },
    nl: tipo => formL(tipo), el: (id, foco) => formL(null, id, foco), sl: saveL, li: lancInfo, pa: arqSel, xe: delL, dv: delPA, ua: atualizaPA,
    vf(i) { const n = num(i.value); if (isFinite(n) && n > 0) i.value = fnum(n) },
    vn: formV, vb(q) { VQ = q; vLista() }, vc(k, on) { if (on) VSEL[k] = true; else delete VSEL[k]; vCont() },
    vs() { const L = VLIST.filter(d => VSEL[vKey(d)]); if (L.length) vincula(L, false) },
    vm() { const S = semVinc(); if (S.length) vincula(S, true) },
    ver, dl, xl, pdf, _r: render
  };
})();
