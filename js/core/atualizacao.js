/* Atualização do site · o administrador clica em "Publicar atualização" (tela Usuários) e os outros computadores atualizam.
   COMO FUNCIONA
   • Publicar grava uma linha em public.app_atualizacoes (supabase/atualizacao-site.sql; só o administrador consegue, pela função app_publicar_atualizacao). Nenhum arquivo é enviado por aqui:
     os arquivos novos continuam indo para o GitHub; este botão só AVISA os navegadores de que já podem pegar a versão nova.
   • Cada navegador logado descobre a publicação na hora (Realtime) e, por garantia, ao voltar para a aba e a cada 5 minutos. Quem estava com o site FECHADO atualiza sozinho ao abrir.
   • O navegador guarda (localStorage) o número da última atualização que já aplicou. Se existe uma mais nova: ao abrir o site, atualiza direto; com o site em uso, mostra o aviso "Atualizar agora"
     (ou, se o administrador marcou "atualizar sozinho", uma contagem de 60 s). Atualizar = baixar de novo os arquivos do site sem usar o cache (fetch com cache:'reload') + recarregar a página; o endereço #/tela é mantido.
   • Versão: o index.html traz <meta name="csd-build" content="v61">. Ao publicar, o site lê esse número NO SERVIDOR e o grava na atualização. Se um computador recarregar e ainda receber uma versão MAIS ANTIGA que a publicada
     (o GitHub Pages leva ~1 a 2 min para publicar), ele espera e tenta de novo (até 3 vezes) em vez de achar que já atualizou. Versão mais NOVA que a publicada é aceita (deploy sem clicar no botão).
   • Sem o SQL, nada disso aparece (o site funciona como antes) e o cartão do administrador avisa que falta rodar supabase/atualizacao-site.sql. Nenhuma chave secreta aqui: só a chave pública (anon) do config.js.
   Testado em tests/atualizacao.test.cjs (decisão, leitura da versão, textos). Depende de supabase.js (sb_) e, só no cartão do administrador, de usuarios.js (mo, closeMd) e main.js (aviso). */
const ATU = {
  T: 'app_atualizacoes', LS: 'csd_atu_visto', SS: 'csd_atu_tent',
  CAP: 3,                 /* tentativas automáticas por atualização, quando o servidor ainda entrega a versão antiga */
  ESPERA: 45000,          /* espera entre uma tentativa e outra (ms) */
  CONTAGEM: 60,           /* segundos de aviso quando o administrador marca "atualizar sozinho" */
  SONDA: 300000,          /* conferência periódica de segurança (ms) */
  GAP: 20000,             /* ao voltar para a aba, não confere mais de 1 vez a cada 20 s */
  base: null, ult: null, falta: false, _on: false, _busy: false, _again: false, _ch: null, _tt: 0, _ts: 0, _cid: 0, _cont: 0, _esp: 0, _rec: false, _k: '', _hist: [],
  esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])) },
  build() { const m = typeof document != 'undefined' && document.querySelector('meta[name="csd-build"]'); return m ? String(m.content || '').trim() : '' },
  lerBuild(html) { const m = /<meta\s+name=["']csd-build["']\s+content=["']([^"']*)["']/i.exec(String(html == null ? '' : html)); return m ? m[1].trim() : '' },
  /* ordem natural das versões: v61 < v62 < v100 · 20261204-cf < 20261204-cg · retorna -1, 0 ou 1 */
  cmp(a, b) {
    const x = String(a == null ? '' : a).split(/(\d+)/), y = String(b == null ? '' : b).split(/(\d+)/);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      const p = x[i] || '', q = y[i] || ''; if (p === q) continue;
      if (/^\d+$/.test(p) && /^\d+$/.test(q)) { const d = +p - +q; if (d) return d < 0 ? -1 : 1; continue }
      return p < q ? -1 : 1
    }
    return 0
  },
  /* DECISÃO (pura, testada): o que fazer diante da atualização mais recente do banco.
     ult {id, versao, forcar} · base = número da última atualização já aplicada neste navegador (null = nunca guardou) · build = versão que ESTA página carregou ·
     tent = tentativas automáticas já feitas para esta atualização nesta aba · inicio = é a conferência feita ao abrir o site.
     → { a: 'nada' | 'auto' | 'avisar' | 'contagem' | 'aguardar' | 'desistir', gravar?: número a guardar como base } */
  decidir({ ult, base, build, tent, inicio }) {
    if (!ult) return { a: 'nada' };
    const defas = !!(ult.versao && build && this.cmp(build, ult.versao) < 0);        /* a página aberta é MAIS ANTIGA que a versão publicada (uma página mais nova que a publicada está em dia) */
    if (base == null && !defas) return { a: 'nada', gravar: ult.id };               /* primeira vez neste navegador: ele já nasce em dia */
    const nova = base != null && ult.id > base;
    if (!nova && !defas) return { a: 'nada' };
    if (defas && tent >= 1) return tent < this.CAP ? { a: 'aguardar' } : { a: 'desistir' };   /* recarregou e o servidor ainda entrega a versão antiga */
    if (inicio) return { a: 'auto' };
    return { a: ult.forcar ? 'contagem' : 'avisar' };
  },
  /* ---------- armazenamento do navegador (sempre com try/catch: pode estar bloqueado) ---------- */
  lerBase() { try { const v = localStorage.getItem(this.LS); return v == null || v === '' || isNaN(+v) ? null : +v } catch (e) { return null } },
  gravaBase(n) { try { localStorage.setItem(this.LS, String(n)) } catch (e) { } },
  tentativas(u) { try { const s = JSON.parse(sessionStorage.getItem(this.SS) || 'null'); return s && u && s.id == u.id ? (+s.n || 0) : 0 } catch (e) { return 0 } },
  contaTentativa(u) { try { sessionStorage.setItem(this.SS, JSON.stringify({ id: u.id, n: this.tentativas(u) + 1 })) } catch (e) { } },
  /* ---------- ciclo de vida (chamado por main.js depois do login) ---------- */
  iniciar() {
    if (this._on || typeof sb_ == 'undefined' || !sb_) return; this._on = true; this.base = this.lerBase();
    this.verificar(true, true);
    try { this._ch = sb_.channel('app-atualizacoes').on('postgres_changes', { event: 'INSERT', schema: 'public', table: this.T }, () => this.verificar(false, true)).subscribe() } catch (e) { }
    this._ts = setInterval(() => this.verificar(false, true), this.SONDA);
    this._vis = () => { if (!document.hidden) this.verificar(false) }; this._fo = () => this.verificar(false);
    document.addEventListener('visibilitychange', this._vis); addEventListener('focus', this._fo); addEventListener('online', this._fo);
  },
  parar() {
    if (!this._on) return; this._on = false; clearInterval(this._ts); this.limpa();
    try { document.removeEventListener('visibilitychange', this._vis); removeEventListener('focus', this._fo); removeEventListener('online', this._fo) } catch (e) { }
    try { if (this._ch) sb_.removeChannel(this._ch) } catch (e) { } this._ch = null; this.oculta();
  },
  limpa() { clearTimeout(this._cont); clearTimeout(this._esp); this._cont = this._esp = 0; this._cid = 0 },
  async verificar(inicio, seguro) {
    if (!this._on || this.falta || typeof sb_ == 'undefined' || !sb_) return;
    if (this._busy) { if (seguro) this._again = true; return }           /* chegou aviso no meio de uma conferência: confere de novo ao terminar */
    const t = typeof performance != 'undefined' ? performance.now() : 0; if (!seguro && t && this._tt && t - this._tt < this.GAP) return; this._tt = t;
    this._busy = true;
    try {
      const r = await sb_.from(this.T).select('id,publicada_em,publicada_por_nome,mensagem,forcar,versao').order('id', { ascending: false }).limit(1);
      if (r.error) { if (/42P01|PGRST20[45]|does not exist|schema cache|Could not find the table/i.test((r.error.code || '') + ' ' + (r.error.message || ''))) this.falta = true; return }
      const ult = (r.data || [])[0] || null; this.ult = ult;
      if (!ult && this.base == null) { this.base = 0; this.gravaBase(0) }          /* ainda não existe publicação: qualquer uma futura é "nova" */
      const d = this.decidir({ ult, base: this.base, build: this.build(), tent: this.tentativas(ult), inicio: !!inicio });
      if (d.gravar != null) { this.base = d.gravar; this.gravaBase(d.gravar) }
      this.agir(d.a, ult);
    } catch (e) { } finally { this._busy = false; if (this._again) { this._again = false; this.verificar(false, true) } }
  },
  agir(a, u) {
    if (a == 'nada') { this.limpa(); return this.oculta() }
    if (a == 'auto') return this.atualizar();
    if (a == 'avisar') { this.limpa(); if (this._sil && this._sil.id == u.id && performance.now() < this._sil.ate) return; return this.mostra({ tipo: 'avisar', msg: u.mensagem }) }
    if (a == 'desistir') { this.limpa(); return this.mostra({ tipo: 'desistir', msg: u.mensagem }) }
    if (a == 'aguardar') { if (this._cid == u.id && this._esp) return; this.limpa(); this._cid = u.id; this.mostra({ tipo: 'aguardar', msg: u.mensagem }); this._esp = setTimeout(() => { this._esp = 0; this.atualizar() }, this.ESPERA); return }
    if (a == 'contagem') {
      if (this._cid == u.id && this._cont) return; this.limpa(); this._cid = u.id; let n = this.CONTAGEM;
      const tick = () => { this.mostra({ tipo: 'contagem', msg: u.mensagem, n }); if (n-- <= 0) { this._cont = 0; return this.atualizar() } this._cont = setTimeout(tick, 1000) }; tick()
    }
  },
  /* Baixa de novo, sem cache, a página e os arquivos do próprio site e recarrega. A tela atual (#/modulo) é mantida. */
  async atualizar() {
    if (this._rec || !this.ult) return; this._rec = true; this.limpa();
    this.gravaBase(this.ult.id); this.contaTentativa(this.ult); this.mostra({ tipo: 'atualizando' });
    try { await Promise.race([Promise.all(this.urls().map(u => fetch(u, { cache: 'reload', credentials: 'same-origin' }).catch(() => { }))), new Promise(r => setTimeout(r, 8000))]) } catch (e) { }
    location.reload();
  },
  urls() {
    const s = new Set([location.href.split('#')[0]]);
    document.querySelectorAll('script[src],link[href]').forEach(e => { try { const x = new URL(e.src || e.href, location.href); if (x.origin === location.origin && (!e.rel || /stylesheet|icon/i.test(e.rel))) s.add(x.href) } catch (er) { } });
    return Array.from(s);
  },
  /* ---------- o aviso (canto inferior da tela, por cima de tudo) ---------- */
  texto(o) {                                                      /* t = título · m = mensagem do administrador (linha própria) · d = explicação */
    const m = o.msg || '';
    if (o.tipo == 'atualizando') return { t: 'Atualizando o site…', m: '', d: '' };
    if (o.tipo == 'contagem') return { t: 'Nova versão do site.', m, d: 'A página será atualizada em ' + o.n + ' s. Salve o que estiver fazendo.' };
    if (o.tipo == 'aguardar') return { t: 'Nova versão do site.', m, d: 'Ela ainda está chegando ao servidor; tentando de novo em instantes…' };
    if (o.tipo == 'desistir') return { t: 'Nova versão do site.', m, d: 'Ela ainda não chegou ao servidor. Aguarde alguns minutos e clique em Atualizar.' };
    return { t: 'Nova versão do site disponível.', m, d: 'Atualize para usar a versão mais recente.' };
  },
  mostra(o) {
    if (typeof document == 'undefined') return;
    let b = document.getElementById('atu'); const x = this.texto(o), forcado = o.tipo == 'contagem' || o.tipo == 'atualizando' || o.tipo == 'aguardar', chave = [o.tipo, o.msg].join('|');
    if (b && this._k == chave) { const c = b.querySelector('[data-d]'); if (c) c.textContent = x.d; return }
    this._k = chave; if (!b) { b = document.createElement('div'); b.id = 'atu'; document.body.appendChild(b) }
    b.className = 'fixed bottom-4 inset-x-4 mx-auto z-[70] max-w-xl rounded-xl bg-indigo-600 text-white shadow-2xl ring-1 ring-white/20 px-4 py-3 text-sm';
    b.setAttribute('role', 'status'); b.setAttribute('aria-live', 'polite');
    b.innerHTML = `<div class="flex flex-wrap items-center gap-x-3 gap-y-2"><div class="min-w-[14rem] flex-1"><div class="font-semibold">🔄 ${this.esc(x.t)}</div>${x.m ? `<div class="font-medium break-words">${this.esc(x.m)}</div>` : ''}<div data-d class="opacity-90 break-words">${this.esc(x.d)}</div></div>` +
      (o.tipo == 'atualizando' ? '' : `<div class="flex gap-2 shrink-0"><button data-a="agora" class="px-3 py-1.5 rounded-lg bg-white text-indigo-700 font-semibold hover:bg-indigo-50">Atualizar agora</button>${forcado || o.tipo == 'desistir' ? '' : '<button data-a="depois" class="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400">Depois</button>'}</div>`) + '</div>';
    const ag = b.querySelector('[data-a="agora"]'), dp = b.querySelector('[data-a="depois"]');
    if (ag) ag.onclick = () => this.atualizar(); if (dp) dp.onclick = () => { this.oculta(); this._sil = { id: this.ult && this.ult.id, ate: performance.now() + 600000 }; setTimeout(() => this.verificar(false, true), 600500) };   /* "Depois": o aviso volta em 10 minutos */
  },
  oculta() { this._k = ''; const b = typeof document != 'undefined' && document.getElementById('atu'); if (b) b.remove() },
  /* ---------- tela do administrador (cartão em Usuários) ---------- */
  async cartao() {
    const el = typeof document != 'undefined' && document.getElementById('atu-adm'); if (!el) return;
    if (typeof sb_ == 'undefined' || !sb_) return;
    const dh = s => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) };
    let rows = [], falta = false;
    const r = await sb_.from(this.T).select('id,publicada_em,publicada_por_nome,mensagem,forcar,versao').order('id', { ascending: false }).limit(5);
    if (r.error) falta = /42P01|PGRST20[45]|does not exist|schema cache|Could not find the table/i.test((r.error.code || '') + ' ' + (r.error.message || '')); else rows = r.data || [];
    this._hist = rows;
    const u = rows[0], lin = x => `<li class="flex flex-wrap gap-x-2"><span class="whitespace-nowrap">${this.esc(dh(x.publicada_em))}</span><span>${this.esc(x.publicada_por_nome)}</span>${x.versao ? `<span class="text-slate-500">versão ${this.esc(x.versao)}</span>` : ''}${x.forcar ? '<span class="text-slate-500">· automática</span>' : ''}${x.mensagem ? `<span class="text-slate-500">· ${this.esc(x.mensagem)}</span>` : ''}</li>`;
    el.innerHTML = `<div class="flex flex-wrap items-start gap-3"><div class="mr-auto min-w-0"><h2 class="font-semibold">Atualização do site</h2>
      <p class="text-sm text-slate-600 dark:text-slate-400 max-w-3xl">Depois de publicar os arquivos novos no GitHub, clique em <b>Publicar atualização</b>: os computadores com o site aberto recebem o aviso para atualizar e quem abrir o site depois atualiza sozinho. Esta tela está na versão <b data-v>${this.esc(this.build() || '—')}</b>.</p></div>
      <button class="btn" data-a="pub" ${falta ? 'disabled style="opacity:.5"' : ''}>Publicar atualização</button></div>` +
      (falta ? '<p class="mt-3 text-sm text-amber-600 dark:text-amber-400">Falta instalar no banco: execute <code>supabase/atualizacao-site.sql</code> no Supabase (uma vez).</p>'
        : `<p class="mt-3 text-sm" data-u>${u ? 'Última atualização publicada: <b>' + this.esc(dh(u.publicada_em)) + '</b> por ' + this.esc(u.publicada_por_nome) + (u.versao ? ' · versão ' + this.esc(u.versao) : '') : 'Nenhuma atualização publicada ainda.'}</p>` +
        (rows.length > 1 ? `<details class="mt-2 text-sm"><summary class="cursor-pointer text-slate-600 dark:text-slate-400">Histórico recente</summary><ul class="mt-1 space-y-0.5">${rows.map(lin).join('')}</ul></details>` : ''));
    const b = el.querySelector('[data-a="pub"]'); if (b && !falta) b.onclick = () => this.publicarForm();
  },
  async versaoServidor() {                                  /* a versão que o servidor entrega AGORA (lida do index.html, sem cache) */
    try { const r = await fetch(location.href.split('#')[0].split('?')[0] + '?_=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return null; return this.lerBuild(await r.text()) } catch (e) { return null }
  },
  async publicarForm() {
    if (typeof mo != 'function') return;
    mo(`<h2 class="text-lg font-bold mb-2">Publicar atualização</h2>
      <p class="text-sm text-slate-500 mb-3">Avisa todos os computadores com o site aberto para atualizarem. Publique <b>depois</b> que os arquivos novos já estiverem no ar no GitHub (costuma levar 1 a 2 minutos).</p>
      <p id="atu-v" class="text-sm mb-3 rounded-lg px-3 py-2 bg-slate-500/10">Lendo a versão que o servidor entrega…</p>
      <label class="block text-sm font-medium mb-1" for="atu-msg">Mensagem para os usuários (opcional)</label>
      <input id="atu-msg" maxlength="140" class="inp w-full mb-3" placeholder="Ex.: novo módulo Controle N.D. e Aportes">
      <label class="flex items-start gap-2 text-sm mb-4"><input id="atu-for" type="checkbox" class="mt-1"><span>Atualizar sozinho depois de ${this.CONTAGEM} segundos de aviso <span class="text-slate-500">(sem marcar, cada pessoa clica em “Atualizar agora” quando puder)</span></span></label>
      <p id="atu-e" role="alert" class="hidden text-sm text-rose-600 dark:text-rose-400 mb-3"></p>
      <div class="flex justify-end gap-2"><button class="btn2" onclick="closeMd()">Cancelar</button><button id="atu-ok" class="btn" disabled>Publicar</button></div>`);
    const vb = await this.versaoServidor(), v = document.getElementById('atu-v'), ok = document.getElementById('atu-ok'); if (!v || !ok) return;
    this._vs = vb == null ? '' : vb;
    if (vb) v.innerHTML = 'Versão que os outros computadores vão receber: <b>' + this.esc(vb) + '</b>' + (vb != this.build() ? ' <span class="text-slate-500">(esta tela está na ' + this.esc(this.build() || 'anterior') + ' e será atualizada junto)</span>' : '');
    else { v.className = 'text-sm mb-3 rounded-lg px-3 py-2 bg-amber-500/15 text-amber-700 dark:text-amber-300'; v.textContent = vb == null ? 'Não consegui ler a versão no servidor agora. A atualização será publicada sem a conferência de versão.' : 'O index.html do servidor não informa a versão (meta csd-build). A atualização será publicada sem a conferência de versão.' }
    ok.disabled = false; ok.onclick = () => this.publicar();
  },
  async publicar() {
    const ok = document.getElementById('atu-ok'), e = document.getElementById('atu-e'); if (!ok) return; ok.disabled = true; e.classList.add('hidden');
    const r = await sb_.rpc('app_publicar_atualizacao', { p_mensagem: (document.getElementById('atu-msg').value || '').trim(), p_forcar: !!document.getElementById('atu-for').checked, p_versao: this._vs || '' });
    if (r.error) {
      const m = (r.error.code || '') + ' ' + (r.error.message || ''); ok.disabled = false;
      e.textContent = /PGRST202|42883|could not find the function/i.test(m) ? 'Falta instalar no banco: execute supabase/atualizacao-site.sql no Supabase (uma vez).' : (r.error.message || 'Não foi possível publicar a atualização.');
      return e.classList.remove('hidden');
    }
    closeMd(); if (typeof aviso == 'function') aviso('Atualização publicada. Os computadores com o site aberto já estão recebendo o aviso.');
    this.cartao(); this.verificar(false, true);
  }
};
if (typeof module != 'undefined' && module.exports) module.exports = ATU;
