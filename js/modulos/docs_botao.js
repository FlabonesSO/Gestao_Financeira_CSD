/* Botão "✍️ Doc. Assinados" dos relatórios REIDI, Fundo de Reserva, Controle N.D. e Aportes e Programação Financeira Quadrimestral.
   Abre uma janela com os documentos assinados DAQUELE relatório — os mesmos que aparecem no relatório "Doc Assinados" (menu), na aba da categoria correspondente —
   e permite ABRIR cada um na própria tela (sem baixar). O administrador também anexa novos (vários de uma vez; referência opcional) e exclui (com confirmação).
   Pedido CI (V68): quem tem a permissão "docs.ver" (Usuários › Doc Assinados · Visualizar o relatório; o perfil Visualização já vem com ela) também recebe o botão, em modo SOMENTE LEITURA
   (só "👁 Abrir": sem "＋ Anexar documento", sem referência e sem "🗑 Excluir") — para conferir as assinaturas de aprovação. Anexar e excluir continuam só do administrador.
   Categorias (os ids são os do banco e não mudam): reidi · fundo_reserva · fluxo_caixa (= Programação Financeira Quadrimestral) · controle_aportes (= Controle N.D. e Aportes).
   Dados: DOCA (js/core/docs_assinados_dados.js) · visualizador: NFV (js/core/nf_visualizador.js) · janela: mo()/closeMd() (js/modulos/usuarios.js).
   REIDI: os documentos que já tinham sido anexados pelo botão antigo (RDOC) entram na lista como sempre (DOCA os traz como "legado"). Se a tabela nova ainda não existir no banco
   (SQL doc-assinados.sql não rodado), o botão do REIDI continua abrindo a janela antiga (reidiDocs); nos outros relatórios mostra o aviso de instalação.
   Pedido CL (V71): no Controle N.D. e Aportes (DOCA.COMP_CATS) cada documento tem uma COMPETÊNCIA (mês/ano): o administrador a escolhe ao anexar (campo obrigatório) e pode corrigi-la depois (✎ Competência);
   a janela mostra a competência de cada documento e filtra por PERÍODO (De/Até, ou "Sem competência" para os anexados antes). Abre SEMPRE em "Todas as competências". Quem tem docs.ver também filtra (só leitura).
   Sem o SQL docs-competencia.sql (DOCA.COMP falso) nada disso aparece e a janela funciona como antes; o administrador vê o aviso de instalação.
   O botão só é desenhado para administrador ou quem tem docs.ver; o banco também só entrega a lista e os arquivos a eles (RLS da tabela e do armazenamento: supabase/doc-assinados.sql + docs-permissao.sql)
   e só aceita anexar/excluir do administrador. */
(() => {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    $id = id => document.getElementById(id),
    pl = (n, um, vs) => n + ' ' + (n == 1 ? um : vs),
    admin = () => typeof ROLE != 'undefined' && ROLE == 'admin',
    podeVer = () => typeof PERM != 'undefined' ? PERM.tem('docs.ver') : admin(),   /* ver/abrir: administrador ou docs.ver · anexar/excluir: só admin() */
    /* textos do visualizador (padrão dele é "NF") */
    TXT = { rotulo: 'Documento assinado', carregando: 'Carregando o documento…', falhaAbrir: 'Não foi possível abrir o documento', falhaBaixar: 'Não consegui baixar o documento', falhaCarregar: 'Não consegui carregar o documento' },
    /* a janela está aberta (e é a nossa)? devolve a raiz */
    raiz = () => { const m = $id('md'), r = $id('dbt'); return m && r && !m.classList.contains('hidden') ? r : null };
  let CAT = '',          /* categoria do relatório que abriu a janela */
    CARGA = 'carregando', /* 'carregando' | 'ok' | 'erro' */
    BUSY = false, PROG = '', MSG = null, /* MSG = { ok: 'texto', er: ['linhas'] } */
    CONF = null,         /* key do documento que espera a confirmação de exclusão */
    FDE = '', FATE = '', FSEM = false,   /* V71 · filtro por competência: De/Até ('AAAA-MM' ou '' = todas) e "só sem competência" */
    EDIT = null,         /* V71 · key do documento cuja competência está sendo corrigida */
    ULT = '',            /* V71 · última competência escolhida (vira a sugestão do próximo anexo) */
    TOK = 0;

  const quando = d => 'Anexado' + (d.por ? ' por ' + d.por : '') + (d.em ? ' em ' + BASE.fdh(d.em) : ''),
    detalhe = d => [d.ref ? 'Ref.: ' + d.ref : '', quando(d), RDOC.ROT[d.tipo] || '', RDOC.tam(d.bytes)].filter(Boolean).join(' · '),
    docs = () => DOCA.L.filter(d => d.cat == CAT),
    nomeCat = () => DOCA.rotCat(CAT),
    catOk = c => DOCA.CATS.some(x => x.id == c),
    /* V71 · esta janela usa competência? (categoria que usa + coluna instalada no banco) */
    comp = () => !!DOCA.COMP && DOCA.usaComp(CAT),
    fmt = (c, curto) => DOCA.fmtComp(c, curto),
    filtrado = () => comp() && !!(FDE || FATE || FSEM),
    visiveis = () => comp() ? DOCA.filtra(docs(), { de: FDE, ate: FATE, sem: FSEM }) : docs(),
    descFiltro = () => FSEM ? 'sem competência' : FDE && FATE ? (FDE == FATE ? 'competência ' + fmt(FDE) : 'competência de ' + fmt(FDE) + ' a ' + fmt(FATE)) : FDE ? 'competência a partir de ' + fmt(FDE) : 'competência até ' + fmt(FATE),
    hojeComp = () => { const h = new Date(); return h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') },
    opMeses = (sel, extras) => DOCA.mesesOpcoes(extras || docs().map(d => d.comp)).map(m => `<option value="${m}" ${m == sel ? 'selected' : ''}>${esc(fmt(m))}</option>`).join('');

  const shell = () => `<div id="dbt" role="dialog" aria-modal="true" aria-labelledby="dbt-t" tabindex="-1" class="outline-none" data-cat="${esc(CAT)}">
    <div class="flex items-start gap-3 mb-1"><h2 id="dbt-t" class="text-lg font-bold mr-auto">Documentos assinados <span class="font-normal text-slate-500" data-cat-nome>· ${esc(nomeCat())}</span></h2>
      <button type="button" class="btn2" data-a="fechar" aria-label="Fechar">✕ Fechar</button></div>
    ${admin() ? `<p class="text-sm text-slate-500 mb-4">Anexe aqui os documentos já assinados deste relatório. Use <b>Abrir</b> para ver o arquivo na tela, sem baixar, e conferir se foi aprovado.</p>
    <div id="dbt-compbox" class="mb-2"></div>
    <div class="grid sm:grid-cols-[1fr_auto] gap-x-3 gap-y-2 items-end mb-3">
      <div><label class="block text-sm font-medium mb-1" for="dbt-ref">Referência <span class="font-normal text-slate-500">(opcional · vale para os arquivos que você anexar agora)</span></label>
        <input id="dbt-ref" type="text" class="inp w-full" maxlength="${DOCA.REFMAX}" placeholder="Ex.: Termo 001/2026 · NF 00000004" autocomplete="off"></div>
      <button type="button" id="dbt-add" class="btn" data-a="anexar">＋ Anexar documento</button>
      <span class="text-xs text-slate-500 sm:col-span-2">PDF, PNG, JPG ou WEBP · até 10 MB cada · pode escolher vários</span>
      <input id="dbt-f" type="file" multiple hidden accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"></div>` : `<p class="text-sm text-slate-500 mb-4" data-somente-leitura>Documentos já assinados deste relatório. Use <b>Abrir</b> para ver o arquivo na tela, sem baixar, e conferir as assinaturas de aprovação.</p>`}
    <div id="dbt-st" role="status" aria-live="polite"></div>
    <div id="dbt-filtro"></div>
    <div id="dbt-lista"></div>
    <div class="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-sm"><button type="button" class="underline text-indigo-600 dark:text-indigo-400" data-a="relatorio">Ver todos os documentos assinados (relatório Doc Assinados) →</button></div></div>`;

  function estado() {
    let h = '';
    if (PROG) h += `<div class="rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 px-3 py-2 text-sm mb-3" data-prog>⏳ ${esc(PROG)}</div>`;
    if (MSG && MSG.ok) h += `<div class="rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-3 py-2 text-sm mb-3" data-ok>✔ ${esc(MSG.ok)}</div>`;
    if (MSG && MSG.er && MSG.er.length) h += `<div class="rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 px-3 py-2 text-sm mb-3" data-er>${MSG.er.map(t => '⚠ ' + esc(t)).join('<br>')}</div>`;
    return h
  }

  /* V71 · barra do filtro por competência (só com documentos e com o SQL instalado) */
  function filtro() {
    if (CARGA != 'ok' || !comp()) return '';
    const L = docs(), cs = DOCA.competencias(L, CAT), nSem = L.filter(d => !d.comp).length; if (!cs.length && !nSem) return '';
    const ops = sel => '<option value="">Todas</option>' + cs.concat(sel && !cs.some(x => x.comp == sel) ? [{ comp: sel, n: 0 }] : []).map(x => `<option value="${x.comp}" ${x.comp == sel ? 'selected' : ''}>${esc(fmt(x.comp))} (${x.n})</option>`).join(''),
      lb = 'text-xs font-semibold uppercase tracking-wide text-slate-500';
    return `<div class="flex flex-wrap items-end gap-x-3 gap-y-2 mb-3" data-filtro>
      <span class="${lb} self-center">Filtrar por competência</span>
      <label class="${lb}">De<select id="dbt-de" class="inp block mt-1 normal-case font-normal text-sm" data-f="de" ${FSEM || BUSY ? 'disabled' : ''}>${ops(FDE)}</select></label>
      <label class="${lb}">Até<select id="dbt-ate" class="inp block mt-1 normal-case font-normal text-sm" data-f="ate" ${FSEM || BUSY ? 'disabled' : ''}>${ops(FATE)}</select></label>
      ${nSem ? `<button type="button" class="${FSEM ? 'btn' : 'btn2'} !py-1.5 text-xs" data-a="sem" aria-pressed="${FSEM}" ${BUSY ? 'disabled' : ''}>Sem competência (${nSem})</button>` : ''}
      ${filtrado() ? '<button type="button" class="underline text-sm text-indigo-600 dark:text-indigo-400" data-a="limpa">Limpar filtro</button>' : ''}</div>`
  }

  /* V71 · campo Competência do anexo (só administrador; o valor escolhido sobrevive aos redesenhos) */
  function compBox(v) {
    if (CARGA != 'ok' || !admin() || !comp()) return '';
    const L = docs().map(d => d.comp), sel = DOCA.compOk(v) ? v : (DOCA.compOk(ULT) ? ULT : DOCA.compOk(FATE) ? FATE : DOCA.compOk(FDE) ? FDE : hojeComp());
    return `<label class="block text-sm font-medium mb-1" for="dbt-comp">Competência <span class="font-normal text-slate-500">(mês a que o documento se refere · vale para os arquivos que você anexar agora)</span></label>
      <select id="dbt-comp" class="inp w-full sm:w-64" ${BUSY ? 'disabled' : ''}>${opMeses(sel, L.concat([sel]))}</select>`
  }

  function linha(d) {
    const conf = CONF == d.key && admin(), img = d.tipo != 'application/pdf', k = esc(d.key), edit = EDIT == d.key && admin() && comp() && !conf,
      chip = comp() ? (d.comp ? `<span class="shrink-0 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 text-xs font-medium" data-comp title="Competência">${esc(fmt(d.comp))}</span>` : '<span class="shrink-0 rounded-full bg-slate-500/10 text-slate-600 dark:text-slate-300 px-2 py-0.5 text-xs font-medium" data-comp-sem>Sem competência</span>') : '';
    return `<li class="rounded-xl border ${conf ? 'border-rose-500/50 bg-rose-500/5' : 'border-slate-200 dark:border-slate-800'} px-3 py-2.5" data-doc="${k}">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span class="text-2xl shrink-0" aria-hidden="true">${img ? '🖼️' : '📄'}</span>
        <div class="min-w-0 mr-auto flex-1 basis-40"><div class="flex flex-wrap items-center gap-x-2 gap-y-1"><span class="font-medium truncate max-w-full" title="${esc(d.nome)}" data-nome>${esc(d.nome)}</span>${chip}</div><div class="text-xs text-slate-500" data-meta>${esc(detalhe(d))}</div></div>
        ${conf ? '' : `<button type="button" class="btn" data-a="ver" data-k="${k}" ${BUSY ? 'disabled' : ''}>👁 Abrir</button>${admin() && comp() && !d.legado ? `<button type="button" class="btn2" data-a="comp-edita" data-k="${k}" ${BUSY ? 'disabled' : ''}>✎ Competência</button>` : ''}${admin() ? `<button type="button" class="btn2 text-rose-600 dark:text-rose-400" data-a="pedir" data-k="${k}" ${BUSY ? 'disabled' : ''}>🗑 Excluir</button>` : ''}`}
      </div>
      ${edit ? `<div class="mt-2 flex flex-wrap items-end gap-2 text-sm" data-comp-edicao><label class="text-xs font-semibold uppercase tracking-wide text-slate-500 mr-auto">Competência deste documento<select id="dbt-comp-ed" class="inp block mt-1 normal-case font-normal text-sm w-64">${opMeses(d.comp || ULT || hojeComp(), docs().map(x => x.comp).concat([d.comp || ULT || hojeComp()]))}</select></label><button type="button" class="btn2" data-a="comp-cancela" ${BUSY ? 'disabled' : ''}>Cancelar</button><button type="button" class="btn" data-a="comp-salva" data-k="${k}" ${BUSY ? 'disabled' : ''}>Salvar competência</button></div>` : ''}
      ${conf ? `<div class="mt-2 flex flex-wrap items-center gap-2 text-sm" data-conf><span class="mr-auto min-w-0 break-words">Excluir <b>${esc(d.nome)}</b>? Não dá para desfazer.</span><button type="button" class="btn2" data-a="cancela" ${BUSY ? 'disabled' : ''}>Cancelar</button><button type="button" class="btn !bg-rose-600 hover:!bg-rose-500" data-a="exclui" data-k="${k}" ${BUSY ? 'disabled' : ''}>Sim, excluir</button></div>` : ''}
    </li>`
  }

  function lista() {
    if (CARGA == 'carregando') return '<p class="text-sm text-slate-500 py-6 text-center" data-carregando>Carregando…</p>';
    if (CARGA == 'erro') {
      if (DOCA.falta) return `<div class="rounded-lg bg-amber-500/10 text-amber-800 dark:text-amber-300 px-3 py-3 text-sm" data-falta><b>Falta instalar no banco.</b><br>${esc(DOCA.erro)}<br>Depois de executar, feche e abra esta janela de novo.</div>`;
      return `<div class="rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 px-3 py-3 text-sm mb-3" data-erro>⚠ Não consegui carregar a lista: ${esc(DOCA.erro)}</div><button type="button" class="btn2" data-a="recarregar">Tentar de novo</button>`
    }
    const L = docs(), V = visiveis(), aviso = (DOCA.avisoLegado && CAT == 'reidi' ? `<div class="rounded-lg bg-amber-500/10 text-amber-800 dark:text-amber-300 px-3 py-2 text-sm mb-3" data-aviso>⚠ ${esc(DOCA.avisoLegado)}</div>` : '')
      + (admin() && DOCA.usaComp(CAT) && !DOCA.COMP ? '<div class="rounded-lg bg-amber-500/10 text-amber-800 dark:text-amber-300 px-3 py-2 text-xs mb-3" data-comp-falta>Para informar a competência ao anexar e filtrar por período, execute <b>supabase/docs-competencia.sql</b> no Supabase (depois feche e abra esta janela).</div>' : '');
    if (!L.length) return aviso + '<div class="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-4 py-8 text-center text-sm text-slate-500" data-vazio>Nenhum documento assinado anexado a este relatório ainda.' + (admin() ? '<br>Use <b>＋ Anexar documento</b> para enviar o primeiro.' : '') + '</div>';
    if (!V.length) return aviso + `<div class="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-4 py-8 text-center text-sm text-slate-500" data-vazio-filtro>Nenhum documento neste período (${esc(descFiltro())}).<br><button type="button" class="underline text-indigo-600 dark:text-indigo-400 mt-1" data-a="limpa">Ver todas as competências</button></div>`;
    return aviso + `<div class="text-xs text-slate-500 mb-2" data-conta>${filtrado() ? pl(V.length, 'documento', 'documentos') + ' · ' + esc(descFiltro()) + ' · ' + L.length + ' no total' : pl(L.length, 'documento anexado', 'documentos anexados')}</div><ul class="space-y-2">${V.map(linha).join('')}</ul>`
  }

  function desenha() {
    if (!raiz()) return;
    const add = $id('dbt-add'), ref = $id('dbt-ref');   /* só o administrador tem o botão de anexar e a referência */
    if (add) { add.disabled = BUSY || CARGA != 'ok'; add.classList.toggle('opacity-50', add.disabled); add.classList.toggle('cursor-not-allowed', add.disabled) }
    if (ref) ref.disabled = BUSY;
    const cb = $id('dbt-compbox'); if (cb) { const v = $id('dbt-comp') ? $id('dbt-comp').value : ''; cb.innerHTML = compBox(v) }
    $id('dbt-st').innerHTML = estado(); $id('dbt-filtro').innerHTML = filtro(); $id('dbt-lista').innerHTML = lista()
  }

  async function recarrega() {
    try { await DOCA.carregar(); CARGA = 'ok' } catch (e) { if (CARGA != 'ok' || !DOCA.L.length) CARGA = 'erro' }   /* uma falha passageira não esconde a lista que já está na tela */
  }

  async function abrir(cat) {
    if (!podeVer() || !catOk(cat)) return;
    CAT = cat; CARGA = 'carregando'; BUSY = false; PROG = ''; MSG = null; CONF = null; EDIT = null; FDE = ''; FATE = ''; FSEM = false; const tok = ++TOK;   /* abre sempre em "Todas as competências" */
    mo(shell()); $id('mdb').style.maxWidth = '44rem';
    const r = $id('dbt'); r.addEventListener('click', clique); r.addEventListener('change', muda); if ($id('dbt-f')) $id('dbt-f').addEventListener('change', e => anexar(e.target));
    desenha(); r.focus();
    await recarrega(); if (tok != TOK) return;
    /* tabela nova ainda não instalada: o REIDI segue com a janela antiga (que funciona sem ela) */
    if (CARGA == 'erro' && DOCA.falta && CAT == 'reidi' && admin() && window.reidiDocs && typeof reidiDocs.abrir == 'function') { closeMd(); reidiDocs.abrir(); return }
    desenha()
  }

  function clique(e) {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const a = b.dataset.a, k = b.dataset.k;
    if (a == 'fechar') closeMd();
    else if (a == 'anexar') { if (admin() && !BUSY && CARGA == 'ok' && $id('dbt-f')) $id('dbt-f').click() }
    else if (a == 'ver') ver(k);
    else if (a == 'sem') { FSEM = !FSEM; if (FSEM) { FDE = ''; FATE = '' } CONF = null; EDIT = null; desenha(); const x = document.querySelector('#dbt [data-a="sem"]'); if (x) x.focus() }
    else if (a == 'limpa') { FDE = ''; FATE = ''; FSEM = false; CONF = null; EDIT = null; desenha(); const x = $id('dbt-de'); if (x) x.focus() }
    else if (a == 'comp-edita') { if (admin() && !BUSY && comp()) { EDIT = k; CONF = null; MSG = null; desenha(); const x = $id('dbt-comp-ed'); if (x) x.focus() } }
    else if (a == 'comp-cancela') { const c = EDIT; EDIT = null; desenha(); const x = c && Array.from(document.querySelectorAll('#dbt [data-doc]')).find(li => li.dataset.doc == c); const y = x && x.querySelector('[data-a="comp-edita"]'); if (y) y.focus() }
    else if (a == 'comp-salva') { if (admin()) salvaComp(k) }
    else if (a == 'pedir') { if (admin() && !BUSY) { CONF = k; EDIT = null; MSG = null; desenha(); const c = document.querySelector('#dbt [data-a="cancela"]'); if (c) c.focus() } }
    else if (a == 'cancela') { const c = CONF; CONF = null; desenha(); const x = c && Array.from(document.querySelectorAll('#dbt [data-doc]')).find(li => li.dataset.doc == c); const y = x && x.querySelector('[data-a="pedir"]'); if (y) y.focus() }
    else if (a == 'exclui') { if (admin()) exclui(k) }
    else if (a == 'recarregar') { CARGA = 'carregando'; desenha(); recarrega().then(desenha) }
    else if (a == 'relatorio') { if (BUSY) return; closeMd(); if (typeof go == 'function') go('docs') }
  }

  /* V71 · De/Até do filtro (se um passar do outro, o outro acompanha) */
  function muda(e) {
    const t = e.target, f = t && t.dataset && t.dataset.f; if (f != 'de' && f != 'ate') return;
    if (f == 'de') { FDE = t.value; if (FDE && FATE && FDE > FATE) FATE = FDE } else { FATE = t.value; if (FDE && FATE && FATE < FDE) FDE = FATE }
    FSEM = false; CONF = null; EDIT = null; desenha(); const x = $id(t.id); if (x) x.focus()
  }

  /* V71 · corrige a competência de um documento já anexado (função do banco; só o administrador) */
  async function salvaComp(key) {
    if (BUSY || !admin() || !comp()) return; const d = DOCA.L.find(x => x.key == key), v = $id('dbt-comp-ed') ? $id('dbt-comp-ed').value : '';
    if (!d) { EDIT = null; MSG = { ok: '', er: ['Documento não encontrado. Atualize a lista.'] }; desenha(); return }
    if (!DOCA.compOk(v)) { MSG = { ok: '', er: ['Escolha a competência do documento (mês e ano).'] }; desenha(); return }
    if (v == d.comp) { EDIT = null; desenha(); return }
    BUSY = true; PROG = 'Salvando a competência…'; MSG = null; desenha(); let m, ok = false;
    try { await DOCA.definirCompetencia(key, v); ok = true; ULT = v; m = { ok: 'Competência de “' + d.nome + '” alterada para ' + fmt(v) + '.', er: [] } } catch (e) { m = { ok: '', er: [(e && e.message) || String(e)] } }
    if (ok) { EDIT = null; if (filtrado() && !DOCA.filtra([{ comp: v }], { de: FDE, ate: FATE, sem: FSEM }).length) m.ok += ' Ele saiu do filtro atual: use "Limpar filtro" para ver todas as competências.' }
    BUSY = false; PROG = ''; MSG = m; await recarrega(); desenha();
    const x = ok && Array.from(document.querySelectorAll('#dbt [data-doc]')).find(li => li.dataset.doc == key), y = x && x.querySelector('[data-a="comp-edita"]'); if (y) y.focus()
  }

  /* abre o documento na tela (o visualizador baixa os bytes só para a memória do navegador; nada é salvo no computador) */
  function ver(key) {
    const d = DOCA.L.find(x => x.key == key);
    if (!d) { MSG = { ok: '', er: ['Documento não encontrado. Atualize a lista.'] }; desenha(); return }
    NFV.abrirArquivo({ titulo: d.nome, sub: [DOCA.rotCat(d.cat), comp() && d.comp ? 'Competência ' + fmt(d.comp) : '', detalhe(d)].filter(Boolean).join(' · '), nome: d.nome, tipo: d.tipo, obter: () => DOCA.blob(d), baixar: () => DOCA.baixar(d), rotulo: TXT.rotulo, t: TXT })
  }

  async function anexar(inp) {
    const fs = Array.from(inp.files || []); inp.value = '';
    if (!fs.length || BUSY || CARGA != 'ok' || !admin() || !catOk(CAT)) return;
    const cat = CAT, ref = $id('dbt-ref') ? $id('dbt-ref').value : '', cmp = comp() && $id('dbt-comp') ? $id('dbt-comp').value : undefined;   /* cmp indefinido = esta janela não usa competência */
    if (cmp !== undefined && !DOCA.compOk(cmp)) { MSG = { ok: '', er: ['Escolha a competência do documento (mês e ano).'] }; desenha(); const c = $id('dbt-comp'); if (c) c.focus(); return }
    if (DOCA.ref(ref).length > DOCA.REFMAX) { MSG = { ok: '', er: ['A referência deve ter no máximo ' + DOCA.REFMAX + ' caracteres.'] }; desenha(); const r = $id('dbt-ref'); if (r) r.focus(); return }   /* avisa antes de enviar (o campo já limita a digitação) */
    BUSY = true; MSG = null; CONF = null; const falhas = []; let ok = 0;
    for (let i = 0; i < fs.length; i++) {
      PROG = 'Enviando ' + (i + 1) + ' de ' + fs.length + ': ' + fs[i].name; desenha();
      try { await DOCA.anexar(fs[i], cat, ref, cmp); ok++ } catch (e) { falhas.push(fs[i].name + ': ' + ((e && e.message) || String(e))) }
    }
    PROG = ''; BUSY = false; await recarrega();
    MSG = { ok: ok ? (ok == 1 ? 'Documento anexado.' : ok + ' documentos anexados.') : '', er: falhas };
    if (ok && cmp) { ULT = cmp; MSG.ok += ' Competência ' + fmt(cmp) + '.'; if (filtrado() && !DOCA.filtra([{ comp: cmp }], { de: FDE, ate: FATE, sem: FSEM }).length) MSG.ok += ' Fica fora do filtro atual: use "Limpar filtro" para ver.' }
    if (raiz()) { if (ok && $id('dbt-ref')) $id('dbt-ref').value = ''; desenha(); const a = $id('dbt-add'); if (a && !a.disabled) a.focus() }   /* a referência vale só para o lote que acabou de subir */
    else if (typeof aviso == 'function') aviso(ok ? '✔ ' + MSG.ok + (falhas.length ? ' ' + pl(falhas.length, 'arquivo não foi anexado', 'arquivos não foram anexados') + '.' : '') : '⚠ ' + falhas[0], !ok)   /* a janela foi fechada durante o envio */
  }

  async function exclui(key) {
    if (BUSY || !admin()) return; BUSY = true; PROG = 'Excluindo…'; desenha(); let m;
    try { await DOCA.excluir(key); m = { ok: 'Documento excluído.', er: [] } } catch (e) { m = { ok: '', er: [(e && e.message) || String(e)] } }
    CONF = null; BUSY = false; PROG = ''; MSG = m; await recarrega(); desenha();
    const a = $id('dbt-add'); if (raiz() && a && !a.disabled) a.focus()
  }

  /* Esc fecha a janela (se o visualizador estiver aberto, é ele que fecha: o dele vem antes e interrompe o evento) */
  document.addEventListener('keydown', e => {
    if (e.key != 'Escape' || !raiz()) return; const v = $id('nfv'); if (v && !v.classList.contains('hidden')) return;
    e.stopPropagation(); closeMd()
  });

  /* HTML do botão (vazio para quem não é administrador nem tem docs.ver) — o mesmo visual do botão que já existia no REIDI.
     Sem a classe "adm": ela esconde o elemento de quem não é administrador (.viewer .adm), e quem tem docs.ver precisa ver o botão. */
  function html(cat) {
    if (!podeVer() || !catOk(cat)) return '';
    return `<button type="button" class="btn-dest" data-docs-btn="${esc(cat)}" title="${admin() ? 'Anexe os documentos já assinados deste relatório e abra-os na tela, sem baixar, para conferir se foram aprovados' : 'Abra na tela, sem baixar, os documentos já assinados deste relatório para conferir as assinaturas de aprovação'}" onclick="docsBtn.abrir('${esc(cat)}')">✍️ Doc. Assinados</button>`
  }

  window.docsBtn = { html, abrir };
})();
