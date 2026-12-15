/* Permissões por usuário — espelho no navegador de supabase/permissoes.sql.
   • Cada usuário tem uma LISTA de permissões (public.perfis.permissoes), marcada pelo administrador em "Usuários". O perfil só define o ponto de partida (PADRAO).
   • ESTE ARQUIVO SÓ MOSTRA/ESCONDE e guia a navegação. Quem BLOQUEIA DE VERDADE é o banco (RLS): sem a permissão, os dados nem chegam ao navegador,
     mesmo que alguém abra o endereço direto ou mexa no console. Por isso as chaves e as dependências abaixo precisam bater com o permissoes.sql.
   • Para criar uma permissão nova: acrescente aqui (GRUPOS) e em supabase/permissoes.sql (permissoes_validas + regras), e use PERM.tem('chave') no módulo
     (ou data-perm="chave" no HTML: o elemento some sozinho para quem não tem a permissão).
   Carregado logo depois de app.js; usado por main.js, usuarios.js e por todos os módulos. */
const PERM = (() => {
  'use strict';
  /* catálogo, na ordem do menu (Dashboard, Realizado x Projetado, Faturas, Contas a Receber, Fundo, Quadrimestral, REIDI, Projeção REIDI, Seguros, Prestação de Contas, Controle N.D. e Aportes, Doc Assinados) · g = relatório/módulo · p[0] é sempre o "ver" do grupo (as demais ações dependem dele)
     Exceção: "dash.fornecedores" NÃO depende do "ver": é uma alternativa MAIS RESTRITA a ele (só a aba Saída · Fornecedores). Quem tem o "ver" já enxerga essa aba (ver SUB abaixo) */
  const GRUPOS = [
    { g: 'dash', t: 'Dashboard Financeiro', s: 'Dashboard', ic: '📈', p: [
      { k: 'dash.ver', t: 'Visualizar o relatório', d: 'Abrir o dashboard (todas as abas) e exportar' },
      { k: 'dash.fornecedores', t: 'Somente a aba Saída · Fornecedores', d: 'Abre o dashboard só com a aba Saída · Fornecedores (sem entradas, saldos e investimentos). É uma alternativa a “Visualizar o relatório”', s: 'Dashboard · Fornec.' },
      { k: 'dash.publicar', t: 'Atualizar a base', d: 'Upload da planilha e publicação para todos' }] },
    /* pedido CN: Realizado x Projetado cruza o Dashboard (realizado) com a Programação Quadrimestral (projetado). Não tem ação própria nem dependência: os números continuam protegidos no banco pelas permissões dos dois relatórios de origem
       (dash.ver e fluxo.ver); sem elas a tela abre, mas avisa que falta acesso aos dados. Não faz parte do padrão de nenhum perfil: o administrador marca em Usuários. */
    { g: 'rxp', t: 'Realizado x Projetado', s: 'Realizado x Proj.', ic: '⚖️', p: [
      { k: 'rxp.ver', t: 'Visualizar o relatório', d: 'Abrir o relatório e exportar (Excel/PDF). Os números vêm do Dashboard Financeiro e da Programação Financeira Quadrimestral: a pessoa também precisa poder visualizar os dois' }] },
    { g: 'fat', t: 'Faturas Emitidas', s: 'Faturas', ic: '🧾', p: [
      { k: 'fat.ver', t: 'Visualizar o relatório', d: 'Ver as NFs, visualizar e baixar os arquivos (inclusive no Fundo de Reserva e no Contas a Receber)' },
      { k: 'fat.anexar', t: 'Anexar e corrigir NF', d: 'Anexar, editar e refaturar (corrigir) NF' },
      { k: 'fat.excluir', t: 'Excluir NF', d: 'Apaga a NF, o histórico e os arquivos' }] },
    { g: 'receber', t: 'Contas a Receber', s: 'Receber', ic: '💵', p: [
      { k: 'receber.ver', t: 'Visualizar o relatório', d: 'Ver o faturado, o recebido e o saldo a receber' },
      { k: 'receber.lancar', t: 'Registrar e editar recebimentos', d: 'Lançar o que o cliente pagou' },
      { k: 'receber.excluir', t: 'Excluir recebimentos', d: 'Apaga um recebimento lançado' }] },
    { g: 'fundo', t: 'Fundo de Reserva', s: 'Fundo', ic: '💰', p: [
      { k: 'fundo.ver', t: 'Visualizar o relatório', d: 'Abrir o relatório e exportar Excel/PDF' },
      { k: 'fundo.publicar', t: 'Atualizar a base', d: 'Fazer o upload da planilha e publicar para todos' }] },
    { g: 'fluxo', t: 'Programação Financeira Quadrimestral', s: 'Fluxo', ic: '📊', p: [
      { k: 'fluxo.ver', t: 'Visualizar o relatório', d: 'Abrir o relatório e exportar' },
      { k: 'fluxo.publicar', t: 'Atualizar a base e os parâmetros', d: 'Upload da planilha, saldos, entradas e aporte' }] },
    { g: 'reidi', t: 'REIDI', s: 'REIDI', ic: '🏗️', p: [
      { k: 'reidi.ver', t: 'Visualizar o relatório', d: 'Abrir o relatório e exportar' },
      { k: 'reidi.parametros', t: 'Alterar os parâmetros', d: 'Documento, data de referência, horizonte, saldo e responsável' }] },
    { g: 'lanc', t: 'Projeção REIDI', s: 'Projeção', ic: '📝', p: [
      { k: 'lanc.lancar', t: 'Acessar e lançar compras', d: 'Inclui compras; vê, edita e exclui só os lançamentos em que é o Responsável' }] },
    { g: 'seg', t: 'Seguros', s: 'Seguros', ic: '🛡️', p: [
      { k: 'seg.ver', t: 'Visualizar o relatório', d: 'Ver as empresas, os tipos de seguro e os pagamentos; visualizar e baixar os comprovantes; exportar Excel' },
      { k: 'seg.lancar', t: 'Cadastrar e registrar', d: 'Cadastrar e editar empresas e tipos de seguro; registrar e editar pagamentos e anexar o comprovante' },
      { k: 'seg.excluir', t: 'Excluir', d: 'Excluir empresas (sem pagamentos) e pagamentos, com os comprovantes, e tipos de seguro da lista' }] },
    /* pedido DB (V87): Prestação de Contas = os PA (adiantamentos) do Dashboard vinculados a comprovantes, devoluções e anexos. Não faz parte do padrão de nenhum perfil: o administrador marca em Usuários.
       Quem só tem prest.ver consulta e exporta; prest.lancar vincula PA e lança comprovantes/devoluções/anexos; prest.excluir exclui (e desvincula PA sem lançamentos). Para VINCULAR um PA a pessoa também precisa de dash.ver (a lista de PA vem do Dashboard) */
    { g: 'prest', t: 'Prestação de Contas', s: 'Prest. Contas', ic: '🧮', p: [
      { k: 'prest.ver', t: 'Visualizar o relatório', d: 'Ver os adiantamentos (PA) vinculados, os comprovantes e as devoluções; visualizar e baixar os anexos; exportar Excel/PDF' },
      { k: 'prest.lancar', t: 'Vincular PA e lançar', d: 'Vincular PA do Dashboard (a pessoa também precisa visualizar o Dashboard Financeiro), lançar e editar comprovantes e devoluções e anexar os arquivos' },
      { k: 'prest.excluir', t: 'Excluir', d: 'Excluir comprovantes e devoluções (com os anexos) e desvincular um PA sem lançamentos' }] },
    { g: 'nd', t: 'Controle N.D. e Aportes', s: 'Aportes', ic: '🤝', p: [
      { k: 'nd.ver', t: 'Visualizar o relatório', d: 'Abrir o Controle N.D. e Aportes e o PDF das NDs; as abas que a pessoa enxerga são as marcadas abaixo. Aportes, Parâmetros, simulador e exportações são só do administrador' },
      { k: 'nd.mes', t: 'Aba Mês', d: 'Ver a aba Mês: pagamentos do mês no caixa, NDs da competência e aportes do mês', s: 'Aportes · Mês' },
      { k: 'nd.acumulado', t: 'Aba Acumulado', d: 'Ver a aba Acumulado: período, posição por Consorciada, evolução mês a mês, NDs em aberto e aportes', s: 'Aportes · Acumulado' },
      { k: 'nd.lancar', t: 'Lançar NDs e pagamentos', d: 'Lançar e editar NDs e pagamentos e anexar o PDF da ND' },
      { k: 'nd.excluir', t: 'Excluir NDs e pagamentos', d: 'Excluir NDs (sem pagamento), pagamentos e PDFs' },
      { k: 'nd.importar', t: 'Importar a planilha-mestre', d: 'Importar NDs e pagamentos da planilha (atualiza o que mudou e nunca apaga)' }] },
    /* pedido CI (V68): quem tem docs.ver abre o relatório Doc Assinados e o botão "✍️ Doc. Assinados" de cada relatório SÓ PARA VER/BAIXAR (todas as 4 categorias). Anexar e excluir continuam só do administrador */
    { g: 'docs', t: 'Doc Assinados', s: 'Doc Assinados', ic: '✍️', p: [
      { k: 'docs.ver', t: 'Visualizar o relatório', d: 'Abrir o Doc Assinados e ver/baixar todos os documentos assinados (REIDI, Fundo de Reserva, Programação Financeira Quadrimestral e Controle N.D. e Aportes), também pelo botão ✍️ Doc. Assinados de cada relatório. Anexar e excluir continuam só com o administrador' }] }
  ];
  const TODAS = GRUPOS.flatMap(g => g.p.map(x => x.k)),
    /* quem recebe uma ação recebe junto o "ver" do mesmo relatório (igual a public.perm_fechamento) */
    DEP = { 'fundo.publicar': 'fundo.ver', 'fat.anexar': 'fat.ver', 'fat.excluir': 'fat.ver', 'receber.lancar': 'receber.ver', 'receber.excluir': 'receber.ver', 'reidi.parametros': 'reidi.ver', 'fluxo.publicar': 'fluxo.ver', 'dash.publicar': 'dash.ver', 'seg.lancar': 'seg.ver', 'seg.excluir': 'seg.ver', 'prest.lancar': 'prest.ver', 'prest.excluir': 'prest.ver', 'nd.mes': 'nd.ver', 'nd.acumulado': 'nd.ver', 'nd.lancar': 'nd.ver', 'nd.excluir': 'nd.ver', 'nd.importar': 'nd.ver' },
    /* pedido CF: o "ver" do Controle N.D. e Aportes tem as ABAS que o administrador marca para cada usuário (Mês e/ou Acumulado). Ter o "ver" exige ao menos UMA aba: na tela de Usuários, marcar o "ver" marca as duas e desmarcar a última aba desmarca o "ver".
       Registro antigo, só com o "ver" (o relatório sempre mostrou as duas abas), vale como as DUAS abas — igual ao supabase/nd-abas.sql, que grava isso no banco; assim ninguém perde acesso entre subir o site e rodar o SQL */
    FILHAS = { 'nd.ver': ['nd.mes', 'nd.acumulado'] },
    /* permissões iniciais de cada perfil = o acesso que cada perfil sempre teve (igual a public.perm_padrao) */
    /* alternativa restrita → o "ver" que a substitui (igual a public.perm_fechamento): quem tem o "ver" (ou uma ação que o exige) não guarda a restrita */
    SUB = { 'dash.fornecedores': 'dash.ver' },
    /* o que se exclui na tela de Usuários (marcar um desmarca o outro): a restrita × o "ver" e as ações que dependem dele */
    EXC = (() => { const e = {}; Object.entries(SUB).forEach(([a, b]) => { const grupo = [b, ...Object.keys(DEP).filter(k => DEP[k] == b)]; e[a] = grupo.slice(); grupo.forEach(k => { (e[k] = e[k] || []).push(a) }) }); return e })(),
    MARCAR_TUDO = TODAS.filter(k => !SUB[k]),   /* "Marcar tudo" = acesso completo (sem a alternativa restrita) */
    PADRAO = {
      admin: TODAS,
      viewer: ['dash.ver', 'fat.ver', 'fluxo.ver', 'fundo.ver', 'reidi.ver', 'docs.ver'],   /* docs.ver: o perfil Visualização vê as assinaturas de aprovação (pedido CI) */
      lancador: ['lanc.lancar', 'reidi.ver'],
      faturamento: ['fat.anexar', 'fat.ver']
    },
    ROT = {}; GRUPOS.forEach(g => g.p.forEach(x => { ROT[x.k] = { t: x.t, g: g.t, ic: g.ic } }));
  let SET = new Set(), LEG = true, ADM = false;

  const conhecidas = l => (Array.isArray(l) ? l : []).filter(k => TODAS.includes(k)),
    ordem = s => TODAS.filter(k => s.has(k)),
    comAbas = s => { Object.keys(FILHAS).forEach(v => { if (s.has(v) && !FILHAS[v].some(k => s.has(k))) FILHAS[v].forEach(k => s.add(k)) }); return s },
    semSub = s => { Object.keys(SUB).forEach(a => { if (s.has(SUB[a])) s.delete(a) }); return s },   /* quem tem o "ver" não precisa da alternativa restrita (registro gravado fora do site) */
    /* acrescenta o "ver" de cada ação marcada; remove repetidas e fora do catálogo; devolve na ordem do catálogo */
    fecha = l => { const s = new Set(conhecidas(l)); s.forEach(k => { if (DEP[k]) s.add(DEP[k]) }); return ordem(comAbas(semSub(s))) },
    padrao = papel => (PADRAO[papel] || []).slice(),
    /* o que a linha de public.perfis dá a esse usuário. Igual ao banco: administrador tem tudo; lista nula (usuário anterior ao permissoes.sql) = padrão do perfil */
    efetivas = u => !u ? [] : u.papel == 'admin' ? TODAS.slice() : Array.isArray(u.permissoes) ? ordem(comAbas(semSub(new Set(conhecidas(u.permissoes))))) : padrao(u.papel),
    igual = (a, b) => { const x = ordem(new Set(conhecidas(a))), y = ordem(new Set(conhecidas(b))); return x.length == y.length && x.every((k, i) => k == y[i]) };

  /* carrega as permissões do usuário que acabou de entrar (linha de public.perfis). legado = o banco ainda não tem a coluna (permissoes.sql não rodou) */
  function carregar(perfil) {
    ADM = !!perfil && perfil.papel == 'admin'; LEG = !perfil || perfil.permissoes === undefined; SET = new Set(efetivas(perfil)); aplicar()
  }
  /* some com tudo que tem data-perm="chave" para quem não tem a chave (vale para o HTML fixo e para o gerado depois) */
  function aplicar() {
    let st = document.getElementById('perm-css');
    if (!st) { st = document.createElement('style'); st.id = 'perm-css'; document.head.appendChild(st) }
    st.textContent = TODAS.filter(k => !tem(k)).map(k => `[data-perm="${k}"]{display:none!important}`).join('')
  }
  const tem = k => ADM || SET.has(k),
    algum = (...ks) => ks.some(tem);
  /* grupos que a lista libera (tabela de Usuários): conta o grupo que tem o "ver" ou a alternativa restrita dele; s = rótulo curto (o da restrita quando é o único acesso do grupo) */
  const chips = e => GRUPOS.map(g => { const k0 = g.p[0].k; if (e.includes(k0)) { const fs = (FILHAS[k0] || []).filter(k => e.includes(k)); if (fs.length && fs.length < FILHAS[k0].length) { const ps = g.p.filter(x => fs.includes(x.k)); return { s: ps.map(x => x.s || x.t).join(' + '), t: g.t + ' · ' + ps.map(x => x.t).join(' + ') } } return { s: g.s, t: g.t } } /* só algumas abas (ex.: só o Mês): o rótulo diz qual */ const alt = g.p.find(x => SUB[x.k] == k0 && e.includes(x.k)); return alt ? { s: alt.s || g.s, t: g.t + ' · ' + alt.t } : null }).filter(Boolean);
  /* erros de permissão do banco / da Edge Function em português */
  function erro(e) {
    const m = String((e && (e.message || e.error_description || e.error)) || e || ''), c = String((e && (e.code || e.status)) || '');
    if (/PGRST202|42883|could not find the function/i.test(m + ' ' + c)) return 'As permissões individuais ainda não foram ativadas no banco: execute supabase/permissoes.sql no Supabase (veja o COMO_ATUALIZAR.txt).';
    if (/row-level security|permission denied|not authorized|unauthorized/i.test(m)) return 'Você não tem permissão para esta ação. Se o administrador acabou de liberar o acesso, saia e entre de novo.';
    if (/Permiss[aã]o desconhecida/i.test(m) && /dash\.fornecedores/.test(m)) return 'O banco ainda não conhece a permissão “Somente a aba Saída · Fornecedores”: execute supabase/dashboard-fornecedores.sql no Supabase (veja o COMO_ATUALIZAR.txt).';
    if (/Permiss[aã]o desconhecida/i.test(m) && /seg\./.test(m)) return 'O banco ainda não conhece as permissões de Seguros: execute supabase/seguros.sql no Supabase (veja o COMO_ATUALIZAR.txt).';
    if (/Permiss[aã]o desconhecida/i.test(m) && /prest\./.test(m)) return 'O banco ainda não conhece as permissões da Prestação de Contas: execute supabase/prestacao-contas.sql no Supabase (veja o COMO_ATUALIZAR.txt).';
    if (/Permiss[aã]o desconhecida/i.test(m) && /rxp\./.test(m)) return 'O banco ainda não conhece a permissão do Realizado x Projetado: execute supabase/rxp-permissao.sql no Supabase (veja o COMO_ATUALIZAR.txt).';
    if (/Permiss[aã]o desconhecida/i.test(m) && /docs\./.test(m)) return 'O banco ainda não conhece a permissão do Doc Assinados: execute supabase/docs-permissao.sql no Supabase (veja o COMO_ATUALIZAR.txt).';
    if (/Permiss[aã]o desconhecida/i.test(m) && /nd\.(mes|acumulado)/.test(m)) return 'O banco ainda não conhece as abas Mês e Acumulado do Controle N.D. e Aportes: execute supabase/nd-abas.sql no Supabase (veja o COMO_ATUALIZAR.txt).';
    if (/Permiss[aã]o desconhecida/i.test(m) && /nd\./.test(m)) return 'O banco ainda não conhece as permissões do Controle N.D. e Aportes: execute supabase/nd-aportes.sql no Supabase (veja o COMO_ATUALIZAR.txt).';
    if (c == '42501' || /Sem permiss/i.test(m)) return m || 'Sem permissão.'; /* mensagens da função definir_permissoes já vêm em português */
    return m || 'Falha inesperada.'
  }
  return {
    GRUPOS, TODAS, DEP, FILHAS, SUB, EXC, MARCAR_TUDO, PADRAO, ROT, chips,
    tem, algum, carregar, aplicar, fecha, padrao, efetivas, igual, erro, rotulo: k => (ROT[k] || {}).t || k,
    get legado() { return LEG }, get admin() { return ADM }, get lista() { return ordem(SET) }
  }
})();
