/* Dados do "Controle N.D. e Aportes" no Supabase — usado por js/modulos/nd_aportes.js (a tela) e testado em tests/nd_dados.test.cjs.
   Tabelas (supabase/nd-aportes.sql): public.empresas · nd_consorciadas · nd_parametros · nd_representantes · nd_notas · nd_pagamentos · nd_aportes · nd_aporte_parcelas + bucket PRIVADO "nd-anexos".
   • TODA consulta e TODA gravação leva a empresa (empresa_id). Quem decide o que cada pessoa enxerga e grava é o BANCO (RLS: permissão E vínculo com a empresa); nada aqui é a única barreira.
   • Valores em CENTAVOS INTEIROS dentro do navegador (js/core/nd_calculo.js, NDC); em REAIS (2 casas) só na ida e na volta do banco.
   • Quem pode (permissões por usuário): nd.ver vê tudo e exporta · nd.lancar lança/edita NDs e pagamentos e anexa o PDF · nd.excluir exclui NDs, pagamentos e PDFs · nd.importar importa a planilha-mestre ·
     aportes (chamado, depósitos, compensações), Parâmetros (Consorciadas e participações, prazo, representantes) e o simulador: só o administrador.
   • Aprovação da diretoria (supabase/nd-aprovacao.sql, V70): cada ND nasce "Aguardando Aprovação"; o administrador aprova escolhendo o documento assinado do Doc Assinados (funções nd_aprovar / nd_desaprovar; mudar o valor desfaz).
   • Gravações em várias linhas (participações, chamado de aporte, importação) passam por funções do banco que valem tudo-ou-nada (nd_definir_participacoes, nd_criar_aporte, nd_alterar_aporte, nd_importar).
   • Nenhuma chave secreta aqui: o navegador usa só a chave pública (anon) de js/core/config.js; a segurança é toda das políticas (RLS) do banco.
   Depende de supabase.js (sb_), app.js (saveAs, N) e js/core/nd_calculo.js (NDC). */
const NDD = {
  BK: 'nd-anexos', MAXB: 10 * 1024 * 1024, PG: 1000,
  NAT: ['Pessoal', 'Material', 'Equipamento/Locação', 'Administrativa', 'Outras'],
  EMPS: [], emp: '', EMPRESA: null, CONS: [], PAR: null, NOTAS: [], PAGS: [], APS: [], PCS: [], REPS: [],
  APROV: false,   /* o banco já tem as colunas de aprovação (supabase/nd-aprovacao.sql)? Descoberto ao carregar as NDs */
  ok: false, falta: false, erro: '', ouv: [], _ch: null, _chEmp: '', _busy: false, _again: false, _t: 0, HOJE: '',
  cli() { return typeof sb_ != 'undefined' && sb_ ? sb_ : null },
  on(fn) { this.ouv.push(fn) },
  avisa() { this.ouv.forEach(fn => { try { fn() } catch (e) { console.error(e) } }) },
  /* ---------- utilitários ---------- */
  hoje() { if (this.HOJE) return this.HOJE; try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) } catch (e) { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) } },
  c(n) { return Math.round((+n || 0) * 100) },                       /* reais → centavos */
  r(c) { return Math.round(c) / 100 },                                /* centavos → reais (para o banco) */
  d10(s) { return s ? String(s).slice(0, 10) : '' },
  dataOk(s) { if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false; const d = new Date(s + 'T12:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) == s && s >= '2000-01-01' },
  chave(t) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim().toLowerCase() },
  uid() { const a = new Uint8Array(16); (self.crypto || window.crypto).getRandomValues(a); return Array.from(a, b => b.toString(16).padStart(2, '0')).join('') },
  tam(b) { b = +b || 0; return b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB' },
  nomeArq(n) { return String(n || 'nd.pdf').replace(/[\\/\u0000-\u001f]/g, '_').trim().slice(-150) || 'nd.pdf' },
  /* valor digitado em reais ("12.160.667,52", "12160667,52", "12160667.52", "R$ 1.234,56") → número com 2 casas; NaN se não for um valor */
  num(t) {
    if (typeof t == 'number') return isFinite(t) ? Math.round(t * 100) / 100 : NaN;
    let x = String(t == null ? '' : t).replace(/R\$|\s/g, ''); if (!x) return NaN;
    if (x.includes(',')) x = x.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, '');
    return /^\d+(\.\d+)?$/.test(x) ? Math.round(parseFloat(x) * 100) / 100 : NaN
  },
  faltaTabela(e) { return /PGRST205|42P01|schema cache|relation .* does not exist|could not find the table/i.test(String((e && (e.message || e.error_description || e.error)) || e || '') + ' ' + String((e && (e.code || e.statusCode)) || '')) },
  /* mensagens do banco / do armazenamento em português (as do próprio banco já vêm em português e passam como estão) */
  msg(e) {
    const m = String((e && (e.message || e.error_description || e.error)) || e || ''), cd = String((e && (e.code || e.statusCode)) || ''), t = m + ' ' + cd;
    if (this.faltaTabela(e) || /PGRST202|42883|could not find the function/i.test(t)) return 'O módulo Controle N.D. e Aportes ainda não foi instalado no banco: execute supabase/nd-aportes.sql no Supabase.';
    if (/bucket not found/i.test(m)) return 'O armazenamento dos PDFs das NDs ainda não foi criado. Execute supabase/nd-aportes.sql no Supabase.';
    if (/Permiss[aã]o desconhecida/i.test(m) && /nd\./.test(m)) return 'O banco ainda não conhece as permissões do Controle N.D. e Aportes: execute supabase/nd-aportes.sql no Supabase.';
    if (/nd_notas_numero_uq/i.test(m)) return 'Já existe uma ND com este número para esta Consorciada.';
    if (/nd_aportes_guia_uq/i.test(m)) return 'Já existe um aporte com este número de guia.';
    if (/nd_consorciadas_codigo_uq/i.test(m)) return 'Já existe uma Consorciada com este nome curto.';
    if (/nd_notas_competencia_check/i.test(m)) return 'A competência deve ser o primeiro dia do mês da despesa.';
    if (/nd_notas_natureza_check/i.test(m)) return 'Natureza inválida. Escolha uma da lista.';
    if (/nd_(notas|pagamentos)_valor_check/i.test(m)) return 'O valor precisa ser maior que zero.';
    if (/nd_notas_descricao_check|nd_pagamentos_obs_check|nd_aportes_obs_check/i.test(m)) return 'O texto passa de 300 caracteres.';
    if (/nd_notas_numero_check/i.test(m)) return 'O número da ND deve ter de 1 a 40 caracteres.';
    if (/nd_aportes_guia_check/i.test(m)) return 'A guia deve ter de 1 a 40 caracteres.';
    if (/nd_aportes_check\b/i.test(m)) return 'A data prevista do depósito não pode ser anterior à data do chamado.';
    if (/nd_aporte_parcelas_check/i.test(m)) return 'Confira a parcela: a compensação não pode passar da parte da Consorciada, só existe com uma ND escolhida e o depósito precisa de data.';
    if (/nd_pagamentos_nd_id_empresa_id_fkey/i.test(m)) return 'Esta ND tem pagamento(s) registrado(s) e não pode ser excluída. Exclua os pagamentos antes.';
    if (/nd_aporte_parcelas_nd_id_empresa_id_fkey/i.test(m)) return 'Esta ND está compensada em um aporte e não pode ser excluída. Retire a compensação do aporte antes.';
    if (/nd_notas_consorciada_id_empresa_id_fkey|nd_aporte_parcelas_consorciada_id_empresa_id_fkey/i.test(m)) return 'Esta Consorciada tem NDs ou aportes registrados e não pode ser excluída. Marque-a como inativa.';
    if (/row-level security|42501|permission denied|not authorized|unauthorized/i.test(t) && !/Sem permiss/i.test(m)) return 'Sem permissão para esta operação.';
    if (/mime type|not supported|invalid_mime/i.test(m)) return 'Tipo de arquivo não aceito. Envie um PDF.';
    if (/maximum allowed size|too large|payload/i.test(m)) return 'O arquivo passa do limite de 10 MB.';
    if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Sem conexão com o servidor. Confira a internet e tente de novo.';
    if (/violates (check|foreign key|not-null|unique)|violates row|duplicate key/i.test(m)) return 'O banco recusou os dados informados. Confira os campos e tente de novo.';
    return m || 'Falha inesperada.'
  },
  /* ---------- carregar ---------- */
  async todas(mk) {
    const out = [];
    for (let i = 0; ; i += this.PG) { const r = await mk().range(i, i + this.PG - 1); if (r.error) return { data: null, error: r.error }; const d = r.data || []; out.push(...d); if (d.length < this.PG) break }
    return { data: out, error: null }
  },
  /* empresas que a pessoa enxerga (o banco só devolve as dela) e a empresa em uso (a escolhida; senão a guardada; senão a primeira) */
  async empresas() {
    const c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    const r = await c.from('empresas').select('id,codigo,nome,ativa').order('nome', { ascending: true });
    if (r.error) { this.ok = false; this.falta = this.faltaTabela(r.error); this.erro = this.msg(r.error); this.avisa(); throw new Error(this.erro) }
    this.EMPS = (r.data || []).filter(e => e.ativa !== false); this.falta = false;
    let g = ''; try { g = localStorage.getItem('nd_empresa') || '' } catch (e) { }
    if (!this.EMPS.some(e => e.id == this.emp)) this.emp = (this.EMPS.find(e => e.id == g) || this.EMPS[0] || {}).id || '';
    this.EMPRESA = this.EMPS.find(e => e.id == this.emp) || null; return this.EMPS
  },
  async trocarEmpresa(id) {
    if (!this.EMPS.some(e => e.id == id)) return; this.emp = id; this.EMPRESA = this.EMPS.find(e => e.id == id); try { localStorage.setItem('nd_empresa', id) } catch (e) { }
    this.CONS = []; this.PAR = null; this.NOTAS = []; this.PAGS = []; this.APS = []; this.PCS = []; this.REPS = []; this.avisa(); await this.carregar()
  },
  async carregar() {
    const c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    if (this._busy) { this._again = true; return false } this._busy = true;
    try {
      if (!this.emp || !this.EMPS.length) await this.empresas();
      const emp = this.emp;
      if (!emp) { this.ok = true; this.erro = ''; this.CONS = []; this.NOTAS = []; this.PAGS = []; this.APS = []; this.PCS = []; this.PAR = null; this.REPS = []; this.avisa(); return true }
      const T = n => c.from(n).select('*').eq('empresa_id', emp), adm = typeof PERM != 'undefined' && PERM.admin;
      const [a, b, n, p, ap, pc, rp] = await Promise.all([
        T('nd_consorciadas').order('ordem', { ascending: true }).order('codigo', { ascending: true }).order('id', { ascending: true }),
        T('nd_parametros').maybeSingle(),
        this.todas(() => T('nd_notas').order('competencia', { ascending: true }).order('numero', { ascending: true }).order('id', { ascending: true })),
        this.todas(() => T('nd_pagamentos').order('data_pagamento', { ascending: true }).order('id', { ascending: true })),
        this.todas(() => T('nd_aportes').order('data_chamado', { ascending: true }).order('guia', { ascending: true }).order('id', { ascending: true })),
        this.todas(() => T('nd_aporte_parcelas').order('id', { ascending: true })),
        adm ? T('nd_representantes').order('id', { ascending: true }) : Promise.resolve({ data: [], error: null })]);
      const er = [a, b, n, p, ap, pc, rp].find(x => x.error); if (er) { this.ok = false; this.falta = this.faltaTabela(er.error); this.erro = this.msg(er.error); this.avisa(); throw new Error(this.erro) }
      if (emp != this.emp) return false;   /* a empresa mudou no meio da consulta: descarta */
      this.CONS = (a.data || []).map(r => ({ id: r.id, cod: String(r.codigo || '').trim(), nome: r.nome || '', part: +r.participacao || 0, ordem: +r.ordem || 0, ativa: r.ativa !== false }));
      this.PAR = b.data ? { ini: this.d10(b.data.inicio_contrato), dias: b.data.dias_uteis_atraso == null ? 2 : +b.data.dias_uteis_atraso, em: b.data.atualizado_em || '', por: b.data.atualizado_por_nome || '' } : { ini: '', dias: 2, em: '', por: '' };
      this.NOTAS = (n.data || []).map(r => this.deND(r)); if (this.NOTAS.length) this.APROV = this.NOTAS.some(x => x.apv !== undefined); this.PAGS = (p.data || []).map(r => ({ id: r.id, nd: r.nd_id, data: this.d10(r.data_pagamento), v: this.c(r.valor), obs: r.obs || '', cn: r.criado_por_nome || '', ce: r.criado_em || '', an: r.atualizado_por_nome || '', ae: r.atualizado_em || '', orig: r.origem || 'manual' }));
      this.APS = (ap.data || []).map(r => ({ id: r.id, guia: r.guia, ch: this.d10(r.data_chamado), prev: this.d10(r.data_prevista), tot: this.c(r.valor_total), obs: r.obs || '', cn: r.criado_por_nome || '', ce: r.criado_em || '' }));
      this.PCS = (pc.data || []).map(r => ({ id: r.id, ap: r.aporte_id, cid: r.consorciada_id, part: +r.participacao || 0, previsto: this.c(r.valor_previsto), nd: r.nd_id || '', comp: this.c(r.valor_compensado), dep: this.c(r.valor_depositado), ddep: this.d10(r.data_deposito) }));
      const oc = id => (this.CONS.find(c => c.id == id) || {}).ordem || 0; this.PCS.sort((x, y) => oc(x.cid) - oc(y.cid));   /* as partes de cada aporte sempre na ordem do cadastro das Consorciadas (a ordenação é estável) */
      this.REPS = (rp.data || []).map(r => ({ id: r.id, cid: r.consorciada_id, nome: r.nome || '', cargo: r.cargo || '' }));
      this.ok = true; this.erro = ''; this.falta = false; this._t = Date.now(); this.avisa(); this.iniciar(); return true
    } finally { this._busy = false; if (this._again) { this._again = false; this.carregar().catch(() => { }) } }
  },
  deND(r) {
    const h = Array.isArray(r.arquivos_anteriores) ? r.arquivos_anteriores : [];
    return { id: r.id, cid: r.consorciada_id, num: String(r.numero || '').trim(), emi: this.d10(r.data_emissao), comp: this.d10(r.competencia), nat: r.natureza, desc: r.descricao || '', v: this.c(r.valor), prev: this.d10(r.data_prevista),
      path: r.arquivo_path || '', anome: r.arquivo_nome || '', abytes: +r.arquivo_bytes || 0, aem: r.arquivo_em || '', apor: r.arquivo_por_nome || '',
      ant: h.filter(x => x && x.path).map(x => ({ path: x.path, nome: x.nome || 'nd.pdf', bytes: +x.bytes || 0, em: x.anexado_em || '', por: x.anexado_por || '', sub: x.substituido_por || '', sem: x.substituido_em || '' })),
      /* aprovação da diretoria: apv true (aprovada) · false (aguardando) · undefined (o banco ainda não tem as colunas: nd-aprovacao.sql não rodado) */
      apv: 'aprovada_em' in r ? !!r.aprovada_em : undefined, apvEm: r.aprovada_em || '', apvPor: r.aprovada_por_nome || '', apvDoc: r.aprovacao_doc_id || '', apvNome: r.aprovacao_doc_nome || '',
      cn: r.criado_por_nome || '', ce: r.criado_em || '', an: r.atualizado_por_nome || '', ae: r.atualizado_em || '', orig: r.origem || 'manual' }
  },
  /* atualização em tempo real: outro usuário lançou/alterou algo desta empresa → recarrega (o RLS decide o que chega). Um canal só, refeito quando a empresa muda */
  iniciar() {
    const c = this.cli(); if (!c || !this.emp || this._chEmp == this.emp) return;
    if (this._ch) { try { c.removeChannel(this._ch) } catch (e) { } this._ch = null }
    let t = 0; const f = () => { clearTimeout(t); t = setTimeout(() => this.carregar().catch(() => { }), 400) };
    try {
      let ch = c.channel('nd_' + this.emp.slice(0, 8)); ['nd_consorciadas', 'nd_parametros', 'nd_notas', 'nd_pagamentos', 'nd_aportes', 'nd_aporte_parcelas'].forEach(tb => { ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: tb, filter: 'empresa_id=eq.' + this.emp }, f) });
      this._ch = ch.subscribe(); this._chEmp = this.emp
    } catch (e) { }
  },
  /* ---------- estado para os cálculos (NDC): centavos e datas ISO ---------- */
  estado() {
    const usadas = new Set([...this.NOTAS.map(n => n.cid), ...this.PCS.map(q => q.cid)]);
    return {
      cons: this.CONS.filter(c => c.ativa || usadas.has(c.id)).map(c => ({ id: c.id, cod: c.cod, part: c.part, ordem: c.ordem, ativa: c.ativa })),
      nds: this.NOTAS.map(n => ({ id: n.id, cid: n.cid, num: n.num, emi: n.emi, comp: n.comp, nat: n.nat, v: n.v, prev: n.prev, apv: n.apv })),
      pags: this.PAGS.map(p => ({ id: p.id, nd: p.nd, data: p.data, v: p.v })),
      aps: this.APS.map(a => ({ id: a.id, guia: a.guia, ch: a.ch, prev: a.prev, tot: a.tot, pcs: this.PCS.filter(q => q.ap == a.id).map(q => ({ id: q.id, cid: q.cid, part: q.part, previsto: q.previsto, nd: q.nd, comp: q.comp, dep: q.dep, ddep: q.ddep })) })),
      par: { ini: (this.PAR || {}).ini || '', dias: this.PAR && this.PAR.dias != null ? this.PAR.dias : 2 }, hoje: this.hoje()
    }
  },
  cons(id) { return this.CONS.find(c => c.id == id) || null },
  consPor(t) { const k = this.chave(t).normalize('NFD').replace(/[̀-ͯ]/g, ''); return k ? this.CONS.find(c => this.chave(c.cod).normalize('NFD').replace(/[̀-ͯ]/g, '') == k || this.chave(c.nome).normalize('NFD').replace(/[̀-ͯ]/g, '') == k) || null : null },
  nd(id) { return this.NOTAS.find(n => n.id == id) || null },
  pagos(id) { return this.PAGS.filter(p => p.nd == id).reduce((t, p) => t + p.v, 0) },
  /* o que o banco já separou da ND (pagamentos + compensações marcadas, com ou sem depósito) — igual aos gatilhos do banco */
  baixado(id, exceto) { return this.PAGS.filter(p => p.nd == id && p.id != exceto).reduce((t, p) => t + p.v, 0) + this.PCS.filter(q => q.nd == id && q.id != exceto).reduce((t, q) => t + q.comp, 0) },
  aporte(id) { return this.APS.find(a => a.id == id) || null },
  parcelas(id) { return this.PCS.filter(q => q.ap == id) },
  rep(cid) { return this.REPS.find(r => r.cid == cid) || null },
  brl(c) { return (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) },
  /* ---------- validação (o banco confere de novo) ---------- */
  validarPdf(file) {
    if (!file) return 'Selecione o arquivo da ND.';
    if (!/\.pdf$/i.test(file.name || '')) return 'Só PDF: envie o arquivo da ND em .pdf.';
    if (!file.size) return 'O arquivo está vazio.';
    if (file.size > this.MAXB) return 'O arquivo tem ' + this.tam(file.size) + ' e passa do limite de 10 MB.';
    return ''
  },
  /* x = { cid, num, emi, comp (AAAA-MM ou AAAA-MM-DD), nat, desc, v (reais), prev, file? } */
  validaND(x, id) {
    if (!this.cons(x.cid)) return 'Escolha a Consorciada.';
    const num = String(x.num || '').trim(); if (!num) return 'Informe o número da ND.'; if (num.length > 40) return 'O número da ND pode ter no máximo 40 caracteres.';
    if (!this.dataOk(x.emi)) return 'Informe a data de emissão.';
    const comp = this.compIso(x.comp); if (!comp) return 'Informe a competência (mês e ano da despesa).';
    if (!this.NAT.includes(x.nat)) return 'Escolha a natureza da despesa.';
    if (String(x.desc || '').length > 300) return 'A descrição passa de 300 caracteres.';
    if (typeof x.v != 'number' || !isFinite(x.v) || x.v <= 0 || x.v >= 1e13) return 'Informe o valor da ND (maior que zero).';
    if (x.prev && !this.dataOk(x.prev)) return 'Data prevista de pagamento inválida.';
    const dup = this.NOTAS.find(n => n.id != id && n.cid == x.cid && this.chave(n.num) == this.chave(num)); if (dup) return 'Já existe a ND ' + dup.num + ' para ' + this.cons(x.cid).cod + '.';
    if (id) { const a = this.nd(id), baixado = a ? this.baixado(id) : 0; if (a && this.c(x.v) < baixado) return 'O valor da ND (' + this.brl(this.c(x.v)) + ') não pode ficar abaixo do que já foi pago e compensado (' + this.brl(baixado) + ').'; if (a && a.cid != x.cid && baixado > 0) return 'A Consorciada desta ND não pode mudar: ela já tem pagamento ou compensação.' }
    if (x.file) { const v = this.validarPdf(x.file); if (v) return v }
    return ''
  },
  compIso(t) { t = String(t || '').trim(); const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(t); if (!m || +m[2] < 1 || +m[2] > 12 || +m[1] < 2000) return ''; return m[1] + '-' + m[2] + '-01' },
  /* x = { nd, data, v (reais), obs } */
  validaPag(x, id) {
    const n = this.nd(x.nd); if (!n) return 'Escolha a ND.';
    if (!this.dataOk(x.data)) return 'Informe a data do pagamento (o dia em que o dinheiro saiu do caixa).';
    if (x.data > this.hoje()) return 'A data do pagamento não pode ser futura (é o dia em que o dinheiro saiu do caixa).';
    if (typeof x.v != 'number' || !isFinite(x.v) || x.v <= 0 || x.v >= 1e13) return 'Informe o valor pago (maior que zero).';
    if (String(x.obs || '').length > 300) return 'A observação passa de 300 caracteres.';
    const livre = n.v - this.baixado(n.id, id); if (this.c(x.v) > livre) return 'O valor pago (' + this.brl(this.c(x.v)) + ') passa do saldo da ND (' + this.brl(Math.max(livre, 0)) + '). Valor da ND ' + this.brl(n.v) + '.';
    return ''
  },
  /* ---------- NDs ---------- */
  camposND(x) { return { empresa_id: this.emp, consorciada_id: x.cid, numero: String(x.num).trim(), data_emissao: x.emi, competencia: this.compIso(x.comp), natureza: x.nat, descricao: String(x.desc || '').trim(), valor: Math.round(x.v * 100) / 100, data_prevista: x.prev || null } },
  async subir(file) {
    const head = await file.slice(0, 5).text(); if (head != '%PDF-') throw new Error('O arquivo não é um PDF válido.');
    const path = this.emp + '/' + this.uid() + '.pdf', r = await this.cli().storage.from(this.BK).upload(path, file, { contentType: 'application/pdf', cacheControl: '3600', upsert: false });
    if (r.error) throw new Error(this.msg(r.error)); return path
  },
  async limpar(paths) { const l = [].concat(paths || []).filter(Boolean); if (l.length) { try { await this.cli().storage.from(this.BK).remove(l) } catch (e) { } } },
  /* x = { cid, num, emi, comp, nat, desc, v, prev, file?, remover? } · file = PDF novo (o atual vai para o histórico) · remover = tirar o PDF (também vai para o histórico) */
  async salvarND(id, x) {
    const er = this.validaND(x, id); if (er) throw new Error(er);
    const c = this.cli(); let path = null, campos = this.camposND(x);
    if (x.file) { path = await this.subir(x.file); campos = { ...campos, arquivo_path: path, arquivo_nome: this.nomeArq(x.file.name), arquivo_tipo: 'application/pdf', arquivo_bytes: x.file.size } }
    else if (id && x.remover) campos = { ...campos, arquivo_path: null };
    if (!id) {
      const r = await c.from('nd_notas').insert(campos).select().single(); if (r.error) { await this.limpar(path); throw new Error(this.msg(r.error)) }
      await this.carregar(); return this.deND(r.data)
    }
    delete campos.empresa_id;
    const r = await c.from('nd_notas').update(campos).eq('id', id).eq('empresa_id', this.emp).select();
    if (r.error) { await this.limpar(path); throw new Error(this.msg(r.error)) }
    if (!r.data || !r.data.length) { await this.limpar(path); await this.carregar().catch(() => { }); throw new Error('Não alterei: a ND foi excluída por outra pessoa ou você não tem permissão. A tela foi atualizada.') }
    await this.carregar(); return this.deND(r.data[0])
  },
  async excluirND(id) {
    const a = this.nd(id), c = this.cli(); if (!a) throw new Error('ND não encontrada. Atualize a tela.');
    if (this.PAGS.some(p => p.nd == id)) throw new Error(this.msg({ message: 'nd_pagamentos_nd_id_empresa_id_fkey' }));
    if (this.PCS.some(q => q.nd == id)) throw new Error(this.msg({ message: 'nd_aporte_parcelas_nd_id_empresa_id_fkey' }));
    const r = await c.from('nd_notas').delete().eq('id', id).eq('empresa_id', this.emp).select(); if (r.error) throw new Error(this.msg(r.error));
    if (!r.data || !r.data.length) { await this.carregar().catch(() => { }); throw new Error('Não excluí: a ND já tinha sido excluída ou você não tem permissão para excluir.') }
    await this.limpar([a.path, ...a.ant.map(h => h.path)]); await this.carregar()
  },
  /* Exclui a ND JUNTO COM os pagamentos lançados nela (o banco não deixa apagar a ND com pagamento; aqui os pagamentos saem primeiro, num só comando, e depois a ND).
     Continua barrado quando a ND tem compensação em aporte (isso se desfaz em Aportes › Depósitos). Cada pagamento e a ND vão para a Auditoria (gatilhos do banco).
     Se os pagamentos saírem e a ND não (rede, permissão), avisa exatamente isso e atualiza a tela. */
  async excluirNDcompleta(id) {
    const a = this.nd(id), c = this.cli(); if (!a) throw new Error('ND não encontrada. Atualize a tela.');
    if (this.PCS.some(q => q.nd == id)) throw new Error(this.msg({ message: 'nd_aporte_parcelas_nd_id_empresa_id_fkey' }));
    const n = this.PAGS.filter(p => p.nd == id).length;
    if (n) {
      const r = await c.from('nd_pagamentos').delete().eq('nd_id', id).eq('empresa_id', this.emp).select();
      if (r.error) { await this.carregar().catch(() => { }); throw new Error(this.msg(r.error)) }
      if (!r.data || r.data.length < n) { await this.carregar().catch(() => { }); throw new Error('Não excluí a ND: ' + (r.data && r.data.length ? 'só ' + r.data.length + ' de ' + n + ' pagamentos saíram' : 'os pagamentos não saíram') + ' (você não tem permissão para excluir ou alguém já mexeu nela). A tela foi atualizada.') }
    }
    const r2 = await c.from('nd_notas').delete().eq('id', id).eq('empresa_id', this.emp).select();
    if (r2.error) { await this.carregar().catch(() => { }); throw new Error((n ? 'Os ' + n + ' pagamento(s) foram excluídos, mas a ND não: ' : '') + this.msg(r2.error)) }
    if (!r2.data || !r2.data.length) { await this.carregar().catch(() => { }); throw new Error((n ? 'Os ' + n + ' pagamento(s) foram excluídos, mas a ND não: ' : 'Não excluí: ') + 'a ND já tinha sido excluída ou você não tem permissão para excluir.') }
    await this.limpar([a.path, ...a.ant.map(h => h.path)]); await this.carregar()
  },
  /* ---------- aprovação da diretoria (supabase/nd-aprovacao.sql) ----------
     Aprovar = escolher o DOCUMENTO ASSINADO que já está no Doc Assinados (categoria Controle N.D. e Aportes): o banco grava o vínculo com o documento (não um texto) e recusa aprovação sem ele.
     Só o administrador aprova e desfaz (o banco confere). Várias NDs com o mesmo documento: tudo ou nada. */
  msgApv(e) {
    const m = String((e && (e.message || e.error_description || e.error)) || e || ''), cd = String((e && (e.code || e.statusCode)) || '');
    if (/PGRST202|42883|could not find the function|does not exist/i.test(m + ' ' + cd) && /nd_(des)?aprovar/i.test(m)) return 'A aprovação das NDs ainda não foi instalada no banco: execute supabase/nd-aprovacao.sql no Supabase.';
    return this.msg(e)
  },
  async aprovar(ids, doc) {
    ids = [...new Set([].concat(ids || []).filter(Boolean))];
    if (!ids.length) throw new Error('Escolha pelo menos uma ND para aprovar.');
    if (!doc) throw new Error('Escolha o documento assinado que comprova a aprovação.');
    for (const id of ids) { const n = this.nd(id); if (!n) throw new Error('ND não encontrada. Atualize a tela.'); if (n.apv === true) throw new Error('A ND ' + n.num + ' já está aprovada.') }
    const c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    const r = await c.rpc('nd_aprovar', { p_empresa: this.emp, p_doc: doc, p_nds: ids }); if (r.error) { await this.carregar().catch(() => { }); throw new Error(this.msgApv(r.error)) }
    await this.carregar(); return +r.data || ids.length
  },
  async desaprovar(id) {
    const n = this.nd(id); if (!n) throw new Error('ND não encontrada. Atualize a tela.');
    const c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    const r = await c.rpc('nd_desaprovar', { p_empresa: this.emp, p_nd: id }); if (r.error) { await this.carregar().catch(() => { }); throw new Error(this.msgApv(r.error)) }
    await this.carregar()
  },
  /* NDs aguardando aprovação, da competência mais antiga para a mais nova (só existe com o nd-aprovacao.sql instalado) */
  aguardando() { return this.NOTAS.filter(n => n.apv === false).sort((a, b) => a.comp < b.comp ? -1 : a.comp > b.comp ? 1 : a.num.localeCompare(b.num, 'pt-BR', { numeric: true })) },
  /* ---------- pagamentos ---------- */
  camposPag(x) { return { data_pagamento: x.data, valor: Math.round(x.v * 100) / 100, obs: String(x.obs || '').trim() } },
  async registrarPag(x) {
    const er = this.validaPag(x, null); if (er) throw new Error(er);
    const r = await this.cli().from('nd_pagamentos').insert({ ...this.camposPag(x), empresa_id: this.emp, nd_id: x.nd }).select().single(); if (r.error) throw new Error(this.msg(r.error));
    await this.carregar(); return r.data
  },
  async alterarPag(id, x) {
    const a = this.PAGS.find(p => p.id == id); if (!a) throw new Error('Pagamento não encontrado. Atualize a tela.');
    const er = this.validaPag({ ...x, nd: a.nd }, id); if (er) throw new Error(er);
    const r = await this.cli().from('nd_pagamentos').update(this.camposPag(x)).eq('id', id).eq('empresa_id', this.emp).select(); if (r.error) throw new Error(this.msg(r.error));
    if (!r.data || !r.data.length) { await this.carregar().catch(() => { }); throw new Error('Não alterei: o pagamento foi excluído por outra pessoa ou você não tem permissão. A tela foi atualizada.') }
    await this.carregar()
  },
  async excluirPag(id) {
    const r = await this.cli().from('nd_pagamentos').delete().eq('id', id).eq('empresa_id', this.emp).select(); if (r.error) throw new Error(this.msg(r.error));
    if (!r.data || !r.data.length) { await this.carregar().catch(() => { }); throw new Error('Não excluí: o pagamento já tinha sido excluído ou você não tem permissão para excluir.') }
    await this.carregar()
  },
  /* ---------- aportes (só o administrador) ---------- */
  /* x = { guia, ch, prev, tot (reais), obs, comp: { consorciada_id: { nd, v (reais) } } } → id do aporte */
  validaAporte(x, id) {
    const guia = String(x.guia || '').trim(); if (!guia) return 'Informe o número da guia de aporte (Anexo VII da NPO).'; if (guia.length > 40) return 'A guia pode ter no máximo 40 caracteres.';
    if (!this.dataOk(x.ch)) return 'Informe a data do chamado.'; if (!this.dataOk(x.prev)) return 'Informe a data prevista do depósito.'; if (x.prev < x.ch) return 'A data prevista do depósito não pode ser anterior à data do chamado.';
    if (typeof x.tot != 'number' || !isFinite(x.tot) || x.tot <= 0 || x.tot >= 1e13) return 'Informe o valor total do aporte (maior que zero).';
    if (String(x.obs || '').length > 300) return 'A observação passa de 300 caracteres.';
    const d = this.APS.find(a => a.id != id && this.chave(a.guia) == this.chave(guia)); if (d) return 'Já existe um aporte com a guia ' + d.guia + '.';
    if (!id && !this.CONS.some(c => c.ativa)) return 'Cadastre as Consorciadas e as participações em Parâmetros antes de criar o aporte.';
    return ''
  },
  async criarAporte(x) {
    const er = this.validaAporte(x, null); if (er) throw new Error(er);
    const comp = Object.entries(x.comp || {}).filter(([, e]) => e && e.nd && e.v > 0).map(([cid, e]) => ({ consorciada_id: cid, nd_id: e.nd, valor: Math.round(e.v * 100) / 100 }));
    const r = await this.cli().rpc('nd_criar_aporte', { p_empresa: this.emp, p_guia: String(x.guia).trim(), p_data_chamado: x.ch, p_data_prevista: x.prev, p_total: Math.round(x.tot * 100) / 100, p_obs: String(x.obs || '').trim(), p_comp: comp });
    if (r.error) throw new Error(this.msg(r.error)); await this.carregar(); return r.data
  },
  async alterarAporte(id, x) {
    const er = this.validaAporte(x, id); if (er) throw new Error(er);
    const r = await this.cli().rpc('nd_alterar_aporte', { p_id: id, p_guia: String(x.guia).trim(), p_data_chamado: x.ch, p_data_prevista: x.prev, p_total: Math.round(x.tot * 100) / 100, p_obs: String(x.obs || '').trim() });
    if (r.error) throw new Error(this.msg(r.error)); await this.carregar()
  },
  async excluirAporte(id) {
    if (this.parcelas(id).some(q => q.dep > 0 || q.ddep)) throw new Error('Este aporte já tem depósito registrado e não pode ser excluído. Zere os depósitos antes.');
    const r = await this.cli().from('nd_aportes').delete().eq('id', id).eq('empresa_id', this.emp).select(); if (r.error) throw new Error(this.msg(r.error));
    if (!r.data || !r.data.length) { await this.carregar().catch(() => { }); throw new Error('Não excluí: o aporte já tinha sido excluído ou você não tem permissão.') }
    await this.carregar()
  },
  /* uma parcela (a parte de uma Consorciada): x = { nd, comp (reais), dep (reais), ddep } — ND e compensação juntas (sem ND, compensação 0); depósito com data */
  validaParcela(q, x) {
    const comp = x.nd ? x.comp : 0, dep = x.dep || 0;
    if (typeof comp != 'number' || !isFinite(comp) || comp < 0) return 'Valor compensado inválido.'; if (typeof dep != 'number' || !isFinite(dep) || dep < 0) return 'Valor depositado inválido.';
    if (x.nd && !(comp > 0)) return 'Informe o valor compensado da ND (ou retire a ND).';
    if (x.nd) { const n = this.nd(x.nd); if (!n || n.cid != q.cid) return 'A ND compensada precisa ser da mesma Consorciada da parcela.'; if (this.c(comp) > q.previsto) return 'A compensação passa da parte da Consorciada neste aporte (' + this.brl(q.previsto) + ').'; const livre = n.v - this.baixado(n.id, q.id); if (this.c(comp) > livre) return 'A compensação (' + this.brl(this.c(comp)) + ') passa do saldo da ND (' + this.brl(Math.max(livre, 0)) + ').' }
    if (dep > 0 && !this.dataOk(x.ddep)) return 'Informe a data do depósito.'; if (x.ddep && !this.dataOk(x.ddep)) return 'Data do depósito inválida.';
    if (x.ddep && x.ddep > this.hoje()) return 'A data do depósito não pode ser futura.';
    return ''
  },
  async salvarParcela(id, x) {
    const q = this.PCS.find(p => p.id == id); if (!q) throw new Error('Parcela não encontrada. Atualize a tela.');
    const er = this.validaParcela(q, x); if (er) throw new Error(er);
    const comp = x.nd ? Math.round(x.comp * 100) / 100 : 0, dep = Math.round((x.dep || 0) * 100) / 100;
    const r = await this.cli().from('nd_aporte_parcelas').update({ nd_id: x.nd || null, valor_compensado: comp, valor_depositado: dep, data_deposito: dep > 0 || x.ddep ? x.ddep : null }).eq('id', id).eq('empresa_id', this.emp).select(); if (r.error) throw new Error(this.msg(r.error));
    if (!r.data || !r.data.length) { await this.carregar().catch(() => { }); throw new Error('Não gravei: a parcela foi excluída ou você não tem permissão. A tela foi atualizada.') }
    await this.carregar()
  },
  /* ---------- Parâmetros (só o administrador) ---------- */
  /* lista = [{ id?, cod, nome, part (percentual, 2 casas), ordem, ativa }] */
  validaCons(lista) {
    if (!lista.length) return 'Informe ao menos uma Consorciada.';
    const vistos = new Set(); for (const x of lista) {
      const cod = String(x.cod || '').trim(); if (cod.length < 2 || cod.length > 30) return 'O nome curto da Consorciada deve ter de 2 a 30 caracteres.';
      if (vistos.has(this.chave(cod))) return 'O nome curto "' + cod + '" está repetido.'; vistos.add(this.chave(cod));
      if (!(x.part > 0 && x.part <= 100)) return 'A participação de ' + cod + ' deve ser maior que 0 e no máximo 100%.'
    }
    const s = lista.filter(x => x.ativa !== false).reduce((t, x) => t + Math.round(x.part * 100), 0), n = lista.filter(x => x.ativa !== false).length;
    if (!n) return 'Deixe ao menos uma Consorciada ativa.';
    /* tolerância só de arredondamento, igual ao banco: 0,005 ponto percentual por Consorciada (3 × 33,33% = 99,99% vale) — em centésimos de ponto: n × 0,5 */
    if (Math.abs(s - 10000) > n * 0.5) return 'A soma das participações deve ser 100,00% (soma atual: ' + (s / 100).toFixed(2).replace('.', ',') + '%).';
    return ''
  },
  async definirParticipacoes(lista) {
    const er = this.validaCons(lista); if (er) throw new Error(er);
    const dados = lista.map((x, i) => ({ id: x.id || '', codigo: String(x.cod).trim(), nome: String(x.nome || '').trim(), participacao: Math.round(x.part * 100) / 100, ordem: x.ordem || i + 1, ativa: x.ativa !== false }));
    const r = await this.cli().rpc('nd_definir_participacoes', { p_empresa: this.emp, p_dados: dados }); if (r.error) throw new Error(this.msg(r.error)); await this.carregar()
  },
  async salvarParametros(x) {
    if (x.ini && !this.dataOk(x.ini)) throw new Error('Data de início do contrato inválida.');
    if (!Number.isInteger(x.dias) || x.dias < 0 || x.dias > 10) throw new Error('O prazo do aporte deve ser de 0 a 10 dias úteis.');
    const r = await this.cli().from('nd_parametros').upsert({ empresa_id: this.emp, inicio_contrato: x.ini || null, dias_uteis_atraso: x.dias }, { onConflict: 'empresa_id' }).select(); if (r.error) throw new Error(this.msg(r.error)); await this.carregar()
  },
  /* representante que assina o PDF (nome e cargo; vazio = remove) */
  async salvarRep(cid, nome, cargo) {
    nome = String(nome || '').trim(); cargo = String(cargo || '').trim(); const c = this.cli(), a = this.rep(cid);
    if (!nome) { if (a) { const r = await c.from('nd_representantes').delete().eq('id', a.id).eq('empresa_id', this.emp); if (r.error) throw new Error(this.msg(r.error)) } return }
    if (nome.length < 2 || nome.length > 120) throw new Error('O nome do representante deve ter de 2 a 120 caracteres.'); if (cargo.length > 80) throw new Error('O cargo pode ter no máximo 80 caracteres.');
    const r = await c.from('nd_representantes').upsert({ empresa_id: this.emp, consorciada_id: cid, nome, cargo }, { onConflict: 'consorciada_id' }); if (r.error) throw new Error(this.msg(r.error))
  },
  /* ---------- PDF da ND (só quem tem nd.ver recebe o arquivo: regra do armazenamento) ---------- */
  async blob(path) { const c = this.cli(); if (!c) throw new Error('Supabase não configurado'); const r = await c.storage.from(this.BK).download(path); if (r.error) throw new Error(this.msg(r.error)); return r.data },
  async baixar(path, nome) { await saveAs(nome || 'nd.pdf', await this.blob(path)) },
  /* o PDF vigente (i ausente) ou o anterior de índice i */
  arq(id, i) {
    const n = this.nd(id); if (!n) throw new Error('ND não encontrada. Atualize a tela.');
    const h = i == null ? null : n.ant[i]; if (i != null && !h) throw new Error('PDF anterior não encontrado.');
    const a = h ? { path: h.path, nome: h.nome, bytes: h.bytes, em: h.em, por: h.por } : { path: n.path, nome: n.anome || 'nd.pdf', bytes: n.abytes, em: n.aem, por: n.apor };
    if (!a.path) throw new Error('Esta ND não tem PDF anexado.'); return { n, ...a, vigente: !h }
  },
  /* ================================================== IMPORTAÇÃO DA PLANILHA-MESTRE ==================================================
     Duas abas — "NDs" e "Pagamentos" (a de pagamentos é opcional) — com a COMPETÊNCIA e a DATA DO PAGAMENTO em colunas separadas. Nada é apagado: ND que existe (Consorciada + número) é atualizada
     no que mudou, ND nova é criada; pagamento (ND + data + valor) que já existe não duplica. Antes de gravar, mostra o que vai acontecer; uma linha com erro barra a importação inteira (o banco também confere). */
  MODELO: {
    nds: ['Consorciada', 'Nº da ND', 'Data de emissão', 'Competência', 'Natureza', 'Descrição', 'Valor (R$)', 'Data prevista de pagamento'],
    pags: ['Consorciada', 'Nº da ND', 'Data do pagamento', 'Valor pago (R$)', 'Observação']
  },
  _cab(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '') },
  ALIAS: {
    cons: ['consorciada', 'empresa', 'consorciadaempresa'], num: ['ndand', 'nnd', 'nd', 'numero', 'numerodand', 'numerodanota', 'numnd', 'nodand', 'nandand'],
    emi: ['datadeemissao', 'dataemissao', 'emissao'], comp: ['competencia', 'mescompetencia', 'competenciamesano', 'mesdecompetencia'], nat: ['natureza', 'naturezadadespesa'], desc: ['descricao', 'descricaodand', 'historico'],
    v: ['valorr', 'valorrs', 'valor', 'valordand', 'valordandr', 'valordandrs'], prev: ['dataprevistadepagamento', 'dataprevista', 'previsaodepagamento', 'previsao', 'vencimento'],
    dpag: ['datadopagamento', 'datapagamento', 'datadepagamento', 'pagamento'], vpag: ['valorpagor', 'valorpagors', 'valorpago', 'pago', 'valorr', 'valorrs', 'valor'], obs: ['observacao', 'observacoes', 'obs']
  },
  /* número de série do Excel (ou Date) → AAAA-MM-DD */
  serialIso(n) { return new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 864e5).toISOString().slice(0, 10) },
  MESES: { jan: 1, janeiro: 1, fev: 2, fevereiro: 2, mar: 3, marco: 3, abr: 4, abril: 4, mai: 5, maio: 5, jun: 6, junho: 6, jul: 7, julho: 7, ago: 8, agosto: 8, set: 9, setembro: 9, out: 10, outubro: 10, nov: 11, novembro: 11, dez: 12, dezembro: 12 },
  /* data da planilha: número de série, Date, "dd/mm/aaaa", "dd/mm/aa" ou "aaaa-mm-dd" → AAAA-MM-DD ('' se não for uma data válida) */
  lerData(v) {
    if (v == null || v === '') return '';
    if (v instanceof Date) return isNaN(v) ? '' : new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate())).toISOString().slice(0, 10);
    if (typeof v == 'number') return v > 20000 && v < 80000 ? this.serialIso(v) : '';
    const t = String(v).trim(); let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t); if (m) return this.dataOk(m[0]) ? m[0] : '';
    m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/.exec(t); if (m) { const y = m[3].length == 2 ? '20' + m[3] : m[3], s = y + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); return this.dataOk(s) ? s : '' }
    return ''
  },
  /* competência da planilha: data (qualquer dia do mês), "mm/aaaa", "aaaa-mm", "set/2026", "setembro de 2026" → AAAA-MM-01 */
  lerComp(v) {
    const d = this.lerData(v); if (d) return d.slice(0, 7) + '-01';
    if (v == null) return ''; const t = String(v).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); let m = /^(\d{1,2})[\/.-](\d{4})$/.exec(t);
    if (m && +m[1] >= 1 && +m[1] <= 12) return m[2] + '-' + m[1].padStart(2, '0') + '-01';
    m = /^(\d{4})[\/.-](\d{1,2})$/.exec(t); if (m && +m[2] >= 1 && +m[2] <= 12) return m[1] + '-' + m[2].padStart(2, '0') + '-01';
    m = /^([a-z]+)\s*(?:\/|-|de)?\s*(\d{2}|\d{4})$/.exec(t); if (m && this.MESES[m[1]]) { const y = m[2].length == 2 ? '20' + m[2] : m[2]; return y + '-' + String(this.MESES[m[1]]).padStart(2, '0') + '-01' }
    return ''
  },
  lerNat(v) {
    const k = this._cab(v); if (!k) return '';
    const mp = { pessoal: 'Pessoal', pessoa: 'Pessoal', material: 'Material', materiais: 'Material', equipamento: 'Equipamento/Locação', equipamentos: 'Equipamento/Locação', locacao: 'Equipamento/Locação', equipamentolocacao: 'Equipamento/Locação', equipamentoslocacao: 'Equipamento/Locação', administrativa: 'Administrativa', administrativo: 'Administrativa', outras: 'Outras', outros: 'Outras', outra: 'Outras' };
    return mp[k] || ''
  },
  /* localiza a linha de cabeçalho (nas 15 primeiras linhas) e devolve { linhas:[{n (nº da linha no Excel), v:{campo:valor}}], falta:[campos obrigatórios sem coluna] } */
  lerAba(aoa, campos, obrig, rotulos) {
    let h = -1, col = {}; const al = this.ALIAS;
    for (let i = 0; i < Math.min(aoa.length, 15) && h < 0; i++) {
      const c = {}; (aoa[i] || []).forEach((x, j) => { const k = this._cab(x); if (!k) return; for (const f of campos) if (c[f] == null && al[f].includes(k)) { c[f] = j; break } });
      if (obrig.every(f => c[f] != null)) { h = i; col = c }
    }
    if (h < 0) { const c0 = {}; (aoa[0] || []).forEach((x, j) => { const k = this._cab(x); for (const f of campos) if (c0[f] == null && al[f].includes(k)) { c0[f] = j; break } }); return { linhas: [], falta: obrig.filter(f => c0[f] == null).map(f => rotulos[f]) } }
    const linhas = []; for (let i = h + 1; i < aoa.length; i++) { const r = aoa[i] || [], v = {}; let tem = false; campos.forEach(f => { const x = col[f] == null ? '' : r[col[f]]; v[f] = x == null ? '' : x; if (String(v[f]).trim() !== '') tem = true }); if (tem) linhas.push({ n: i + 1, v }) }
    return { linhas, falta: [] }
  },
  /* lê a planilha (ArrayBuffer) e confere TUDO antes de gravar → { erros:[texto], notas:[...], pagamentos:[...], resumo:{...} }. Sem erros, notas/pagamentos vão como estão para nd_importar */
  async ler(buf) {
    if (typeof XLSX == 'undefined') throw new Error('Leitor de planilhas (SheetJS) não carregado.');
    let wb; try { wb = XLSX.read(buf, { type: 'array' }) } catch (e) { throw new Error('Não consegui abrir o arquivo. Use uma planilha .xlsx.') }
    const aoa = nome => { const ws = wb.Sheets[nome]; return ws ? XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false }) : null };
    const achar = ks => wb.SheetNames.find(n => ks.includes(this._cab(n)));
    const sN = achar(['nds', 'nd', 'notas', 'notasdedebito', 'notadedebito']), sP = achar(['pagamentos', 'pagamento', 'pagos']);
    const erros = [], R = { notas: [], pagamentos: [], erros, resumo: null };
    if (!sN) { erros.push('Não encontrei a aba "NDs" na planilha. Use o modelo (botão “Baixar modelo”).'); return R }
    const rotN = { cons: 'Consorciada', num: 'Nº da ND', emi: 'Data de emissão', comp: 'Competência', nat: 'Natureza', v: 'Valor (R$)' }, rotP = { cons: 'Consorciada', num: 'Nº da ND', dpag: 'Data do pagamento', vpag: 'Valor pago (R$)' };
    const an = this.lerAba(aoa(sN), ['cons', 'num', 'emi', 'comp', 'nat', 'desc', 'v', 'prev'], ['cons', 'num', 'emi', 'comp', 'nat', 'v'], rotN);
    if (an.falta.length) { erros.push('Aba NDs: não encontrei a(s) coluna(s) ' + an.falta.map(x => '“' + x + '”').join(', ') + '. Use o modelo.'); return R }
    const aP = sP ? aoa(sP) : null, ap = aP && aP.some(r => (r || []).some(x => String(x == null ? '' : x).trim() !== '')) ? this.lerAba(aP, ['cons', 'num', 'dpag', 'vpag', 'obs'], ['cons', 'num', 'dpag', 'vpag'], rotP) : { linhas: [], falta: [] };   /* aba Pagamentos ausente ou totalmente vazia = sem pagamentos */
    if (ap.falta.length) { erros.push('Aba Pagamentos: não encontrei a(s) coluna(s) ' + ap.falta.map(x => '“' + x + '”').join(', ') + '. Use o modelo.'); return R }
    const E = (aba, n, t) => erros.push('Aba ' + aba + ', linha ' + n + ': ' + t), hoje = this.hoje(), vistas = new Map(), nds = new Map(), falhas = new Set();   /* nds: cid|número → { v (centavos), linha } da planilha · falhas: NDs cuja linha já deu erro (os pagamentos delas não repetem o erro) */
    this.NOTAS.forEach(n => nds.set(n.cid + '|' + this.chave(n.num), { id: n.id, v: n.v, existente: n }));
    let novas = 0, alteradas = 0, iguais = 0;
    an.linhas.forEach(({ n, v }) => {
      const c = this.consPor(v.cons), num = String(v.num).trim(), emi = this.lerData(v.emi), comp = this.lerComp(v.comp), nat = this.lerNat(v.nat), val = this.num(v.v), prev = v.prev === '' ? '' : this.lerData(v.prev), desc = String(v.desc == null ? '' : v.desc).trim(),
        K = c && num ? c.id + '|' + this.chave(num) : '', bad = t => { E('NDs', n, t); if (K) falhas.add(K) };
      if (!c) return bad('a Consorciada "' + String(v.cons).trim() + '" não está cadastrada em Parâmetros.');
      if (!num) return bad('informe o número da ND.'); if (num.length > 40) return bad('o número da ND passa de 40 caracteres.');
      if (!emi) return bad('data de emissão inválida (use dd/mm/aaaa).'); if (!comp) return bad('competência inválida (use mm/aaaa, por exemplo 09/2026).');
      if (!nat) return bad('natureza "' + String(v.nat).trim() + '" inválida (use Pessoal, Material, Equipamento/Locação, Administrativa ou Outras).');
      if (!(val > 0)) return bad('valor inválido (precisa ser maior que zero).'); if (v.prev !== '' && !prev) return bad('data prevista de pagamento inválida (use dd/mm/aaaa).');
      if (desc.length > 300) return bad('a descrição passa de 300 caracteres.');
      const k = K; if (vistas.has(k)) return bad('a ND ' + num + ' de ' + c.cod + ' está repetida na planilha (também na linha ' + vistas.get(k) + ').'); vistas.set(k, n);
      const ex = this.NOTAS.find(x => x.cid == c.id && this.chave(x.num) == this.chave(num)), cv = this.c(val);
      if (!ex) novas++; else if (ex.emi == emi && ex.comp == comp && ex.nat == nat && ex.desc == desc && ex.v == cv && (ex.prev || '') == (prev || '')) iguais++;
      else { alteradas++; const baixado = this.baixado(ex.id); if (cv < baixado) return bad('o valor da ND ' + num + ' (' + this.brl(cv) + ') não pode ficar abaixo do que já foi pago e compensado (' + this.brl(baixado) + ').') }
      nds.set(k, { v: cv, linha: n, existente: ex || null, baixado: ex ? this.baixado(ex.id) : 0 });
      R.notas.push({ linha: n, consorciada: c.cod, numero: num, data_emissao: emi, competencia: comp, natureza: nat, descricao: desc, valor: val, data_prevista: prev || null })
    });
    let pnovos = 0, pexist = 0; const usados = new Map(), somaNova = new Map();
    ap.linhas.forEach(({ n, v }) => {
      const c = this.consPor(v.cons), num = String(v.num).trim(), dp = this.lerData(v.dpag), val = this.num(v.vpag), obs = String(v.obs == null ? '' : v.obs).trim();
      if (!c) return E('Pagamentos', n, 'a Consorciada "' + String(v.cons).trim() + '" não está cadastrada em Parâmetros.');
      const k = c.id + '|' + this.chave(num), nd = nds.get(k); if (!nd && falhas.has(k)) return; if (!nd) return E('Pagamentos', n, 'a ND "' + num + '" da Consorciada "' + c.cod + '" não foi encontrada (ela precisa estar na aba NDs ou já lançada).');
      if (!dp) return E('Pagamentos', n, 'data do pagamento inválida (use dd/mm/aaaa).'); if (dp > hoje) return E('Pagamentos', n, 'a data do pagamento não pode ser futura (é o dia em que o dinheiro saiu do caixa).');
      if (!(val > 0)) return E('Pagamentos', n, 'valor pago inválido (precisa ser maior que zero).'); if (obs.length > 300) return E('Pagamentos', n, 'a observação passa de 300 caracteres.');
      const cv = this.c(val), idND = nd.existente ? nd.existente.id : '', chv = k + '|' + dp + '|' + cv, ja = idND ? this.PAGS.filter(p => p.nd == idND && p.data == dp && p.v == cv).length : 0, vistoAntes = usados.get(chv) || 0; usados.set(chv, vistoAntes + 1);
      if (vistoAntes < ja) { pexist++; R.pagamentos.push({ linha: n, consorciada: c.cod, numero: num, data_pagamento: dp, valor: val, obs }); return }   /* já existe: o banco também não duplica */
      pnovos++; const s = (somaNova.get(k) || 0) + cv; somaNova.set(k, s);
      const livre = nd.v - (nd.existente ? this.baixado(nd.existente.id) : 0); if (s > livre) return E('Pagamentos', n, 'o valor pago (' + this.brl(cv) + ') passa do saldo da ND ' + num + ' (' + this.brl(Math.max(livre - (s - cv), 0)) + ').');
      R.pagamentos.push({ linha: n, consorciada: c.cod, numero: num, data_pagamento: dp, valor: val, obs })
    });
    R.resumo = { nds: an.linhas.length, novas, alteradas, iguais, pagamentos: ap.linhas.length, pnovos, pexist }; return R
  },
  async importar(R) {
    if (R.erros && R.erros.length) throw new Error('Corrija os erros da planilha antes de importar.');
    const r = await this.cli().rpc('nd_importar', { p_empresa: this.emp, p_notas: R.notas, p_pagamentos: R.pagamentos }); if (r.error) throw new Error(this.msg(r.error));
    await this.carregar(); return r.data
  },
  /* planilha-modelo (Excel) com 2 linhas de exemplo FICTÍCIAS e as instruções */
  modelo() {
    if (typeof XLSX == 'undefined') throw new Error('Leitor de planilhas (SheetJS) não carregado.');
    const cs = this.CONS.filter(c => c.ativa).map(c => c.cod), a = cs[0] || 'Consorciada A', b = cs[1] || a, wb = XLSX.utils.book_new();
    const n = XLSX.utils.aoa_to_sheet([this.MODELO.nds, [a, 'EXEMPLO-001', '10/09/2026', '09/2026', 'Pessoal', 'Exemplo (apague esta linha)', 1000.5, '10/10/2026'], [b, 'EXEMPLO-002', '12/09/2026', '09/2026', 'Material', 'Exemplo (apague esta linha)', 250, '']]),
      p = XLSX.utils.aoa_to_sheet([this.MODELO.pags, [a, 'EXEMPLO-001', '01/12/2026', 1000.5, 'Exemplo — pago em dezembro, ND de competência setembro']]),
      i = XLSX.utils.aoa_to_sheet([['Como preencher'], ['• Aba NDs: uma linha por Nota de Débito. COMPETÊNCIA = mês da despesa (mm/aaaa). A data do pagamento NÃO vai aqui: vai na aba Pagamentos.'], ['• Aba Pagamentos: uma linha por pagamento (a ND precisa estar na aba NDs ou já lançada). DATA DO PAGAMENTO = o dia em que o dinheiro saiu do caixa. Um pagamento parcial é outra linha.'],
        ['• Consorciada: o nome curto cadastrado em Parâmetros (' + (cs.join(', ') || 'Belov, CTC, Carioca') + ').'], ['• Natureza: Pessoal, Material, Equipamento/Locação, Administrativa ou Outras.'], ['• Datas em dd/mm/aaaa. Valores em reais (1234,56).'],
        ['• Reimportar a mesma planilha não duplica nada: ND que já existe é atualizada, pagamento que já existe é ignorado. A importação nunca apaga.'], ['• Apague as linhas de exemplo antes de importar.']]);
    n['!cols'] = [14, 16, 16, 14, 20, 40, 14, 24].map(w => ({ wch: w })); p['!cols'] = [14, 16, 18, 16, 50].map(w => ({ wch: w })); i['!cols'] = [{ wch: 140 }];
    XLSX.utils.book_append_sheet(wb, n, 'NDs'); XLSX.utils.book_append_sheet(wb, p, 'Pagamentos'); XLSX.utils.book_append_sheet(wb, i, 'Instruções');
    return XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  }
};
if (typeof module != 'undefined' && module.exports) module.exports = NDD;
