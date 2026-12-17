/* Módulo "Seguros" · cadastro das empresas e dos tipos de seguro sob responsabilidade de cada uma + PAGAMENTOS REALIZADOS com comprovante.
   • Aba "Empresas": código, razão social completa, CNPJ (numérico ou alfanumérico, conferido pelos dígitos verificadores), os TIPOS DE SEGURO de cada empresa
     (marque na lista ou digite um tipo novo), situação (Ativa/Inativa) e a OBSERVAÇÃO DE CADA TIPO. Empresa com pagamentos não pode ser excluída: marque como Inativa (sai da lista de novos pagamentos; o histórico fica).
     OBSERVAÇÃO POR TIPO DE SEGURO: cada linha (empresa × tipo) tem a sua observação, escrita na janela da empresa (um campo para cada tipo marcado) ou ao acrescentar o tipo, e mostrada embaixo do
     tipo; a de um tipo não aparece nos outros, mesmo sendo a mesma empresa (também no Excel e na busca). A empresa SEM tipo tem uma observação só, na linha "nenhum tipo cadastrado"; ao ganhar o
     primeiro tipo ela passa para ele. Retirar um tipo leva a observação dele junto (a confirmação avisa). Sem o supabase/seguros-obs-tipo.sql no banco vale a observação única por empresa de antes
     (a janela avisa que falta rodar o arquivo).
     VALOR TOTAL DO CONTRATO, TOTAL PAGO E SALDO A PAGAR: três colunas em cada linha (empresa × tipo). O VALOR TOTAL DO CONTRATO é informado por tipo (na janela da empresa, ao cadastrar/editar, ou em
     "＋ Tipo de seguro"; quem tem seg.lancar também pode clicar em "informar" na própria linha). O TOTAL PAGO é a soma dos pagamentos realizados que o financeiro lança em "Pagamentos realizados" para
     aquela empresa e aquele tipo (nada é digitado duas vezes) e o SALDO A PAGAR é contrato − pago (negativo = "pago a maior", só um aviso: o pagamento não é barrado). Pagamento SEM tipo não abate o
     contrato de nenhum tipo. Tipo sem valor de contrato mostra "—" no contrato e no saldo e não entra nos totais de saldo. Sem o supabase/seguros-valor-contrato.sql no banco a tabela mostra só o
     total pago, com o aviso de que falta rodar o arquivo.
     UMA LINHA POR TIPO DE SEGURO: a empresa é cadastrada uma vez e aparece em tantas linhas quantos forem os seus tipos (ex.: 3 tipos = 3 linhas), cada uma com os seus
     pagamentos e totais. Para dar outro tipo a uma empresa que já existe: "＋ Tipo de seguro" (barra de cima ou botão da linha) — não precisa recadastrar. "Excluir" numa linha
     retira aquele tipo (só se ele não tiver pagamentos); um tipo com pagamentos não pode ser retirado (o banco também recusa).
     LISTA DE TIPOS das janelas "＋ Tipo de seguro" e "Nova/Editar empresa": é a lista do banco (public.seguros_tipos, supabase/seguros-tipos.sql), a mesma para todos os usuários, mais os tipos que as
     empresas usam. Cada tipo que NENHUMA empresa usa tem o 🗑 "excluir da lista" (só com seg.excluir; a confirmação aparece na própria janela). Tipo em uso não sai da lista: primeiro se
     retira o tipo das empresas. Excluir da lista não mexe em empresa nem em pagamento e fica na Auditoria. Tipo digitado em "Outro tipo" entra na lista quando a empresa é salva.
     Sem o seguros-tipos.sql a lista é a de antes (tipos em uso + 8 sugestões), sem o 🗑, e a janela avisa que falta rodar o arquivo.
   • Aba "Pagamentos realizados": a EMPRESA é escolhida numa LISTA SUSPENSA com as empresas cadastradas (razão social — código), depois o tipo de seguro (da própria empresa), a data,
     o VALOR PAGO, o Nº DA PARCELA e o COMPROVANTE (PDF, PNG, JPG ou WEBP, até 10 MB) com 👁 Visualizar (abre na tela) e ⬇ Baixar. Sem comprovante o pagamento fica "pendente" e pode ser anexado depois.
     Trocar o comprovante não apaga o anterior: ele vai para o histórico (🕘) e continua disponível para visualizar e baixar.
   • Avisa quando o pagamento parece repetido (mesma empresa, tipo, parcela e valor) ou quando a parcela já tem outro pagamento.
   • Cartões no topo (pedido DM: saíram os de Empresas, Tipos de seguro e Pagamentos; ficam [Valor dos contratos] · Total pago · [Saldo a pagar] — os dois entre colchetes na aba Empresas, com o valor do contrato no banco)
     e, embaixo deles, o GRÁFICO DE BARRAS "Avanço de pagamento por categoria de seguro" (pedidos DM, DN, DO e DP): UMA BARRA HORIZONTAL PARA CADA CATEGORIA (tipo de seguro, com o fornecedor entre parênteses) que tem valor de
     contrato, mostrando quanto do valor total do contrato já foi pago, em % (SEG.avancoLinhas; a mesma conta do "% do contrato já pago" do cartão Saldo a pagar: pagamento a maior não passa de 100%; a barra de 100% fica verde).
     Sem legenda nem avisos de texto (pedido DP). O gráfico só existe na aba Empresas e segue os filtros da tela (empresa, tipo, situação e busca); a aba Pagamentos realizados não tem gráfico. E o Excel
     (HISTORICO_PAGAMENTOS_CSD_SEGUROS.xlsx: abas Empresas — uma linha por tipo, com contrato, total pago e saldo — e Pagamentos; sem as colunas de observação, comprovante e registro) seguem os filtros da aba aberta.
   Dados em js/core/seguros_dados.js (SEG → public.seguros_empresas, public.seguros_pagamentos e o bucket privado seguros-comprovantes). Regras reais no banco (RLS, supabase/seguros.sql):
   seg.ver vê/visualiza/baixa/exporta · seg.lancar cadastra e edita empresas e registra/edita pagamentos e comprovantes · seg.excluir exclui. A Auditoria é gravada pelo próprio banco.
   MÓDULO ISOLADO: usa de js/core: $, N, PERM, mo/closeMd/dlg (usuarios.js), saveAs, SEG, NFV (nf_visualizador.js), XR/XP (Excel). */
(() => {
  'use strict';
  const VIEW = document.querySelector('[data-view="seguros"]'); if (!VIEW) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    dmy = iso => iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) + '/' + String(iso).slice(0, 4) : '',
    dh = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) },
    brl = n => ((+n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
    fnum = n => n == null || isNaN(n) ? '' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    /* valor digitado em reais ("12.160.667,52", "12160667,52", "12160667.52", "R$ 1.234,56") → número com 2 casas; NaN se não for um valor */
    num = t => { let x = String(t == null ? '' : t).replace(/R\$|\s/g, ''); if (!x) return NaN; if (x.includes(',')) x = x.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, ''); return /^\d+(\.\d+)?$/.test(x) ? Math.round(parseFloat(x) * 100) / 100 : NaN },
    pt = (a, b) => String(a == null ? '' : a).localeCompare(String(b == null ? '' : b), 'pt-BR', { numeric: true, sensitivity: 'base' }),
    pl = (n, s, p) => n + ' ' + (n == 1 ? s : p),
    el = id => document.getElementById(id), g = id => (el(id) || {}).value || '', ck = id => !!(el(id) || {}).checked;

  /* ---------- cartões de indicador (mesmo padrão visual de Contas a Receber e do Dashboard) ---------- */
  const SV = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`,
    IP = {
      recibo: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
      contrato: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
      saldo: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>'
    },
    TOM = { ver: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400', azul: 'bg-sky-500/15 text-sky-600 dark:text-sky-300', amb: 'bg-amber-500/15 text-amber-600 dark:text-amber-400', ind: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300' },
    kp = (id, t, v, ic, tom, s, tt) => `<div class="card py-4 min-w-0 flex flex-col justify-center" data-kpi="${id}"${tt ? ` title="${esc(tt)}"` : ''}><div class="w-full" style="container-type:inline-size"><div class="flex items-center gap-2.5"><span class="shrink-0 w-10 h-10 rounded-xl grid place-items-center ${TOM[tom]}">${SV(IP[ic])}</span><div class="min-w-0 break-words font-extrabold uppercase tracking-wide leading-tight text-[13px] text-slate-700 dark:text-slate-200" style="font-size:clamp(.78rem,7.4cqw,1.04rem)">${t}</div></div><div class="font-bold mt-3 whitespace-nowrap tabular-nums leading-tight text-xl" data-v style="font-size:clamp(.8rem,10.2cqw,1.6rem)">${v}</div>${s ? `<div class="text-xs text-slate-500 mt-1" data-s>${s}</div>` : ''}</div></div>`,
    SI = d => `<svg viewBox="0 0 16 16" width="12" height="12" class="inline-block align-[-1px] mr-0.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`,
    /* situação da empresa: ícone + rótulo (a cor nunca é o único sinal) */
    SIT = {
      ativa: { t: 'Ativa', i: SI('<path d="m3 8.6 3.2 3.2L13 4.8"/>'), c: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' },
      inativa: { t: 'Inativa', i: SI('<path d="M4 8h8"/>'), c: 'bg-slate-500/15 text-slate-600 dark:text-slate-300' }
    },
    AMB = 'text-amber-600 dark:text-amber-400',
    /* o que aparece no lugar do tipo nas linhas "virtuais" (a empresa sem tipo cadastrado, pagamentos sem tipo e pagamentos de um tipo que saiu do cadastro) */
    ROT = { vazio: 'nenhum tipo cadastrado', sem: 'sem tipo informado', velho: 'não consta mais no cadastro' },
    SEMT = '__sem__',   /* valor do filtro "Sem tipo informado" */
    TXT_COMP = { carregando: 'Carregando o comprovante…', falhaAbrir: 'Não foi possível abrir o comprovante', falhaBaixar: 'Não consegui baixar o comprovante', falhaCarregar: 'Não consegui carregar o comprovante' };

  /* TAB = 'emp' | 'pag' · FQ busca · FE empresa · FT tipo de seguro (comuns às duas abas) · FS situação (só Empresas) · FD1/FD2 data do pagamento e FC comprovante (só Pagamentos)
     EDIT = id da empresa/pagamento aberto na janela · ABRE = pagamentos com o histórico de comprovantes aberto
     LIN = as linhas (empresa × tipo) que estão na tela (os botões das linhas apontam para o índice delas) · TIPO0 = tipo já escolhido ao abrir "＋ Pagamento" numa linha
     XT = tipos digitados na janela "＋ Tipo de seguro" e XE = os da janela "Nova/Editar empresa" (ainda não gravados: ficam na lista enquanto a janela está aberta)
     XC = tipo que espera a confirmação do 🗑 "excluir da lista" na janela aberta
     NT / NN = observações digitadas nas janelas "Nova/Editar empresa" e "＋ Tipo de seguro" (chave do tipo → texto; '' = observação da empresa sem tipo): marcar, desmarcar e marcar de novo não perde o texto
     VT / VN = o mesmo para o VALOR DO CONTRATO digitado (chave do tipo → texto como foi digitado, ex.: "1.250.000,00") */
  let TAB = 'emp', FQ = '', FE = '', FT = '', FS = '', FD1 = '', FD2 = '', FC = '', MSG = '', ERR = false, LIM = 100, EDIT = null, PEND = false, ABRE = {}, LIN = [], TIPO0 = '', XT = [], XE = [], XC = '', NT = {}, NN = {}, VT = {}, VN = {};
  try { const s = JSON.parse(localStorage.getItem('csd_seguros_v1') || '{}'); if (s.tab == 'emp' || s.tab == 'pag') TAB = s.tab } catch (e) { }
  const salva = () => { try { localStorage.setItem('csd_seguros_v1', JSON.stringify({ tab: TAB })) } catch (e) { } },
    lanca = () => PERM.tem('seg.lancar'), exclui = () => PERM.tem('seg.excluir'), pode = () => PERM.tem('seg.ver');

  /* ---------- dados filtrados ---------- */
  const hit = (blob, q) => { /* a busca ignora acento e maiúsculas; o CNPJ vale com ou sem pontuação */
    if (!q) return true; const b = N(blob); if (b.includes(q)) return true;
    const a = q.replace(/[^0-9a-z]/g, ''); return a.length > 2 && b.replace(/[^0-9a-z]/g, '').includes(a)
  };
  const emp = id => SEG.empresa(id) || { id, cod: '?', razao: '(empresa não encontrada)', cnpj: '', tipos: [], ativo: false },
    usados = () => SEG.tiposNorm([].concat(...SEG.E.map(e => e.tipos), SEG.P.map(p => p.tipo).filter(Boolean))).sort(pt),
    somaC = L => L.reduce((t, p) => t + SEG.c(p.v), 0) / 100,
    ultimo = L => L.reduce((m, p) => p.dp > m ? p.dp : m, '');
  /* aba Empresas: UMA LINHA POR TIPO DE SEGURO de cada empresa (SEG.linhasTodas). Os filtros valem por linha: o tipo escolhido mostra só as linhas desse tipo; a busca acha a
     empresa (todas as linhas dela) ou o tipo (só as linhas dele) */
  function linhasVis() {
    const q = N(FQ), ft = N(FT);
    return SEG.linhasTodas().filter(l => {
      const e = l.e;
      return (!FE || e.id == FE) && (!FT || (FT == SEMT ? !l.tipo : N(l.tipo) == ft)) && (!FS || (FS == 'ativa') == e.ativo)
        && hit([e.cod, e.razao, e.cnpj, SEG.cnpjFmt(e.cnpj), l.tipo, l.vc != null ? fnum(l.vc) : '', SEG.obsOk ? l.obs : e.obs, e.ativo ? 'ativa' : 'inativa'].join(' '), q)
    })
  }
  /* as empresas (sem repetir, na ordem) das linhas dadas */
  const empresasDe = L => { const v = new Set(); return L.filter(l => !v.has(l.e.id) && v.add(l.e.id)).map(l => l.e) };
  function pagVis() {
    const q = N(FQ), ft = N(FT);
    return SEG.P.filter(p => {
      const e = emp(p.emp);
      return (!FE || p.emp == FE) && (!FT || (FT == SEMT ? !p.tipo : N(p.tipo) == ft)) && (!FD1 || p.dp >= FD1) && (!FD2 || p.dp <= FD2) && (!FC || (FC == 'com') == !!p.path)
        && hit([e.cod, e.razao, e.cnpj, SEG.cnpjFmt(e.cnpj), p.tipo, 'parcela ' + p.parc, dmy(p.dp), fnum(p.v), p.obs, p.nome, p.path ? '' : 'pendente', p.cn, p.an].join(' '), q)
    }).sort((a, b) => a.dp < b.dp ? 1 : a.dp > b.dp ? -1 : a.ce < b.ce ? 1 : a.ce > b.ce ? -1 : 0)
  }

  document.addEventListener('report-sort',e=>{if(e.detail?.key==='seguros-emp'||e.detail?.key==='seguros-pag')atualiza()});
  /* ---------- tela ---------- */
  function head() {
    const e = TAB == 'emp';
    return `<div class="flex flex-wrap items-center gap-2"><div class="mr-auto min-w-0"><h1 class="text-2xl font-bold leading-tight">Seguros</h1>
      <p class="text-sm text-slate-500">Empresas, tipos de seguro sob responsabilidade de cada uma, valor do contrato, pagamentos realizados com comprovante e saldo a pagar</p></div>
      <div class="flex flex-wrap items-center gap-2 ml-auto">
        ${lanca() ? `<button class="${e ? 'btn' : 'btn2'}" data-act="nova-empresa" onclick="seguros.ne()">＋ Nova empresa</button><button class="btn2" data-act="novo-tipo" title="Acrescentar outro tipo de seguro a uma empresa já cadastrada (cada tipo vira uma linha)" onclick="seguros.nt()">＋ Tipo de seguro</button><button class="${e ? 'btn2' : 'btn'}" data-act="novo-pagamento" onclick="seguros.np()">＋ Registrar pagamento</button>` : ''}
        ${!e && pode() ? `<button class="btn2" data-act="zip-comp" title="Baixa em um arquivo ZIP os comprovantes anexados dos pagamentos que estão filtrados na tela (período, empresa, tipo...)" onclick="seguros.zip()"${ZP ? ' disabled' : ''}>${zRot()}</button>` : ''}
        <button class="btn2" data-act="excel" onclick="seguros.xl()">Excel</button></div></div>
      <div id="sg-msg"></div><div id="sg-tabs"></div>`
  }
  const tabsHtml = () => `<div class="flex flex-wrap gap-2" role="tablist">${[['emp', '🏢', 'Empresas', SEG.E.length], ['pag', '💳', 'Pagamentos realizados', SEG.P.length]].map(t =>
    `<button role="tab" aria-selected="${TAB == t[0]}" data-tab-btn="${t[0]}" class="${TAB == t[0] ? 'btn' : 'btn2'}" onclick="seguros.tab('${t[0]}')"><span aria-hidden="true">${t[1]}</span> ${t[2]}${SEG.ok ? ` <span class="opacity-75 tabular-nums" data-n>(${t[3]})</span>` : ''}</button>`).join('')}</div>`;
  function filtros() {
    const e = TAB == 'emp', ES = SEG.E.slice().sort((a, b) => pt(a.razao, b.razao) || pt(a.cod, b.cod)), T = usados();
    if (FT && FT != SEMT && !T.some(t => N(t) == N(FT))) T.push(FT);
    /* "Sem tipo informado": a opção só aparece quando existe empresa sem tipo cadastrado ou pagamento sem tipo (ou quando já está escolhida) */
    const temSem = FT == SEMT || SEG.P.some(p => !p.tipo) || (e && SEG.E.some(x => !x.tipos.length));
    const ring = on => on ? 'ring-2 ring-amber-500' : '';
    return `<div class="card"><div class="flex flex-wrap items-center gap-2">
      <input id="sg-q" class="inp" style="flex:2 1 250px;min-width:200px" aria-label="Buscar" title="${e ? 'Busca por código, razão social, CNPJ (com ou sem pontuação), tipo de seguro, valor do contrato ou observação' : 'Busca por empresa, CNPJ, tipo, parcela, valor, nome do comprovante, observação ou responsável'}" placeholder="${e ? '🔍 Buscar código, razão social, CNPJ ou tipo' : '🔍 Buscar empresa, CNPJ, tipo, parcela, valor…'}" value="${esc(FQ)}" oninput="seguros.q(this.value)">
      <select id="sg-fe" class="inp ${ring(FE)}" style="flex:1 1 200px;min-width:170px;max-width:320px" title="Empresa" aria-label="Empresa" onchange="seguros.fl('e',this.value)"><option value="">Todas as empresas</option>${ES.map(x => `<option value="${esc(x.id)}" ${x.id == FE ? 'selected' : ''}>${esc(x.razao)} — ${esc(x.cod)}${x.ativo ? '' : ' (inativa)'}</option>`).join('')}</select>
      <select id="sg-ft" class="inp ${ring(FT)}" style="flex:1 1 170px;min-width:150px;max-width:240px" title="Tipo de seguro" aria-label="Tipo de seguro" onchange="seguros.fl('t',this.value)"><option value="">Todos os tipos</option>${T.map(t => `<option value="${esc(t)}" ${N(t) == N(FT) ? 'selected' : ''}>${esc(t)}</option>`).join('')}${temSem ? `<option value="${SEMT}" ${FT == SEMT ? 'selected' : ''}>— sem tipo informado —</option>` : ''}</select>
      ${e ? `<select id="sg-fs" class="inp ${ring(FS)}" style="flex:1 1 160px;min-width:150px;max-width:200px" title="Situação" aria-label="Situação" onchange="seguros.fl('s',this.value)"><option value="">Todas as situações</option><option value="ativa" ${FS == 'ativa' ? 'selected' : ''}>Ativas</option><option value="inativa" ${FS == 'inativa' ? 'selected' : ''}>Inativas</option></select>`
        : `<label class="flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap">Pago de <input id="sg-d1" type="date" class="inp ${ring(FD1)}" style="width:9.25rem" title="Data do pagamento: de" aria-label="Data do pagamento: de" value="${esc(FD1)}" onchange="seguros.fl('d1',this.value)"></label>
      <label class="flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap">até <input id="sg-d2" type="date" class="inp ${ring(FD2)}" style="width:9.25rem" title="Data do pagamento: até" aria-label="Data do pagamento: até" value="${esc(FD2)}" onchange="seguros.fl('d2',this.value)"></label>
      <select id="sg-fc" class="inp ${ring(FC)}" style="flex:1 1 170px;min-width:160px;max-width:210px" title="Comprovante" aria-label="Comprovante" onchange="seguros.fl('c',this.value)"><option value="">Todos os comprovantes</option><option value="com" ${FC == 'com' ? 'selected' : ''}>Com comprovante</option><option value="sem" ${FC == 'sem' ? 'selected' : ''}>Comprovante pendente</option></select>`}
      <button class="btn2" data-act="limpar" onclick="seguros.lm()">Limpar</button></div></div>`
  }
  function render() {
    VIEW.innerHTML = head() + filtros() + `<div id="sg-k" class="grid grid-cols-2 lg:grid-cols-4 gap-3"></div><div id="sg-g"></div><div class="card"><div id="sg-t" class="overflow-x-auto"></div></div>`;
    zeraGrafico();   /* o HTML foi refeito: o gráfico antigo ficou sem a tela dele */
    atualiza()
  }
  /* repinta abas, cartões e tabela com os filtros atuais (não recria os campos de filtro: não perde o foco de quem está digitando) */
  function atualiza() {
    const k = el('sg-k'); if (!k) return;
    const tb = el('sg-tabs'), msg = el('sg-msg'); if (tb) tb.innerHTML = tabsHtml();
    if (msg) msg.innerHTML = MSG ? `<div class="text-sm rounded-lg px-3 py-2 mt-2 ${ERR ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'}" data-msg>${esc(MSG)}</div>` : '';
    if (!SEG.ok) {
      k.innerHTML = kp('total', 'Total pago', '…', 'recibo', 'ver', SEG.erro ? 'indisponível' : 'carregando…'); const g0 = el('sg-g'); if (g0) { g0.innerHTML = ''; zeraGrafico() }
      const box = el('sg-t'); if (box) box.innerHTML = SEG.erro ? `<div class="py-10 text-center text-slate-500" data-erro><div class="text-4xl mb-2">⚠️</div><p class="font-semibold">Não consegui carregar os Seguros</p><p class="text-sm mt-1 max-w-xl mx-auto">${esc(SEG.erro)}</p></div>` : '<div class="py-10 text-center text-slate-500">Carregando…</div>';
      return
    }
    cards(k); avanco(); const box = el('sg-t'); if (box) { if (TAB == 'emp') tabEmp(box); else tabPag(box) }
  }
  function cards(k) {
    const e = TAB == 'emp'; let P, LS = [];
    /* Empresas: os números seguem as LINHAS mostradas (com o filtro de tipo, só os pagamentos desse tipo) · Pagamentos: seguem os pagamentos filtrados */
    if (e) { LS = linhasVis(); P = [].concat(...LS.map(l => l.pags)) } else P = pagVis();
    const tot = somaC(P), ult = ultimo(P), vc = e && SEG.vcOk, R = vc ? SEG.resumo(LS) : null;
    k.className = 'grid grid-cols-2 gap-3 ' + (vc ? 'lg:grid-cols-3' : 'lg:grid-cols-4');   /* aba Empresas com o valor do contrato no banco: 3 cartões (Valor dos contratos, Total pago, Saldo a pagar) */
    k.innerHTML = ''
      + (vc ? kp('contrato', 'Valor dos contratos', R.nCtr ? brl(R.ctrC / 100) : '—', 'contrato', 'ind', R.nCtr ? pl(R.nCtr, 'tipo com contrato', 'tipos com contrato') + (R.nSem ? ` · <span class="${AMB}">${R.nSem} sem valor</span>` : '') : (R.nSem ? `<span class="${AMB}">nenhum valor informado</span>` : 'nenhum tipo mostrado'), 'Soma do valor total do contrato dos tipos mostrados (só os que têm valor informado)') : '')
      + kp('total', 'Total pago', brl(tot), 'recibo', 'ver', ult ? 'último pagamento em ' + dmy(ult) : 'nenhum pagamento', 'Soma dos valores pagos' + (e ? ' pelas empresas mostradas' : ' nos filtros atuais'))
      + (vc ? kp('saldo', 'Saldo a pagar', R.nCtr ? brl(R.saldoC / 100) : '—', 'saldo', 'amb', saldoSub(R), 'Valor total dos contratos − total pago, só dos tipos que têm valor de contrato informado') : '')
  }
  /* ---------- gráfico de BARRAS: AVANÇO DE PAGAMENTO POR CATEGORIA DE SEGURO (pedidos DM, DN, DO e DP) ----------
     Uma barra horizontal para cada CATEGORIA de seguro (empresa × tipo, com o fornecedor entre parênteses) que tem valor de contrato: quanto do valor total do contrato já foi pago, em % (SEG.avancoLinhas; a mesma regra do
     cartão Saldo a pagar: pagamento a maior não passa de 100%). A barra que chegou a 100% fica verde, com ✔. As categorias SEM valor de contrato não aparecem (não dá para medir o avanço); o gráfico não leva legenda nem avisos de texto (pedido DP).
     Em cima do gráfico, o % do total geral (a soma dos contratos): o mesmo do cartão Saldo a pagar. Só existe na aba Empresas e segue todos os filtros da tela; na aba "Pagamentos realizados" não há gráfico. */
  let CHT = null;
  const zeraGrafico = () => { if (CHT) { try { CHT.destroy() } catch (e) { } CHT = null } },
    pcf = v => (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 1 }) + '%',
    pc2 = v => (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%',
    corte = (t, n) => { t = String(t); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t },
    /* nome curto do fornecedor para o rótulo: a razão social até a primeira palavra genérica (Seguros, S.A., Ltda…): "Zurich Minas Brasil Seguros S.A." → "Zurich Minas Brasil" · o nome completo fica no balão */
    GEN = new Set(['SEGUROS', 'SEGURO', 'SEGURADORA', 'SEGURADORAS', 'COMPANHIA', 'CIA', 'CIA.', 'S.A.', 'S.A', 'S/A', 'SA', 'LTDA', 'LTDA.', 'EIRELI', 'ME', 'EPP', 'CORRETORA', 'CORRETORES', 'RESSEGURADORA', 'RESSEGUROS']),
    curto = r => { const o = []; for (const w of String(r || '').trim().split(/\s+/).filter(Boolean)) { if (o.length && GEN.has(w.toUpperCase().replace(/,$/, ''))) break; o.push(w.replace(/,$/, '')) } return o.join(' ') || String(r || '') },
    rotulo = b => corte(b.tipo, 38) + ' (' + corte(curto(b.e.razao), 24) + ')';
  function avanco() {
    const box = el('sg-g'); if (!box) return; const animar = !CHT; zeraGrafico();
    if (TAB != 'emp') { box.innerHTML = ''; return }   /* aba Pagamentos realizados: sem gráfico */
    const cab = (x, t) => `<div class="card" data-avanco="${x}"><div class="flex flex-wrap items-start gap-x-4 gap-y-1"><div class="mr-auto min-w-0"><h2 class="font-semibold">Avanço de pagamento por categoria de seguro</h2></div>${t || ''}</div>`;
    if (!SEG.vcOk) { box.innerHTML = lanca() ? cab('sem-sql') + `<p class="text-sm mt-3 ${AMB}" data-av-aviso>⚠ Para acompanhar o avanço em %, rode o arquivo supabase/seguros-valor-contrato.sql no Supabase (SQL Editor) e informe o valor total do contrato de cada tipo de seguro.</p></div>` : ''; return }
    const LS = linhasVis(), R = SEG.resumo(LS), A = SEG.avanco(LS), B = SEG.avancoLinhas(LS).barras;
    if (!R.nCtr) { box.innerHTML = cab('sem-contrato') + `<p class="text-sm mt-3 text-slate-500" data-av-aviso>${lanca() ? 'Informe o valor total do contrato de pelo menos um tipo de seguro (botão “informar” na linha do tipo, ou ao editar a empresa) para acompanhar o avanço dos pagamentos em %.' : 'Nenhum tipo de seguro com valor de contrato informado nos filtros atuais.'}</p></div>`; return }
    const tudo = !A.pendC, n = B.length,
      res = `<div class="text-right shrink-0" data-av-res><div class="text-2xl font-extrabold tabular-nums leading-tight ${tudo ? 'text-emerald-600 dark:text-emerald-400' : ''}" data-av-pct>${pcf(A.pct)} pago</div></div>`;
    box.innerHTML = cab('ok', res) + `<div class="relative mt-3" style="height:${Math.max(220, 40 * n + 90)}px"><canvas id="sg-av" role="img" aria-label="${esc('Gráfico de barras do avanço de pagamento por categoria de seguro: ' + pl(n, 'categoria', 'categorias') + ', ' + pcf(A.pct) + ' do total a pagar já pago')}"></canvas></div></div>`;
    const cv = el('sg-av'); if (!cv) return;
    try {
      const dk = document.documentElement.classList.contains('dark'), tx = dk ? '#cbd5e1' : '#334155', gr = dk ? '#334155' : '#e2e8f0', AZ = dk ? '#3987e5' : '#0F62AC', VD = dk ? '#34d399' : '#059669';
      CHT = new Chart(cv, { type: 'bar', data: { labels: B.map(rotulo), datasets: [{ label: 'Percentual pago (%)', data: B.map(b => b.pct), backgroundColor: B.map(b => b.quitado ? VD : AZ), barPercentage: 0.8, categoryPercentage: 1 }] },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: animar ? undefined : false, layout: { padding: { right: 84 } },
          plugins: { legend: { display: false },
            datalabels: { anchor: 'end', align: 'end', offset: 4, clamp: false, color: tx, font: { size: 12, weight: '700' }, formatter: (v, c) => pc2(v) + (B[c.dataIndex] && B[c.dataIndex].quitado ? ' ✔' : '') },
            tooltip: { callbacks: {
              title: it => { const b = it.length ? B[it[0].dataIndex] : null; return b ? [b.tipo, b.e.razao] : '' },
              label: c => { const b = B[c.dataIndex]; return ['Pago: ' + brl(b.dentroC / 100) + ' de ' + brl(b.vcC / 100) + ' (' + pc2(b.pct) + ')', b.pendC ? 'Falta pagar: ' + brl(b.pendC / 100) : '✔ total do contrato pago'].concat(b.maisC ? ['Pago a maior: ' + brl(b.maisC / 100)] : [], [b.n ? pl(b.n, 'pagamento', 'pagamentos') + ' · último em ' + dmy(b.ult) : 'nenhum pagamento ainda']) } } } },
          scales: { x: { min: 0, max: 100, title: { display: true, text: 'Percentual pago (%)', color: tx, font: { size: 12 } }, ticks: { stepSize: 10, color: tx, font: { size: 11 } }, grid: { color: gr, borderDash: [4, 4] } },
            y: { grid: { display: false }, ticks: { color: tx, autoSkip: false, font: { size: 12 } } } } } })
    } catch (e) { zeraGrafico(); const m = el('sg-g'); if (m) m.insertAdjacentHTML('beforeend', '<p class="text-xs text-slate-500 mt-1">Não consegui desenhar o gráfico agora. Atualize a página (Ctrl+F5).</p>') }
  }
  /* legenda do cartão "Saldo a pagar": quanto do contrato já foi pago e os tipos pagos a maior */
  function saldoSub(R) {
    if (!R.nCtr) return R.nSem ? 'informe o valor dos contratos' : 'nenhum contrato nos filtros';
    const pct = Math.min(100, Math.floor(R.dentroC * 100 / R.ctrC)), t = [];
    if (!R.pendC) t.push('✔ tudo pago'); else t.push(pct + '% do contrato já pago');
    if (R.nMais) t.push(`<span class="${AMB}">⚠ ${pl(R.nMais, 'tipo pago a maior', 'tipos pagos a maior')}</span>`);
    return t.join(' · ')
  }
  const vazio = (ic, t, x, btn) => `<div class="py-10 text-center text-slate-500"><div class="text-4xl mb-2">${ic}</div><p class="font-semibold">${t}</p><p class="text-sm mt-1 max-w-xl mx-auto">${x}</p>${btn || ''}</div>`,
    mais = n => `<div class="text-center mt-3"><button class="btn2" data-act="mais" onclick="seguros.mais()">Mostrar mais (${n})</button></div>`;

  /* ---------- tabela: empresas ---------- */
  const sit = e => { const s = SIT[e.ativo ? 'ativa' : 'inativa']; return `<span class="px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${s.c}" data-sit="${e.ativo ? 'ativa' : 'inativa'}">${s.i}${s.t}</span>` };
  /* célula "Saldo a pagar" (contrato − total pago). Sem contrato informado: "—". Quitado e pago a maior levam ícone + texto: a cor nunca é o único sinal */
  function saldoHtml(l) {
    if (l.saldoC == null) return '<span class="text-slate-400">—</span>';
    if (l.saldoC < 0) return `<div class="font-semibold tabular-nums whitespace-nowrap ${AMB}">${brl(l.saldo)}</div><div class="text-[11px] ${AMB}" data-st="mais">⚠ pago a maior</div>`;
    if (l.saldoC == 0) return `<div class="font-semibold tabular-nums whitespace-nowrap">${brl(0)}</div><div class="text-[11px] text-emerald-600 dark:text-emerald-400" data-st="quitado">✔ quitado</div>`;
    return `<div class="font-semibold tabular-nums whitespace-nowrap">${brl(l.saldo)}</div><div class="text-[11px] text-slate-500" data-st="aberto">${Math.floor(l.c * 100 / l.vcC)}% pago</div>`
  }
  /* uma linha da tabela = um tipo de seguro de uma empresa (l = linha de SEG.linhas + .e; i = índice em LIN; ini = primeira linha da empresa na tela) */
  function linhaEmp(l, i, ini) {
    const e = l.e, mu = ini ? '' : ' text-slate-500 dark:text-slate-400', k = l.kind, vc = SEG.vcOk, X = vc ? 'px-2' : 'px-3';   /* com as colunas de valor o espaçamento é menor e a situação vai embaixo do código: a tabela precisa caber em 1280px */
    /* o tipo: chip azul (tipo cadastrado) · chip âmbar (tipo que saiu do cadastro) · texto âmbar (sem tipo cadastrado / pagamentos sem tipo) */
    const nw = String(l.tipo).length <= (vc ? 24 : 30) ? ' whitespace-nowrap' : '';   /* tipo curto não quebra em duas linhas; tipo bem longo quebra */
    const tipo = k == 'tipo' ? `<span class="inline-block px-2 py-0.5 rounded-xl text-xs bg-sky-500/15 text-sky-700 dark:text-sky-300${nw}" data-tipo>${esc(l.tipo)}</span>`
      : k == 'velho' ? `<span class="inline-block px-2 py-0.5 rounded-xl text-xs bg-amber-500/15 text-amber-700 dark:text-amber-400${nw}" data-tipo data-velho>${esc(l.tipo)}</span><div class="text-[11px] ${AMB}">${ROT.velho}</div>`
      : `<span class="text-xs ${AMB}" ${k == 'vazio' ? 'data-sem-tipo' : 'data-sem-info'}>${ROT[k]}</span>`;
    /* telas estreitas (< 1280px): a coluna do tipo pode ficar fora da vista (a tabela rola para o lado), então o tipo também aparece embaixo da razão social */
    const tmov = k == 'tipo' || k == 'velho' ? `<span class="inline-block px-2 py-0.5 rounded-xl text-[11px] ${k == 'tipo' ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300' : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'}">${esc(l.tipo)}</span>` : `<span class="text-[11px] ${AMB}">${ROT[k]}</span>`;
    /* a OBSERVAÇÃO da linha (a do tipo; a da empresa sem tipo na linha "nenhum tipo cadastrado"): fica embaixo do tipo, até 3 linhas, e inteira na dica. Sem o seguros-obs-tipo.sql no banco
       vale a observação única da empresa, mostrada embaixo da razão social só na primeira linha dela (como antes) */
    const nota = SEG.obsOk ? l.obs : '', NS = 'text-[11px] leading-snug text-slate-500 dark:text-slate-400 break-words';
    const notaH = nota ? `<div class="mt-1 max-w-[260px] ${NS}" style="display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden" title="${esc(nota)}" data-obs>${esc(nota)}</div>` : '';
    const notaM = nota ? `<div class="mt-0.5 ${NS}" data-obs-m>${esc(nota)}</div>` : '';
    /* VALOR TOTAL DO CONTRATO · TOTAL PAGO · SALDO A PAGAR (com o seguros-valor-contrato.sql no banco). O contrato é informado por tipo (quem tem seg.lancar altera/informa direto na linha); o total pago
       é a soma dos pagamentos desta linha lançados em "Pagamentos realizados"; o saldo é contrato − pago. Sem o SQL: a coluna "Pagamentos" de antes */
    const vm = vc && (l.vcC != null || l.n) ? `<div class="mt-0.5 text-[11px] tabular-nums text-slate-500" data-vc-m>${[l.vcC != null && 'Contrato ' + brl(l.vc), l.n > 0 && 'Pago ' + brl(l.tot), l.saldoC != null && 'Saldo ' + brl(l.saldo)].filter(Boolean).join(' · ')}</div>` : '';
    const lnk = l.n ? `<button class="underline text-indigo-600 dark:text-indigo-400${vc ? ' text-[11px]' : ''}" data-act="ver-pag" title="Ver os pagamentos ${k == 'tipo' || k == 'velho' ? 'deste tipo de seguro' : 'sem tipo informado'} desta empresa" onclick="seguros.ln('pg',${i})">${pl(l.n, 'pagamento', 'pagamentos')}</button>` : '',
      semC = l.sem ? `<div class="text-[11px] whitespace-nowrap ${AMB}">${l.sem} sem comprovante</div>` : '';
    const cVc = !vc ? '' : `<td class="${X} py-2 text-right" data-c="vc" data-vc="${l.vcC == null ? '' : l.vcC}">${l.vcC != null
      ? (lanca() ? `<button class="font-semibold tabular-nums whitespace-nowrap hover:underline" data-act="vc" title="Alterar o valor total do contrato deste tipo de seguro" onclick="seguros.ln('valor',${i})">${brl(l.vc)}</button>` : `<span class="font-semibold tabular-nums whitespace-nowrap">${brl(l.vc)}</span>`)
      : k == 'tipo' && lanca() ? `<button class="text-xs underline text-indigo-600 dark:text-indigo-400" data-act="vc-informar" title="Informar o valor total do contrato deste tipo de seguro" onclick="seguros.ln('valor',${i})">informar</button>` : '<span class="text-slate-400">—</span>'}</td>`;
    const cPag = vc ? `<td class="${X} py-2 text-right" data-c="pag" data-pago="${l.c}"><div class="font-semibold tabular-nums whitespace-nowrap">${l.n || l.vcC != null ? brl(l.tot) : '<span class="font-normal text-slate-400">—</span>'}</div>${l.n ? `<div>${lnk}</div>` : ''}${semC}</td>`
      : `<td class="px-3 py-2" data-c="pag">${l.n ? `${lnk}<div class="text-[11px] tabular-nums text-slate-500 whitespace-nowrap">${brl(l.tot)}</div>${semC}` : '<span class="text-slate-400">—</span>'}</td>`;
    const cSaldo = !vc ? '' : `<td class="${X} py-2 text-right" data-c="saldo" data-saldo="${l.saldoC == null ? '' : l.saldoC}">${saldoHtml(l)}</td>`;
    const pagar = lanca() && e.ativo && k != 'velho', tipoBt = lanca(), editar = lanca(), excluir = exclui() && (k == 'tipo' || k == 'vazio');
    return `<tr class="border-t ${ini ? 'border-slate-200 dark:border-slate-800' : 'border-slate-100 dark:border-slate-800/50'} align-top ${e.ativo ? '' : 'opacity-80'}" data-id="${esc(e.id)}" data-cod="${esc(e.cod)}" data-linha="${k}" data-tipo-linha="${esc(l.tipo)}" data-ini="${ini ? 1 : 0}">
      ${vc ? `<td class="${X} py-2 whitespace-nowrap"><div class="font-semibold${mu}" data-c="cod">${esc(e.cod)}</div><div class="mt-1" data-c="sit">${sit(e)}</div></td>` : `<td class="px-3 py-2 whitespace-nowrap font-semibold${mu}" data-c="cod">${esc(e.cod)}</td>`}
      <td class="${X} py-2 min-w-[170px]${mu}" data-c="razao"><div class="font-medium" data-razao>${esc(e.razao)}</div>${vc ? `<div class="text-[11px] tabular-nums whitespace-nowrap text-slate-500 dark:text-slate-400" data-c="cnpj">${esc(SEG.cnpjFmt(e.cnpj))}</div>` : ''}<div class="xl:hidden mt-1" aria-hidden="true" data-tipo-m>${tmov}${notaM}${vm}</div>${!SEG.obsOk && e.obs && ini ? `<div class="text-[11px] text-slate-500 max-w-[320px] truncate" title="${esc(e.obs)}">${esc(e.obs)}</div>` : ''}</td>
      ${vc ? '' : `<td class="px-3 py-2 whitespace-nowrap tabular-nums${mu}" data-c="cnpj">${esc(SEG.cnpjFmt(e.cnpj))}</td>`}
      <td class="${X} py-2 min-w-[150px]" data-c="tipos">${tipo}${notaH}</td>
      ${cVc}${cPag}${cSaldo}
      ${vc ? '' : `<td class="px-3 py-2" data-c="sit">${sit(e)}</td>`}
      <td class="${X} py-2 text-right"><div class="flex flex-wrap justify-end gap-1 ml-auto max-w-[300px]">${pagar ? `<button class="btn !py-1 !text-xs" data-act="pagar" title="Registrar um pagamento desta empresa${k == 'tipo' ? ' (tipo ' + esc(l.tipo) + ')' : ''}" onclick="seguros.ln('pagar',${i})">＋ Pagamento</button>` : ''}${tipoBt ? `<button class="btn2 !py-1 !text-xs" data-act="tipo" title="${k == 'velho' ? 'Cadastrar de novo o tipo ' + esc(l.tipo) + ' nesta empresa' : 'Acrescentar outro tipo de seguro a esta empresa (vira uma nova linha)'}" onclick="seguros.ln('tipo',${i})">${k == 'velho' ? '＋ Recadastrar tipo' : '＋ Tipo'}</button>` : ''}${editar ? `<button class="btn2 !py-1 !text-xs" data-act="editar" title="Editar os dados da empresa" onclick="seguros.ln('editar',${i})">✎ Editar</button>` : ''}${excluir ? `<button class="btn2 !py-1 !text-xs !text-rose-500" data-act="excluir" title="${k == 'tipo' ? 'Retirar este tipo de seguro da empresa' : 'Excluir a empresa'}" onclick="seguros.ln('excluir',${i})">Excluir</button>` : ''}</div></td></tr>`
  }
  function tabEmp(box) {
    if (!SEG.E.length) { LIN = []; box.innerHTML = vazio('🏢', 'Nenhuma empresa cadastrada', lanca() ? 'Clique em “Nova empresa” e informe o código, a razão social completa, o CNPJ e os tipos de seguro sob responsabilidade dela: cada tipo vira uma linha (e dá para acrescentar outros tipos depois, sem cadastrar a empresa de novo). Depois é só escolher a empresa na lista ao registrar os pagamentos.' : 'Quando as empresas forem cadastradas, elas aparecem aqui.', lanca() ? '<button class="btn mt-4" data-act="nova-empresa-vazio" onclick="seguros.ne()">＋ Nova empresa</button>' : ''); return }
    const vc = SEG.vcOk, raw=linhasVis(), getters=vc?[l=>l.e.cod,l=>l.e.razao,l=>l.tipo,l=>l.vc,l=>l.tot,l=>l.saldo]:[l=>l.e.cod,l=>l.e.razao,l=>l.e.cnpj,l=>l.tipo,l=>l.tot], L = window.ORDT?ORDT.order(raw,'seguros-emp',getters):raw, P = vc ? 'px-2 py-2' : 'px-3 py-2', n = L.reduce((t, l) => t + l.n, 0), tot = L.reduce((t, l) => t + l.c, 0) / 100, ne = empresasDe(L).length, R = vc ? SEG.resumo(L) : null;
    LIN = L.slice(0, LIM);
    /* sem o seguros-valor-contrato.sql no banco: quem cadastra vê o aviso e a tabela fica como era (coluna "Pagamentos") */
    const aviso = !vc && lanca() ? `<p class="text-xs mb-2 ${AMB}" data-vc-aviso>⚠ Para ter o valor total do contrato, o total pago e o saldo a pagar de cada tipo de seguro, rode o arquivo supabase/seguros-valor-contrato.sql no Supabase. Enquanto isso a tabela mostra só os pagamentos.</p>` : '';
    const thM = (t, tt) => `<th class="${P} text-right" title="${esc(tt)}">${t}</th>`;
    /* com as colunas de valor o CNPJ passa para baixo da razão social e a situação para baixo do código: assim a tabela cabe na tela de 1280px sem rolar para o lado */
    const cab = vc ? `<th class="${P}">Código / Situação</th><th class="${P}">Razão social / CNPJ</th><th class="${P}">Tipo de seguro</th>${thM('Valor total do contrato', 'Valor total do contrato deste tipo de seguro (informado por tipo, no cadastro da empresa)')}${thM('Total pago', 'Soma dos pagamentos realizados, lançados em “Pagamentos realizados”, para esta empresa e este tipo de seguro')}${thM('Saldo a pagar', 'Valor total do contrato − total pago (só nos tipos com valor de contrato informado)')}<th class="${P} text-right">Ações</th>`
      : `<th class="${P}">Código</th><th class="${P}">Razão social</th><th class="${P}">CNPJ</th><th class="${P}">Tipo de seguro</th><th class="${P}">Pagamentos</th><th class="${P}">Situação</th><th class="${P} text-right">Ações</th>`;
    const rod = L.length < 2 ? '' : vc
      ? `<tfoot><tr class="border-t-2 border-slate-300 dark:border-slate-700 font-semibold"><td class="${P}" colspan="3" data-t="n">Total (${pl(L.length, 'linha', 'linhas')} · ${pl(ne, 'empresa', 'empresas')})</td>`
        + `<td class="${P} text-right whitespace-nowrap tabular-nums" data-t="contrato">${R.nCtr ? brl(R.ctrC / 100) : '<span class="font-normal text-slate-400">—</span>'}${R.nSem ? `<div class="text-[11px] font-normal ${AMB}">${R.nSem} sem valor</div>` : ''}</td>`
        + `<td class="${P} text-right whitespace-nowrap tabular-nums" data-t="pag">${brl(tot)}<div class="text-[11px] font-normal text-slate-500">${pl(n, 'pagamento', 'pagamentos')}</div></td>`
        + `<td class="${P} text-right whitespace-nowrap tabular-nums" data-t="saldo">${R.nCtr ? brl(R.saldoC / 100) : '<span class="font-normal text-slate-400">—</span>'}</td><td class="${P}"></td></tr></tfoot>`
      : `<tfoot><tr class="border-t-2 border-slate-300 dark:border-slate-700 font-semibold"><td class="${P}" colspan="4" data-t="n">Total (${pl(L.length, 'linha', 'linhas')} · ${pl(ne, 'empresa', 'empresas')})</td><td class="${P} whitespace-nowrap" colspan="3" data-t="pag">${pl(n, 'pagamento', 'pagamentos')} · ${brl(tot)}</td></tr></tfoot>`;
    box.innerHTML = `${aviso}<table class="w-full text-sm" data-tab="emp" data-sort-key="seguros-emp"><thead class="text-xs uppercase text-slate-500 text-left"><tr>${cab}</tr></thead>
      <tbody>${LIN.map((l, i) => linhaEmp(l, i, i == 0 || LIN[i - 1].e.id != l.e.id)).join('') || `<tr><td colspan="7" class="px-3 py-6 text-center text-slate-500">Nenhuma empresa encontrada com esse filtro.</td></tr>`}</tbody>
      ${rod}</table>${L.length > LIM ? mais(L.length - LIM) : ''}`
  }

  /* ---------- tabela: pagamentos realizados ---------- */
  const bt = 'btn2 !py-0.5 !px-1.5 !text-[11px]';
  function comp(p) { /* célula do comprovante: arquivo + 👁 Visualizar + ⬇ Baixar, ou "pendente" (+ 📎 Anexar) */
    const id = esc(p.id), h = p.ant.length ? `<div><button class="mt-1 text-[11px] underline text-slate-500" data-act="hist" onclick="seguros.hist('${id}')">🕘 ${ABRE[p.id] ? '▾' : '▸'} ${pl(p.ant.length, 'anterior', 'anteriores')}</button></div>` : '';
    if (!p.path) return `<span class="px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap bg-amber-500/15 text-amber-700 dark:text-amber-400" data-pend>⚠ Pendente</span>${lanca() ? `<div class="mt-1"><button class="${bt}" data-act="anexar" title="Anexar o comprovante deste pagamento" onclick="seguros.ep('${id}',1)">📎 Anexar</button></div>` : ''}${h}`;
    return `<div class="max-w-[220px] truncate text-xs font-medium" title="${esc(p.nome)}"><span aria-hidden="true">📎 </span><span data-nome>${esc(p.nome)}</span></div><div class="text-[11px] text-slate-500">${SEG.tam(p.bytes)}</div>
      <div class="flex flex-wrap gap-1 mt-1"><button class="${bt}" data-act="ver" title="Abrir o comprovante na tela, sem baixar" onclick="seguros.ver('${id}')">👁 Visualizar</button><button class="${bt}" data-act="dl" title="Baixar o comprovante" onclick="seguros.dl('${id}')">⬇ Baixar</button></div>${h}`
  }
  function histRow(p) { /* comprovantes anteriores do pagamento (mais recente primeiro) */
    const id = esc(p.id);
    return `<tr class="bg-slate-500/5" data-hist="${id}"><td colspan="7" class="px-3 py-3"><div class="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Comprovantes anteriores deste pagamento (o vigente está na linha acima)</div><div class="overflow-x-auto"><table class="w-full text-xs whitespace-nowrap">
      <thead class="text-slate-500 text-left"><tr><th class="py-1 pr-4">Arquivo</th><th class="pr-4">Tamanho</th><th class="pr-4">Anexado por</th><th class="pr-4">Substituído por</th><th></th></tr></thead>
      <tbody>${p.ant.map((h, i) => ({ h, i })).reverse().map(({ h, i }) => `<tr class="border-t border-slate-200 dark:border-slate-700" data-h="${i}"><td class="py-1.5 pr-4 max-w-[260px] truncate" title="${esc(h.nome)}">📎 ${esc(h.nome)}</td><td class="pr-4">${SEG.tam(h.bytes)}</td>
        <td class="pr-4">${esc(h.por) || '—'}<div class="text-[11px] text-slate-500">${dh(h.em)}</div></td><td class="pr-4">${esc(h.sub) || '—'}<div class="text-[11px] text-slate-500">${dh(h.sem)}</div></td>
        <td class="text-right"><button class="${bt}" data-act="ver-ant" onclick="seguros.ver('${id}',${i})">👁 Visualizar</button> <button class="${bt}" data-act="dl-ant" onclick="seguros.dl('${id}',${i})">⬇ Baixar</button></td></tr>`).join('')}</tbody></table></div></td></tr>`
  }
  function linhaPag(p) {
    const e = emp(p.emp), alt = p.an && p.ae && p.ae != p.ce;
    return `<tr class="border-t border-slate-200 dark:border-slate-800 align-top" data-id="${esc(p.id)}">
      <td class="px-3 py-2 min-w-[112px]" data-c="dp"><div class="font-semibold whitespace-nowrap" data-dp>${dmy(p.dp)}</div><div class="text-[11px] leading-tight text-slate-500 mt-0.5" data-c="reg" title="${alt ? 'Alterado' : 'Registrado'} em ${esc(dh(alt ? p.ae : p.ce))}">${alt ? 'alterado' : 'registrado'} por ${esc(alt ? p.an : p.cn) || '—'}</div></td>
      <td class="px-3 py-2 min-w-[180px]" data-c="emp"><div class="font-medium">${esc(e.razao)}</div><div class="text-[11px] text-slate-500 whitespace-nowrap">${esc(e.cod)} · ${esc(SEG.cnpjFmt(e.cnpj))}${e.ativo ? '' : ' · inativa'}</div>${p.obs ? `<div class="text-[11px] text-slate-500 max-w-[320px] truncate" title="${esc(p.obs)}">${esc(p.obs)}</div>` : ''}</td>
      <td class="px-3 py-2 min-w-[100px]" data-c="tipo">${p.tipo ? esc(p.tipo) : '<span class="text-slate-400">—</span>'}</td>
      <td class="px-3 py-2 text-right whitespace-nowrap tabular-nums font-semibold" data-c="v">${brl(p.v)}</td>
      <td class="px-3 py-2 text-center tabular-nums" data-c="parc">${p.parc}</td>
      <td class="px-3 py-2" data-c="comp">${comp(p)}</td>
      <td class="px-3 py-2 text-right"><div class="flex flex-wrap justify-end gap-1 ml-auto max-w-[170px]">${lanca() ? `<button class="btn2 !py-1 !text-xs" data-act="editar" onclick="seguros.ep('${esc(p.id)}')">✎ Editar</button>` : ''}${exclui() ? `<button class="btn2 !py-1 !text-xs !text-rose-500" data-act="excluir" onclick="seguros.xp('${esc(p.id)}')">Excluir</button>` : ''}</div></td></tr>${ABRE[p.id] && p.ant.length ? histRow(p) : ''}`
  }
  function tabPag(box) {
    if (!SEG.P.length) { box.innerHTML = vazio('💳', 'Nenhum pagamento registrado ainda', lanca() ? (SEG.E.length ? 'Clique em “Registrar pagamento”, escolha a empresa na lista e informe o valor pago, o número da parcela e o comprovante.' : 'Cadastre primeiro as empresas na aba Empresas: o pagamento é registrado escolhendo a empresa numa lista.') : 'Quando os pagamentos forem registrados, eles aparecem aqui.', lanca() && SEG.E.length ? '<button class="btn mt-4" data-act="novo-pagamento-vazio" onclick="seguros.np()">＋ Registrar pagamento</button>' : ''); return }
    const raw=pagVis(), L=window.ORDT?ORDT.order(raw,'seguros-pag',[p=>p.dp,p=>emp(p.emp).razao,p=>p.tipo,p=>p.v,p=>p.parc]):raw, P = 'px-3 py-2', tot = somaC(L);
    box.innerHTML = `<table class="w-full text-sm" data-tab="pag" data-sort-key="seguros-pag"><thead class="text-xs uppercase text-slate-500 text-left"><tr><th class="${P}">Data do pagamento</th><th class="${P}">Empresa</th><th class="${P}">Tipo de seguro</th><th class="${P} text-right whitespace-nowrap">Valor pago</th><th class="${P} text-center">Nº da parcela</th><th class="${P}">Comprovante</th><th class="${P} text-right">Ações</th></tr></thead>
      <tbody>${L.slice(0, LIM).map(linhaPag).join('') || '<tr><td colspan="7" class="px-3 py-6 text-center text-slate-500">Nenhum pagamento encontrado com esse filtro.</td></tr>'}</tbody>
      ${L.length > 1 ? `<tfoot><tr class="border-t-2 border-slate-300 dark:border-slate-700 font-semibold"><td class="${P}" colspan="3" data-t="n">Total (${L.length})</td><td class="${P} text-right whitespace-nowrap tabular-nums" data-t="v">${brl(tot)}</td><td colspan="3"></td></tr></tfoot>` : ''}</table>${L.length > LIM ? mais(L.length - LIM) : ''}`
  }

  /* ---------- visualizar / baixar o comprovante (o arquivo só chega para quem tem seg.ver: regra do armazenamento) ---------- */
  function ver(id, i) {
    let a; try { a = SEG.arq(id, i) } catch (e) { return NFV.abrirArquivo({ titulo: 'Comprovante', erro: e, rotulo: 'Visualizar comprovante', t: TXT_COMP }) }
    const p = a.p, e = emp(p.emp);
    NFV.abrirArquivo({
      titulo: 'Comprovante · ' + a.nome,
      sub: [e.razao, p.tipo, 'parcela ' + p.parc, brl(p.v), 'pago em ' + dmy(p.dp), SEG.tam(a.bytes), a.vigente ? '' : 'comprovante anterior (substituído)'].filter(Boolean).join(' · '),
      nome: a.nome, tipo: a.tipo, rotulo: 'Visualizar comprovante', t: TXT_COMP,
      bloqueio: pode() ? '' : 'Você não tem permissão para ver os comprovantes. Peça ao administrador.',
      obter: () => SEG.blob(a.path), baixar: () => SEG.baixar(a.path, a.nome)
    })
  }
  async function dl(id, i) {
    try { const a = SEG.arq(id, i); await SEG.baixar(a.path, a.nome) }
    catch (e) { MSG = '⚠ Não consegui baixar o comprovante: ' + (e.message || e); ERR = true; atualiza() }
  }

  /* ---------- pedido CA: exportar em ZIP os comprovantes anexados dos pagamentos FILTRADOS na tela (período, empresa, tipo, busca...) ---------- */
  /* só o comprovante vigente de cada pagamento (os substituídos, do histórico, ficam de fora); pagamento pendente (sem comprovante) não entra. Os arquivos já são compactados
     (PDF/imagem): o ZIP só os guarda (STORE). Para não estourar a memória do navegador, passando de ZIP_MAX (pelo tamanho gravado de cada comprovante) o ZIP é dividido em partes */
  const ZIP_BASE = 'COMPROVANTES_PAGAMENTOS_CSD_SEGUROS', ZIP_MAX = 200 * 1048576, ZIP_PAR = 4;
  let ZP = null;   /* andamento: { n: já baixados, t: total } */
  const zRot = () => ZP ? 'Baixando ' + ZP.n + '/' + ZP.t + '…' : 'Comprovantes (ZIP)';
  function zBtn() { const b = VIEW.querySelector('[data-act="zip-comp"]'); if (b) { b.textContent = zRot(); b.disabled = !!ZP } }
  /* nome dentro do ZIP: data · código · empresa · tipo · parcela · nome original. Começa pela data (a ordem alfabética é a cronológica), sem os caracteres que o Windows não aceita
     e sem nome repetido (o segundo igual ganha "(2)") */
  function zNome(p, usados) {
    const lim = (t, n) => String(t == null ? '' : t).normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n).trim(), sf = t => t.replace(/[. ]+$/, ''),
      e = emp(p.emp), orig = SEG.nomeSeguro(p.nome), i = orig.lastIndexOf('.'), ext = i > 0 && orig.length - i <= 7 ? lim(orig.slice(i), 7) : '', base = lim(i > 0 && ext ? orig.slice(0, i) : orig, 60) || 'comprovante',
      pre = [p.dp, lim(e.cod, 12), lim(e.razao, 32), lim(p.tipo, 28) || 'sem tipo', p.parc ? 'Parcela ' + p.parc : ''].filter(Boolean).join(' - ');
    let n = sf(pre + ' - ' + base + ext), k = 2;
    while (usados.has(n.toLowerCase())) n = sf(pre + ' - ' + base + ' (' + k++ + ')' + ext);
    usados.add(n.toLowerCase()); return n
  }
  /* o período no nome do ZIP: o filtrado na tela; sem filtro de período, o da primeira à última data dos comprovantes exportados */
  const zPer = L => FD1 && FD2 ? FD1 + '_a_' + FD2 : FD1 ? 'a_partir_de_' + FD1 : FD2 ? 'ate_' + FD2 : L[0].dp == L[L.length - 1].dp ? L[0].dp : L[0].dp + '_a_' + L[L.length - 1].dp;
  function zGrupos(L) {
    const G = []; let at = [], s = 0;
    L.forEach(p => { const b = +p.bytes || 0; if (at.length && s + b > ZIP_MAX) { G.push(at); at = []; s = 0 } at.push(p); s += b });
    if (at.length) G.push(at); return G
  }
  async function zipComp() {
    if (ZP || TAB != 'pag') return;
    const fim = (m, erro) => { MSG = m; ERR = !!erro; atualiza() };
    try {
      if (!pode()) return fim('⚠ Você não tem permissão para baixar os comprovantes. Peça ao administrador.', 1);
      if (!SEG.ok) return fim('⚠ Os dados ainda estão carregando. Tente de novo em instantes.', 1);
      if (typeof JSZip == 'undefined') return fim('⚠ Não consegui gerar o ZIP: a biblioteca de compactação não foi carregada. Atualize a página.', 1);
      const PS = pagVis(), L = PS.filter(p => p.path).sort((a, b) => a.dp < b.dp ? -1 : a.dp > b.dp ? 1 : a.ce < b.ce ? -1 : a.ce > b.ce ? 1 : 0), sem = PS.length - L.length;
      if (!PS.length) return fim('Não há pagamentos para exportar com os filtros atuais.', 1);
      if (!L.length) return fim('Não há comprovantes anexados nos pagamentos filtrados (' + pl(sem, 'pagamento pendente', 'pagamentos pendentes') + ').', 1);
      const usados = new Set(), NM = new Map(L.map(p => [p, zNome(p, usados)])), G = zGrupos(L), per = zPer(L), falhas = []; let ok = 0, bytes = 0;
      ZP = { n: 0, t: L.length }; zBtn(); MSG = ''; ERR = false; atualiza();
      for (let gi = 0; gi < G.length; gi++) {
        const lote = G[gi], R = new Array(lote.length); let prox = 0;
        const trab = async () => {
          for (; prox < lote.length;) {
            const j = prox++, p = lote[j];
            try { R[j] = await SEG.blob(p.path) } catch (e) { falhas.push({ p, m: e.message || String(e) }) }
            ZP.n++; zBtn()
          }
        };
        await Promise.all(Array.from({ length: Math.min(ZIP_PAR, lote.length) }, trab));
        const z = new JSZip(); let n = 0;
        lote.forEach((p, j) => { if (R[j]) { z.file(NM.get(p), R[j], { binary: true }); n++; bytes += R[j].size } });
        if (!n) continue;
        ok += n;
        await saveAs(ZIP_BASE + '_' + per + (G.length > 1 ? '_parte_' + (gi + 1) + '_de_' + G.length : '') + '.zip', await z.generateAsync({ type: 'blob', compression: 'STORE' }))
      }
      ZP = null; zBtn();
      const pend = sem ? ' ' + pl(sem, 'pagamento filtrado sem comprovante não entrou', 'pagamentos filtrados sem comprovante não entraram') + '.' : '';
      if (falhas.length) {
        const q = falhas.slice(0, 3).map(f => emp(f.p.emp).razao + ' (' + dmy(f.p.dp) + ', parcela ' + f.p.parc + ')').join('; ') + (falhas.length > 3 ? ' e mais ' + (falhas.length - 3) : '');
        return fim(ok ? '⚠ ' + ok + ' de ' + L.length + ' comprovantes entraram no ZIP. Não consegui baixar ' + pl(falhas.length, 'comprovante', 'comprovantes') + ': ' + q + ' — ' + falhas[0].m + '.' + pend
          : '⚠ Não consegui baixar os comprovantes: ' + falhas[0].m + '.', 1)
      }
      fim('✓ ' + pl(ok, 'comprovante exportado', 'comprovantes exportados') + ' (' + SEG.tam(bytes) + ')' + (G.length > 1 ? ' em ' + G.length + ' arquivos ZIP' : ' em ZIP') + '.' + pend, 0)
    } catch (e) { ZP = null; zBtn(); fim('⚠ Não consegui gerar o ZIP dos comprovantes: ' + (e.message || e), 1) }
  }

  /* ---------- empresa: cadastrar / editar ---------- */
  /* ---- a LISTA de tipos de seguro das duas janelas (Nova/Editar empresa e ＋ Tipo de seguro): caixa de marcar + 🗑 "excluir da lista" ----
     O 🗑 só aparece para quem tem seg.excluir, com a lista instalada no banco (seguros-tipos.sql) e só nos tipos que NENHUMA empresa usa: o que está em uso não sai da lista (primeiro se
     retira o tipo das empresas). Excluir da lista não altera empresa nem pagamento. Tipo digitado na janela e ainda não gravado (XE/XT) sai na hora, sem ir ao banco.
     Por baixo da lista ficam: #tp-bar (a confirmação), #tp-msg (o resultado) e #tp-dica (a explicação do 🗑). */
  const TP_PEND = 'bg-rose-500/10 ring-1 ring-rose-500/40',
    tpExtra = '<div id="tp-bar"></div><p id="tp-msg" role="status" tabindex="-1" class="hidden text-xs mb-2 outline-none"></p><p id="tp-dica" class="hidden text-[11px] text-slate-500 mb-2"></p>',
    tpPode = t => exclui() && SEG.catOk && !SEG.tipoUso(t),
    tpBtn = t => tpPode(t) ? `<button type="button" class="${bt} !text-rose-500 shrink-0" data-act="tipo-excluir" data-tipo="${esc(t)}" title="Excluir “${esc(t)}” da lista de tipos (nenhuma empresa usa este tipo)" aria-label="Excluir o tipo ${esc(t)} da lista" onclick="seguros.xt(this)">🗑</button>` : '',
    /* a linha de um tipo na lista: a caixa (lab) + o 🗑 (quando pode); a linha que espera a confirmação fica realçada */
    tpLinha = (t, lab, btn) => `<div class="flex items-center gap-1 rounded-md${XC && SEG.chave(XC) == SEG.chave(t) ? ' ' + TP_PEND : ''}" data-trow="${esc(t)}">${lab}${btn ? tpBtn(t) : ''}</div>`,
    /* a lista pode ficar vazia (todos os tipos foram excluídos): em vez de uma caixa em branco, diz o que fazer */
    tpLista = (L, fn) => L.length ? L.map(fn).join('') : '<p class="sm:col-span-2 text-xs text-slate-500 py-1" data-sem-lista>Nenhum tipo na lista. Digite um em “Outro tipo” e clique em Adicionar.</p>';
  /* caixa de um tipo de seguro · n = pagamentos que o tipo já tem nesta empresa: com pagamentos o tipo fica marcado e travado (não pode ser retirado) */
  const lb = (t, h, f) => `<label${f ? ` for="${f}"` : ''} class="block text-xs text-slate-500 mb-1">${t}${h ? ' <span class="text-slate-400">' + h + '</span>' : ''}</label>`,
    chk = (t, on, n) => tpLinha(t, n ? `<label class="flex items-center gap-2 text-sm py-0.5 flex-1 min-w-0" title="Este tipo tem ${pl(n, 'pagamento registrado', 'pagamentos registrados')} e não pode ser retirado da empresa"><input type="checkbox" data-tp data-trava value="${esc(t)}" checked disabled><span class="min-w-0 break-words">${esc(t)} <span class="text-[11px] text-slate-500">· ${pl(n, 'pagamento', 'pagamentos')}</span></span></label>`
      : `<label class="flex items-center gap-2 text-sm py-0.5 cursor-pointer flex-1 min-w-0"><input type="checkbox" data-tp value="${esc(t)}" ${on ? 'checked' : ''} onchange="seguros.nota()"><span class="min-w-0 break-words">${esc(t)}</span></label>`, !n),
    erroEm = id => m => { const e = el(id); if (e) { e.textContent = m; e.classList.remove('hidden') } };
  function formE(id, foco) {   /* foco = tipo cujo campo de VALOR DO CONTRATO recebe o foco ao abrir (o "informar"/valor da linha da tabela) */
    const x = id ? SEG.empresa(id) : null; if (!lanca() || (id && !x)) return;
    if (!SEG.ok) { dlg('Seguros', esc(SEG.erro || 'Os dados ainda estão carregando. Tente de novo em instantes.')); return }
    EDIT = id || null; XE = x ? x.tipos.slice() : []; XC = ''; NT = x ? { ...x.obsT, '': x.obs || '' } : {}; const on = new Set((x ? x.tipos : []).map(t => SEG.chave(t)));
    VT = {}; if (x && SEG.vcOk) x.tipos.forEach(t => { const v = SEG.vcDe(x, t); if (v != null) VT[SEG.chave(t)] = fnum(v) });
    mo(`<h2 class="text-lg font-bold mb-3">${x ? 'Editar empresa' : 'Nova empresa'}</h2>
      <div class="max-h-[70vh] overflow-y-auto pr-1">
      <div class="grid grid-cols-3 gap-3 mb-3"><div>${lb('Código *', '', 'se-cod')}<input id="se-cod" class="inp w-full" maxlength="20" autocomplete="off" value="${esc(x ? x.cod : '')}"></div>
        <div class="col-span-2">${lb('CNPJ *', '', 'se-cnpj')}<input id="se-cnpj" class="inp w-full tabular-nums" autocomplete="off" maxlength="18" placeholder="00.000.000/0000-00" value="${esc(x ? SEG.cnpjFmt(x.cnpj) : '')}" oninput="seguros.cnpj(this)"></div></div>
      <p id="se-cnpj-i" class="text-xs -mt-2 mb-3 min-h-[1rem]"></p>
      ${lb('Razão social completa *', '', 'se-razao')}<input id="se-razao" class="inp w-full mb-3" maxlength="200" autocomplete="off" value="${esc(x ? x.razao : '')}">
      ${lb('Tipos de seguro sob responsabilidade desta empresa', '(marque um ou mais · cada tipo vira uma linha na tabela)')}
      <div id="se-tipos" class="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 mb-2 rounded-lg border border-slate-200 dark:border-slate-700 p-2 max-h-48 overflow-y-auto"></div>
      ${tpExtra}
      <div class="flex gap-2 mb-3"><input id="se-outro" class="inp flex-1 min-w-0" maxlength="60" autocomplete="off" aria-label="Outro tipo de seguro" placeholder="Outro tipo de seguro (digite e clique em Adicionar)" onkeydown="if(event.key=='Enter'){event.preventDefault();seguros.add()}"><button id="se-add" type="button" class="btn2" onclick="seguros.add()">＋ Adicionar</button></div>
      <div class="grid grid-cols-2 gap-3 mb-3"><div>${lb('Situação', '', 'se-sit')}<select id="se-sit" class="inp w-full"><option value="1" ${!x || x.ativo ? 'selected' : ''}>Ativa</option><option value="0" ${x && !x.ativo ? 'selected' : ''}>Inativa</option></select></div>
        <p class="text-xs text-slate-500 self-end pb-2">Inativa: some da lista de novos pagamentos; o histórico continua.</p></div>
      <div id="se-notas" class="mb-3"></div>
      </div>
      <p id="se-e" class="hidden text-sm text-rose-500 mb-3"></p>
      <div class="flex justify-end gap-2"><button class="btn2" onclick="closeMd()">Cancelar</button><button id="se-ok" class="btn" onclick="seguros.se()">${x ? 'Salvar alterações' : 'Cadastrar empresa'}</button></div>`);
    $('#mdb').style.maxWidth = '38rem'; tiposE(on); cnpjInfo();
    if (foco) vcFocar('#se-notas', foco)
  }
  /* lista de tipos da janela da empresa (#se-tipos) · marca = chaves marcadas (sem ela, vale o que está marcado na tela) · XE = tipos digitados e ainda não gravados.
     Tipo que a empresa já tem E já tem pagamentos fica marcado e travado */
  function tiposE(marca) {
    const box = el('se-tipos'); if (!box) return; const K = t => SEG.chave(t), x = EDIT ? SEG.empresa(EDIT) : null, pp = {};
    if (x) SEG.P.forEach(p => { if (p.emp == x.id && p.tipo) pp[K(p.tipo)] = (pp[K(p.tipo)] || 0) + 1 });   /* pagamentos por tipo desta empresa */
    const on = marca || new Set([...box.querySelectorAll('[data-tp]:checked')].map(c => K(c.value))), tem = new Set((x ? x.tipos : []).map(K)), L = SEG.tiposLista(XE), sc = box.scrollTop;
    box.innerHTML = tpLista(L, t => chk(t, on.has(K(t)), tem.has(K(t)) ? pp[K(t)] || 0 : 0)); box.scrollTop = sc; dicaTp(L); notasE()
  }
  /* ---- OBSERVAÇÕES e VALOR DO CONTRATO da janela da empresa: UM DE CADA POR TIPO marcado (cada tipo = uma linha na tabela); sem nenhum tipo marcado, só a observação da empresa ----
     NT / VT guardam o que foi digitado: desmarcar e marcar de novo um tipo não perde o texto. Sem o tipo marcado a observação e o valor não são gravados. A observação da empresa (sem tipo) digitada e
     depois um tipo marcado: o texto passa para o primeiro tipo (é o que o banco faz). O valor do contrato é por tipo, em branco = tipo sem valor informado. Sem o seguros-obs-tipo.sql no banco só existe
     o campo único de observação, com o aviso; sem o seguros-valor-contrato.sql não há campo de valor (também com o aviso). */
  const notaCampo = (id, t, v, vc) => t === '' ? `<input id="${id}" class="inp w-full" maxlength="300" autocomplete="off" data-nota data-tipo="" value="${esc(v || '')}">`
    : vc == null ? `<div class="mb-2" data-nota-row="${esc(t)}"><label for="${id}" class="block mb-1"><span class="inline-block px-2 py-0.5 rounded-xl text-[11px] bg-sky-500/15 text-sky-700 dark:text-sky-300 break-words">${esc(t)}</span></label><input id="${id}" class="inp w-full" maxlength="300" autocomplete="off" placeholder="Observação deste tipo (opcional)" data-nota data-tipo="${esc(t)}" value="${esc(v || '')}"></div>`
    : `<div class="mb-3 rounded-lg border border-slate-200 dark:border-slate-700 p-2" data-nota-row="${esc(t)}"><div class="mb-1.5"><span class="inline-block px-2 py-0.5 rounded-xl text-[11px] bg-sky-500/15 text-sky-700 dark:text-sky-300 break-words" data-nota-tipo>${esc(t)}</span></div>
      <div class="grid grid-cols-1 sm:grid-cols-[11rem_1fr] gap-2"><div><label for="${id.replace('-nota-', '-vc-')}" class="block text-[11px] text-slate-500 mb-0.5">Valor total do contrato <span class="text-slate-400">(R$)</span></label><input id="${id.replace('-nota-', '-vc-')}" class="inp w-full text-right tabular-nums" inputmode="decimal" maxlength="20" autocomplete="off" placeholder="0,00" data-vc data-tipo="${esc(t)}" value="${esc(vc)}" onblur="seguros.vf(this)"></div>
        <div><label for="${id}" class="block text-[11px] text-slate-500 mb-0.5">Observação <span class="text-slate-400">(opcional)</span></label><input id="${id}" class="inp w-full" maxlength="300" autocomplete="off" placeholder="Observação deste tipo (opcional)" data-nota data-tipo="${esc(t)}" value="${esc(v || '')}"></div></div></div>`;
  /* aviso de que falta o seguros-valor-contrato.sql (só onde já existe a observação por tipo: o arquivo do valor depende do da observação) */
  const vcFalta = '<p class="text-xs mt-1 ' + AMB + '" data-vc-aviso>⚠ Para guardar o valor total do contrato de cada tipo de seguro (e ver o saldo a pagar na tabela), rode o arquivo supabase/seguros-valor-contrato.sql no Supabase.</p>';
  /* o valor digitado de cada tipo dado → { tipo: número } só dos preenchidos (campo em branco = tipo sem valor de contrato); texto que não é valor vira NaN (a validação do SEG recusa) */
  const vcLeitura = (tipos, V) => { const o = {}; tipos.forEach(t => { const x = String(V[SEG.chave(t)] == null ? '' : V[SEG.chave(t)]).trim(); if (x) o[t] = num(x) }); return o };
  /* leva o foco ao campo de valor do tipo dado (sel = '#se-notas' ou '#st-notas') */
  function vcFocar(sel, tipo) {
    const i = [...document.querySelectorAll(sel + ' [data-vc]')].find(x => SEG.chave(x.dataset.tipo) == SEG.chave(tipo));
    if (i) { i.focus(); try { i.select() } catch (e) { } } return !!i
  }
  /* leva o foco ao primeiro valor com problema (não é número, é zero/negativo ou é grande demais) */
  const vcFoco = (sel, vcT) => { const t = Object.keys(vcT).find(k => !(vcT[k] > 0) || vcT[k] >= 1e13); return t ? vcFocar(sel, t) : false };
  /* os tipos marcados na janela da empresa, na ordem em que serão gravados: os que a empresa já tinha mantêm a posição; os marcados agora entram no fim, na ordem da lista */
  function marcados() {
    const x0 = EDIT ? SEG.empresa(EDIT) : null, K = t => SEG.chave(t), marc = [...document.querySelectorAll('#se-tipos [data-tp]:checked')].map(c => c.value);
    return x0 ? [...x0.tipos.filter(t => marc.some(m => K(m) == K(t))), ...marc.filter(m => !x0.tipos.some(t => K(t) == K(m)))] : marc
  }
  function notasLer() {
    document.querySelectorAll('#se-notas [data-nota]').forEach(i => { NT[SEG.chave(i.dataset.tipo)] = i.value });
    document.querySelectorAll('#se-notas [data-vc]').forEach(i => { VT[SEG.chave(i.dataset.tipo)] = i.value })
  }
  function notasE() {
    const box = el('se-notas'); if (!box) return; notasLer();
    const T = SEG.obsOk ? marcados() : [];
    if (T.length && (NT[''] || '').trim()) { const k = SEG.chave(T[0]); NT[k] = SEG.junta(NT[k], NT['']); NT[''] = '' }
    box.innerHTML = T.length ? (SEG.vcOk ? lb('Valor do contrato e observação por tipo de seguro', '(opcional · cada tipo tem os seus, que aparecem na linha dele)') : lb('Observação por tipo de seguro', '(opcional · cada tipo tem a sua, que aparece na linha dele)'))
        + T.map((t, i) => notaCampo('se-nota-' + i, t, NT[SEG.chave(t)], SEG.vcOk ? VT[SEG.chave(t)] || '' : undefined)).join('') + (SEG.obsOk && !SEG.vcOk ? vcFalta : '')
      : lb('Observação', '(opcional)', 'se-obs') + notaCampo('se-obs', '', NT[''])
        + (SEG.obsOk ? '<p class="text-[11px] text-slate-500 mt-1" data-nota-dica>' + (SEG.vcOk ? 'Marque um tipo de seguro acima para informar o valor do contrato e escrever a observação dele: cada tipo tem os seus.' : 'Marque um tipo de seguro acima para escrever a observação dele: cada tipo tem a sua.') + '</p>' + (SEG.vcOk ? '' : vcFalta)
          : '<p class="text-xs mt-1 ' + AMB + '" data-nota-aviso>⚠ Para guardar uma observação por tipo de seguro, rode o arquivo supabase/seguros-obs-tipo.sql no Supabase. Enquanto isso a observação vale para a empresa toda, como antes.</p>')
  }
  /* máscara do CNPJ enquanto digita (00.000.000/0000-00; aceita letras nas 12 primeiras posições) mantendo o cursor no lugar */
  function cnpjIn(i) {
    const p = i.selectionStart, n = SEG.cnpjNorm(String(i.value).slice(0, p)).length; i.value = SEG.cnpjMasc(i.value);
    if (document.activeElement === i) { let k = 0, q = 0; while (q < i.value.length && k < n) { if (/[0-9A-Z]/i.test(i.value[q])) k++; q++ } try { i.setSelectionRange(q, q) } catch (e) { } }
    cnpjInfo()
  }
  function cnpjInfo() {
    const p = el('se-cnpj-i'); if (!p) return; const c = SEG.cnpjNorm(g('se-cnpj')); let t = '', k = 'text-slate-500', ja = null;
    if (c && c.length < 14) t = c.length + ' de 14 caracteres';
    else if (c) {
      if (!SEG.cnpjOk(c)) { t = '⚠ CNPJ inválido: os dígitos verificadores não conferem. Confira os números.'; k = 'text-rose-500' }
      else { const d = SEG.E.find(e => e.cnpj == c && e.id != EDIT); if (d) { t = '⚠ Este CNPJ já está cadastrado para ' + d.cod + ' · ' + d.razao + '.'; k = AMB; if (!EDIT) ja = d } else { t = '✔ CNPJ válido'; k = 'text-emerald-600 dark:text-emerald-400' } }
    }
    p.className = 'text-xs -mt-2 mb-3 min-h-[1rem] ' + k;
    /* cadastrando uma empresa que já existe: o caminho é acrescentar o tipo de seguro a ela (vira uma linha nova), não cadastrar de novo */
    if (ja) p.innerHTML = esc(t) + ' <button type="button" class="underline font-semibold" data-act="tipo-da-empresa" onclick="seguros.tc(\'' + esc(ja.id) + '\')">Acrescentar um tipo de seguro a ela</button>';
    else p.textContent = t
  }
  function addTipo() { /* tipo digitado: entra na lista já marcado (ou marca o que já existe) */
    const i = el('se-outro'), box = el('se-tipos'); if (!i || !box) return; const t = i.value.replace(/\s+/g, ' ').trim(); if (!t) return;
    if (t.length > 60) { erroEm('se-e')('Cada tipo de seguro pode ter no máximo 60 caracteres.'); return }
    const on = new Set([...box.querySelectorAll('[data-tp]:checked')].map(c => SEG.chave(c.value))); on.add(SEG.chave(t));   /* o que já existe na lista só é marcado */
    XE = SEG.tiposNorm([...XE, t]); tiposE(on); tpVe(t); tpMsg('');
    i.value = ''; i.focus(); const e = el('se-e'); if (e) e.classList.add('hidden')
  }
  async function saveE() {
    const er = erroEm('se-e'), id = EDIT;
    if (g('se-outro').trim()) { addTipo(); if (g('se-outro').trim()) return } /* tipo digitado e não adicionado: entra junto (se for inválido, o aviso já apareceu) */
    /* os tipos que a empresa já tinha mantêm a ordem (e, portanto, a posição das linhas na tabela); os marcados agora entram no fim, na ordem da lista */
    notasLer(); const tipos = marcados(), vcT = SEG.vcOk ? vcLeitura(tipos, VT) : {};
    const x = { cod: g('se-cod').trim(), razao: g('se-razao'), cnpj: g('se-cnpj'), tipos, ativo: g('se-sit') != '0', obs: SEG.obsOk && tipos.length ? '' : (NT[''] || '').trim(), obsT: SEG.obsOk ? NT : {}, vcT };
    const m = SEG.validaEmpresa(x, id); if (m) { if (/valor do contrato/i.test(m)) vcFoco('#se-notas', vcT); return er(m) }
    const b = el('se-ok'), t0 = b.textContent; b.disabled = true; b.textContent = 'Salvando…';
    try {
      const r = await SEG.salvarEmpresa(id, x); closeMd(); ERR = false;
      MSG = id ? '✔ Empresa atualizada: ' + r.cod + ' · ' + r.razao + '.' : '✔ Empresa cadastrada: ' + r.cod + ' · ' + r.razao + '.'; render()
    } catch (e) { b.disabled = false; b.textContent = t0; er('Não foi possível salvar: ' + (e.message || e)) }
  }
  function delE(id) {
    const x = SEG.empresa(id); if (!exclui() || !x) return; const n = SEG.P.filter(p => p.emp == id).length;
    if (n) { dlg('Esta empresa não pode ser excluída', `<b>${esc(x.razao)}</b> (${esc(x.cod)}) tem ${pl(n, 'pagamento registrado', 'pagamentos registrados')}. Para preservar o histórico, ela não é excluída. ${lanca() ? 'Abra <b>Editar</b> e marque a situação como <b>Inativa</b>: ela sai da lista de novos pagamentos e o histórico continua.' : 'Peça a quem faz o cadastro para marcá-la como Inativa.'}`); return }
    dlg('Excluir empresa', `Excluir a empresa <b>${esc(x.razao)}</b> (${esc(x.cod)}, CNPJ ${esc(SEG.cnpjFmt(x.cnpj))})? Esta ação não pode ser desfeita e fica registrada na Auditoria.`, async () => {
      try { await SEG.excluirEmpresa(id); MSG = '✔ Empresa excluída.'; ERR = false } catch (e) { MSG = '⚠ ' + (e.message || e); ERR = true } render()
    })
  }

  /* depois de retirar um tipo da última empresa que o usava: ele continua na lista de tipos — lembra como tirá-lo de lá */
  const aindaNaLista = t => exclui() && SEG.catOk && SEG.tipoCat(t) && !SEG.tipoUso(t) ? ' Nenhuma empresa usa mais esse tipo: para tirá-lo também da lista de tipos, use o 🗑 na janela “＋ Tipo de seguro”.' : '';
  /* "Excluir" numa linha (empresa × tipo): retira aquele TIPO da empresa — ela continua cadastrada com os outros tipos. Um tipo com pagamentos não pode ser retirado (o banco também
     recusa). Se a linha é a ÚNICA da empresa e ela nunca teve pagamento, não há o que preservar: o botão exclui a empresa (com a confirmação de sempre) */
  function delL(l) {
    const x = l && l.e; if (!exclui() || !x || (l.kind != 'tipo' && l.kind != 'vazio')) return;
    if (l.kind == 'vazio' || (x.tipos.length == 1 && !SEG.P.some(p => p.emp == x.id))) return delE(x.id);
    if (l.n) { dlg('Este tipo não pode ser retirado', `O tipo <b>${esc(l.tipo)}</b> de <b>${esc(x.razao)}</b> (${esc(x.cod)}) tem ${pl(l.n, 'pagamento registrado', 'pagamentos registrados')}. Para preservar o histórico, ele não é retirado. ${lanca() ? 'Se ele foi escolhido por engano, abra os pagamentos desse tipo (aba Pagamentos realizados), mude o tipo deles ou exclua-os, e depois retire o tipo. Se a empresa não será mais usada, abra <b>Editar</b> e marque a situação como <b>Inativa</b>.' : 'Peça a quem faz o cadastro para ajustar os pagamentos ou marcar a empresa como Inativa.'}`); return }
    const resto = x.tipos.filter(t => SEG.chave(t) != SEG.chave(l.tipo));
    dlg('Retirar tipo de seguro', `Retirar o tipo <b>${esc(l.tipo)}</b> da empresa <b>${esc(x.razao)}</b> (${esc(x.cod)})? ${resto.length ? 'A empresa continua cadastrada com ' + (resto.length == 1 ? 'o tipo ' : 'os tipos ') + '<b>' + resto.map(esc).join(', ') + '</b>.' : 'A empresa continua cadastrada, sem nenhum tipo de seguro.'}${SEG.obsOk && l.obs ? ' A observação deste tipo (“<i>' + esc(l.obs) + '</i>”) também será apagada.' : ''}${SEG.vcOk && l.vc != null ? ' O valor do contrato deste tipo (' + brl(l.vc) + ') também será apagado.' : ''} Isto fica registrado na Auditoria.`, async () => {
      try { await SEG.retirarTipo(x.id, l.tipo); MSG = '✔ Tipo “' + l.tipo + '” retirado da empresa ' + x.cod + ' · ' + x.razao + '.' + aindaNaLista(l.tipo); ERR = false } catch (e) { MSG = '⚠ ' + (e.message || e); ERR = true } render()
    })
  }

  /* ---------- tipo de seguro: acrescentar a uma empresa JÁ cadastrada (cada tipo novo vira uma linha na tabela) ---------- */
  function formT(emp0, tipo0) {
    if (!lanca()) return;
    if (!SEG.ok) { dlg('Seguros', esc(SEG.erro || 'Os dados ainda estão carregando. Tente de novo em instantes.')); return }
    if (!SEG.E.length) { dlg('Tipo de seguro', 'Cadastre primeiro a empresa na aba Empresas: o tipo de seguro é acrescentado a uma empresa já cadastrada.'); return }
    const ES = SEG.E.slice().sort((a, b) => pt(a.razao, b.razao) || pt(a.cod, b.cod)), e0 = emp0 && ES.some(e => e.id == emp0) ? emp0 : '';
    EDIT = null; XT = tipo0 ? [tipo0] : []; XC = ''; NN = {}; VN = {};
    mo(`<h2 class="text-lg font-bold mb-1">Acrescentar tipo de seguro</h2>
      <p class="text-xs text-slate-500 mb-3">A empresa continua cadastrada uma vez só: cada tipo novo vira uma linha na tabela, com os seus próprios pagamentos, o seu valor de contrato e a sua própria observação.</p>
      <div class="max-h-[66vh] overflow-y-auto pr-1">
      ${lb('Empresa *', '(escolha na lista · razão social — código)', 'st-emp')}<select id="st-emp" class="inp w-full mb-1" onchange="seguros.te()"><option value="">Selecione a empresa…</option>${ES.map(e => `<option value="${esc(e.id)}" ${e.id == e0 ? 'selected' : ''}>${esc(e.razao)} — ${esc(e.cod)}${e.ativo ? '' : ' (inativa)'}</option>`).join('')}</select>
      <p id="st-i" class="text-xs text-slate-500 mb-3 min-h-[1rem]"></p>
      ${lb('Tipos de seguro a acrescentar', '(marque um ou mais)')}
      <div id="st-tipos" class="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 mb-2 rounded-lg border border-slate-200 dark:border-slate-700 p-2 max-h-48 overflow-y-auto"></div>
      ${tpExtra}
      <div class="flex gap-2 mb-3"><input id="st-outro" class="inp flex-1 min-w-0" maxlength="60" autocomplete="off" aria-label="Outro tipo de seguro" placeholder="Outro tipo de seguro (digite e clique em Adicionar)" onkeydown="if(event.key=='Enter'){event.preventDefault();seguros.ta()}"><button id="st-add" type="button" class="btn2" onclick="seguros.ta()">＋ Adicionar</button></div>
      <div id="st-notas" class="mb-3"></div>
      </div>
      <p id="st-e" class="hidden text-sm text-rose-500 mb-3"></p>
      <div class="flex justify-end gap-2"><button class="btn2" onclick="closeMd()">Cancelar</button><button id="st-ok" class="btn" onclick="seguros.st()">Acrescentar</button></div>`);
    $('#mdb').style.maxWidth = '38rem'; tiposT(new Set(XT.map(t => SEG.chave(t))))
  }
  /* lista de tipos da janela, para a empresa escolhida: os que ela JÁ tem aparecem marcados e travados ("já cadastrado"); só os demais podem ser marcados */
  function tiposT(marca) {
    const box = el('st-tipos'); if (!box) return; const e = SEG.empresa(g('st-emp')), tem = new Set((e ? e.tipos : []).map(t => SEG.chave(t)));
    const on = marca || new Set([...box.querySelectorAll('[data-tp]:checked:not(:disabled)')].map(c => SEG.chave(c.value))), L = SEG.tiposLista(XT), sc = box.scrollTop;
    box.innerHTML = tpLista(L, t => tem.has(SEG.chave(t))
      ? tpLinha(t, `<label class="flex items-center gap-2 text-sm py-0.5 text-slate-500 flex-1 min-w-0" data-ja><input type="checkbox" data-tp checked disabled value="${esc(t)}"><span class="min-w-0 break-words">${esc(t)} <span class="text-[11px] text-emerald-600 dark:text-emerald-400">✔ já cadastrado</span></span></label>`, false) : chk(t, on.has(SEG.chave(t)), 0));
    box.scrollTop = sc; dicaTp(L); notasT();
    const i = el('st-i'); if (i) i.textContent = !e ? 'Escolha a empresa para ver os tipos que ela já tem.' : e.tipos.length ? 'Já cadastrados para esta empresa: ' + e.tipos.join(', ') + ' (' + pl(e.tipos.length, 'linha', 'linhas') + ' na tabela).' : 'Esta empresa ainda não tem tipo de seguro cadastrado.'
  }
  /* valor do contrato e observação de cada tipo NOVO marcado na janela "＋ Tipo de seguro" (os já cadastrados na empresa ficam como estão) */
  function notasT() {
    const box = el('st-notas'); if (!box) return;
    document.querySelectorAll('#st-notas [data-nota]').forEach(i => { NN[SEG.chave(i.dataset.tipo)] = i.value });
    document.querySelectorAll('#st-notas [data-vc]').forEach(i => { VN[SEG.chave(i.dataset.tipo)] = i.value });
    const T = SEG.obsOk ? [...document.querySelectorAll('#st-tipos [data-tp]:checked:not(:disabled)')].map(c => c.value) : [];
    box.innerHTML = T.length ? (SEG.vcOk ? lb('Valor do contrato e observação por tipo de seguro', '(opcional · cada tipo tem os seus)') : lb('Observação por tipo de seguro', '(opcional · cada tipo tem a sua)'))
      + T.map((t, i) => notaCampo('st-nota-' + i, t, NN[SEG.chave(t)], SEG.vcOk ? VN[SEG.chave(t)] || '' : undefined)).join('') + (SEG.obsOk && !SEG.vcOk ? vcFalta : '') : ''
  }
  function addTipoT() { /* tipo digitado: entra na lista já marcado */
    const i = el('st-outro'); if (!i) return; const t = i.value.replace(/\s+/g, ' ').trim(); if (!t) return;
    if (t.length > 60) { erroEm('st-e')('Cada tipo de seguro pode ter no máximo 60 caracteres.'); return }
    const e = SEG.empresa(g('st-emp')); if (e && e.tipos.some(x => SEG.chave(x) == SEG.chave(t))) { erroEm('st-e')('A empresa ' + e.cod + ' já tem o tipo de seguro “' + t + '”.'); return }
    const on = new Set([...document.querySelectorAll('#st-tipos [data-tp]:checked:not(:disabled)')].map(c => SEG.chave(c.value))); on.add(SEG.chave(t));
    XT = SEG.tiposNorm([...XT, t]); tiposT(on); tpVe(t); tpMsg(''); i.value = ''; i.focus(); const m = el('st-e'); if (m) m.classList.add('hidden')
  }

  /* ---------- 🗑 excluir um tipo da LISTA (as duas janelas) ---------- */
  /* a dica sob a lista (L = os tipos mostrados): só para quem pode excluir da lista */
  function dicaTp(L) {
    const d = el('tp-dica'); if (!d) return; let t = '';
    if (exclui() && SEG.catOk) { if (L.length) t = L.some(x => tpPode(x)) ? '🗑 exclui o tipo da lista. Só aparece nos tipos que nenhuma empresa usa; para os outros, primeiro retire o tipo das empresas. As empresas e os pagamentos não mudam.' : 'Todos os tipos da lista estão em uso por alguma empresa. Para excluir um tipo da lista, primeiro retire-o das empresas que o usam.' }
    else if (exclui() && SEG.catFalta) t = '⚠ Para poder excluir tipos da lista, rode o arquivo supabase/seguros-tipos.sql no Supabase. Enquanto isso a lista funciona como antes.';
    if (XC) t = '';   /* com a confirmação aberta ela já explica tudo: a dica sairia repetida */
    d.textContent = t; d.classList.toggle('hidden', !t)
  }
  /* resultado da última ação na lista (ok = verde · senão vermelho) · foco = leva o foco para ele (leitor de tela e teclado seguem a ação) */
  function tpMsg(m, ok, foco) {
    const e = el('tp-msg'); if (!e) return;
    e.textContent = m || ''; e.className = 'text-xs mb-2 outline-none ' + (m ? (ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500') : 'hidden');
    if (m && foco) e.focus()
  }
  /* repinta a lista da janela que está aberta, sem perder o que já foi marcado */
  const tpPinta = () => { if (el('st-tipos')) tiposT(); else if (el('se-tipos')) tiposE() };
  /* mostra o tipo na lista (rola até ele) */
  function tpVe(t) { const r = [...document.querySelectorAll('#st-tipos [data-trow], #se-tipos [data-trow]')].find(x => SEG.chave(x.dataset.trow) == SEG.chave(t)); if (r && r.scrollIntoView) r.scrollIntoView({ block: 'nearest' }) }
  /* a confirmação, dentro da própria janela (dlg() trocaria a janela e perderia o que foi marcado) */
  function tpBarra() {
    const b = el('tp-bar'); if (!b) return;
    if (!XC) { b.innerHTML = ''; return }
    b.innerHTML = `<div class="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 mb-2" data-xc role="alert"><div class="text-sm">Excluir o tipo <b data-xc-nome>${esc(XC)}</b> da lista?</div>
      <div class="text-xs text-slate-500 mt-0.5">Nenhuma empresa usa este tipo. As empresas e os pagamentos não mudam. A exclusão fica registrada na Auditoria. Para ter o tipo de volta, é só digitá-lo em “Outro tipo”.</div>
      <div class="flex justify-end gap-2 mt-2"><button type="button" id="tp-nao" class="btn2 !py-1 !text-xs" data-act="tipo-excluir-nao" onclick="seguros.xtc()">Cancelar</button><button type="button" id="tp-sim" class="btn2 !py-1 !text-xs !text-rose-500" data-act="tipo-excluir-sim" onclick="seguros.xtok()">Excluir da lista</button></div></div>`;
    const n = el('tp-nao'); if (n) { n.focus(); if (n.scrollIntoView) n.scrollIntoView({ block: 'nearest' }) }
  }
  function tpExcluir(b) { /* clicou no 🗑 de um tipo */
    const t = b && b.dataset ? b.dataset.tipo : ''; if (!t) return; const K = x => SEG.chave(x);
    if (!tpPode(t)) { XC = ''; tpBarra(); tpPinta(); tpMsg(SEG.tipoUso(t) ? 'O tipo “' + t + '” está em uso por alguma empresa e não pode ser excluído da lista.' : 'Não é possível excluir tipos da lista agora. Atualize a tela e tente de novo.', false, true); return }
    if (!SEG.tipoCat(t)) {   /* digitado nesta janela e ainda não gravado: sai da lista na hora, sem banco */
      XT = XT.filter(x => K(x) != K(t)); XE = XE.filter(x => K(x) != K(t)); XC = ''; tpBarra(); tpPinta(); tpMsg('Tipo “' + t + '” retirado da lista desta janela (ele ainda não tinha sido gravado).', true, true); return
    }
    XC = t; tpPinta(); tpBarra()
  }
  function tpCancela() { /* desistiu: a lista volta como estava e o foco volta para o 🗑 do tipo */
    const t = XC; XC = ''; tpBarra(); tpPinta(); tpMsg('');
    const b = [...document.querySelectorAll('[data-act="tipo-excluir"]')].find(x => SEG.chave(x.dataset.tipo) == SEG.chave(t)); if (b) b.focus()
  }
  async function tpConfirma() {
    const t = XC; if (!t) return; const K = x => SEG.chave(x), sim = el('tp-sim'), nao = el('tp-nao');
    if (sim) { sim.disabled = true; sim.textContent = 'Excluindo…' } if (nao) nao.disabled = true;
    let m, ok = false;
    try { const saiu = await SEG.excluirTipoLista(t); ok = true; m = saiu ? '✔ Tipo “' + t + '” excluído da lista.' : 'O tipo “' + t + '” já tinha saído da lista.' } catch (e) { m = '⚠ ' + (e.message || e) }
    if (ok) { XT = XT.filter(x => K(x) != K(t)); XE = XE.filter(x => K(x) != K(t)) }
    XC = ''; tpBarra(); tpPinta(); tpMsg(m, ok, true)   /* a lista é repintada de qualquer jeito: o tipo pode ter entrado em uso, ou saído, enquanto isso */
  }
  async function saveT() {
    const er = erroEm('st-e'), id = g('st-emp');
    if (!id) return er('Escolha a empresa na lista.');
    if (g('st-outro').trim()) { addTipoT(); if (g('st-outro').trim()) return }   /* tipo digitado e não adicionado: entra junto (se for inválido, o aviso já apareceu) */
    const novos = [...document.querySelectorAll('#st-tipos [data-tp]:checked:not(:disabled)')].map(c => c.value);
    if (!novos.length) return er('Marque ao menos um tipo de seguro (ou digite um novo e clique em Adicionar).');
    const e = SEG.empresa(id); if (e && e.tipos.length + novos.length > 20) return er('No máximo 20 tipos de seguro por empresa (' + e.cod + ' já tem ' + e.tipos.length + ').');
    const valores = {}; if (SEG.vcOk) document.querySelectorAll('#st-notas [data-vc]').forEach(i => { const x = i.value.trim(); if (x) valores[i.dataset.tipo] = num(x) });
    const ev = SEG.vcOk ? SEG.vcErro(valores, novos) : ''; if (ev) { vcFoco('#st-notas', valores); return er(ev) }
    const b = el('st-ok'), t0 = b.textContent; b.disabled = true; b.textContent = 'Salvando…';
    try {
      const notas = {}; document.querySelectorAll('#st-notas [data-nota]').forEach(i => { notas[i.dataset.tipo] = i.value });
      const r = await SEG.acrescentarTipos(id, novos, notas, valores); closeMd(); ERR = false;
      MSG = '✔ ' + pl(r.novos.length, 'tipo acrescentado', 'tipos acrescentados') + ' a ' + r.depois.cod + ' · ' + r.depois.razao + ': ' + r.novos.join(', ') + '. Agora ela tem ' + pl(r.depois.tipos.length, 'tipo de seguro', 'tipos de seguro') + ' (uma linha para cada).';
      if (TAB != 'emp') { TAB = 'emp'; salva() }
      if (!linhasVis().some(l => l.e.id == id && r.novos.some(t => SEG.chave(t) == SEG.chave(l.tipo)))) { FQ = FE = FT = FS = ''; LIM = 100 }   /* o filtro esconderia as linhas novas */
      render()
    } catch (e2) { b.disabled = false; b.textContent = t0; er('Não foi possível salvar: ' + (e2.message || e2)) }
  }

  /* ---------- pagamento: registrar / editar ---------- */
  function formP(emp0, id, foco, tipo0) {
    const x = id ? SEG.P.find(r => r.id == id) : null; if (!lanca() || (id && !x)) return;
    if (!SEG.ok) { dlg('Seguros', esc(SEG.erro || 'Os dados ainda estão carregando. Tente de novo em instantes.')); return }
    /* a lista traz as empresas ATIVAS (a do próprio pagamento sempre entra, mesmo inativa), em ordem alfabética da razão social */
    const ES = SEG.E.filter(e => e.ativo || (x && e.id == x.emp)).sort((a, b) => pt(a.razao, b.razao) || pt(a.cod, b.cod));
    if (!x && !ES.length) { dlg('Registrar pagamento', SEG.E.length ? 'Todas as empresas cadastradas estão inativas. Reative uma empresa na aba Empresas para registrar pagamentos.' : 'Cadastre primeiro a empresa na aba Empresas: o pagamento é registrado escolhendo a empresa numa lista.'); return }
    EDIT = id || null; TIPO0 = x ? '' : String(tipo0 || ''); const e0 = x ? x.emp : (emp0 && ES.some(e => e.id == emp0) ? emp0 : ''), hoje = SEG.hoje();
    mo(`<h2 class="text-lg font-bold mb-3">${x ? 'Editar pagamento' : 'Registrar pagamento'}</h2>
      <div class="max-h-[72vh] overflow-y-auto pr-1">
      ${lb('Empresa *', '(escolha na lista · razão social — código)', 'sp-emp')}<select id="sp-emp" class="inp w-full mb-1" onchange="seguros.pe()"><option value="">Selecione a empresa…</option>${ES.map(e => `<option value="${esc(e.id)}" ${e.id == e0 ? 'selected' : ''}>${esc(e.razao)} — ${esc(e.cod)}${e.ativo ? '' : ' (inativa)'}</option>`).join('')}</select>
      <p id="sp-emp-i" class="text-xs text-slate-500 mb-3 min-h-[1rem]"></p>
      <div class="grid grid-cols-2 gap-3 mb-3"><div>${lb('Tipo de seguro', '(opcional)', 'sp-tipo')}<select id="sp-tipo" class="inp w-full" onchange="seguros.pi()"></select></div>
        <div>${lb('Data do pagamento *', '', 'sp-dp')}<input id="sp-dp" type="date" class="inp w-full" min="2000-01-01" max="${hoje}" value="${esc(x ? x.dp : hoje)}" oninput="seguros.pi()"></div></div>
      <div class="grid grid-cols-2 gap-3 mb-1"><div>${lb('Valor pago *', '(R$)', 'sp-v')}<input id="sp-v" class="inp w-full text-right tabular-nums" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${x ? esc(fnum(x.v)) : ''}" oninput="seguros.pi()" onblur="seguros.vf(this)"></div>
        <div>${lb('Nº da parcela *', '(1 a 999)', 'sp-parc')}<input id="sp-parc" type="number" min="1" max="999" step="1" inputmode="numeric" class="inp w-full tabular-nums" placeholder="1" value="${x ? x.parc : ''}" oninput="seguros.pi()"></div></div>
      <p id="sp-i" class="text-xs mb-3 min-h-[1rem]"></p>
      <p id="sp-c" class="hidden text-xs mb-3" data-ctr></p>
      ${lb('Observação', '(opcional)', 'sp-obs')}<input id="sp-obs" class="inp w-full mb-3" maxlength="300" value="${esc(x ? x.obs : '')}">
      <div class="rounded-xl border border-slate-200 dark:border-slate-700 p-3 mb-3" data-comp><div class="text-sm font-semibold mb-1">Comprovante de pagamento <span class="text-xs font-normal text-slate-400">(opcional · PDF, PNG, JPG ou WEBP · até 10 MB)</span></div>
        ${x && x.path ? `<div class="flex flex-wrap items-center gap-2 text-sm mb-2" data-atual><span class="min-w-0 truncate max-w-[270px]" title="${esc(x.nome)}">📎 ${esc(x.nome)} <span class="text-xs text-slate-500">· ${SEG.tam(x.bytes)}</span></span><button type="button" class="${bt}" onclick="seguros.ver('${esc(x.id)}')">👁 Visualizar</button><button type="button" class="${bt}" onclick="seguros.dl('${esc(x.id)}')">⬇ Baixar</button></div>
          <label class="flex items-center gap-2 text-xs mb-2 cursor-pointer"><input id="sp-rem" type="checkbox"> Remover este comprovante (ele continua guardado no histórico)</label>` : ''}
        <input id="sp-arq" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp" class="inp w-full" aria-label="Arquivo do comprovante" onchange="seguros.pa(this)">
        <p id="sp-arq-i" class="text-xs text-slate-500 mt-1 min-h-[1rem]">${x && x.path ? 'Escolha um arquivo só se for trocar: o comprovante atual vai para o histórico.' : ''}</p>
        ${x && x.ant.length ? `<div class="mt-2 border-t border-slate-200 dark:border-slate-700 pt-2" data-ant><div class="text-xs font-semibold text-slate-500 mb-1">Comprovantes anteriores (${x.ant.length})</div>${x.ant.map((h, i) => ({ h, i })).reverse().map(({ h, i }) => `<div class="flex flex-wrap items-center gap-2 text-xs py-0.5"><span class="min-w-0 truncate max-w-[230px]" title="${esc(h.nome)}">${esc(h.nome)}</span><span class="text-slate-500">${SEG.tam(h.bytes)}${h.sem ? ' · substituído em ' + dh(h.sem) : ''}</span><button type="button" class="${bt}" onclick="seguros.ver('${esc(x.id)}',${i})">👁</button><button type="button" class="${bt}" onclick="seguros.dl('${esc(x.id)}',${i})">⬇</button></div>`).join('')}</div>` : ''}</div>
      </div>
      <p id="sp-e" class="hidden text-sm text-rose-500 mb-3"></p>
      <div class="flex justify-end gap-2"><button class="btn2" onclick="closeMd()">Cancelar</button><button id="sp-ok" class="btn" onclick="seguros.sp()">${x ? 'Salvar alterações' : 'Registrar pagamento'}</button></div>`);
    $('#mdb').style.maxWidth = '38rem'; tipoOpts(true); empInfo(); pagInfo();
    if (foco) setTimeout(() => { const a = el('sp-arq'); if (a) a.focus() }, 0)
  }
  /* tipos de seguro da empresa escolhida (abrir = montando a janela; senão, trocou a empresa). Só um tipo cadastrado: já vem marcado, exceto ao abrir um pagamento existente */
  function tipoOpts(abrir) {
    const s = el('sp-tipo'); if (!s) return; const e = SEG.empresa(g('sp-emp')), x = EDIT ? SEG.P.find(r => r.id == EDIT) : null, T = e ? e.tipos.slice() : [], K = SEG.chave.bind(SEG);
    const velho = x && e && x.emp == e.id && x.tipo && !T.some(t => K(t) == K(x.tipo)) ? x.tipo : ''; if (velho) T.push(velho);
    const cur = abrir ? (x ? x.tipo : TIPO0) : s.value; let sel = cur ? T.find(t => K(t) == K(cur)) : '';
    if (!sel && T.length == 1 && !(abrir && x)) sel = T[0];
    s.innerHTML = `<option value="">${!e ? 'Escolha a empresa primeiro' : T.length ? '— não informar —' : 'Empresa sem tipos cadastrados'}</option>${T.map(t => `<option value="${esc(t)}" ${sel && t == sel ? 'selected' : ''}>${esc(t)}${t == velho ? ' (não consta mais no cadastro)' : ''}</option>`).join('')}`;
    s.disabled = !e || !T.length
  }
  function empInfo() { /* CNPJ, seguros e resumo de pagamentos da empresa escolhida */
    const p = el('sp-emp-i'); if (!p) return; const e = SEG.empresa(g('sp-emp'));
    if (!e) { p.className = 'text-xs text-slate-500 mb-3 min-h-[1rem]'; p.textContent = 'A lista traz as empresas cadastradas na aba Empresas.'; return }
    const a = SEG.agrega()[e.id];
    p.className = 'text-xs mb-3 ' + (e.ativo ? 'text-slate-500' : AMB);
    p.textContent = 'CNPJ ' + SEG.cnpjFmt(e.cnpj) + ' · ' + (e.tipos.length ? 'Seguros: ' + e.tipos.join(', ') : 'sem tipos de seguro cadastrados') + ' · ' + (a ? pl(a.n, 'pagamento', 'pagamentos') + ' (' + brl(a.tot) + ')' : 'nenhum pagamento ainda') + (e.ativo ? '' : ' · EMPRESA INATIVA')
  }
  function pagInfo() { /* avisos de duplicidade e a última parcela registrada */
    const p = el('sp-i'); if (!p) return; const id = g('sp-emp'), tipo = g('sp-tipo'), parc = parseInt(g('sp-parc'), 10), v = num(g('sp-v'));
    let t = '', k = 'text-slate-500';
    if (id) {
      const L = SEG.P.filter(r => r.id != EDIT && r.emp == id && SEG.chave(r.tipo) == SEG.chave(tipo)), nm = tipo ? ' (' + tipo + ')' : '';
      const igual = parc > 0 && isFinite(v) ? L.find(r => r.parc == parc && SEG.c(r.v) == SEG.c(v)) : null, outra = parc > 0 ? L.find(r => r.parc == parc) : null;
      if (igual) { t = `⚠ Já existe um pagamento igual (mesma empresa, tipo, parcela ${parc} e valor) registrado em ${dmy(igual.dp)}: confira para não lançar em duplicidade.`; k = AMB }
      else if (outra) { t = `⚠ A parcela ${parc} desta empresa${nm} já tem pagamento de ${brl(outra.v)} em ${dmy(outra.dp)}. Se este é um pagamento complementar, pode continuar.`; k = AMB }
      else { const u = L.reduce((m, r) => Math.max(m, r.parc), 0); if (u) t = `Última parcela registrada para esta empresa${nm}: ${u}.` }
      /* empresa com mais de um tipo e nenhum escolhido: o pagamento entraria na linha "sem tipo informado" */
      const e = SEG.empresa(id); if (!tipo && e && e.tipos.length > 1) { t = `⚠ Esta empresa tem ${e.tipos.length} tipos de seguro: escolha o tipo para o pagamento entrar na linha certa (sem isso ele fica “sem tipo informado”).` + (t ? ' ' + t : ''); k = AMB }
    }
    p.className = 'text-xs mb-3 min-h-[1rem] ' + k; p.textContent = t; ctrInfo()
  }
  /* o CONTRATO do tipo escolhido (empresa + tipo): valor, já pago e saldo — e o saldo que ficaria com o valor que está sendo digitado. Só informa: o pagamento nunca é barrado por causa do saldo.
     Ao editar um pagamento, ele mesmo não conta no "já pago" (o valor digitado entra no lugar) */
  function ctrInfo() {
    const p = el('sp-c'); if (!p) return; let t = '', k = 'text-slate-500';
    const e = SEG.empresa(g('sp-emp')), tipo = g('sp-tipo');
    if (SEG.vcOk && e && tipo) {
      const vc = SEG.vcDe(e, tipo);
      if (vc == null) t = 'O tipo ' + tipo + ' ainda não tem o valor do contrato informado, então o saldo a pagar dele não é calculado. Informe o valor em “✎ Editar” (ou em “informar”, na linha da tabela).';
      else {
        const pago = SEG.P.filter(r => r.id != EDIT && r.emp == e.id && SEG.chave(r.tipo) == SEG.chave(tipo)).reduce((a, r) => a + SEG.c(r.v), 0), v = num(g('sp-v')), nov = isFinite(v) && v > 0 ? SEG.c(v) : 0, saldo = SEG.c(vc) - pago, depois = saldo - nov;
        t = 'Contrato deste tipo: ' + brl(vc) + ' · já pago ' + brl(pago / 100) + ' · saldo ' + brl(saldo / 100);
        if (nov) { if (depois < 0) { t += ' → com este pagamento ficaria pago a maior em ' + brl(-depois / 100) + ' (o pagamento não é barrado).'; k = AMB } else t += ' → com este pagamento o saldo fica ' + brl(depois / 100) + (depois == 0 ? ' (contrato quitado)' : '') + '.' }
        else if (saldo < 0) { t += ' (já pago a maior)'; k = AMB }
      }
    }
    p.className = 'text-xs mb-3 ' + k + (t ? '' : ' hidden'); p.textContent = t
  }
  function arqSel(inp) { /* arquivo escolhido: mostra nome e tamanho (ou o problema, antes de enviar) */
    const a = el('sp-arq-i'), f0 = inp && inp.files && inp.files[0], rem = el('sp-rem'), x = EDIT ? SEG.P.find(r => r.id == EDIT) : null; if (!a) return;
    if (!f0) { a.className = 'text-xs text-slate-500 mt-1 min-h-[1rem]'; a.textContent = x && x.path ? 'Escolha um arquivo só se for trocar: o comprovante atual vai para o histórico.' : ''; if (rem) rem.disabled = false; return }
    const v = SEG.validar(f0); a.className = 'text-xs mt-1 min-h-[1rem] ' + (v ? 'text-rose-500' : 'text-slate-500');
    a.textContent = v || '📎 ' + f0.name + ' · ' + SEG.tam(f0.size) + (x && x.path ? ' — substitui o comprovante atual (que fica no histórico)' : '');
    if (rem) { rem.checked = false; rem.disabled = true }
  }
  async function saveP() {
    const er = erroEm('sp-e'), id = EDIT, inp = el('sp-arq'), file = (inp && inp.files && inp.files[0]) || null, vt = g('sp-v').trim(), v = num(vt), pt_ = g('sp-parc').trim(), parc = /^\d+$/.test(pt_) ? parseInt(pt_, 10) : NaN;
    const x = { emp: g('sp-emp'), tipo: g('sp-tipo'), dp: g('sp-dp'), v, parc, obs: g('sp-obs').trim(), file, remover: !file && ck('sp-rem') };
    /* ordem dos campos da janela: Empresa · Tipo · Data · Valor · Parcela · Comprovante */
    if (!x.emp) return er('Escolha a empresa na lista.');
    if (!x.dp) return er('Informe a data do pagamento.');
    if (!isFinite(v)) return er(vt ? 'Valor pago inválido: informe um valor em reais (ex.: 1.250,00).' : 'Informe o valor pago.');
    if (isNaN(parc)) return er(pt_ ? 'Número da parcela inválido: use um número inteiro de 1 a 999.' : 'Informe o número da parcela.');
    const m = SEG.validaPagamento(x, id); if (m) return er(m);
    const b = el('sp-ok'), t0 = b.textContent; b.disabled = true; b.textContent = file ? 'Enviando…' : 'Salvando…';
    try {
      let novo = null; if (id) await SEG.alterar(id, x); else novo = await SEG.registrar(x);
      closeMd(); ERR = false; const e = emp(x.emp);
      MSG = id ? '✔ Pagamento atualizado.' : '✔ Pagamento de ' + brl(v) + ' (parcela ' + parc + ') registrado para ' + e.razao + '.' + (file ? '' : ' Comprovante pendente: anexe-o depois em “📎 Anexar”.');
      if (!id && TAB != 'pag') { TAB = 'pag'; salva() }
      if (novo && !pagVis().some(p => p.id == novo.id)) { FQ = FE = FT = FD1 = FD2 = FC = ''; LIM = 100 } /* o filtro esconderia o pagamento recém-registrado */
      render()
    } catch (e) { b.disabled = false; b.textContent = t0; er('Não foi possível salvar: ' + (e.message || e)) }
  }
  function delP(id) {
    const p = SEG.P.find(r => r.id == id); if (!exclui() || !p) return; const e = emp(p.emp), n = (p.path ? 1 : 0) + p.ant.length;
    dlg('Excluir pagamento', `Excluir o pagamento de <b>${brl(p.v)}</b> (parcela ${p.parc}) de <b>${esc(e.razao)}</b>, pago em ${dmy(p.dp)}? ${n ? (n == 1 ? 'O comprovante também será apagado. ' : 'Os ' + n + ' comprovantes (o atual e os anteriores) também serão apagados. ') : ''}Esta ação não pode ser desfeita e fica registrada na Auditoria.`, async () => {
      try { await SEG.excluir(id); MSG = '✔ Pagamento excluído.'; ERR = false } catch (e2) { MSG = '⚠ ' + (e2.message || e2); ERR = true } render()
    })
  }

  /* ---------- Excel (padrão visual do Consórcio, js/core/xlsx_rel.js): abas Empresas e Pagamentos, valores em R$ Contábil, CNPJ e código como texto ---------- */
  /* pedido BZ: o arquivo, o título de cada aba e o título do documento são HISTORICO_PAGAMENTOS_CSD_SEGUROS; só as colunas do padrão da planilha do Consórcio (sem observação, comprovante e registro) */
  const ARQ = 'HISTORICO_PAGAMENTOS_CSD_SEGUROS';
  async function xl() {
    try {
      /* LN = as linhas da aba Empresas (UMA POR TIPO DE SEGURO de cada empresa) · PS = os pagamentos. Na aba Empresas valem as linhas mostradas (e os pagamentos delas); na aba
         Pagamentos valem os pagamentos filtrados e as linhas (por tipo) que têm algum deles */
      let LN, PS;
      if (TAB == 'emp') { LN = linhasVis(); PS = [].concat(...LN.map(l => l.pags)) }
      else { PS = pagVis(); LN = SEG.linhasTodas(PS).filter(l => l.n) }
      if (!(TAB == 'emp' ? LN : PS).length) { MSG = TAB == 'emp' ? 'Não há empresas para exportar com os filtros atuais.' : 'Não há pagamentos para exportar com os filtros atuais.'; ERR = true; atualiza(); return }
      const E = XR, eN = id => emp(id), fe = FE ? emp(FE) : null, ne = empresasDe(LN).length;
      PS = PS.slice().sort((a, b) => a.dp < b.dp ? -1 : a.dp > b.dp ? 1 : a.ce < b.ce ? -1 : a.ce > b.ce ? 1 : 0);
      const filtros = [FQ.trim() && 'Busca: “' + FQ.trim() + '”', fe && 'Empresa: ' + fe.razao, FT && 'Tipo de seguro: ' + (FT == SEMT ? 'sem tipo informado' : FT),
        TAB == 'emp' ? (FS && 'Situação: ' + (FS == 'ativa' ? 'Ativas' : 'Inativas')) : (FD1 || FD2 ? 'Pagamento de ' + (FD1 ? dmy(FD1) : '…') + ' a ' + (FD2 ? dmy(FD2) : '…') : ''),
        TAB == 'pag' && FC && (FC == 'com' ? 'Com comprovante' : 'Comprovante pendente')].filter(Boolean),
        sub = [pl(LN.length, 'linha', 'linhas') + ' (' + pl(ne, 'empresa', 'empresas') + ')', pl(PS.length, 'pagamento', 'pagamentos'), filtros.length ? 'Filtros: ' + filtros.join(' · ') : '', 'Gerado em ' + E.hoje()].filter(Boolean).join(' · '),
        wb = XP.book({ titulo: ARQ });
      /* VALOR TOTAL DO CONTRATO e SALDO A PAGAR: só na exportação feita a partir da aba Empresas (as linhas trazem todos os pagamentos delas). Na exportação da aba Pagamentos o total pago de cada linha
         é só o dos pagamentos filtrados, e um saldo calculado em cima dele estaria errado */
      const vcX = SEG.vcOk && TAB == 'emp', R = vcX ? SEG.resumo(LN) : null;
      const subE = vcX ? sub + ' · Saldo a pagar = valor do contrato − total pago (só dos tipos com valor de contrato informado' + (R.nSem ? '; ' + pl(R.nSem, 'tipo sem valor', 'tipos sem valor') : '') + ')' : sub;
      /* texto do tipo na planilha: o tipo; ou o motivo de não haver (sem tipo cadastrado / pagamentos sem tipo) */
      const tx = l => l.kind == 'tipo' ? l.tipo : l.kind == 'velho' ? l.tipo + ' (' + ROT.velho + ')' : ROT[l.kind];
      const ce = [
        { h: 'CÓDIGO', g: l => l.e.cod, nf: 'texto', al: 'center', tot: 'TOTAL' },
        { h: 'RAZÃO SOCIAL', g: l => l.e.razao, w: 1, maxW: 52 },
        { h: 'CNPJ', g: l => SEG.cnpjFmt(l.e.cnpj), nf: 'texto', al: 'center' },
        { h: 'TIPO DE SEGURO', g: tx, w: 1, maxW: 52 },
        { h: 'SITUAÇÃO', g: l => l.e.ativo ? 'Ativa' : 'Inativa', al: 'center' },
        { h: 'PAGAMENTOS', g: l => l.n, nf: 'int', al: 'center', tal: 'center', tot: 'sum' },
        ...(vcX ? [{ h: 'VALOR TOTAL DO CONTRATO', g: l => l.vc, nf: 'contabil', k: 'vc', tot: 'sum' }] : []),
        { h: 'TOTAL PAGO', g: l => l.tot, nf: 'contabil', k: 'pg', tot: 'sum' },
        ...(vcX ? [{ h: 'SALDO A PAGAR', g: l => l.saldo, f: (r, i, Lt, l) => l.vcC == null ? null : `${Lt.vc}${r}-${Lt.pg}${r}`, nf: 'contabil', tot: 'sum' }] : []),
        { h: 'ÚLTIMO PAGAMENTO', g: l => l.ult ? XP.serial(l.ult) : null, nf: 'data' },
        { h: 'SEM COMPROVANTE', g: l => l.sem, nf: 'int', al: 'center', tal: 'center', tot: 'sum' }];
      const a1 = E.dados(wb, 'Empresas', { titulo: ARQ, sub: subE, rod: 'Consórcio Santa Dulce · Seguros', rows: LN, hr: 8, fz: 1, cent: 1, total: LN.length > 1, cols: ce });
      a1.ws.o.zoom = 90;
      const cp = [
        { h: 'DATA DO PAGAMENTO', g: p => XP.serial(p.dp), nf: 'data', tot: 'TOTAL' },
        { h: 'CÓDIGO', g: p => eN(p.emp).cod, nf: 'texto', al: 'center' },
        { h: 'EMPRESA (RAZÃO SOCIAL)', g: p => eN(p.emp).razao, w: 1, maxW: 52 },
        { h: 'CNPJ', g: p => SEG.cnpjFmt(eN(p.emp).cnpj), nf: 'texto', al: 'center' },
        { h: 'TIPO DE SEGURO', g: p => p.tipo || null, w: 1, maxW: 52 },
        { h: 'VALOR PAGO', g: p => p.v, nf: 'contabil', tot: 'sum' },
        { h: 'Nº DA PARCELA', g: p => p.parc, nf: 'int', al: 'center' }];
      const a2 = E.dados(wb, 'Pagamentos', { titulo: ARQ, sub, rod: 'Consórcio Santa Dulce · Seguros', rows: PS, hr: 8, fz: 1, cent: 1, total: PS.length > 1, cols: cp });
      a2.ws.o.zoom = 90;
      await saveAs(ARQ + '.xlsx', await wb.save())
    } catch (e) { MSG = '⚠ Não consegui gerar o Excel: ' + (e.message || e); ERR = true; atualiza() }
  }

  /* ---------- atualização automática (outro usuário cadastrou, registrou, anexou comprovante...) ---------- */
  function atual() {
    if (VIEW.classList.contains('hidden')) return; const a = document.activeElement;
    if (a && VIEW.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) { PEND = true; return } atualiza()
  }
  try {
    SEG.on(atual);
    VIEW.addEventListener('focusout', () => { if (PEND) setTimeout(() => { const a = document.activeElement; if (PEND && !(a && VIEW.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName))) { PEND = false; atualiza() } }, 80) })
  } catch (e) { }

  window.seguros = {
    show() { MSG = ''; ERR = false; render(); SEG.carregar().catch(e => { if (!SEG.erro) SEG.erro = e.message || String(e) }).then(atualiza) },
    tab(t) { if (t != 'emp' && t != 'pag') return; TAB = t; LIM = 100; salva(); render() },
    q(v) { FQ = v; LIM = 100; atualiza() },
    fl(k, v) { if (k == 'e') FE = v; else if (k == 't') FT = v; else if (k == 's') FS = v; else if (k == 'd1') FD1 = v; else if (k == 'd2') FD2 = v; else if (k == 'c') FC = v; LIM = 100; render() },
    lm() { FQ = FE = FT = FS = FD1 = FD2 = FC = ''; LIM = 100; render() },
    mais() { LIM += 100; atualiza() },
    pg(id, tipo) { TAB = 'pag'; FE = id; FT = tipo == null ? '' : (tipo || SEMT); LIM = 100; salva(); render() },     /* "N pagamentos" da empresa (e do tipo, se informado; '' = sem tipo) → aba de pagamentos filtrada */
    hist(id) { ABRE[id] = !ABRE[id]; atualiza() },
    /* botões de uma LINHA da tabela (empresa × tipo): i = índice dela na tela (LIN) */
    ln(acao, i) {
      const l = LIN[i]; if (!l) return; const id = l.e.id, tipo = l.kind == 'tipo' || l.kind == 'velho' ? l.tipo : '';
      if (acao == 'pagar') formP(id, null, false, tipo); else if (acao == 'tipo') formT(id, l.kind == 'velho' ? l.tipo : ''); else if (acao == 'editar') formE(id);
      else if (acao == 'excluir') delL(l); else if (acao == 'pg') this.pg(id, tipo); else if (acao == 'valor') { if (l.kind == 'tipo') formE(id, l.tipo) }
    },
    ne: () => formE(), ee: id => formE(id), se: saveE, xe: delE, cnpj: cnpjIn, add: addTipo,
    nt: emp0 => formT(emp0), te: () => tiposT(), ta: addTipoT, st: saveT, nota() { notasE(); notasT() }, tc: id => formT(id), xt: tpExcluir, xtc: tpCancela, xtok: tpConfirma,
    np: emp0 => formP(emp0), ep: (id, foco) => formP(null, id, foco), sp: saveP, xp: delP, pe() { tipoOpts(); empInfo(); pagInfo() }, pi: pagInfo, pa: arqSel,
    vf(i) { const n = num(i.value); if (isFinite(n) && n > 0) i.value = fnum(n) },
    ver, dl, xl, zip: zipComp, _r: render
  };
})();
