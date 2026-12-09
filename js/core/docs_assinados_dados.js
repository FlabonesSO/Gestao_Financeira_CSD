/* Dados do relatório "Doc Assinados" no Supabase — usado por js/modulos/docs_assinados.js.
   • public.docs_assinados → um registro por arquivo anexado: categoria (REIDI, Fundo de Reserva, Programação Financeira Quadrimestral ou Controle N.D. e Aportes), referência (texto livre, opcional), nome, tipo,
     tamanho, quem anexou e quando (autor e data são carimbados pelo banco; cada anexo e cada exclusão vai para a Auditoria por gatilho).
   • Storage · bucket PRIVADO "docs-assinados" → os arquivos (PDF, PNG, JPG ou WEBP, até 10 MB). O arquivo anexado NUNCA é sobrescrito nem alterado:
     para trocar, exclui-se e anexa-se de novo.
   • Os documentos que já tinham sido anexados pelo botão "Doc. Assinados" do REIDI (RDOC · tabela reidi_docs_assinados) continuam onde estão e entram na lista
     da categoria REIDI (marcados como `legado`; abrir e excluir passam pelo RDOC). Se aquela tabela não existir, a lista segue só com os novos.
   Pedido CL (V71): COMPETÊNCIA (mês/ano) do documento — escolhida ao anexar e filtrada por período (De/Até) na janela "✍️ Doc. Assinados" do Controle N.D. e Aportes (COMP_CATS).
   Coluna public.docs_assinados.competencia (supabase/docs-competencia.sql): sempre o dia 1 do mês; vazia = "sem competência" (os documentos de antes). Só o administrador altera, pela função
   docs_assinados_definir_competencia (não há UPDATE na tabela). Aqui a competência vira 'AAAA-MM' (texto, sem fuso). COMP = a coluna existe no banco; sem o SQL a lista e o anexar seguem como antes.
   Quem pode: SÓ o administrador (regras do banco: RLS na tabela e no armazenamento). Instalação: supabase/doc-assinados.sql.
   Depende de supabase.js (sb_), app.js (saveAs) e reidi_docs_dados.js (RDOC: regras de arquivo, nomes e o acervo antigo do REIDI). */
const DOCA = {
  T: 'docs_assinados', BK: 'docs-assinados', REFMAX: 120,
  /* as quatro categorias, na ordem das abas */
  CATS: [{ id: 'reidi', nome: 'REIDI' }, { id: 'fundo_reserva', nome: 'Fundo de Reserva' }, { id: 'fluxo_caixa', nome: 'Programação Financeira Quadrimestral' }, { id: 'controle_aportes', nome: 'Controle N.D. e Aportes' }],
  rotCat(id) { const c = this.CATS.find(x => x.id == id); return c ? c.nome : '' },
  /* L = todos os documentos (novos + antigos do REIDI), mais recente primeiro · ok = a última leitura deu certo · falta = a tabela nova não existe (SQL não rodado)
     erro = texto do último erro de leitura · avisoLegado = texto quando não deu para ler o acervo antigo do REIDI ('' = tudo certo) */
  L: [], ok: false, falta: false, erro: '', avisoLegado: '',
  /* V71 · competência: COMP_CATS = categorias que usam a competência (hoje só o Controle N.D. e Aportes) · COMP = a coluna existe no banco (docs-competencia.sql rodado) */
  COMP_CATS: ['controle_aportes'], COMP: false,
  usaComp(cat) { return this.COMP_CATS.includes(cat) },
  MES: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
  compOk(ym) { return /^(20\d\d)-(0[1-9]|1[0-2])$/.test(String(ym == null ? '' : ym)) },
  /* 'AAAA-MM' → 'Outubro/2026' (curto: '10/2026') · valor inválido ou vazio → '' */
  fmtComp(ym, curto) { if (!this.compOk(ym)) return ''; const y = ym.slice(0, 4), m = +ym.slice(5, 7); return curto ? ym.slice(5, 7) + '/' + y : this.MES[m - 1][0].toUpperCase() + this.MES[m - 1].slice(1) + '/' + y },
  /* data do banco ('2026-10-01' ou '2026-10-01T…') → 'AAAA-MM' ('' se vazia ou fora do intervalo) */
  deData(v) { const t = String(v == null ? '' : v).slice(0, 7); return this.compOk(t) ? t : '' },
  /* Período de vida da empresa (Consórcio): julho/2026 a agosto/2028. É o ÚNICO lugar a mudar se o contrato for prorrogado. */
  PERIODO: { de: '2026-07', ate: '2028-08' },
  msgPeriodo() { return 'A competência deve ficar entre ' + this.fmtComp(this.PERIODO.de, true) + ' e ' + this.fmtComp(this.PERIODO.ate, true) + ' (período do Consórcio).' },
  noPeriodo(ym) { return this.compOk(ym) && ym >= this.PERIODO.de && ym <= this.PERIODO.ate },
  /* leva um mês qualquer (ou vazio) para dentro do período: antes do início → julho/2026; depois do fim → agosto/2028 */
  noIntervalo(ym) { return !this.compOk(ym) ? this.PERIODO.de : ym < this.PERIODO.de ? this.PERIODO.de : ym > this.PERIODO.ate ? this.PERIODO.ate : ym },
  /* mês de hoje, já dentro do período (sugestão inicial dos campos Competência) */
  hojeComp(hoje) { const h = hoje instanceof Date ? hoje : new Date(); return this.noIntervalo(h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0')) },
  /* meses para ESCOLHER ao anexar/corrigir: só os do período da empresa (07/2026 → 08/2028), do mais antigo ao mais recente — nenhuma data fora dele */
  mesesOpcoes() {
    const r = [], [y1, m1] = this.PERIODO.de.split('-').map(Number), [y2, m2] = this.PERIODO.ate.split('-').map(Number);
    for (let i = y1 * 12 + m1 - 1, f = y2 * 12 + m2 - 1; i <= f; i++) r.push(Math.floor(i / 12) + '-' + String(i % 12 + 1).padStart(2, '0'));
    return r
  },
  /* competências que têm documento na categoria (do mais antigo ao mais novo) e quantos em cada uma */
  competencias(L, cat) {
    const n = new Map(); (L || []).filter(d => (!cat || d.cat == cat) && d.comp).forEach(d => n.set(d.comp, (n.get(d.comp) || 0) + 1));
    return [...n.keys()].sort().map(c => ({ comp: c, n: n.get(c) }))
  },
  /* filtro por período de competência: f = { de, ate, sem } ('AAAA-MM' ou '') · sem = só os documentos sem competência
     sem filtro nenhum → tudo (inclusive os sem competência) · com De e/ou Até → só os que têm competência dentro do período (De e Até incluídos; se vierem trocados, o filtro os troca) */
  filtra(L, f) {
    f = f || {}; const lista = L || [];
    if (f.sem) return lista.filter(d => !d.comp);
    let de = this.compOk(f.de) ? f.de : '', ate = this.compOk(f.ate) ? f.ate : '';
    if (de && ate && de > ate) { const t = de; de = ate; ate = t }
    if (!de && !ate) return lista;
    return lista.filter(d => d.comp && (!de || d.comp >= de) && (!ate || d.comp <= ate))
  },
  cli() { return RDOC.cli() },
  /* referência como o banco a guarda: sem quebras de linha/tabulações (viram espaço) e sem espaços nas pontas */
  ref(t) { return String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim() },
  /* mensagens do banco / armazenamento em português */
  msg(e) {
    const tx = v => (typeof v == 'string' ? v : ''),
      m = typeof e == 'string' ? e : (e ? tx(e.message) || tx(e.error_description) || tx(e.error) : '');
    if (RDOC.faltaTabela(e)) return 'O Doc Assinados ainda não foi instalado no banco: execute supabase/doc-assinados.sql no Supabase.';
    if (/bucket not found/i.test(m)) return 'O armazenamento dos documentos assinados ainda não foi criado. Execute supabase/doc-assinados.sql no Supabase.';
    if (/docs_assinados_categoria_check/i.test(m)) return 'Escolha a categoria: REIDI, Fundo de Reserva, Programação Financeira Quadrimestral ou Controle N.D. e Aportes.';
    if (/docs_assinados_referencia_check/i.test(m)) return 'A referência deve ter no máximo ' + this.REFMAX + ' caracteres.';
    if (/docs_assinados_competencia_check/i.test(m) || /entre 01\/2000 e 12\/2099/.test(m)) return 'A competência deve ficar entre 01/2000 e 12/2099.';
    if (/docs_assinados_definir_competencia/i.test(m) && /could not find|does not exist|n[aã]o existe|schema cache/i.test(m)) return 'Para alterar a competência, execute supabase/docs-competencia.sql no Supabase.';
    if (/docs_assinados_nome_check/i.test(m)) return 'O nome do arquivo deve ter de 1 a 200 caracteres.';
    if (/docs_assinados_tipo_check|mime type|not supported|invalid_mime/i.test(m)) return 'Tipo de arquivo não aceito. Envie PDF, PNG, JPG ou WEBP.';
    if (/docs_assinados_bytes_check|maximum allowed size|too large|payload/i.test(m)) return 'O arquivo passa do limite de 10 MB.';
    return RDOC.msg(e)
  },
  /* confere categoria, referência e arquivo ANTES de enviar → texto do problema ou '' */
  validar(file, cat, ref, comp) {
    if (!this.CATS.some(c => c.id == cat)) return 'Escolha a categoria: REIDI, Fundo de Reserva, Programação Financeira Quadrimestral ou Controle N.D. e Aportes.';
    if (this.ref(ref).length > this.REFMAX) return 'A referência deve ter no máximo ' + this.REFMAX + ' caracteres.';
    if (this.COMP && this.usaComp(cat) && comp !== undefined) { if (!this.compOk(comp)) return 'Escolha a competência do documento (mês e ano).'; if (!this.noPeriodo(comp)) return this.msgPeriodo() }   /* comp indefinido = quem chama não conhece o campo: segue sem competência */
    return RDOC.validar(file)
  },
  /* linha do banco → formato usado pela tela (key é única entre as duas tabelas) */
  de(r) { return { key: 'n:' + r.id, id: r.id, cat: r.categoria || '', ref: r.referencia || '', nome: r.nome || 'documento', path: r.path || '', tipo: r.tipo || '', bytes: +r.bytes || 0, por: r.criado_por_nome || '', em: r.criado_em || '', comp: this.deData(r.competencia), legado: false } },
  /* documento do acervo antigo do REIDI (RDOC) → mesmo formato, sempre na categoria REIDI e sem referência */
  deLegado(d) { return { key: 'l:' + d.id, id: d.id, cat: 'reidi', ref: '', nome: d.nome, path: d.path, tipo: d.tipo, bytes: d.bytes, por: d.por, em: d.em, comp: '', legado: true } },
  ordena() { this.L.sort((a, b) => (a.em < b.em ? 1 : a.em > b.em ? -1 : 0) || (a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : 0) || (a.key < b.key ? -1 : 1)) },
  /* lê as duas listas (o RLS só entrega para administrador). A tabela nova é obrigatória; o acervo antigo do REIDI é complemento. */
  async carregar() {
    const c = this.cli(); if (!c) { this.ok = false; this.erro = 'Supabase não configurado'; throw new Error(this.erro) }
    const COLS = 'id,categoria,referencia,nome,path,tipo,bytes,criado_por_nome,criado_em';
    let r = await RDOC.via(() => c.from(this.T).select(COLS + ',competencia').order('criado_em', { ascending: false })), comp = true;
    if (r.error && /competencia/i.test(String(r.error.message || '')) && (r.error.code == '42703' || /does not exist|n[aã]o existe/i.test(String(r.error.message || '')))) {   /* docs-competencia.sql ainda não rodado: lista como antes, sem competência */
      comp = false; r = await RDOC.via(() => c.from(this.T).select(COLS).order('criado_em', { ascending: false }))
    }
    if (r.error) { this.ok = false; this.falta = RDOC.faltaTabela(r.error); this.erro = this.msg(r.error); throw new Error(this.erro) }
    let leg = [], aviso = '';
    try { leg = (await RDOC.carregar()).map(d => this.deLegado(d)) } catch (e) { if (!RDOC.falta) aviso = 'Não consegui ler os documentos do REIDI anexados antes: ' + ((e && e.message) || String(e)) }
    this.COMP = comp; this.L = (r.data || []).map(x => this.de(x)).concat(leg); this.ordena(); this.ok = true; this.falta = false; this.erro = ''; this.avisoLegado = aviso; return this.L
  },
  /* contagem por categoria (a aba "Todos" é o total) */
  conta() { const o = { todos: this.L.length }; this.CATS.forEach(c => { o[c.id] = this.L.filter(d => d.cat == c.id).length }); return o },
  async limpar(path) { if (path) { try { await this.cli().storage.from(this.BK).remove([path]) } catch (e) { } } },
  /* sobe o arquivo e grava o registro; se o registro falhar, desfaz o upload. Devolve o documento (formato da tela). Não relê a lista: quem anexa vários chama carregar() no fim */
  async anexar(file, cat, ref, comp) {
    const er = this.validar(file, cat, ref, comp); if (er) throw new Error(er);
    const c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    const e = RDOC.ext(file.name), path = RDOC.uid() + '.' + e, tipo = RDOC.EXT[e], rf = this.ref(ref);
    const u = await RDOC.via(() => c.storage.from(this.BK).upload(path, file, { contentType: tipo, cacheControl: '3600', upsert: false }));
    if (u.error) throw new Error(this.msg(u.error));
    const reg = { categoria: cat, referencia: rf || null, nome: RDOC.nome(file.name), path, tipo, bytes: file.size };
    if (this.COMP && this.usaComp(cat) && this.compOk(comp)) reg.competencia = comp + '-01';   /* sem o SQL (COMP falso) o registro vai como sempre, sem a coluna */
    const r = await RDOC.via(() => c.from(this.T).insert(reg).select().single());
    if (r.error) { await this.limpar(path); throw new Error(this.msg(r.error)) }
    const d = this.de(r.data); this.L = this.L.filter(x => x.key != d.key).concat(d); this.ordena(); return d
  },
  /* exclui o registro e, depois, o arquivo (este em melhor esforço). O acervo antigo do REIDI é excluído pelo RDOC. */
  async excluir(key) {
    const a = this.L.find(x => x.key == key); if (!a) throw new Error('Documento não encontrado. Atualize a lista.');
    if (a.legado) { await RDOC.excluir(a.id); this.L = this.L.filter(x => x.key != key); return }
    const c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    const r = await RDOC.via(() => c.from(this.T).delete().eq('id', a.id).select());
    if (r.error) throw new Error(this.msg(r.error));
    if (!r.data || !r.data.length) { await this.carregar().catch(() => { }); throw new Error('Não excluí: o documento já tinha sido excluído ou você não tem permissão para excluir.') }
    await this.limpar(a.path);
    this.L = this.L.filter(x => x.key != key)
  },
  /* altera SÓ a competência de um documento já anexado (função do banco, só administrador; o arquivo e o resto do registro não mudam) */
  async definirCompetencia(key, comp) {
    const a = this.L.find(x => x.key == key); if (!a) throw new Error('Documento não encontrado. Atualize a lista.');
    if (a.legado || !this.usaComp(a.cat)) throw new Error('Este documento não usa competência.');
    if (!this.compOk(comp)) throw new Error('Escolha a competência do documento (mês e ano).'); if (!this.noPeriodo(comp)) throw new Error(this.msgPeriodo());
    const c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    const r = await RDOC.via(() => c.rpc('docs_assinados_definir_competencia', { p_id: a.id, p_competencia: comp + '-01' }));
    if (r.error) throw new Error(this.msg(r.error));
    a.comp = comp; return a
  },
  /* ---------- abrir / baixar (só o administrador recebe o arquivo: regra do armazenamento) ---------- */
  async blob(d) {
    if (d.legado) return RDOC.blob(d.path);
    const c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    const r = await RDOC.via(() => c.storage.from(this.BK).download(d.path)); if (r.error) throw new Error(this.msg(r.error)); return r.data
  },
  async baixar(d) { await saveAs(d.nome || 'documento', await this.blob(d)) }
};
