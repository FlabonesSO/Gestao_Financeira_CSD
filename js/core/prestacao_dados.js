/* Dados da "Prestação de Contas" no Supabase — usado pelo módulo js/modulos/prestacao.js (pedido DB · V87).
   • public.prestacao_adiantamentos → os PA (adiantamentos) do Dashboard que passaram a ser acompanhados: título, parcela, conta, responsável (= o FORNECEDOR do PA, quem presta contas),
     data, valor e histórico, copiados do Dashboard no momento do VÍNCULO. Um PA só pode ser vinculado uma vez (chave = título + parcela + conta, calculada também pelo banco).
     A lista de PA disponíveis para vincular vem do Dashboard (window.dash.pa(), só leitura); o que já está vinculado a tela mostra mesmo sem acesso ao Dashboard (os dados vêm desta tabela).
   • public.prestacao_lancamentos   → o que o responsável apresenta contra cada PA: COMPROVANTES (título/documento, favorecido, descrição, categoria, valor, data) e DEVOLUÇÕES (dinheiro que voltou à conta),
     cada um com o seu ANEXO (PDF, PNG, JPG ou WEBP, até 10 MB). Lançamento sem anexo fica "pendente" e entra no alerta do resumo.
   • Storage · bucket PRIVADO "prestacao-comprovantes" → os arquivos. O arquivo enviado NUNCA é sobrescrito: ao substituir o anexo, o anterior continua guardado (coluna anexos_anteriores, preenchida pelo banco).
   CÁLCULO (a tela calcula, nada disso é gravado; tudo em centavos inteiros, sem resíduo de ponto flutuante):
     saldo a prestar = valor do PA − comprovantes − devoluções · se os comprovantes passam do valor do PA, o excesso é "a reembolsar" (saldo negativo) e o lançamento NUNCA é barrado por isso.
     situação: em aberto (nada lançado) · parcial (lançado, ainda com saldo) · prestado (saldo zero) · a reembolsar (saldo negativo).
   Quem pode (permissões por usuário, aplicadas no banco por RLS): prest.ver vê, visualiza e baixa · prest.lancar vincula PA e lança/edita comprovantes, devoluções e anexos · prest.excluir exclui lançamentos
   (com os anexos) e desvincula PA sem lançamentos. Instalação: supabase/prestacao-contas.sql.
   Depende de supabase.js (sb_) e app.js (saveAs). */
const PRC = {
  TA: 'prestacao_adiantamentos', TL: 'prestacao_lancamentos', BK: 'prestacao-comprovantes', MAXB: 10 * 1024 * 1024,
  EXT: { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' },
  /* A = PA vinculados · L = comprovantes e devoluções de todos eles · ok = carregou · erro = o motivo de não ter carregado */
  A: [], L: [], ok: false, erro: '', ouv: [], _ch: null, _busy: false, _again: false,
  cli() { return typeof sb_ != 'undefined' && sb_ ? sb_ : null },
  ext(n) { const m = String(n || '').toLowerCase().match(/\.([a-z0-9]+)$/); return m ? m[1] : '' },
  uid() { const a = new Uint8Array(16); (self.crypto || window.crypto).getRandomValues(a); return Array.from(a, b => b.toString(16).padStart(2, '0')).join('') },
  nomeArq(n) { return String(n || 'anexo').replace(/[\\/\u0000-\u001f]/g, '_').trim().slice(-150) || 'anexo' },
  tam(b) { b = +b || 0; return b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB' },
  c(n) { return Math.round((+n || 0) * 100) },
  hoje() { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) },
  /* texto de uma linha só: sem caracteres de controle (viram espaço), sem espaços repetidos nem nas pontas (a mesma limpeza do banco) */
  txt(t) { return String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim() },
  /* conta só com os dígitos e sem zeros à esquerda (999001 = 0999001 = 999.001) */
  nc(co) { return String(co == null ? '' : co).replace(/\D/g, '').replace(/^0+/, '') },
  /* a chave do PA: título | parcela | conta — a MESMA que o banco calcula (título e parcela em minúsculas, conta só com os dígitos) */
  chave(ti, pa, co) { return this.txt(ti).toLowerCase() + '|' + this.txt(pa).toLowerCase() + '|' + this.nc(co) },
  /* mensagens do banco / armazenamento em português */
  msg(e) {
    const m = String((e && (e.message || e.error_description || e.error)) || e || ''), cd = String((e && (e.code || e.statusCode)) || ''), t = m + ' ' + cd;
    if (/PGRST205|42P01|schema cache|relation .* does not exist|could not find the table/i.test(t)) return 'O módulo Prestação de Contas ainda não foi instalado no banco: execute supabase/prestacao-contas.sql no Supabase.';
    if (/bucket not found/i.test(m)) return 'O armazenamento dos anexos ainda não foi criado. Execute supabase/prestacao-contas.sql no Supabase.';
    if (/prestacao_adiantamentos_chave_uq/i.test(m)) return 'Este PA já está vinculado à Prestação de Contas.';
    if (/prestacao_lancamentos_adiantamento_id_fkey/i.test(m)) return 'Este PA tem comprovantes ou devoluções e não pode ser desvinculado. Exclua antes os lançamentos dele.';
    if (/prestacao_adiantamentos_valor_check/i.test(m)) return 'O valor do PA precisa ser maior que zero.';
    if (/prestacao_adiantamentos_(titulo|responsavel)_check/i.test(m)) return 'O título e o responsável do PA são obrigatórios.';
    if (/prestacao_lancamentos_valor_check/i.test(m)) return 'O valor precisa ser maior que zero.';
    if (/prestacao_lancamentos_documento_check/i.test(m)) return 'O título/documento deve ter de 1 a 60 caracteres.';
    if (/prestacao_lancamentos_comprovante_check/i.test(m)) return 'Informe o favorecido do comprovante (quem recebeu o dinheiro).';
    if (/prestacao_lancamentos_(favorecido|descricao|categoria)_check/i.test(m)) return 'Algum texto passou do limite de caracteres (favorecido 120, descrição 200, categoria 40).';
    if (/prestacao_lancamentos_data_lanc_check/i.test(m)) return 'Data inválida.';
    if (/prestacao_adiantamentos_data_pa_check/i.test(m)) return 'A data do PA é inválida.';
    if (/prestacao_lancamentos_anexo_path_check/i.test(m)) return 'O caminho do anexo é inválido. Tente anexar o arquivo de novo.';
    if (/n[aã]o pode ser futura|n[aã]o encontrado|deve ficar na pasta/i.test(m)) return m;   /* o banco já responde em português */
    if (/Permiss[aã]o desconhecida/i.test(m) && /prest\./.test(m)) return 'O banco ainda não conhece as permissões da Prestação de Contas: execute supabase/prestacao-contas.sql no Supabase.';
    if (/row-level security|42501|permission denied|not authorized|unauthorized|Sem permiss/i.test(t)) return 'Sem permissão para esta operação.';
    if (/mime type|not supported|invalid_mime/i.test(m)) return 'Tipo de arquivo não aceito. Envie PDF, PNG, JPG ou WEBP.';
    if (/maximum allowed size|too large|payload/i.test(m)) return 'O arquivo passa do limite de 10 MB.';
    if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Sem conexão com o servidor. Confira a internet e tente de novo.';
    return m || 'Falha inesperada.'
  },
  validar(file) {
    if (!file) return 'Selecione o arquivo do anexo.';
    if (!this.EXT[this.ext(file.name)]) return 'Tipo de arquivo não aceito. Envie PDF, PNG, JPG ou WEBP.';
    if (!file.size) return 'O arquivo está vazio.';
    if (file.size > this.MAXB) return 'O arquivo tem ' + this.tam(file.size) + ' e passa do limite de 10 MB.';
    return ''
  },
  /* ---------- linha do banco → formato usado pelo módulo ---------- */
  deA(r) {
    return { id: r.id, chave: r.chave || '', ti: r.titulo || '', pa: r.parcela || '', co: r.conta || '', resp: r.responsavel || '', h: r.historico || '', dp: String(r.data_pa).slice(0, 10), v: +r.valor || 0,
      ce: r.criado_em || '', cn: r.criado_por_nome || '', ae: r.atualizado_em || '', an: r.atualizado_por_nome || '' }
  },
  deL(r) {
    const h = Array.isArray(r.anexos_anteriores) ? r.anexos_anteriores : [];
    return { id: r.id, pa: r.adiantamento_id, tipo: r.tipo == 'devolucao' ? 'devolucao' : 'comprovante', dl: String(r.data_lanc).slice(0, 10), doc: r.documento || '', fav: r.favorecido || '', desc: r.descricao || '', cat: r.categoria || '',
      v: +r.valor || 0, path: r.anexo_path || '', nome: r.anexo_nome || '', ctipo: r.anexo_tipo || '', bytes: +r.anexo_bytes || 0, aem: r.anexo_em || '', apor: r.anexo_por_nome || '',
      ant: h.filter(x => x && x.path).map(x => ({ path: x.path, nome: x.nome || 'anexo', tipo: x.tipo || '', bytes: +x.bytes || 0, em: x.anexado_em || '', por: x.anexado_por || '', sub: x.substituido_por || '', sem: x.substituido_em || '' })),
      ce: r.criado_em || '', cn: r.criado_por_nome || '', ae: r.atualizado_em || '', an: r.atualizado_por_nome || '' }
  },
  /* ---------- carregar ---------- */
  async carregar() {
    const c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    if (this._busy) { this._again = true; return false } this._busy = true;
    try {
      const [a, b] = await Promise.all([c.from(this.TA).select('*').order('data_pa', { ascending: true }).order('titulo', { ascending: true }),
        c.from(this.TL).select('*').order('data_lanc', { ascending: true }).order('criado_em', { ascending: true })]);
      if (a.error || b.error) { this.ok = false; this.erro = this.msg(a.error || b.error); this.avisa(); throw new Error(this.erro) }
      this.A = (a.data || []).map(r => this.deA(r)); this.L = (b.data || []).map(r => this.deL(r)); this.ok = true; this.erro = '';
      this.iniciar(); this.avisa()
    } finally { this._busy = false; if (this._again) { this._again = false; this.carregar().catch(() => { }) } }
  },
  avisa() { this.ouv.forEach(o => { try { o.fn() } catch (e) { console.error(e) } }) },
  on(fn) { this.ouv.push({ fn }) },
  /* atualização em tempo real: outro usuário vinculou/lançou/anexou/excluiu → recarrega (o RLS decide o que chega) */
  iniciar() {
    const c = this.cli(); if (!c) return; const f = () => this.carregar().catch(() => { });
    if (!this._ch) { try { this._ch = c.channel('prestacao').on('postgres_changes', { event: '*', schema: 'public', table: this.TA }, f).on('postgres_changes', { event: '*', schema: 'public', table: this.TL }, f).subscribe() } catch (e) { } }
  },
  pa(id) { return this.A.find(a => a.id == id) || null },
  lancs(id) { return this.L.filter(l => l.pa == id) },
  /* ---------- cálculo (centavos inteiros) ---------- */
  /* situação: aberto = nada lançado · parcial = lançado e ainda com saldo · prestado = saldo zero · reembolsar = comprovantes passaram do valor do PA */
  sit(n, saldo) { return saldo < 0 ? 'reembolsar' : saldo == 0 ? 'prestado' : n > 0 ? 'parcial' : 'aberto' },
  /* tudo de UM PA: valor, comprovantes, devoluções, saldo, quanto falta prestar (apr) ou reembolsar (reemb), % apresentado (limitado a 100), quantos lançamentos e quantos sem anexo.
     Todos os valores terminados em "C" já vêm em centavos; sem o sufixo, em reais */
  calc(a, L) {
    L = (L || this.L).filter(l => l.pa == a.id); let comp = 0, dev = 0, nComp = 0, nDev = 0, sem = 0;
    L.forEach(l => { const c = this.c(l.v); if (l.tipo == 'devolucao') { dev += c; nDev++ } else { comp += c; nComp++ } if (!l.path) sem++ });
    const pa = this.c(a.v), saldo = pa - comp - dev;
    return { a, L, paC: pa, compC: comp, devC: dev, saldoC: saldo, aprC: Math.max(0, saldo), reembC: Math.max(0, -saldo), nComp, nDev, n: L.length, sem,
      pct: pa > 0 ? Math.min(100, (comp + dev) / pa * 100) : 0, pctComp: pa > 0 ? Math.min(100, comp / pa * 100) : 0, pctDev: pa > 0 ? Math.min(100, dev / pa * 100) : 0, sit: this.sit(L.length, saldo) }
  },
  /* soma de uma lista de calc(): o quadro de resumo e o rodapé da tabela */
  resumo(Cs) {
    const r = { n: Cs.length, paC: 0, compC: 0, devC: 0, aprC: 0, reembC: 0, nReemb: 0, sem: 0, nSemPA: 0, nLanc: 0, aberto: 0, parcial: 0, prestado: 0, reembolsar: 0 };
    Cs.forEach(x => { r.paC += x.paC; r.compC += x.compC; r.devC += x.devC; r.aprC += x.aprC; r.reembC += x.reembC; if (x.reembC) r.nReemb++; r.sem += x.sem; if (x.sem) r.nSemPA++; r.nLanc += x.n; r[x.sit]++ });
    return r
  },
  /* ---------- PA do Dashboard ---------- */
  /* os PA que o Dashboard tem e ainda NÃO estão vinculados (L = a lista de window.dash.pa().lanc) */
  pendentes(L) { const v = new Set(this.A.map(a => a.chave)); return (L || []).filter(d => !v.has(this.chave(d.ti, d.pa, d.co))) },
  /* o PA vinculado confere com o Dashboard? { st: 'ok' | 'sumiu' | 'dif', d: a linha do Dashboard, dif: o que mudou } — 'sumiu' = o Dashboard atual não tem mais esse PA; 'dif' = valor, data ou responsável mudaram */
  confere(a, L) {
    const d = (L || []).find(x => this.chave(x.ti, x.pa, x.co) == a.chave); if (!d) return { st: 'sumiu', d: null, dif: [] };
    const dif = []; if (this.c(d.v) != this.c(a.v)) dif.push('valor'); if (d.d != a.dp) dif.push('data'); if (this.txt(d.f) != this.txt(a.resp)) dif.push('responsável');
    return { st: dif.length ? 'dif' : 'ok', d, dif }
  },
  camposA(d) { return { titulo: this.txt(d.ti), parcela: this.txt(d.pa), conta: this.txt(d.co), responsavel: this.txt(d.f), historico: this.txt(d.h).slice(0, 200), data_pa: d.d, valor: Math.round((+d.v || 0) * 100) / 100 } },
  validaPA(d) {
    if (!d || !this.txt(d.ti)) return 'O PA não tem título.';
    if (!this.txt(d.f)) return 'O PA ' + this.txt(d.ti) + ' não tem fornecedor (responsável).';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.d || '') || d.d < '2000-01-01') return 'O PA ' + this.txt(d.ti) + ' tem data inválida.';
    if (!(+d.v > 0)) return 'O PA ' + this.txt(d.ti) + ' tem valor inválido.';
    if (this.txt(d.ti).length > 40 || this.txt(d.pa).length > 20 || this.txt(d.co).length > 40 || this.txt(d.f).length > 120) return 'O PA ' + this.txt(d.ti) + ' tem algum campo grande demais.';
    return ''
  },
  /* vincula os PA do Dashboard (d = [{ ti, pa, co, f, h, d, v }]) → os PA vinculados (já na ordem de entrada). Quem já está vinculado é ignorado, nunca duplicado */
  async vincular(lista) {
    const c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    const novos = [], vistos = new Set(this.A.map(a => a.chave));
    for (const d of lista || []) { const er = this.validaPA(d); if (er) throw new Error(er); const k = this.chave(d.ti, d.pa, d.co); if (!vistos.has(k)) { vistos.add(k); novos.push(this.camposA(d)) } }
    if (!novos.length) throw new Error('Estes PA já estão vinculados.');
    const r = await c.from(this.TA).insert(novos).select();
    if (r.error) throw new Error(this.msg(r.error));
    await this.carregar(); return (r.data || []).map(x => this.deA(x))
  },
  /* atualiza o vínculo com o que o Dashboard tem hoje: valor, data, histórico e responsável (título, parcela e conta não mudam) */
  async atualizarPA(id, d) {
    const a = this.pa(id); if (!a) throw new Error('PA não encontrado. Atualize a tela.');
    const er = this.validaPA(d); if (er) throw new Error(er);
    if (this.chave(d.ti, d.pa, d.co) != a.chave) throw new Error('Esta linha do Dashboard não é o mesmo PA.');
    const k = this.camposA(d), r = await this.cli().from(this.TA).update({ responsavel: k.responsavel, historico: k.historico, data_pa: k.data_pa, valor: k.valor }).eq('id', id).select();
    if (r.error) throw new Error(this.msg(r.error));
    if (!r.data || !r.data.length) { await this.carregar().catch(() => { }); throw new Error('Não atualizei: o PA foi desvinculado por outra pessoa ou você não tem permissão. A tela foi atualizada.') }
    await this.carregar()
  },
  async desvincular(id) {
    const n = this.lancs(id).length; if (n) throw new Error(this.msg({ message: 'prestacao_lancamentos_adiantamento_id_fkey' }));
    const r = await this.cli().from(this.TA).delete().eq('id', id).select();
    if (r.error) throw new Error(this.msg(r.error));
    if (!r.data || !r.data.length) { await this.carregar().catch(() => { }); throw new Error('Não desvinculei: o PA já tinha sido desvinculado ou você não tem permissão para excluir.') }
    await this.carregar()
  },
  /* ---------- comprovantes, devoluções e anexos ---------- */
  /* x = { pa, tipo: 'comprovante'|'devolucao', dl: data AAAA-MM-DD, doc, fav, desc, cat, v, file? } → texto do problema ou '' */
  validaLanc(x, id) {
    const a = this.pa(x.pa); if (!a) return 'PA não encontrado. Atualize a tela.';
    if (id && !this.L.find(l => l.id == id)) return 'Lançamento não encontrado. Atualize a tela.';
    if (x.tipo != 'comprovante' && x.tipo != 'devolucao') return 'Tipo de lançamento inválido.';
    const dev = x.tipo == 'devolucao', nm = dev ? 'devolução' : 'comprovante';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x.dl || '') || isNaN(new Date(x.dl + 'T12:00:00Z')) || x.dl < '2000-01-01') return 'Informe a data do ' + nm + '.';
    if (x.dl > this.hoje()) return 'A data do ' + nm + ' não pode ser futura.';
    const doc = this.txt(x.doc); if (!doc) return dev ? 'Informe o título/documento da devolução (ex.: Depósito).' : 'Informe o título/documento do comprovante (ex.: NF 004512).';
    if (doc.length > 60) return 'O título/documento deve ter até 60 caracteres.';
    if (!dev && !this.txt(x.fav)) return 'Informe o favorecido do comprovante (quem recebeu o dinheiro).';
    if (this.txt(x.fav).length > 120) return 'O favorecido deve ter até 120 caracteres.';
    if (this.txt(x.desc).length > 200) return 'A descrição deve ter até 200 caracteres.';
    if (this.txt(x.cat).length > 40) return 'A categoria deve ter até 40 caracteres.';
    if (typeof x.v != 'number' || !isFinite(x.v) || x.v <= 0) return 'O valor deve ser maior que zero.';
    if (x.v >= 1e13) return 'O valor é grande demais.';
    if (x.file) { const e = this.validar(x.file); if (e) return e }
    return ''
  },
  /* outro lançamento do mesmo PA com o mesmo documento, favorecido e valor? (aviso de duplicidade; não barra) */
  duplicado(x, id) {
    const k = s => this.txt(s).toLowerCase();
    return this.L.find(l => l.id != id && l.pa == x.pa && l.tipo == x.tipo && k(l.doc) == k(x.doc) && k(l.fav) == k(x.fav) && this.c(l.v) == this.c(x.v)) || null
  },
  camposL(x) { return { adiantamento_id: x.pa, tipo: x.tipo, data_lanc: x.dl, documento: this.txt(x.doc), favorecido: this.txt(x.fav), descricao: this.txt(x.desc), categoria: this.txt(x.cat), valor: Math.round(x.v * 100) / 100 } },
  campoArq(file, path) { return { anexo_path: path, anexo_nome: this.nomeArq(file.name), anexo_tipo: this.EXT[this.ext(file.name)], anexo_bytes: file.size } },
  async subir(pa, file) {
    const e = this.ext(file.name), path = pa + '/' + this.uid() + '.' + e;
    const r = await this.cli().storage.from(this.BK).upload(path, file, { contentType: this.EXT[e], cacheControl: '3600', upsert: false });
    if (r.error) throw new Error(this.msg(r.error)); return path
  },
  async limpar(path) { if (path) { try { await this.cli().storage.from(this.BK).remove([path]) } catch (e) { } } },
  /* sobe o arquivo (se houver) e grava a linha; se a linha falhar, tenta desfazer o upload */
  async lancar(x) {
    const er = this.validaLanc(x, null); if (er) throw new Error(er);
    const c = this.cli(); let path = null;
    if (x.file) path = await this.subir(x.pa, x.file);
    const r = await c.from(this.TL).insert(x.file ? { ...this.camposL(x), ...this.campoArq(x.file, path) } : this.camposL(x)).select().single();
    if (r.error) { await this.limpar(path); throw new Error(this.msg(r.error)) }
    await this.carregar(); return this.deL(r.data)
  },
  /* x = { pa, tipo, dl, doc, fav, desc, cat, v, file?, remover? } · file = anexo novo (o atual vai para o histórico) · remover = tirar o anexo (também vai para o histórico) */
  async alterar(id, x) {
    const a = this.L.find(l => l.id == id); if (!a) throw new Error('Lançamento não encontrado. Atualize a tela.');
    x = { ...x, pa: a.pa, tipo: a.tipo };   /* o lançamento não muda de PA nem de tipo */
    const er = this.validaLanc(x, id); if (er) throw new Error(er);
    const c = this.cli(); let path = null, campos = this.camposL(x); delete campos.adiantamento_id; delete campos.tipo;
    if (x.file) { path = await this.subir(a.pa, x.file); campos = { ...campos, ...this.campoArq(x.file, path) } }
    else if (x.remover && a.path) campos = { ...campos, anexo_path: null };
    const r = await c.from(this.TL).update(campos).eq('id', id).select();
    if (r.error) { await this.limpar(path); throw new Error(this.msg(r.error)) }
    if (!r.data || !r.data.length) { await this.limpar(path); await this.carregar().catch(() => { }); throw new Error('Não alterei: o lançamento foi excluído por outra pessoa ou você não tem permissão. A tela foi atualizada.') }
    await this.carregar()
  },
  async excluir(id) {
    const a = this.L.find(l => l.id == id), c = this.cli(), r = await c.from(this.TL).delete().eq('id', id).select();
    if (r.error) throw new Error(this.msg(r.error));
    if (!r.data || !r.data.length) { await this.carregar().catch(() => { }); throw new Error('Não excluí: o lançamento já tinha sido excluído ou você não tem permissão para excluir.') }
    if (a) { const P = [a.path, ...a.ant.map(h => h.path)].filter(Boolean); if (P.length) { try { await c.storage.from(this.BK).remove(P) } catch (e) { } } }   /* arquivos: melhor esforço */
    await this.carregar()
  },
  /* ---------- baixar / visualizar (só quem tem prest.ver recebe o arquivo: regra do armazenamento) ---------- */
  async blob(path) {
    const c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    const r = await c.storage.from(this.BK).download(path); if (r.error) throw new Error(this.msg(r.error)); return r.data
  },
  async baixar(path, nome) { await saveAs(nome || 'anexo', await this.blob(path)) },
  /* o anexo vigente (i ausente) ou o anterior de índice i, em formato único para o visualizador/baixar */
  arq(id, i) {
    const l = this.L.find(r => r.id == id); if (!l) throw new Error('Lançamento não encontrado. Atualize a tela.');
    const h = i == null ? null : l.ant[i]; if (i != null && !h) throw new Error('Anexo anterior não encontrado.');
    const a = h || l; if (!a.path) throw new Error('Este lançamento não tem anexo.');
    return { l, nome: a.nome || 'anexo', path: a.path, tipo: this.EXT[this.ext(a.nome)] || a.ctipo || a.tipo || '', bytes: a.bytes, vigente: !h, em: h ? h.em : l.aem, por: h ? h.por : l.apor }
  }
};
