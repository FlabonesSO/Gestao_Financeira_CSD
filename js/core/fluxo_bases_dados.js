/* Dados das "Bases em Excel anexadas" da Programação Financeira Quadrimestral no Supabase — usado pelo botão "📎 Bases anexadas" (js/modulos/fluxo_caixa.js).
   • public.fluxo_bases_anexadas → um registro por planilha anexada: nome, tipo, tamanho, quem anexou e quando (autor e data são carimbados pelo banco;
     cada anexo e cada exclusão vai para a Auditoria por gatilho).
   • Storage · bucket PRIVADO "fluxo-bases" → os arquivos (.xlsx, .xlsm ou .xls, até 50 MB). O arquivo anexado NUNCA é sobrescrito nem alterado:
     para trocar, exclui-se e anexa-se de novo.
   • A lista vem sempre da MAIS RECENTE para a mais antiga (data do anexo; empate: nome e id, para a ordem não variar).
   Quem pode (regras do banco: RLS na tabela e no armazenamento): ver e baixar = fluxo.ver · anexar e excluir = fluxo.publicar. Instalação: supabase/fluxo-bases-anexadas.sql.
   Depende de supabase.js (sb_), app.js (saveAs) e de reidi_docs_dados.js (RDOC: cliente, extensão, nome, tamanho, id do arquivo, erros de rede e de permissão). */
const FBA = {
  T: 'fluxo_bases_anexadas', BK: 'fluxo-bases', MAXB: 50 * 1024 * 1024,
  EXT: { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xlsm: 'application/vnd.ms-excel.sheet.macroEnabled.12', xls: 'application/vnd.ms-excel' },
  /* L = a lista lida do banco (mais recente primeiro) · ok = a última leitura deu certo · falta = a tabela não existe (SQL não rodado) · erro = texto do último erro de leitura */
  L: [], ok: false, falta: false, erro: '',
  cli() { return RDOC.cli() },
  /* mensagens do banco / armazenamento em português */
  msg(e) {
    const tx = v => (typeof v == 'string' ? v : ''),
      m = typeof e == 'string' ? e : (e ? tx(e.message) || tx(e.error_description) || tx(e.error) : '');
    if (RDOC.faltaTabela(e)) return 'As bases anexadas ainda não foram instaladas no banco: execute supabase/fluxo-bases-anexadas.sql no Supabase.';
    if (/bucket not found/i.test(m)) return 'O armazenamento das bases ainda não foi criado. Execute supabase/fluxo-bases-anexadas.sql no Supabase.';
    if (/fluxo_bases_anexadas_nome_check/i.test(m)) return 'O nome do arquivo deve ter de 1 a 200 caracteres.';
    if (/fluxo_bases_anexadas_(tipo|path)_check|mime type|not supported|invalid_mime/i.test(m)) return 'Tipo de arquivo não aceito. Envie uma planilha do Excel (.xlsx, .xlsm ou .xls).';
    if (/fluxo_bases_anexadas_bytes_check|maximum allowed size|too large|payload/i.test(m)) return 'O arquivo passa do limite de 50 MB.';
    return RDOC.msg(e)
  },
  /* confere o arquivo escolhido ANTES de enviar → texto do problema ou '' */
  validar(file) {
    if (!file) return 'Selecione o arquivo.';
    if (!this.EXT[RDOC.ext(file.name)]) return 'Tipo de arquivo não aceito. Envie uma planilha do Excel (.xlsx, .xlsm ou .xls).';
    if (!file.size) return 'O arquivo está vazio.';
    if (file.size > this.MAXB) return 'O arquivo tem ' + RDOC.tam(file.size) + ' e passa do limite de 50 MB.';
    return ''
  },
  /* linha do banco → formato usado pela tela */
  de(r) { return { id: r.id, nome: r.nome || 'base', path: r.path || '', tipo: r.tipo || '', bytes: +r.bytes || 0, por: r.criado_por_nome || '', em: r.criado_em || '' } },
  ordena() { this.L.sort((a, b) => (a.em < b.em ? 1 : a.em > b.em ? -1 : 0) || (a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : 0) || (a.id < b.id ? -1 : 1)) },
  /* lê a lista do banco (o RLS só entrega a quem tem fluxo.ver) */
  async carregar() {
    const c = this.cli(); if (!c) { this.ok = false; this.erro = 'Supabase não configurado'; throw new Error(this.erro) }
    const r = await RDOC.via(() => c.from(this.T).select('id,nome,path,tipo,bytes,criado_por_nome,criado_em').order('criado_em', { ascending: false }));
    if (r.error) { this.ok = false; this.falta = RDOC.faltaTabela(r.error); this.erro = this.msg(r.error); throw new Error(this.erro) }
    this.L = (r.data || []).map(x => this.de(x)); this.ordena(); this.ok = true; this.falta = false; this.erro = ''; return this.L
  },
  async limpar(path) { if (path) { try { await this.cli().storage.from(this.BK).remove([path]) } catch (e) { } } },
  /* sobe o arquivo e grava o registro; se o registro falhar, desfaz o upload. Devolve a base anexada (formato da tela) já no topo da lista */
  async anexar(file) {
    const er = this.validar(file); if (er) throw new Error(er);
    const c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    const e = RDOC.ext(file.name), path = RDOC.uid() + '.' + e, tipo = this.EXT[e];
    const u = await RDOC.via(() => c.storage.from(this.BK).upload(path, file, { contentType: tipo, cacheControl: '3600', upsert: false }));
    if (u.error) throw new Error(this.msg(u.error));
    const r = await RDOC.via(() => c.from(this.T).insert({ nome: RDOC.nome(file.name), path, tipo, bytes: file.size }).select().single());
    if (r.error) { await this.limpar(path); throw new Error(this.msg(r.error)) }
    const d = this.de(r.data); this.L = this.L.filter(x => x.id != d.id).concat(d); this.ordena(); return d
  },
  /* exclui o registro e, depois, o arquivo (este em melhor esforço) */
  async excluir(id) {
    const a = this.L.find(x => x.id == id), c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    const r = await RDOC.via(() => c.from(this.T).delete().eq('id', id).select());
    if (r.error) throw new Error(this.msg(r.error));
    if (!r.data || !r.data.length) { await this.carregar().catch(() => { }); throw new Error('A base já tinha sido excluída ou você não tem permissão para excluir.') }
    await this.limpar(a ? a.path : (r.data[0] && r.data[0].path));
    this.L = this.L.filter(x => x.id != id)
  },
  /* ---------- baixar (quem tem fluxo.ver recebe o arquivo: regra do armazenamento) ---------- */
  async blob(path) {
    const c = this.cli(); if (!c) throw new Error('Supabase não configurado');
    const r = await RDOC.via(() => c.storage.from(this.BK).download(path)); if (r.error) throw new Error(this.msg(r.error)); return r.data
  },
  async baixar(d) { await saveAs(d.nome || 'base.xlsx', await this.blob(d.path)) }
};
