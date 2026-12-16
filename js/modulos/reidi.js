/* V5: período opcional e inclusivo; sem filtro mostra toda a projeção.
   Janela de quinzena lista somente compras com saldo positivo; dados e pagamentos permanecem intactos.
   Pedido AH: a aba Projeção de Compras (tela e Excel) também só traz compras com saldo a pagar > 0 (comSaldo, em linhas()).
   Pedido AN: na tela da aba Projeção de Compras a coluna SALDO A PAGAR (título, valores e total) ganhou o âmbar leve que a Projeção REIDI já usa (CSA). */
/* Módulo REIDI · Projeção Mensal de Compras com impacto REIDI.
   Fonte: as compras LANÇADAS no módulo "Projeção REIDI" (tabela public.reidi_compras) + os parâmetros do relatório (bases · reidi_config),
   lidos por js/core/reidi_dados.js (RDB). Não há mais upload de planilha: quem lança, vale para todos, e a tela se atualiza sozinha.
   Telas: Resumo Executivo (indicadores, gráfico por quinzena, transferência, alertas), Análise Financeira (ganho com o REIDI), Projeção de Compras (tabela filtrável).
   Cartões do Resumo Executivo (pedido O): "Valor Original" (antes "Sem REIDI"), "Valor Após Negociação REIDI" (antes "Valor a pagar · N dias"), Economia REIDI real, Economia REIDI teórica e Compras a pagar — os 5 SEM legenda (kp(t, v, c, '')). A Análise Financeira ("Sem REIDI" / "Com REIDI" / "Ganho com o REIDI") não mudou.
   Resumo Executivo = SÓ O QUE FALTA PAGAR: o valor negociado de cada compra MENOS os pagamentos lançados em "Projeção REIDI" (os mesmos que aparecem em "REIDI Realizado"). Cartões, gráfico por quinzena, quadro por fornecedor
   e valor a transferir usam esse saldo (calc().R e calc().G[].r, em centavos); o valor sem REIDI e as economias ficam proporcionais à parte ainda não paga (RDB.restante) e, somados ao que o REIDI Realizado
   mostra como pago, fecham a compra inteira ao centavo. Sem nenhum pagamento a tela é a mesma de antes. Excel (modelo, que também sai só com o saldo a pagar), alertas e "Publicar período" seguem a projeção COMPLETA
   (calc().tot, .T, .liq, .G[].tf — valor negociado inteiro, sem descontar pagamentos). O TERMO PARA ASSINATURA (PDF) sai, desde a V64, SÓ COM O QUE FALTA PAGAR — os mesmos números do Resumo Executivo (calc().R, .G[].r, x.rs): o que já foi pago não entra.
   A "⬇ Planilha (modelo)" (só administrador; pedido BV) PERGUNTA o documento e a data prevista (De/Até) e sai SÓ com as compras desse período (RDB.exportar com periodo: data de pagamento prevista de De até Até, as duas inclusive) e com o
   SALDO A PAGAR de cada compra (com apagar: RDB.saldoLista/RDB.restante, a mesma conta do Resumo), no arquivo "<documento>_Proj. REIDI_<dd-mm-aa> a <dd-mm-aa>.xlsx" (RDB.nomeExport); a Projeção REIDI usa a mesma janela (pedido BW).
   Gráficos interativos: clicar numa coluna de "A pagar por quinzena" (Resumo Executivo) ou de "Sem REIDI × Com REIDI" (Análise Financeira) abre a janela "A pagar aos fornecedores" daquela quinzena
   (por fornecedor: valor negociado, já pago e saldo = negociado − pagamentos registrados em Projeção REIDI, com as compras de cada um). Botões sob o gráfico fazem o mesmo (teclado e leitor de tela).
   Os responsáveis NÃO aparecem na tela: só no Termo para assinatura (PDF), gerado pelo admin.
   TERMO PARA ASSINATURA (pedido CD): o PDF sai com o nome "<documento>_Proj. REIDI_<dd-mm-aa> a <dd-mm-aa>.pdf" (RDB.nomeExport com 'pdf'; ex.: 005-2026_Proj. REIDI_01-12-26 a 31-12-26.pdf) — o documento digitado e as datas do HORIZONTE do relatório
   (De = data de referência, Até = De + horizonte − 1) — e a "BASE DETALHADA" ganhou a linha TOTAL (valor original, valor após negociação, economia real e teórica, em R$ com centavos). A janela mostra o nome do arquivo enquanto se digita.
   V64 (pedido CE): (1) o Termo traz SÓ O QUE FALTA PAGAR (compra paga em parte entra só com o saldo; quitada fica de fora; quinzena toda paga some; valor a transferir = calc().R.T), igual ao Resumo Executivo e à Planilha (modelo);
   (2) a Base detalhada ganhou bordas (grade cinza fina em todas as células, caixas pretas em "Economia REIDI real/teórica", linha preta grossa no TOTAL), como no PDF-modelo do usuário.
   V65 (pedido CF): (1) no gráfico "COMPRAS PREVISTAS POR PERÍODO" do Termo (PDF) a legenda saiu e o MÊS (JANEIRO/2027; se não couber, JAN/27) ficou EMBAIXO de cada coluna, com o período (quinzena) e as datas logo abaixo — a letra encolhe até 5 pt se faltar espaço;
   (2) fornecedor igual com caixas diferentes ("Alfa Cabos" × "ALFA CABOS") conta como UM só nos alertas, na janela "A pagar por fornecedor" e na janela por quinzena (função fk); os lançamentos novos já são gravados em MAIÚSCULAS (reidi_lanc.js / reidi_dados.js).
   V66 (pedido CG): (1) o PDF do Termo: a faixa amarela "VALOR A TRANSFERIR PARA A BELOV OBRAS ATÉ dd/mm" traz uma SEGUNDA ou QUARTA-FEIRA a ~10 dias da data de referência (nunca além de 12; pode ser menos — prazoTransf/dtTermo), nunca depois do que o primeiro pagamento exige; o valor é o mesmo do Resumo;
   (2) o bloco do topo da página 1 tem 3 linhas: Valor total das compras – próximos N dias · Economia tributária estimada (REIDI) (= a real) · Nº de processos/compras (a linha da economia teórica saiu; o quadro por quinzena não mudou); (3) corrigida a Páscoa (feriados móveis de 2027 em diante).
   Projeção de Compras (tabela, pedidos W e X): Nº · Fornecedor · Item · Previsão de pagamento · Valor original · Valor negociado · Economia real (R$ e %) · Economia teórica (R$ e %). Saíram Categoria, Nº pedido/processo/NF, Responsável e Data base atualização.
   DATAS (pedidos W e X): tudo o que o relatório mostra de data de uma compra vem de "Projeção REIDI" (B.c = RDB.L; não há outra fonte): a Data prevista de pagamento SALVA lá (x.dt) aparece igual na tabela da aba Projeção de Compras e na tabela compra a compra da Análise Financeira
   (pedido X: só a data, sob o título "Previsão de pagamento"; a linha "Pagamento em…" e o ⚠ saíram dessas tabelas), na janela "A pagar aos fornecedores", nos alertas, no Excel e no Termo; o dia de pagamento do calendário (x.pg, dia 15 / último dia do mês) é derivado dela e só agrupa as quinzenas.
   O % PIS/COFINS aplicado e a Alíquota de referência não aparecem na tabela; a ordem é por data prevista (o pagamento é função dela).
   Regras: compras com pagamento previsto do dia 1 ao 15 são pagas no dia 15; do 16 ao fim do mês, no último dia do mês;
   a transferência para a Belov Obras é feita N dias antes (padrão 3). Valor a transferir = máx(0; arredondar p/ cima((compras − saldo) / 5.000) × 5.000) — SEMPRE múltiplo de R$ 5.000 (total e cada transferência), por isso é maior ou igual ao valor da base.
   Período (De/Até): cada usuário filtra o seu (fica só no navegador dele). Quem tem a permissão "Alterar os parâmetros" (o administrador sempre) vê, quando o filtro difere do padrão, o botão
   "Publicar período para todos": grava a data de referência (De) e o horizonte (dias entre De e Até) nos parâmetros compartilhados (bases · reidi_config) e todos passam a abrir o REIDI nesse período.
   MÓDULO ISOLADO: usa de js/core: $, f, p, br, N, ROLE, PERM, saveAs, LOGO/LR, mo/closeMd/dlg e uLog (usuarios.js), BASE (base.js). */
(() => {
  'use strict';
  const VIEW = document.querySelector('[data-view="reidi"]'), CHAVE = 'reidi', LS = 'csd_reidi_v1', PASSO = 5000;
  if (!VIEW) return;

  /* ---------- utilidades ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    pad = n => String(n).padStart(2, '0'), sum = (a, k) => a.reduce((t, x) => t + (+x[k] || 0), 0),
    isoOf = d => new Date(d.getTime() + 432e5).toISOString().slice(0, 10),
    addD = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) },
    eom = iso => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7), 0)).getUTCDate(),
    dm = iso => iso.slice(8) + '/' + iso.slice(5, 7),
    DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], DSL = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'],
    dow = iso => new Date(iso + 'T12:00:00Z').getUTCDay(), wd = iso => DS[dow(iso)],
    dmw = iso => dm(iso) + ' (' + wd(iso) + ')',
    num = v => {
      if (typeof v == 'number') return v; let s = String(v == null ? '' : v).trim(); if (!s) return NaN;
      const ng = /^\(.*\)$/.test(s) || /^-/.test(s); s = s.replace(/[^0-9.,]/g, '');
      if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
      else if (s.includes(',')) s = s.replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
      const n = parseFloat(s); return isNaN(n) ? NaN : ng ? -Math.abs(n) : n
    },
    isoAny = v => {
      if (Object.prototype.toString.call(v) == '[object Date]') return isNaN(v) ? '' : isoOf(v);
      if (typeof v == 'number') return v > 20000 ? new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10) : '';
      const s = String(v == null ? '' : v).trim(), a = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/), b = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
      return a ? `${a[3]}-${a[2]}-${a[1]}` : b ? `${b[1]}-${b[2]}-${b[3]}` : ''
    },
    K = v => Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2).replace('.', ',') + ' Mi' : Math.round(v / 1e3).toLocaleString('pt-BR') + ' mil',
    mpdf = n => 'R$ ' + (+n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    short = s => String(s || '').trim().replace(/\s+/g, ' ');

  /* ---------- feriados nacionais e dias úteis (alerta de data de transferência/pagamento) ---------- */
  function pascoa(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((b + 8) / 25), h = Math.floor((b - g + 1) / 3),
      i = (19 * a + b - d - h + 15) % 30, k = Math.floor(c / 4), l = c % 4, m = (32 + 2 * e + 2 * k - i - l) % 7, n = Math.floor((a + 11 * i + 22 * m) / 451),
      mo = Math.floor((i + m - 7 * n + 114) / 31), dy = ((i + m - 7 * n + 114) % 31) + 1;   /* pedido CG: era (i + l …) — usava c%4 no lugar de m e errava a Páscoa de vários anos (ex.: 2027 e 2028), e com ela Carnaval, Sexta-feira Santa e Corpus Christi */ return `${y}-${pad(mo)}-${pad(dy)}`
  }
  const FC = {}, feriados = y => {
    if (FC[y]) return FC[y]; const e = pascoa(y), m = {};
    [['01-01', 'Confraternização Universal'], ['04-21', 'Tiradentes'], ['05-01', 'Dia do Trabalho'], ['09-07', 'Independência'], ['10-12', 'N. Sra. Aparecida'], ['11-02', 'Finados'], ['11-15', 'Proclamação da República'], ['11-20', 'Consciência Negra'], ['12-25', 'Natal']].forEach(([k, n]) => m[`${y}-${k}`] = n);
    m[addD(e, -48)] = 'Carnaval'; m[addD(e, -47)] = 'Carnaval'; m[addD(e, -2)] = 'Sexta-feira Santa'; m[addD(e, 60)] = 'Corpus Christi'; return FC[y] = m
  };
  const motivo = iso => { const w = dow(iso); return w == 0 || w == 6 ? DSL[w] : (feriados(+iso.slice(0, 4))[iso] || '') },
    antDU = iso => { let i = 0; while (motivo(iso) && i++ < 10) iso = addD(iso, -1); return iso };
  /* pedido CG · PRAZO DA TRANSFERÊNCIA NO TERMO: a faixa amarela "VALOR A TRANSFERIR PARA A BELOV OBRAS ATÉ dd/mm" traz uma SEGUNDA ou QUARTA-FEIRA (dia útil, fora de feriado) a cerca de 10 dias da data de referência, nunca além de 12:
     procura de +10 a +12 dias; se não houver, volta de +9 até +1 (então o prazo fica menor que 10). Nunca passa da data em que o primeiro pagamento que precisa de transferência exige o dinheiro (lim = pagamento − dias antes);
     passando, vale a última segunda/quarta dentro da janela até lim (sem nenhuma, o próprio lim). Só o Termo usa isto: as datas por quinzena do Resumo, dos alertas e do Excel seguem a regra de antes. */
  const prazoTransf = (ref, lim) => {
    const ok = d => { const w = dow(d); return (w == 1 || w == 3) && !motivo(d) };
    let r = [10, 11, 12, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(k => addD(ref, k)).find(ok) || antDU(addD(ref, 10));
    if (lim && r > lim) { r = lim; for (let k = dias(ref, lim); k >= 0; k--) { const d = addD(ref, k); if (ok(d)) { r = d; break } } }
    return r
  };

  /* ---------- estado ---------- */
  const RESP0 = { el: 'Financeiro do Consórcio', cf: 'Gerente Administrativo Financeiro (GAF)', d: ['Diretor Belov', 'Diretor Carioca', 'Diretor CTC'] };
  let B = null, META = '', ARQ = '', ST = '', tab = 'res', MSG = '', ERR = false, CH = {}, P = {}, PUBP = false; /* PUBP = publicando o período agora (impede o duplo clique) */
  let RM = '', RQ = '', ESC = 'hor', FQF = '', FQ = '', FCt = '', FRp = '', FP = '', HZ = true, SK = 'pg', SD = 1, AP = null; /* AP = janela "A pagar aos fornecedores" aberta: { src: 'res'|'fin', key: data de pagamento AAAA-MM-DD, ex: fornecedores expandidos, volta: elemento que tinha o foco } */
  try { P = JSON.parse(localStorage.getItem(LS)) || {} } catch (e) { P = {} }
  ['ref', 'ant', 'd1', 'ba', 'hor'].forEach(k => delete P[k]); /* o horizonte agora é a contagem de dias do filtro de período (De/Até); os demais parâmetros vêm sempre dos parâmetros publicados */
  const limpa = () => ['ref', 'hor', 'ant', 'd1', 'saldo', 'de', 'ate'].forEach(k => delete P[k]), salva = () => { try { localStorage.setItem(LS, JSON.stringify(P)) } catch (e) { } };
  const dark = () => document.documentElement.classList.contains('dark');

  /* ---------- cálculo ---------- */
  const bas = () => [...new Set(B.c.map(x => x.ba).filter(Boolean))].sort(),
    baSel = () => 'all', /* os lançamentos valem todos juntos; o horizonte é que seleciona o período */
    baRef = (b = baSel()) => { const l = bas(); if (b == 'all' || b == l[l.length - 1]) return B.ref; const mn = B.c.filter(x => x.ba == b).map(x => x.dt).sort()[0]; return mn ? mn.slice(0, 8) + '01' : B.ref },
    dias = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5),
    perOn = () => !!(P.de && P.ate && /^\d{4}-\d{2}-\d{2}$/.test(P.de) && /^\d{4}-\d{2}-\d{2}$/.test(P.ate) && P.ate >= P.de), /* filtro De/Até ativo: o horizonte passa a ser a contagem de dias entre as datas */
    par = (ba = baSel()) => ({ ref: (ba == baSel() && perOn() && P.de) || baRef(ba), hor: perOn() ? dias(P.de, P.ate) + 1 : (+B.hor || 30), ant: P.ant == null ? 3 : +P.ant, d1: P.d1 == null ? 15 : +P.d1, saldo: PERM.tem('reidi.parametros') && P.saldo != null ? +P.saldo : (baRef(ba) == B.ref ? (+B.saldo || 0) : 0) }),
    payDate = (dt, d1) => dt.slice(8) * 1 <= d1 ? dt.slice(0, 8) + pad(d1) : dt.slice(0, 8) + pad(eom(dt)),
    teto = v => Math.max(0, Math.ceil(v / PASSO - 1e-9) * PASSO);
  const fk = t => String(t == null ? '' : t).trim().toUpperCase(); /* pedido CF: chave do fornecedor — o nome novo é gravado em MAIÚSCULAS, o antigo pode estar em minúsculas: os dois são o mesmo fornecedor nas tabelas "por fornecedor" */
  function calc(ba) {
    const BA = ba == null ? baSel() : ba, q = par(BA), fim = addD(q.ref, q.hor - 1);
    const L = B.c.map((x, k) => ({ x, k })).filter(({ x }) => BA == 'all' || x.ba == BA).map(({ x, k }) => { const pg = payDate(x.dt, q.d1), ec = x.vo - x.vn, I = RDB.ident(x.vo, x.vn), et = RDB.teor(x.vo, I.al); return { ...x, pc: I.al, pa: I.pa, k, pg, tr: addD(pg, -q.ant), ec, ecp: x.vo ? ec / x.vo : 0, et, etp: x.vo ? et / x.vo : 0, in: !perOn() || (x.dt >= q.ref && x.dt <= fim), rs: RDB.restante({ ...x, pc: I.al }) } }),
      I = L.filter(x => x.in), tot = { n: I.length, vo: sum(I, 'vo'), vn: sum(I, 'vn'), ec: sum(I, 'ec'), et: sum(I, 'et') }, M = {}, Z = () => ({ n: 0, nq: 0, tt: 0, vo: 0, vn: 0, ec: 0, et: 0 }), RC = Z(); /* RC = visão "A PAGAR" em centavos (o que ainda falta pagar) */
    const soma = (o, x) => { o.n++; if (x.rs.vn > 0) o.nq++; o.tt += RDB.c(x.vn); o.vo += x.rs.vo; o.vn += x.rs.vn; o.ec += x.rs.ec; o.et += x.rs.et };
    I.forEach(x => { (M[x.pg] = M[x.pg] || { pg: x.pg, tr: x.tr, n: 0, vo: 0, vn: 0, ec: 0, et: 0, it: [], rc: Z() }); const g = M[x.pg]; g.n++; g.vo += x.vo; g.vn += x.vn; g.ec += x.ec; g.et += x.et; g.it.push(x); soma(g.rc, x); soma(RC, x) });
    const G = Object.values(M).sort((a, b) => a.pg < b.pg ? -1 : 1), T = teto(tot.vn - q.saldo), rep = (vals, T0) => { let sr = q.saldo, rem = T0; return vals.map((v, i) => { const nd = Math.max(0, v - sr), sc = Math.min(v, sr); sr = Math.max(0, sr - v); const tf = i == vals.length - 1 ? rem : Math.min(rem, teto(nd)); rem -= tf; return { sc, tf } }) }; /* o saldo em C/C cobre primeiro a 1ª quinzena; cada transferência é múltiplo de PASSO e a última leva o que sobrar */
    const rp = rep(G.map(g => g.vn), T), fr = o => ({ n: o.n, nq: o.nq, tt: RDB.r2(o.tt), vo: RDB.r2(o.vo), vn: RDB.r2(o.vn), ec: RDB.r2(o.ec), et: RDB.r2(o.et), pago: RDB.r2(o.tt - o.vn), qt: o.n - o.nq });
    const R = fr(RC); R.T = teto(R.vn - q.saldo); R.liq = Math.max(0, R.vn - q.saldo); R.folga = Math.max(0, R.T - R.liq); G.forEach(g => { g.r = fr(g.rc) }); const rr = rep(G.map(g => g.r.vn), R.T); /* R = o que AINDA FALTA PAGAR das compras do período (Resumo Executivo); T/liq/folga/tf acima seguem a projeção completa (Termo e Excel) */
    G.forEach((g, i) => {
      g.sc = rp[i].sc; g.tf = rp[i].tf; g.r.sc = rr[i].sc; g.r.tf = rr[i].tf;
      const d = +g.pg.slice(8); g.per = d <= q.d1 ? `01/${g.pg.slice(5, 7)} – ${pad(q.d1)}/${g.pg.slice(5, 7)}` : `${pad(q.d1 + 1)}/${g.pg.slice(5, 7)} – ${pad(eom(g.pg))}/${g.pg.slice(5, 7)}`;
      g.q = (d <= q.d1 ? '1ª' : '2ª') + ' quinzena'; g.mp = motivo(g.pg); g.mt = motivo(g.tr); g.sp = g.mp ? antDU(g.pg) : ''; g.st = g.mp || g.mt ? antDU(addD(g.sp || g.pg, -q.ant)) : ''
    });
    const liq = Math.max(0, tot.vn - q.saldo);
    return { q, fim, L, I, tot, R, G, T, liq, folga: Math.max(0, T - liq), out: L.length - I.length, outV: sum(L.filter(x => !x.in), 'vn') }
  }
  function alertas(C) {
    const A = [], { q, tot, G, T, I } = C;
    if (T > 0) A.push(['info', 'Transferir para a Belov Obras: ' + G.filter(g => g.tf > 0).map(g => `<b>${f(g.tf)}</b> até <b>${dmw(g.tr)}</b> para pagar em ${dmw(g.pg)}`).join(' · ') + '.']);
    else A.push(['ok', 'O saldo informado cobre todas as compras do período: nenhuma transferência necessária.']);
    const dts = G.filter(g => g.mp || g.mt).map(g => g.mp ? `pagamento de <b>${dmw(g.pg)}</b> cai em ${esc(g.mp)} → pagar em <b>${dmw(g.sp)}</b> e transferir até <b>${dmw(g.st)}</b>` : `transferência até <b>${dmw(g.tr)}</b> cai em ${esc(g.mt)} → transferir até <b>${dmw(g.st)}</b>`);
    if (dts.length) A.push(['warn', '<b>Datas fora de dia útil:</b> ' + dts.join(' · ') + '.']);
    const pv = sum(I.filter(x => N(x.cat).includes('previs')), 'vn');
    if (tot.vn && pv) A.push(['warn', `<b>${p(pv / tot.vn)}</b> do valor (${f(pv)}) ainda está em <b>Previsão</b>, sem pedido de compra: o valor a transferir pode mudar.`]);
    const dup = {}; I.forEach(x => { const k = N(x.f + '|' + x.i + '|' + x.vo); (dup[k] = dup[k] || []).push(x) });
    Object.values(dup).filter(a => a.length > 1).forEach(a => A.push(['info', `Possível duplicidade: <b>${esc(a[0].f)}</b> · ${esc(a[0].i)} · ${f(a[0].vo)} aparece ${a.length}× (${a.map(x => dm(x.dt)).join(', ')}). Confirme se são parcelas distintas.`]));
    if (tot.et && tot.ec < tot.et * .98) A.push(['warn', `A economia real (${f(tot.ec)}) está <b>${p(1 - tot.ec / tot.et)}</b> abaixo da teórica (${f(tot.et)}).`]);
    else if (tot.et) A.push(['ok', `Economia real ${f(tot.ec)} = <b>${p(tot.ec / tot.et)}</b> da teórica (${f(tot.et)}).`]);
    const top = {}, nmF = {}; I.forEach(x => { const k = fk(x.f); nmF[k] = nmF[k] || x.f; top[k] = (top[k] || 0) + x.vn }); const mx = Object.entries(top).sort((a, b) => b[1] - a[1]).map(([k, v]) => [nmF[k], v])[0]; /* pedido CF: o mesmo fornecedor em maiúscula e em minúscula conta como um só (fk) */
    if (mx && tot.vn && mx[1] / tot.vn > .3) A.push(['info', `Concentração: <b>${esc(mx[0])}</b> representa <b>${p(mx[1] / tot.vn)}</b> do valor das compras.`]);
    if (C.out) A.push(['info', `${C.out} compra(s) (${f(C.outV)}) estão fora do horizonte (${br(q.ref)} a ${br(C.fim)}) e não entram nos totais.`]);
    return A
  }

  /* ---------- telas ---------- */
  const ICON = { ok: '✔', warn: '⚠', info: 'ℹ' }, COR = { ok: 'text-emerald-600', warn: 'text-amber-600', info: 'text-indigo-500' };
  function head() {
    return `<div class="flex flex-wrap items-center gap-2"><div class="mr-auto"><h1 class="text-2xl font-bold leading-tight">REIDI</h1></div>
  ${B ? `<button class="btn adm" onclick="reidi.termo()">📝 Termo p/ assinatura</button>` : ''}
  ${typeof docsBtn != 'undefined' ? docsBtn.html('reidi') : ''}
  <button class="btn2" data-perm="reidi.parametros" title="Documento nº, data de referência, horizonte e saldo (valem para todos)" onclick="reidi.parm()">⚙ Parâmetros</button>
  <button class="btn2" data-perm="lanc.lancar" title="Incluir, editar ou excluir as compras do REIDI" onclick="go('lanc')">📝 Lançar compras</button>
  <button class="btn2 adm" title="Pergunta o documento e a data prevista (De/Até) e baixa a planilha no modelo Projeção Mensal de Compras REIDI só com as compras desse período e com o saldo a pagar de cada uma (já descontados os pagamentos lançados)" onclick="reidi.exp()">⬇ Planilha (modelo)</button>
  ${B ? '<button class="btn2" onclick="reidi.xl()">Excel</button>' : ''}</div>
  ${MSG ? `<div class="text-sm rounded-lg px-3 py-2 ${ERR ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'}">${esc(MSG)}</div>` : ''}`
  }
  const adm = () => PERM.tem('reidi.parametros'), /* altera/publica os parâmetros e o saldo (permissão "Alterar os parâmetros") */
    soAdm = () => ROLE == 'admin', /* exclusivos do administrador: Termo para assinatura e Planilha (modelo) */
    sujo = () => adm() && B && P.saldo != null && +P.saldo != (+B.saldo || 0),
    pubBar = () => { if (!sujo()) return ''; const q = par(); return `<div class="flex flex-wrap items-center gap-2 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 px-3 py-2 text-sm"><span class="mr-auto">⚠ Alterações <b>ainda não publicadas</b>: saldo ${f(q.saldo)}. Só você vê este valor até publicar.</span><button class="btn" onclick="reidi.pub()">📤 Publicar saldo para todos</button><button class="btn2" onclick="reidi.desc()">Descartar</button></div>` };
  /* filtro de período (De/Até): visível para todos; o horizonte é a contagem de dias entre as duas datas (Até − De).
     Quem pode alterar os parâmetros (pode) vê, quando o filtro difere do período publicado, o botão que PUBLICA o período para todos. */
  const dd = n => n + (n == 1 ? ' dia' : ' dias'), /* "1 dia" · "29 dias" */
    perBar = () => {
    const q = par(), de = perOn() ? P.de : '', ate = perOn() ? P.ate : '', pub = B.ref, pubA = addD(B.ref, (+B.hor || 30) - 1), difere = perOn() && (de != pub || ate != pubA), pode = adm(), /* o botão e o aviso "só você vê" só existem dentro do bloco "difere" mais abaixo */
      btn = (l, t, a) => `<button type="button" class="px-2.5 py-1 rounded-md text-xs font-medium border border-indigo-500/30 hover:bg-indigo-500/20" title="${t}" onclick="${a}">${l}</button>`;
    return `<div id="reidi-per" class="flex flex-wrap items-end gap-x-4 gap-y-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-200 px-4 py-2.5">
      <div class="text-xs font-bold uppercase tracking-wide self-center">📅 Período</div>
      <label class="text-xs font-semibold uppercase tracking-wide">De<input id="reidi-de" type="date" value="${de}" class="block mt-0.5 rounded-md border border-indigo-500/40 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm font-medium px-2 py-1 outline-none focus:ring-2 focus:ring-indigo-500" onchange="reidi.per('de',this.value)"></label>
      <label class="text-xs font-semibold uppercase tracking-wide">Até<input id="reidi-ate" type="date" value="${ate}" class="block mt-0.5 rounded-md border border-indigo-500/40 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm font-medium px-2 py-1 outline-none focus:ring-2 focus:ring-indigo-500" onchange="reidi.per('ate',this.value)"></label>
      ${perOn() ? `<div class="rounded-lg bg-white/70 dark:bg-slate-900/60 px-3 py-1 text-center" title="Total de dias, incluindo De e Até"><div class="text-[10px] font-semibold uppercase tracking-wide">Horizonte</div><div id="reidi-hz" class="text-2xl font-bold leading-tight">${q.hor} <span class="text-sm font-semibold">dias</span></div></div>` : ''}
      <div class="flex flex-wrap items-center gap-1.5 self-center">${btn('Mês atual', 'Do dia 1 ao último dia do mês atual', "reidi.pre('mes')")}${btn('Próximo mês', 'Do dia 1 ao último dia do próximo mês', "reidi.pre('prox')")}${btn('Próx. 30 dias', 'De hoje até 30 dias à frente', "reidi.pre('30')")}${perOn() ? btn('Limpar período', 'Mostrar todas as compras sem filtro de período', "reidi.pre('limpar')") : ''}${difere ? btn('↺ Padrão', 'Voltar ao período publicado (' + br(pub) + ' a ' + br(pubA) + ')', "reidi.pre('pub')") : ''}</div>
      ${difere ? `<div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 self-center${pode ? ' ml-auto' : ''}"><div class="text-xs">Filtro ativo · padrão publicado: ${br(pub)} a ${br(pubA)}${pode ? ' · <b>só você vê</b> este período até publicar' : ''}</div>${pode ? `<button type="button" id="reidi-pubper" data-perm="reidi.parametros" class="btn disabled:opacity-50 disabled:cursor-wait" ${PUBP ? 'disabled' : ''} title="Todos os usuários passam a abrir o REIDI neste período: ${br(de)} a ${br(ate)} (${dd(q.hor)})" onclick="reidi.pubPer()">📤 Publicar período para todos</button>` : ''}</div>` : ''}
    </div>`
  };
  const tabs = () =>
    `<div class="flex flex-wrap items-center gap-2"><div class="flex flex-wrap gap-1 mr-auto">${[['res', 'Resumo Executivo'], ...(soAdm() ? [['transf', 'Valor a transferir para a Belov Obras']] : []), ['proj', 'Projeção de Compras'], ['real', 'REIDI Realizado']].map(([k, n]) => `<button class="px-3 py-1.5 rounded-lg text-sm font-medium ${tab == k ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}" onclick="reidi.t('${k}')">${n}</button>`).join('')}</div></div>${tab == 'real' ? '' : perBar()}${pubBar()}`;
  const vazio = () => `<div class="card py-12 text-center"><div class="text-4xl mb-2">🏗️</div><p class="font-semibold">${ERR ? 'Não foi possível carregar o REIDI' : !RDB.ok ? 'Carregando…' : 'Nenhuma compra lançada ainda'}</p><p class="text-sm text-slate-500 mt-1">${!RDB.ok ? '' : ROLE == 'admin' ? 'Use “Projeção REIDI” (menu) para incluir as compras; o relatório se monta sozinho.' : 'Peça às áreas responsáveis para lançar as compras em “Projeção REIDI”.'}</p>${RDB.ok && ROLE == 'admin' ? '<button class="btn mt-4" onclick="go(\'lanc\')">📝 Ir para Projeção REIDI</button>' : ''}</div>`;
  /* cores da economia real frente à teórica (RDB.cor): verde = igual ou maior · vermelho = menor — vale para colunas e totais das tabelas */
  const LEG = '<p class="text-xs text-slate-500 mt-2">Economia real: <b class="text-emerald-600 dark:text-emerald-400">verde</b> = igual ou maior que a teórica · <b class="text-rose-600 dark:text-rose-400">vermelho</b> = menor que a teórica.</p>';
  /* ícone e cor do selo de cada cartão (visual padrão CRT, igual ao Dashboard Financeiro) */
  const ik = t => /econom|ganho/i.test(t) ? ['sobe', 'ver'] : /sem reidi|original/i.test(t) ? ['recibo', 'azul'] : /com reidi|negocia|valor pago|valor a pagar|valor das compras|total/i.test(t) ? ['carrinho', 'ind'] : ['lista', 'amb'],
    kcard = (t, v, s, c) => CRT.kpi({ t, v, s, c, ic: ik(t)[0], tom: ik(t)[1] });
  const card = (t, v, s, c) => `<div class="card text-center"><div class="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">${t}</div><div class="text-2xl font-bold mt-1 ${c || ''}">${v}</div>${s ? `<div class="text-xs text-slate-500 mt-1">${s}</div>` : ''}</div>`;

  /* quinzenas com algo A PAGAR (pelo menos uma compra com saldo > 0 — mesmo critério do contador r.nq): as únicas que entram no gráfico "A pagar por quinzena" e nos botões dele */
  const aPagar = G => G.filter(g => g.r.nq > 0);
  const dtTermo = C => { const GP = aPagar(C.G), g1 = GP.find(g => g.r.tf > 0) || GP[0]; return prazoTransf(C.q.ref, g1 ? g1.tr : '') };   /* pedido CG: data "ATÉ" da faixa amarela do Termo */
  function resumo() {
    const C = calc(), { q, G } = C, GP = aPagar(G), R = C.R, pr = R.pago > 0, /* pr = há pagamento lançado nas compras do período: o Resumo mostra SÓ O QUE FALTA PAGAR (negociado − já pago) */
      kp = (t, v, c, s) => CRT.kpi({ t, v, s, c, ic: ik(t)[0], tom: ik(t)[1], mx: 1.3, tmx: '.92' }),
      fm = {}; C.I.forEach(x => { const o = fm[fk(x.f)] = fm[fk(x.f)] || { f: x.f, ec: 0, et: 0, t: 0, g: {} }; o.t += x.rs.vn; o.ec += x.rs.ec; o.et += x.rs.et; o.g[x.pg] = (o.g[x.pg] || 0) + x.rs.vn }); /* quadro por fornecedor: centavos do que falta pagar */
    const FL = Object.values(fm).filter(o => o.t > 0).sort((a, b) => b.t - a.t || (a.f < b.f ? -1 : a.f > b.f ? 1 : 0)), th = (l, r) => `<th class="px-2 py-1.5 ${r ? 'text-right' : 'text-left'}">${l}</th>`, v2 = n => f(RDB.r2(n)),
      mini = FL.length ? `<div class="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">A pagar por fornecedor</div><div class="mt-1 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800" style="max-height:230px"><table class="w-full text-xs whitespace-nowrap"><thead class="sticky top-0 bg-slate-100 dark:bg-slate-800 uppercase text-slate-500"><tr>${th('Fornecedor')}${G.map(g => th(g.q.replace(' quinzena', ' quinz.'), 1)).join('')}${th('Total', 1)}${th('Economia real', 1)}${th('Economia teórica', 1)}</tr></thead>
        <tbody>${FL.map(o => `<tr class="border-t border-slate-200 dark:border-slate-800"><td class="px-2 py-1 max-w-[220px] truncate" title="${esc(o.f)}">${esc(o.f)}</td>${G.map(g => `<td class="px-2 py-1 text-right">${o.g[g.pg] ? v2(o.g[g.pg]) : '—'}</td>`).join('')}<td class="px-2 py-1 text-right font-semibold">${v2(o.t)}</td><td class="px-2 py-1 text-right ${RDB.cor(RDB.r2(o.ec), RDB.r2(o.et))}" title="${esc(RDB.dica(RDB.r2(o.ec), RDB.r2(o.et)))}">${v2(o.ec)}</td><td class="px-2 py-1 text-right">${v2(o.et)}</td></tr>`).join('')}</tbody>
        <tfoot class="sticky bottom-0 bg-slate-100 dark:bg-slate-800 font-semibold"><tr><td class="px-2 py-1.5">TOTAL (${FL.length})</td>${G.map(g => `<td class="px-2 py-1.5 text-right">${f(g.r.vn)}</td>`).join('')}<td class="px-2 py-1.5 text-right">${f(R.vn)}</td><td class="px-2 py-1.5 text-right ${RDB.cor(R.ec, R.et)}" title="${esc(RDB.dica(R.ec, R.et))}">${f(R.ec)}</td><td class="px-2 py-1.5 text-right">${f(R.et)}</td></tr></tfoot></table></div>${LEG}`
        : R.n && !R.nq ? '<p class="mt-3 text-sm rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-3 py-2" data-liq="quitado">✔ Tudo pago neste período: não há nada a pagar nem a transferir.</p>' : !R.n ? '<p class="mt-3 text-sm text-slate-500" data-liq="vazio">Nenhuma compra no horizonte.</p>' : '';
    return `<div id="reidi-kpis" class="grid grid-cols-2 lg:grid-cols-5 gap-3">${kp('Valor Original', f(R.vo), '', '')}${kp('Valor Após Negociação REIDI', f(R.vn), '', '')}${kp('Economia REIDI real', f(R.ec), RDB.cor(R.ec, R.et), '')}${kp('Economia REIDI teórica', f(R.et), '', '')}${kp('Nº de processos Compras', R.nq, '', '')}</div>
  <div class="grid grid-cols-1 gap-4">
    <div class="card min-w-0"><h2 class="font-semibold mb-2">A pagar por quinzena</h2>${GP.length ? `<div style="height:300px"><canvas id="rc1" role="img" aria-label="${esc(ALT('res'))}"></canvas></div>${apChips('res', GP.map(g => ({ pg: g.pg, t: g.q + ' · ' + g.per })))}` : ''}${mini}</div></div>`
  }
  /* Aba "Valor a transferir para a Belov Obras" — SÓ DO ADMINISTRADOR (antes ficava no Resumo Executivo, visível a todos): valor a transferir, saldo em C/C Belov Obras (Santander), VARIAÇÃO (banco − a pagar) e quanto transferir em cada quinzena.
     Vale o período e o saldo escolhidos no filtro; o cálculo é o mesmo de sempre (calc().R / calc().G).
     Pedido DK (V96): a conta da tela é BANCO − A PAGAR = VARIAÇÃO (sem o que já foi pago: "a pagar" é só o que ainda falta, calc().R.vn). Variação negativa = falta compor (o valor a transferir é essa falta arredondada para cima em múltiplos de PASSO); positiva = sobra;
     cada quinzena mostra quanto o banco cobre e quanto falta; quinzena toda paga (nada a pagar nem a transferir) não aparece. Só a leitura mudou: T, liq, folga, tf, o Termo e o Excel seguem os mesmos. */
  function transf() {
    const C = calc(), { q, G } = C, R = C.R, T = R.T,
      vr = (RDB.c(q.saldo) - RDB.c(R.vn)) / 100, sit = vr < 0 ? 'falta' : vr > 0 ? 'sobra' : 'zero',
      BX = { falta: 'border-rose-500/40 bg-rose-500/10', sobra: 'border-emerald-500/40 bg-emerald-500/10', zero: 'border-slate-400/40 bg-slate-500/10' }, CV = { falta: 'text-rose-600 dark:text-rose-300', sobra: 'text-emerald-600 dark:text-emerald-300', zero: 'text-slate-700 dark:text-slate-200' }, TM = { falta: 'verm', sobra: 'ver', zero: 'azul' },
      GP = G.filter(g => g.r.vn > 0 || g.r.tf > 0), /* só o que tem a pagar ou a transferir: quinzena toda paga some */
      lin = GP.map(g => { const d = (RDB.c(g.r.sc) - RDB.c(g.r.vn)) / 100; return `<div class="py-2 border-t border-slate-200 dark:border-slate-800 first:border-0" data-q="${esc(g.pg)}" data-var="${d < 0 ? 'falta' : 'cobre'}"><div class="flex items-baseline justify-between gap-3"><div class="text-sm font-medium">${g.q}<span class="text-xs font-normal text-slate-500"> · ${g.per}</span></div><div class="text-base font-semibold whitespace-nowrap">${f(g.r.tf)}</div></div><div class="text-xs text-slate-500 mt-0.5">A pagar ${f(g.r.vn)} · banco cobre ${f(g.r.sc)} · ${d < 0 ? 'falta <b class="text-rose-600 dark:text-rose-400">' + f(-d) + '</b>' : 'o banco cobre tudo'}</div></div>` }).join('');
    return `<div class="grid grid-cols-1 gap-4" data-transf>
      <div class="card flex flex-col min-w-0 max-w-3xl"><div id="reidi-tr" class="rounded-xl border border-indigo-500/40 bg-indigo-500/10 p-4" style="container-type:inline-size">${CRT.titulo('Valor a transferir para a Belov Obras', 'envia', 'ind', true)}<div class="text-4xl font-extrabold text-indigo-600 dark:text-indigo-300 mt-3 tabular-nums">${f(T)}</div>
      <div class="text-xs text-slate-600 dark:text-slate-300 mt-1" data-tr-txt>${vr < 0 ? 'Falta compor ' + f(-vr) + ' → arredondado para cima em múltiplos de ' + f(PASSO) + (R.folga > .005 ? ' (<b>+' + f(R.folga) + '</b>)' : '') : 'Nada a transferir: o banco cobre tudo o que há a pagar.'}</div></div>
      <div class="rounded-xl border border-sky-500/40 bg-sky-500/10 p-4 mt-3" style="container-type:inline-size">${CRT.titulo('Saldo em C/C Belov Obras (Santander)', 'banco', 'azul', true)}<input id="reidi-sd" aria-label="Saldo em C/C Belov Obras (Santander)" class="inp w-full text-xl font-bold mt-3" inputmode="decimal" value="${esc(q.saldo.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}" onchange="reidi.saldo(this.value)" onfocus="this.select()" ${adm() ? '' : 'readonly title="Só quem tem a permissão “Alterar os parâmetros” altera o saldo"'}></div>
      <div id="reidi-var" data-var="${sit}" class="rounded-xl border ${BX[sit]} p-4 mt-3" style="container-type:inline-size">${CRT.titulo('Variação: banco − a pagar', 'balanca', TM[sit], true)}<div class="text-3xl font-extrabold mt-3 tabular-nums ${CV[sit]}" data-v>${vr > 0 ? '+' : ''}${f(vr)}</div>
      <div class="text-xs text-slate-600 dark:text-slate-300 mt-1" data-var-txt>Em banco ${f(q.saldo)} − a pagar ${f(R.vn)} = ${f(vr)} · ${sit == 'falta' ? 'falta compor <b>' + f(-vr) + '</b>' : sit == 'sobra' ? 'o banco cobre tudo e ainda sobra' : 'o banco cobre exatamente o que há a pagar'}</div></div>
      <div id="reidi-trl" class="mt-4">${lin || (R.n && !R.nq ? '<p class="text-sm rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-3 py-2" data-liq="quitado">✔ Tudo pago neste período: não há nada a pagar nem a transferir.</p>' : '<p class="text-sm text-slate-500">Nenhuma compra no horizonte.</p>')}</div></div></div>`
  }
  function tema() {
    const dk = dark(), tx = dk ? '#cbd5e1' : '#334155', BL = dk ? '#3987e5' : '#1f65c0', LA = dk ? '#d95926' : '#d95926', AQ = dk ? '#199e70' : '#0e8a63', GR = dk ? '#64748b' : '#64748b',
      dl = (o = {}) => ({ color: tx, font: { size: 12, weight: '600' }, formatter: v => v ? K(v) : '', ...o }),
      leg = n => n > 1 ? { display: true, position: 'top', align: 'start', labels: { color: tx, boxWidth: 10, boxHeight: 10, font: { size: 11 } } } : { display: false },
      lb = c => c.dataset.label + ': ' + f(c.raw),
      horiz = (labels, ds) => ({ type: 'bar', data: { labels, datasets: ds }, options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, layout: { padding: { right: 56 } }, plugins: { legend: leg(ds.length), datalabels: dl({ anchor: 'end', align: 'end', font: { size: 11, weight: '600' } }), tooltip: { callbacks: { label: lb } } }, scales: { x: { display: false, beginAtZero: true, grid: { display: false } }, y: { grid: { display: false }, ticks: { color: tx, font: { size: 11 }, callback(v) { const s = String(this.getLabelForValue(v)); return s.length > 22 ? s.slice(0, 21) + '…' : s } } } } } });
    return { dk, tx, BL, LA, AQ, GR, dl, leg, lb, horiz }
  }
  function graficos() {
    const C = calc(), { tx, BL, AQ, dl, leg, lb } = tema(), jq = C.G.some(g => g.it.some(x => RDB.temSP(x))) ? 'já quitado' : 'já pago';
    Object.values(CH).forEach(c => c.destroy()); CH = {};
    const mk = (id, cfg) => { const e = document.getElementById(id); if (e) CH[id] = new Chart(e, cfg) };
    /* gráfico principal: o que FALTA PAGAR (valor das compras − já pago) × economia REIDI dessa parte, por quinzena (o múltiplo de 5.000 fica só no cartão de transferência). Pedido BK: quinzena TODA PAGA (nenhuma compra com saldo a pagar) não aparece — nem coluna, nem nome no eixo, nem botão: o gráfico só mostra o que tem a pagar; sem nenhuma, some o gráfico e fica o aviso "Tudo pago" */
    const GP = aPagar(C.G);
    mk('rc1', { type: 'bar', data: { labels: GP.map(g => [g.q, g.per]), datasets: [{ label: 'Valor a pagar', data: GP.map(g => g.r.vn), backgroundColor: BL, maxBarThickness: 64, borderRadius: 5 }, { label: 'Economia REIDI', data: GP.map(g => g.r.ec), backgroundColor: AQ, maxBarThickness: 64, borderRadius: 5 }] },
      options: { responsive: true, maintainAspectRatio: false, layout: { padding: { top: 22 } }, plugins: { legend: leg(2), datalabels: dl({ anchor: 'end', align: 'end', font: { size: 13, weight: '700' } }),
        tooltip: { callbacks: { label: lb, afterBody: it => { const g = GP[it[0].dataIndex], r = g && g.r; return g ? ['Compras a pagar: ' + r.nq + ' de ' + r.n].concat(r.pago > 0 ? [(jq == 'já quitado' ? 'Já quitado: ' : 'Já pago: ') + f(r.pago) + ' de ' + f(r.tt)] : [], ['Economia real: ' + f(r.ec) + (r.vo ? ' (' + p(r.ec / r.vo) + ')' : ''), 'Economia teórica: ' + f(r.et), 'Pagamento: ' + dmw(g.pg)]) : [] } } } },
        scales: { x: { grid: { display: false }, ticks: { color: tx, font: { size: 12 } } }, y: { display: false, beginAtZero: true, grace: '18%', grid: { display: false } } } } });
    clicavel('rc1', GP.map(g => g.pg), 'res')
  }

  /* ---------- Análise Financeira: quanto ganhamos aplicando o REIDI ---------- */
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  function fdados(C) {
    const it = ESC == 'all' ? C.L : C.I, q = C.q, S = a => ({ n: a.length, vo: sum(a, 'vo'), vn: sum(a, 'vn'), ec: sum(a, 'ec') }), m = {};
    it.forEach(x => { (m[x.pg] = m[x.pg] || []).push(x) });
    const GP = Object.keys(m).sort().map(k => ({ k, lb: [(+k.slice(8) <= q.d1 ? '1ª' : '2ª') + ' quinzena', MES[+k.slice(5, 7) - 1] + '/' + k.slice(2, 4)], ...S(m[k]), it: m[k] }));
    return { it, t: S(it), GP }
  }
  function fin() {
    const C = calc(), D = fdados(C), { t } = D, q = C.q,
      seg = (k, n) => `<button class="px-3 py-1 rounded-md text-sm ${ESC == k ? 'bg-white dark:bg-slate-700 shadow font-medium' : 'text-slate-500'}" onclick="reidi.e('${k}')">${n}</button>`,
      kp = (l, v, s, c) => kcard(l, v, s, c);
    if (!D.it.length) return `<div class="card py-10 text-center text-slate-500">Nenhuma compra no período. Use “Toda a base” ou ajuste o período (De/Até).</div>`;
    return `<div class="flex flex-wrap items-center gap-2"><div class="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">${seg('hor', 'Período · ' + q.hor + ' dias')}${seg('all', 'Toda a base')}</div><span class="text-xs text-slate-500">${ESC == 'all' ? 'Todas as ' + t.n + ' compras da Projeção REIDI' : br(q.ref) + ' a ' + br(C.fim) + ' · ' + t.n + ' compras'}</span></div>
  <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">${kp('Sem REIDI', f(t.vo), 'valor original')}${kp('Com REIDI', f(t.vn), 'após negociação')}${kp('Ganho com o REIDI', f(t.ec), p(t.vo ? t.ec / t.vo : 0) + ' do valor original')}</div>
  <div class="card"><h2 class="font-semibold mb-2">Sem REIDI × Com REIDI</h2><div class="overflow-x-auto"><div style="height:320px;min-width:${D.GP.length * 150}px"><canvas id="rf1" role="img" aria-label="${esc(ALT('fin'))}"></canvas></div></div>${apChips('fin', D.GP.map(g => ({ pg: g.k, t: g.lb[0] + ' · ' + g.lb[1] })))}</div>
  <div class="card space-y-3"><div class="flex flex-wrap items-center gap-2"><h2 class="font-semibold mr-auto">Compras · economia compra a compra</h2><input id="reidi-fq" class="inp w-full sm:w-80" placeholder="Pesquisar por nome (fornecedor, item ou pedido)…" value="${esc(FQF)}" oninput="reidi.fq(this.value)"><span id="reidi-fn" class="text-xs text-slate-500"></span></div><div id="reidi-ft"></div></div>`
  }
  /* tabela compra a compra (com pesquisa); atualiza só a tabela para não perder o foco do campo */
  function ftbl() {
    const el = document.getElementById('reidi-ft'); if (!el || !B) return; const D = fdados(calc()), q = N(FQF),
      r = D.it.filter(x => !q || N(x.f + ' ' + x.i + ' ' + x.ped + ' ' + x.cat).includes(q)).sort((a, b) => a.pg < b.pg ? -1 : a.pg > b.pg ? 1 : a.k - b.k), t = { vo: sum(r, 'vo'), vn: sum(r, 'vn'), ec: sum(r, 'ec'), et: sum(r, 'et') },
      th = (l, rt) => `<th class="px-3 py-2 ${rt ? 'text-right' : 'text-left'}">${l}</th>`;
    el.innerHTML = `<div class="card p-0 overflow-auto" style="padding:0;max-height:60vh"><table class="w-full text-sm whitespace-nowrap"><thead class="sticky top-0 bg-slate-100 dark:bg-slate-800 text-xs uppercase text-slate-500"><tr>${th('Nº')}${th('Fornecedor')}${th('Categoria')}${th('Previsão de pagamento')}${th('Sem REIDI', 1)}${th('Com REIDI', 1)}${th('Economia R$', 1)}${th('%', 1)}</tr></thead>
    <tbody>${r.map(x => `<tr class="border-t border-slate-200 dark:border-slate-800"><td class="px-3 py-1.5">${x.k + 1}</td><td class="px-3 py-1.5">${esc(x.f)}</td><td class="px-3 py-1.5">${esc(x.cat)}</td><td class="px-3 py-1.5">${dmy(x.dt)}</td><td class="px-3 py-1.5 text-right">${f(x.vo)}</td><td class="px-3 py-1.5 text-right">${f(x.vn)}</td><td class="px-3 py-1.5 text-right ${RDB.cor(x.ec, x.et)}" title="${esc(RDB.dica(x.ec, x.et))}">${f(x.ec)}</td><td class="px-3 py-1.5 text-right">${x.vo ? p(x.ec / x.vo) : ''}</td></tr>`).join('') || `<tr><td colspan="8" class="px-3 py-6 text-center text-slate-500">Nenhuma compra encontrada.</td></tr>`}</tbody>
    <tfoot class="sticky bottom-0 bg-slate-100 dark:bg-slate-800 font-semibold"><tr><td class="px-3 py-2" colspan="4">TOTAL (${r.length})</td><td class="px-3 py-2 text-right">${f(t.vo)}</td><td class="px-3 py-2 text-right">${f(t.vn)}</td><td class="px-3 py-2 text-right ${RDB.cor(t.ec, t.et)}" title="${esc(RDB.dica(t.ec, t.et))}">${f(t.ec)}</td><td class="px-3 py-2 text-right">${t.vo ? p(t.ec / t.vo) : ''}</td></tr></tfoot></table></div>${LEG}`;
    const n = document.getElementById('reidi-fn'); if (n) n.textContent = r.length + ' de ' + D.it.length + ' compras'
  }
  function gfin() {
    const C = calc(), D = fdados(C), { tx, BL, GR, dl, leg, lb } = tema(); Object.values(CH).forEach(c => c.destroy()); CH = {};
    const mk = (id, cfg) => { const e = document.getElementById(id); if (e) CH[id] = new Chart(e, cfg) };
    mk('rf1', { type: 'bar', data: { labels: D.GP.map(g => [g.lb[0], g.lb[1], 'ganho ' + K(g.ec)]), datasets: [{ label: 'Sem REIDI', data: D.GP.map(g => g.vo), backgroundColor: GR, maxBarThickness: 56, borderRadius: 5 }, { label: 'Com REIDI', data: D.GP.map(g => g.vn), backgroundColor: BL, maxBarThickness: 56, borderRadius: 5 }] },
      options: { responsive: true, maintainAspectRatio: false, layout: { padding: { top: 22 } }, plugins: { legend: leg(2), datalabels: dl({ anchor: 'end', align: 'end', font: { size: 12, weight: '700' } }),
        tooltip: { callbacks: { label: lb, afterBody: it => { const g = D.GP[it[0].dataIndex]; return g ? ['Compras: ' + g.n, 'Ganho REIDI: ' + f(g.ec) + ' (' + (g.vo ? p(g.ec / g.vo) : '') + ')'] : [] } } } },
        scales: { x: { grid: { display: false }, ticks: { color: tx, font: { size: 12 } } }, y: { display: false, beginAtZero: true, grace: '18%', grid: { display: false } } } } });
    clicavel('rf1', D.GP.map(g => g.k), 'fin')
  }

  /* ---------- Projeção de Compras ---------- */
  /* pedido AH: a aba Projeção de Compras (tela e aba do Excel) só traz as compras com SALDO A PAGAR MAIOR QUE ZERO — em centavos exatos (valor negociado − pagamentos lançados em Projeção REIDI, a mesma conta de lá).
     Compra quitada (saldo 0) — ou paga a maior — fica de fora; o Nº continua sendo o da Projeção REIDI (a numeração pode pular). Lê os mesmos dados ao vivo (RDB): a compra some quando o último pagamento é lançado
     e volta se o pagamento for editado/excluído ou o valor negociado mudar. As demais telas do relatório (Resumo, Realizado, Análise) não mudam. */
  const comSaldo = x => RDB.c(x.sd) > 0;
  function linhas(C) {
    let r = C.L.filter(x => (!perOn() || x.in) && comSaldo(x));
    const g = x => x[SK]; r = r.slice().sort((a, b) => { const u = g(a), v = g(b); let c = typeof u == 'number' ? u - v : String(u).localeCompare(String(v), 'pt-BR', { numeric: true }); if (!c && SK == 'pg') c = a.dt < b.dt ? -1 : a.dt > b.dt ? 1 : 0; return c * SD }); return r
  }
  /* pedidos W e X: a DATA que as telas mostram de cada compra é SEMPRE a "Data prevista de pagamento" que foi lançada em Projeção REIDI (x.dt), igual à tabela de lá. Nas duas tabelas do relatório (Projeção de Compras e Análise) ela aparece só como
     data, sob o título "Previsão de pagamento" (sem legenda e sem aviso embaixo); o dia de pagamento do calendário (x.pg: dia 15 / último dia do mês) só agrupa as quinzenas e ordena a tabela. */
  const dmy = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
  /* aba Projeção de Compras (pedido W: saíram as colunas Categoria, Nº pedido / processo / NF, Responsável e Data base atualização; o filtro de categoria/responsável e a busca por pedido continuam) */
  /* pedido AN: a coluna SALDO A PAGAR tem cor própria (âmbar leve: título, valores e total), a mesma do relatório Projeção REIDI (reidi_lanc.js, pedido V) · classes completas: o Tailwind só gera o que encontra escrito */
  const CSA = { h: 'bg-amber-500/20 text-amber-800 dark:text-amber-300', c: 'bg-amber-500/10', t: 'text-amber-800 dark:text-amber-300' };
  const COLS = [['k', 'Nº', 'l'], ['f', 'Fornecedor', 'l'], ['i', 'Item /<br>descrição', 'l'], ['pg', 'Previsão de<br>pagamentos', 'l'], ['vo', 'Valor<br>original', 'r'], ['vn', 'Valor<br>negociado', 'r'], ['pago', 'Valor<br>pago', 'r'], ['sd', 'Saldo a<br>pagar', 'r'], ['ec', 'Economia<br>real R$', 'r'], ['ecp', '%', 'r'], ['et', 'Economia<br>teórica R$', 'r'], ['etp', '%', 'r']];
  const cel = (x, k) => k == 'k' ? x.k + 1 : k == 'pg' ? dmy(x.dt) : ['ecp', 'etp'].includes(k) ? p(x[k]) : ['vo', 'vn', 'pago', 'sd', 'ec', 'et'].includes(k) ? f(x[k]) : esc(x[k] || '');
  function proj() {
    const C = calc();
    return `<div class="flex justify-end"><span id="reidi-n" class="text-xs text-slate-500"></span></div><div id="reidi-t"></div><style>
.reidi-projecao{table-layout:fixed;min-width:1164px;font-size:11px;line-height:1.4}
.reidi-projecao th,.reidi-projecao td{padding-left:6px;padding-right:6px}
/* cabeçalho (pedido AE): cada título em até 2 linhas, uma palavra embaixo da outra, e TODOS alinhados pela última linha; o botão de ordenar fica num canto fixo à direita (não empurra o texto para uma 3ª linha) */
.reidi-projecao th{position:relative;padding-right:26px;font-size:10px;line-height:1.35;white-space:nowrap;vertical-align:bottom}
.reidi-projecao th .report-sort{position:absolute;right:4px;bottom:4px;margin:0;min-width:20px;height:22px}
.reidi-projecao td{white-space:nowrap;vertical-align:top}
.reidi-projecao td[data-col="f"],.reidi-projecao td[data-col="i"]{white-space:normal;overflow-wrap:anywhere}
</style>`
  }
  function tbl() {
    const el = document.getElementById('reidi-t'); if (!el || !B) return; const C = calc(), r = linhas(C), t = { vo: sum(r, 'vo'), vn: sum(r, 'vn'), pago: RDB.r2(r.reduce((n, x) => n + RDB.c(x.pago), 0)), sd: RDB.r2(r.reduce((n, x) => n + RDB.c(x.sd), 0)), ec: sum(r, 'ec'), et: sum(r, 'et') };
    el.innerHTML = `<div class="card p-0 overflow-auto" style="padding:0;max-height:66vh"><table class="w-full reidi-projecao"><colgroup>${COLS.map(c => `<col style="width:${({ k: 56, f: 124, i: 150, pg: 116, vn: 106, et: 104, ecp: 54, etp: 54 })[c[0]] || 100}px">`).join('')}</colgroup><thead class="sticky top-0 bg-slate-100 dark:bg-slate-800 text-xs uppercase text-slate-500"><tr>${COLS.map(c => `<th class="px-3 py-2 ${c[2] == 'r' ? 'text-right' : 'text-left'} cursor-pointer select-none${c[0] == 'sd' ? ' ' + CSA.h : ''}" onclick="reidi.s('${c[0]}')">${c[1]}${SK == c[0] ? (SD > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>
    <tbody>${r.map(x => `<tr class="border-t border-slate-200 dark:border-slate-800 ">${COLS.map(c => `<td class="px-3 py-1.5 ${c[2] == 'r' ? 'text-right' : ''} ${c[0] == 'ec' || c[0] == 'ecp' ? RDB.cor(x.ec, x.et) : ''}${c[0] == 'sd' ? ' font-semibold ' + CSA.c + ' ' + CSA.t : ''}" data-col="${c[0]}"${c[0] == 'ec' || c[0] == 'ecp' ? ` title="${esc(RDB.dica(x.ec, x.et))}"` : ''}>${cel(x, c[0])}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${COLS.length}" class="px-3 py-6 text-center text-slate-500">Nenhuma compra encontrada.</td></tr>`}</tbody>
    <tfoot class="sticky bottom-0 bg-slate-100 dark:bg-slate-800 font-semibold"><tr><td class="px-3 py-2" colspan="4">TOTAL (${r.length})</td><td class="px-3 py-2 text-right">${f(t.vo)}</td><td class="px-3 py-2 text-right">${f(t.vn)}</td><td class="px-3 py-2 text-right" data-total="pago">${f(t.pago)}</td><td class="px-3 py-2 text-right ${CSA.h}" data-total="sd">${f(t.sd)}</td><td class="px-3 py-2 text-right ${RDB.cor(t.ec, t.et)}">${f(t.ec)}</td><td></td><td class="px-3 py-2 text-right">${f(t.et)}</td><td></td></tr></tfoot></table></div>`;
    const n = document.getElementById('reidi-n'); if (n) n.textContent = r.length + ' de ' + B.c.length + ' compras'
  }
  /* ---------- REIDI Realizado: o que foi PAGO de verdade (pagamentos parciais ou integrais) ----------
     Mostra as compras com pelo menos um pagamento registrado em "Projeção REIDI" (janela de Status = Pago: valor pago + data do pagamento), independentemente do horizonte.
     Pedido P: 4 cartões (Valor Original · Valor pago · Economia REIDI · Compras com pagamento; saíram "Total das compras" e "Saldo a pagar") e duas tabelas enxutas SEM a coluna do percentual:
       tabela 1 (por data do pagamento) = Data do pagamento · Nº pagamentos · Valor Original · Valor Pago REIDI · Economia R$;
       tabela 2 = Nº · Fornecedor · Pagamentos · Valor pago · Economia R$ · Nº pedido / NF. Pedido AC: UMA LINHA POR PAGAMENTO (antes era uma linha por compra, com as datas empilhadas na coluna Pagamentos):
       dois pagamentos do mesmo fornecedor — ou da mesma compra — em datas diferentes aparecem em linhas separadas, cada um com a sua data, o seu valor e a sua parte da economia.
     O filtro de mês olha a DATA DO PAGAMENTO. Valor original e economia são rateados pela parte paga (pago ÷ negociado); a conta fica em centavos e fecha exata quando a compra é quitada (RDB.realizados). */
  const cc = n => RDB.c(n), c2 = n => RDB.r2(n), SM = (a, g) => a.reduce((t, x) => t + g(x), 0);
  const pagos = () => RDB.realizadosFundidos(B.c), npag = ps => ps.filter(x => !RDB.semPag(x)).length; /* pedido BT: a retenção de impostos não é linha do Realizado (soma na linha do pagamento; o desconto, pedido CC, e a retenção contratual, pedido DA, também não); npag = nº de pagamentos */
  function rfiltro() {
    const q = N(RQ); return pagos().filter(x => (!RM || x.d.slice(0, 7) == RM) && (!q || N(x.c.f + ' ' + x.c.i + ' ' + x.c.ped + ' ' + x.c.rp + ' ' + x.c.cat).includes(q)))
      .sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.c.f < b.c.f ? -1 : a.c.f > b.c.f ? 1 : a.ce < b.ce ? -1 : a.ce > b.ce ? 1 : a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  }
  /* agrupa os pagamentos filtrados por compra (somas em centavos): só para CONTAR as compras (cartão "Compras com pagamento", texto da contagem e subtítulo do Excel); as tabelas listam os pagamentos um a um */
  function rcompras(ps) {
    const m = new Map(); ps.forEach(x => { let o = m.get(x.c.id); if (!o) { o = { c: x.c, ps: [], v: 0, vo: 0, ec: 0, et: 0 }; m.set(x.c.id, o) } o.ps.push(x); o.v += cc(x.v); o.vo += cc(x.vo); o.ec += cc(x.ec); o.et += cc(x.et) });
    return [...m.values()].sort((a, b) => { const u = a.ps[a.ps.length - 1].d, v = b.ps[b.ps.length - 1].d; return u < v ? -1 : u > v ? 1 : a.c.f < b.c.f ? -1 : a.c.f > b.c.f ? 1 : a.c.id < b.c.id ? -1 : 1 })
  }
  const mesLb = ym => ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][+ym.slice(5) - 1] + '/' + ym.slice(2, 4);
  function real() {
    const todos = pagos(), meses = [...new Set(todos.map(x => x.d.slice(0, 7)))].sort();
    if (!todos.length) return `<div class="card py-12 text-center"><div class="text-4xl mb-2">✅</div><p class="font-semibold">Nenhum pagamento registrado ainda</p><p class="text-sm text-slate-500 mt-1">Em <b>Projeção REIDI</b>, mude o Status da compra para “Pago”, informe o <b>valor pago</b> e a <b>data do pagamento</b> (pode ser só uma parte da compra): ele aparece aqui para todos.${RDB.PGok ? '' : ' <br><span class="text-amber-600">Antes, o administrador precisa rodar o SQL supabase/reidi-pagamentos.sql no Supabase.</span>'}</p></div>`;
    return `<div id="reidi-rk" class="grid grid-cols-1 sm:grid-cols-2 gap-3"></div>
    <div class="flex flex-wrap items-center gap-2"><select class="inp ${RM ? 'ring-2 ring-amber-500' : ''}" title="Filtra pela data do pagamento" onchange="reidi.rf('m',this.value)"><option value="">Todos os meses de pagamento</option>${meses.map(m => `<option value="${m}" ${m == RM ? 'selected' : ''}>${mesLb(m)}</option>`).join('')}</select>
    <input id="reidi-rq" class="inp w-64" placeholder="Buscar fornecedor, item, pedido…" value="${esc(RQ)}" oninput="reidi.rf('q',this.value)"><button id="reidi-rx" class="btn2" title="Baixa um Excel só com o que foi pago (os 2 cartões e as duas tabelas desta aba), do mês e da busca que estiverem escolhidos" onclick="reidi.xr()">⬇ Exportar Excel</button><span id="reidi-rn" class="text-xs text-slate-500 ml-auto"></span></div><div id="reidi-rt"></div>`
  }
  /* cartões do REIDI Realizado: recalculados a cada filtro (por isso ficam num bloco à parte, atualizado junto com as tabelas).
     rkpis() é a conta e o texto de cada cartão: a tela (rcards) e o Excel do REIDI Realizado (xlReal) usam a mesma lista, então os números nunca divergem. */
  function rkpis(ps, G) {
    const pv = SM(ps, x => cc(x.v)), vo = SM(ps, x => cc(x.vo)), ec = SM(ps, x => cc(x.ec));
    /* pedido P: Valor Original · Valor pago · Economia REIDI · Compras com pagamento (os cartões "Total das compras" e "Saldo a pagar" saíram) · pedido S: os cartões não têm mais legenda embaixo do valor */
    return [{ t: RM ? 'Valor pago · ' + mesLb(RM) : 'Valor pago', n: c2(pv), ic: 'envia', tom: 'ver' },
      { t: 'Economia REIDI', n: c2(ec), ic: 'sobe', tom: 'ver' }] /* pedido BT: o cartão "Nº de processos Compras" saiu */
  }
  function rcards(ps, G) {
    const kz = (t, v, sb, ic, tom, c) => CRT.kpi({ t, v, s: sb, c, ic, tom, mx: 1.15, tmx: '.9', cls: '!justify-start' }); /* justify-start + títulos de até 2 linhas: os valores ficam na mesma altura */
    return rkpis(ps, G).map(k => kz(k.t, k.int ? k.n : f(k.n), k.s, k.ic, k.tom)).join('')
  }
  /* os pagamentos filtrados somados por DATA DO PAGAMENTO (centavos): a tabela 1 da tela e a do Excel */
  function rpordata(ps) {
    const D = {}; ps.forEach(x => { const g = D[x.d] = D[x.d] || { d: x.d, n: 0, v: 0, vo: 0, ec: 0, et: 0 }; g.n += RDB.semPag(x) ? 0 : 1; g.v += cc(x.v); g.vo += cc(x.vo); g.ec += cc(x.ec); g.et += cc(x.et) });
    return Object.values(D).sort((a, b) => a.d < b.d ? -1 : 1)
  }
  /* pedido BJ: as duas tabelas do REIDI Realizado mostram no máximo 7 LINHAS (RLIM) de uma vez; passando disso, rolam por dentro do cartão, com o cabeçalho e o TOTAL fixos (sticky) — as 7 linhas ficam inteiras à vista, sem a 8ª aparecendo pela metade.
     A altura é MEDIDA (cabeçalho + 7 linhas reais + TOTAL + borda), não fixada em px/rem, porque o cabeçalho cresce com o botão de ordenar e as linhas com a fonte do navegador. Até 7 linhas a tabela não é limitada (o cartão encolhe ao conteúdo). */
  const RLIM = 7;
  function rlim() {
    const raiz = document.getElementById('reidi-rt'); if (!raiz || !raiz.querySelectorAll) return;
    raiz.querySelectorAll('[data-lim]').forEach(w => {
      const t = w.querySelector('table'), rs = t && t.tBodies[0] ? [...t.tBodies[0].rows] : [], n = +w.dataset.lim || RLIM;
      if (!t || rs.length <= n) return;
      const ex = w.offsetHeight - w.clientHeight, cab = t.tHead ? t.tHead.getBoundingClientRect().height : 0, rod = t.tFoot ? t.tFoot.getBoundingClientRect().height : 0, cor = rs[n - 1].getBoundingClientRect().bottom - rs[0].getBoundingClientRect().top;
      if (cor > 0) w.style.maxHeight = (cab + cor + rod + ex).toFixed(2) + 'px'   /* sem arredondar para cima: sobraria uma fatia da 8ª linha à mostra */
    })
  }
  let rlimOuve = false;
  /* chamada depois de desenhar as tabelas (só no navegador): mede já e de novo depois do 1º quadro — o botão de ordenar do cabeçalho é posto por tabelas_ordenacao.js logo após o desenho e aumenta o cabeçalho —; liga uma vez o ouvinte de redimensionamento */
  function rlimAgenda() {
    const raiz = document.getElementById('reidi-rt'); if (!raiz || !raiz.querySelectorAll) return;
    if (!rlimOuve) { rlimOuve = true; window.addEventListener('resize', () => { if (document.getElementById('reidi-rt')) rlim() }) }
    rlim(); requestAnimationFrame(rlim)
  }
  function rtbl() {
    const el = document.getElementById('reidi-rt'); if (!el || !B) return; const ps = rfiltro(), G = rcompras(ps);
    const kk = document.getElementById('reidi-rk'); if (kk) kk.innerHTML = rcards(ps, G);
    const bx = document.getElementById('reidi-rx'); if (bx) { bx.disabled = !ps.length; bx.title = ps.length ? 'Baixa um Excel só com o que foi pago (os 2 cartões e as duas tabelas desta aba), do mês e da busca que estiverem escolhidos' : 'Nenhum pagamento com esse filtro para exportar' }
    const DL = rpordata(ps), T = { n: npag(ps), v: SM(ps, x => cc(x.v)), vo: SM(ps, x => cc(x.vo)), ec: SM(ps, x => cc(x.ec)), et: SM(ps, x => cc(x.et)) },
      TC = { v: T.v }, th = (l, rt) => `<th class="px-3 py-2 ${rt ? 'text-right' : 'text-left'}">${l}</th>`, ecol = (a, b) => RDB.cor(c2(a), c2(b)), edica = (a, b) => esc(RDB.dica(c2(a), c2(b)));
    /* pedido P: as duas tabelas sem a coluna do percentual; tabela 1 com "Valor Original" e "Valor Pago REIDI"; tabela 2 só com Nº, Fornecedor, Pagamentos, Valor pago, Economia R$ e Nº pedido / NF · pedido AE: a coluna Pagamentos mostra SÓ a data (o valor já está em Valor pago) e ordena pela data completa (data-sort-value), não pelo dia do mês */
    el.innerHTML = `<div class="card p-0 overflow-auto mb-3 max-h-[60vh]" style="padding:0" data-lim="${RLIM}"><table class="w-full text-sm whitespace-nowrap" data-tab="rdata"><thead class="sticky top-0 bg-slate-100 dark:bg-slate-800 text-xs uppercase text-slate-500"><tr>${th('Data do pagamento')}${th('Nº pagamentos', 1)}${th('Valor Original', 1)}${th('Valor Pago REIDI', 1)}${th('Economia R$', 1)}</tr></thead>
    <tbody>${DL.map(g => `<tr class="border-t border-slate-200 dark:border-slate-800"><td class="px-3 py-1.5">${dmw(g.d)}</td><td class="px-3 py-1.5 text-right">${g.n}</td><td class="px-3 py-1.5 text-right">${f(c2(g.vo))}</td><td class="px-3 py-1.5 text-right font-medium">${f(c2(g.v))}</td><td class="px-3 py-1.5 text-right ${ecol(g.ec, g.et)}" title="${edica(g.ec, g.et)}">${f(c2(g.ec))}</td></tr>`).join('') || '<tr><td colspan="5" class="px-3 py-4 text-center text-slate-500">Nenhum pagamento com esse filtro.</td></tr>'}</tbody>
    ${DL.length > 1 ? `<tfoot class="sticky bottom-0 bg-slate-100 dark:bg-slate-800 font-semibold"><tr><td class="px-3 py-2">TOTAL</td><td class="px-3 py-2 text-right">${T.n}</td><td class="px-3 py-2 text-right">${f(c2(T.vo))}</td><td class="px-3 py-2 text-right">${f(c2(T.v))}</td><td class="px-3 py-2 text-right ${ecol(T.ec, T.et)}" title="${edica(T.ec, T.et)}">${f(c2(T.ec))}</td></tr></tfoot>` : ''}</table></div>
    <div class="card p-0 overflow-auto max-h-[60vh]" style="padding:0" data-lim="${RLIM}"><table class="w-full text-sm whitespace-nowrap" data-tab="rcompra"><thead class="sticky top-0 bg-slate-100 dark:bg-slate-800 text-xs uppercase text-slate-500"><tr>${th('Nº')}${th('Fornecedor')}${th('Pagamentos')}${th('Valor pago', 1)}${th('Economia R$', 1)}${th('Nº pedido / NF')}</tr></thead>
    <tbody>${ps.map((y, i) => { const x = y.c, e = cc(y.ec), et = cc(y.et); return `<tr class="border-t border-slate-200 dark:border-slate-800 align-top" data-id="${x.id}"><td class="px-3 py-1.5">${i + 1}</td><td class="px-3 py-1.5">${esc(x.f)}</td>
      <td class="px-3 py-1.5" data-c="pagtos" data-sort-value="${y.d}">${dm(y.d)}/${y.d.slice(2, 4)}${RDB.ehRet(y) ? ' <span data-ret class="ml-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300" title="Retenção de impostos: parte da NF quitada sem pagamento ao fornecedor (os impostos foram retidos)">retenção de impostos</span>' : RDB.ehDesc(y) ? ' <span data-desc class="ml-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-violet-500/15 text-violet-700 dark:text-violet-300" title="Desconto: parte da NF quitada sem pagamento ao fornecedor (o fornecedor concedeu desconto)">desconto</span>' : RDB.ehRC(y) ? ' <span data-rc class="ml-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-teal-500/15 text-teal-700 dark:text-teal-300" title="Retenção contratual: parte da NF quitada sem pagamento ao fornecedor (retida em garantia do contrato)">retenção contratual</span>' : ''}</td>
      <td class="px-3 py-1.5 text-right font-medium" data-c="pago">${f(c2(cc(y.v)))}</td>
      <td class="px-3 py-1.5 text-right ${ecol(e, et)}" title="${edica(e, et)}">${f(c2(e))}</td><td class="px-3 py-1.5">${esc(x.ped) || '-'}</td></tr>` }).join('') || '<tr><td colspan="6" class="px-3 py-6 text-center text-slate-500">Nenhuma compra com pagamento encontrada.</td></tr>'}</tbody>
    <tfoot class="sticky bottom-0 bg-slate-100 dark:bg-slate-800 font-semibold"><tr><td class="px-3 py-2" colspan="3">TOTAL (${ps.length})</td><td class="px-3 py-2 text-right" data-t="pago">${f(c2(TC.v))}</td><td class="px-3 py-2 text-right ${ecol(T.ec, T.et)}" title="${edica(T.ec, T.et)}">${f(c2(T.ec))}</td><td></td></tr></tfoot></table></div>`;
    rlimAgenda();
    const n = document.getElementById('reidi-rn'); if (n) n.textContent = G.length + ' de ' + new Set(pagos().map(x => x.c.id)).size + ' compras com pagamento · ' + npag(ps) + ' pagamento(s)'
  }
  /* ---------- Excel do REIDI Realizado (botão "⬇ Exportar Excel" da aba) ----------
     Só o que foi PAGO: as mesmas contas e a mesma ordem da tela (rfiltro/rcompras/rpordata/rkpis), do mês de pagamento e da busca que estiverem escolhidos (o subtítulo do arquivo diz qual).
     Aba "REIDI Realizado" = os 2 cartões + "Pagamentos por data" (tabela 1) · aba "Compras com pagamento" = tabela 2, UMA LINHA POR PAGAMENTO (pedido AC): a data do pagamento fica numa coluna PRÓPRIA (data de verdade do Excel, pedido AD — dá para filtrar por ano/mês/dia) e o valor na coluna Valor pago.
     Valores em reais ao centavo (RDB.r2), totais por fórmula; mesmo padrão visual dos outros Excel do REIDI (js/core/xlsx_rel.js). */
  async function xlReal() {
    if (!B) return;
    try {
      const ps = rfiltro(); if (!ps.length) return;
      const E = XR, c = E.C, G = rcompras(ps), DL = rpordata(ps), K = rkpis(ps, G), wb = XP.book({ titulo: 'REIDI · REIDI Realizado' }), sd = E.serial, rod = 'Consórcio Santa Dulce · REIDI · REIDI Realizado',
        sub = 'Pagamentos registrados em Projeção REIDI · ' + (RM ? 'pagamentos de ' + mesLb(RM) : 'todos os meses de pagamento') + (RQ.trim() ? ' · busca: “' + RQ.trim() + '”' : '') + ' · ' + G.length + ' compra(s) · ' + npag(ps) + ' pagamento(s) · Gerado em ' + E.hoje();
      /* aba 1: cartões + pagamentos por data */
      const R0 = wb.sheet('REIDI Realizado', { tab: c.navy, grid: false, sel: true, rod, zoom: 90 });
      for (let i = 0; i < 8; i++) R0.width(2 + i, 18);
      let r = E.cab(R0, 9, { titulo: 'REIDI Realizado · o que foi pago', sub });
      const cor = [c.line, c.blue, c.grn, c.line], vc = [c.ink, null, null, c.ink];
      K.forEach((k, i) => E.kpi(R0, r, 2 + 2 * i, { w: 2, rows: 3, hs: [20, 17, 17], label: k.t.toUpperCase(), v: k.n, nf: k.int ? 'int' : 'moedaZ', cor: cor[i], vc: vc[i] || undefined, sz: 16 }));
      r += 3; R0.height(r, 8); r++;
      r = E.sec(R0, r, 2, 9, 'Pagamentos por data');
      const T1 = E.tabela(R0, r, 2, [{ h: 'DATA DO PAGAMENTO', g: g => sd(g.d), nf: 'data', tot: 'TOTAL' }, { h: 'Nº PAGAMENTOS', g: g => g.n, nf: 'int', al: 'center', tot: 'sum', tal: 'center' }, { h: 'VALOR ORIGINAL', g: g => c2(g.vo), nf: 'moeda', tot: 'sum' },
        { h: 'VALOR PAGO REIDI', g: g => c2(g.v), nf: 'moeda', tot: 'sum', b: 1 }, { h: 'ECONOMIA R$', g: g => c2(g.ec), nf: 'moeda', tot: 'sum', c: c.grn, b: 1 }], DL, { hh: 30, cent: true, total: DL.length > 1 });
      /* aba 2: uma linha por pagamento (a mesma lista e a mesma ordem da tela) */
      const D2 = E.dados(wb, 'Compras com pagamento', { titulo: 'REIDI Realizado · compras com pagamento', sub, rod, rows: ps, fz: 2, cent: true,
        cols: [{ h: 'Nº', g: (y, i) => i + 1, nf: 'int', al: 'center', tot: 'TOTAL (' + ps.length + ')' }, { h: 'FORNECEDOR', g: y => short(y.c.f), w: 1, maxW: 38 }, { h: 'DATA DO PAGAMENTO', g: y => sd(y.d), nf: 'data', al: 'center' },
          ...(ps.some(y => RDB.semPag(y)) ? [{ h: 'TIPO', g: y => RDB.ehRet(y) ? 'Retenção de impostos' : RDB.ehDesc(y) ? 'Desconto' : RDB.ehRC(y) ? 'Retenção contratual' : 'Pagamento', w: 1, maxW: 24 }] : []), /* pedido BS: só aparece quando há retenção de impostos (ou, pedido CC, desconto; pedido DA, retenção contratual) entre os lançamentos filtrados */
          { h: 'VALOR PAGO', g: y => c2(cc(y.v)), nf: 'moeda', tot: 'sum', b: 1 }, { h: 'ECONOMIA R$', g: y => c2(cc(y.ec)), nf: 'moeda', tot: 'sum', c: c.grn, b: 1 }, { h: 'Nº PEDIDO / NF', g: y => y.c.ped || '-', w: 1, maxW: 24 }] });
      await saveAs('reidi_realizado' + (RM ? '_' + RM : '') + '.xlsx', await wb.save())
    } catch (e) { MSG = '⚠ Não consegui gerar o Excel: ' + (e.message || e); ERR = true; render() }
  }
  /* ---------- Resumo "A pagar aos fornecedores" (clique numa coluna dos gráficos) ----------
     Clicar numa coluna do gráfico "A pagar por quinzena" (Resumo Executivo) ou "Sem REIDI × Com REIDI" (Análise Financeira) — ou num dos botões logo abaixo do gráfico, que fazem o mesmo para quem usa
     teclado ou leitor de tela — abre a janela com o que há a pagar aos fornecedores naquela quinzena (a data de pagamento do calendário). Por fornecedor: valor negociado (o mesmo valor da coluna),
     já pago e SALDO A PAGAR (= negociado − pagamentos registrados em Projeção REIDI); clicando no fornecedor aparecem as compras dele. Contas em centavos (RDB.c / RDB.r2).
     Só usa o que o relatório já carrega (compras e pagamentos): nada novo no banco, vale para quem vê o relatório. A janela se atualiza sozinha junto com o relatório (tempo real). */
  const ALT = s => (s == 'fin' ? 'Gráfico de colunas: valor sem REIDI e com REIDI por quinzena.' : 'Gráfico de colunas: valor a pagar (já descontados os pagamentos lançados) e economia REIDI por quinzena.') + ' Os botões logo abaixo do gráfico abrem o resumo do que há a pagar aos fornecedores em cada quinzena.',
    apChips = (src, gs) => gs.length ? `<div class="flex flex-wrap items-center gap-1.5 mt-2" data-ap="botoes"><span class="text-xs text-slate-500 mr-1">👆 Clique em uma coluna do gráfico (ou use os botões) para ver o que há a pagar a cada fornecedor:</span>${gs.map(g => `<button type="button" class="px-2.5 py-1 rounded-md text-xs font-medium border border-indigo-500/30 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-500/20" data-pg="${g.pg}" title="Ver o que há a pagar aos fornecedores · ${esc(g.t)}" onclick="reidi.ap('${src}','${g.pg}')">${esc(g.t)}</button>`).join('')}</div>` : '';
  /* torna as colunas de um gráfico clicáveis: o clique (ou toque) em qualquer ponto da faixa de uma quinzena — as colunas, o espaço acima delas e o nome da quinzena embaixo — abre o resumo dela.
     A legenda e as margens não contam. chaves[i] = data de pagamento da quinzena da i-ésima posição do eixo. */
  function clicavel(id, chaves, src) {
    const cv = document.getElementById(id), ch = CH[id]; if (!cv || !ch) return;
    const qual = ev => {   /* posição da quinzena sob o ponteiro, ou -1 */
      const a = ch.chartArea, sx = ch.scales && ch.scales.x; if (!a || !sx || !chaves.length) return -1;
      const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
      if (!(x >= sx.left && x < sx.right && y >= a.top && y <= sx.bottom)) return -1;
      return Math.min(chaves.length - 1, Math.floor((x - sx.left) / ((sx.right - sx.left) / chaves.length)))
    };
    cv.addEventListener('click', ev => { const i = qual(ev); if (i >= 0) apAbre(src, chaves[i]) });
    cv.addEventListener('mousemove', ev => { cv.style.cursor = qual(ev) >= 0 ? 'pointer' : '' });
    cv.addEventListener('mouseleave', () => { cv.style.cursor = '' })
  }
  /* compras da quinzena aberta: src 'res' = Resumo Executivo (calc().G, só o período) · 'fin' = Análise Financeira (fdados().GP, período ou toda a base) */
  const apItens = () => { const C = calc(), D = AP.src == 'fin' ? fdados(C).GP.find(g => g.k == AP.key) : C.G.find(g => g.pg == AP.key); return D ? D.it.filter(x => x.rs.vn > 0) : [] };
  /* agrupa por fornecedor (o nome como foi lançado, igual ao quadro de fornecedores do Resumo); tudo em centavos. Maior saldo a pagar primeiro. */
  function apAgrega(it) {
    const m = new Map(); it.forEach(x => { let o = m.get(fk(x.f)); if (!o) { o = { f: x.f, n: 0, vn: 0, pago: 0, sd: 0, it: [] }; m.set(fk(x.f), o) } o.n++; o.vn += cc(x.vn); o.pago += cc(x.pago); o.sd += cc(x.sd); o.it.push(x) });
    const L = [...m.values()].sort((a, b) => b.sd - a.sd || b.vn - a.vn || (a.f < b.f ? -1 : a.f > b.f ? 1 : 0)); L.forEach(o => o.it.sort((a, b) => a.dt < b.dt ? -1 : a.dt > b.dt ? 1 : a.k - b.k));
    return { L, n: it.length, vn: SM(L, o => o.vn), pago: SM(L, o => o.pago), sd: SM(L, o => o.sd) }
  }
  function apHtml() {
    const C = calc(), q = C.q, key = AP.key, it = apItens(), A = apAgrega(it), d = +key.slice(8), mm = key.slice(5, 7), R = c => f(c2(c)), s = n => n == 1 ? '' : 's',
      quinz = (d <= q.d1 ? '1ª' : '2ª') + ' quinzena', per = d <= q.d1 ? `01/${mm} – ${pad(q.d1)}/${mm}` : `${pad(q.d1 + 1)}/${mm} – ${pad(eom(key))}/${mm}`, mp = motivo(key), sp = mp ? antDU(key) : '',
      fechar = '<button type="button" class="btn" onclick="reidi.apFecha()">Fechar</button>',
      cab = `<div id="rap" role="dialog" aria-modal="true" aria-labelledby="rap-t" data-src="${AP.src}" data-pg="${key}"><div class="flex items-start gap-3"><div class="mr-auto min-w-0"><h2 id="rap-t" class="text-lg font-bold leading-tight">A pagar aos fornecedores</h2></div>
        <button type="button" id="rap-x" class="btn2 !py-1 !px-2.5" aria-label="Fechar" onclick="reidi.apFecha()">✕</button></div>`;
    if (!A.n) return cab + `<p class="text-sm text-slate-500 py-8 text-center" data-ap="vazio">Nenhuma compra a pagar nesta quinzena.</p><div class="flex justify-end">${fechar}</div></div>`;
    const ec = SM(it, x => cc(x.ec)), et = SM(it, x => cc(x.et)), todos = A.L.every(o => AP.ex.has(o.f)), TD = 'px-2.5 py-1.5 text-right tabular-nums whitespace-nowrap', th = (l, r) => `<th class="px-2.5 py-1.5 ${r ? 'text-right' : 'text-left'}">${l}</th>`,
      tile = (k, t, v, sub, cls) => `<div data-k="${k}" class="rounded-lg px-3 py-2 min-w-0 ${k == 'apagar' ? 'bg-indigo-500/10 border border-indigo-500/40' : 'bg-slate-500/10'}"><div class="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">${t}</div><div class="text-lg font-bold tabular-nums whitespace-nowrap ${cls || ''}">${v}</div><div class="text-[11px] text-slate-500">${sub}</div></div>`,
      linha = o => {
        const ab = AP.ex.has(o.f), pc = A.sd > 0 ? o.sd / A.sd : 0,
          det = o.it.map(x => `<tr class="border-t border-slate-200/70 dark:border-slate-700/60" data-id="${esc(x.id)}"><td class="px-2 py-1 text-slate-500">${x.k + 1}</td><td class="px-2 py-1 max-w-[240px] truncate" title="${esc(x.i)}">${esc(x.i) || '—'}</td><td class="px-2 py-1">${esc(x.cat)}</td><td class="px-2 py-1">${esc(x.ped) || '-'}</td><td class="px-2 py-1">${dm(x.dt)}/${x.dt.slice(2, 4)}</td><td class="px-2 py-1 text-right tabular-nums">${f(x.vn)}</td><td class="px-2 py-1 text-right tabular-nums">${cc(x.pago) ? f(x.pago) : '—'}</td><td class="px-2 py-1 text-right tabular-nums font-medium">${cc(x.sd) ? f(x.sd) : '—'}</td><td class="px-2 py-1 ${x.st == 'Pago' ? 'text-emerald-600 dark:text-emerald-400' : x.st == 'Parcial' ? 'text-sky-700 dark:text-sky-300' : 'text-slate-500'}">${x.st == 'Parcial' ? 'Parcial · ' + p(x.pf) : x.st}</td></tr>`).join('');
        return `<tr class="border-t border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-500/5" data-f="${esc(o.f)}" onclick="reidi.apF(this)"><td class="px-2.5 py-1.5 max-w-[280px]"><button type="button" class="flex items-center gap-1.5 w-full text-left font-medium" aria-expanded="${ab}" onclick="event.stopPropagation();reidi.apF(this)"><span aria-hidden="true" class="text-slate-400 w-3 shrink-0">${ab ? '▾' : '▸'}</span><span class="truncate" title="${esc(o.f)}">${esc(o.f)}</span></button></td>
          <td class="${TD}" data-c="n">${o.n}</td><td class="${TD}" data-c="vn">${R(o.vn)}</td><td class="${TD}" data-c="pago">${o.pago ? R(o.pago) : '—'}</td><td class="${TD} font-semibold" data-c="sd">${o.sd ? R(o.sd) : '<span class="text-emerald-600 dark:text-emerald-400 font-medium">quitado</span>'}</td>
          <td class="${TD}" data-c="pct"><div class="flex items-center justify-end gap-2"><span>${A.sd > 0 ? p(pc) : '—'}</span><span class="hidden sm:block w-14 h-1.5 rounded bg-slate-500/20 overflow-hidden" aria-hidden="true"><span class="block h-full bg-indigo-500" style="width:${(pc * 100).toFixed(1)}%"></span></span></div></td></tr>
          <tr class="${ab ? '' : 'hidden'}" data-d="${esc(o.f)}"><td colspan="6" class="px-2.5 pb-2 bg-slate-500/5"><div class="overflow-x-auto"><table class="w-full text-xs whitespace-nowrap" data-tab="ap-det"><thead class="text-left uppercase text-slate-500"><tr><th class="px-2 py-1">Nº</th><th class="px-2 py-1">Item / descrição</th><th class="px-2 py-1">Categoria</th><th class="px-2 py-1">Pedido</th><th class="px-2 py-1">Data prevista</th><th class="px-2 py-1 text-right">Negociado</th><th class="px-2 py-1 text-right">Pago</th><th class="px-2 py-1 text-right">A pagar</th><th class="px-2 py-1">Situação</th></tr></thead><tbody>${det}</tbody></table></div></td></tr>`
      };
    return cab + `<div class="grid grid-cols-2 gap-2 mt-3">${tile('apagar', 'A pagar', R(A.sd), '', 'text-indigo-600 dark:text-indigo-300')}${tile('forn', 'Nº de processos Compras', A.n, '')}</div>
      <div class="flex items-center gap-2 mt-3 mb-1.5"><h3 class="text-sm font-semibold mr-auto">Por fornecedor <span class="font-normal text-slate-500">· maior valor a pagar primeiro</span></h3><button type="button" id="rap-todos" class="btn2 !py-1 !text-xs" onclick="reidi.apX()">${todos ? 'Recolher tudo' : 'Expandir tudo'}</button></div>
      <div id="rap-sc" class="overflow-auto rounded-lg border border-slate-200 dark:border-slate-800" style="max-height:44vh"><table class="w-full text-sm" data-tab="ap"><thead class="sticky top-0 bg-slate-100 dark:bg-slate-800 text-xs uppercase text-slate-500"><tr>${th('Fornecedor')}${th('Compras', 1)}${th('Valor negociado', 1)}${th('Pago', 1)}${th('A pagar', 1)}${th('% do a pagar', 1)}</tr></thead>
        <tbody>${A.L.map(linha).join('')}</tbody>
        <tfoot class="sticky bottom-0 bg-slate-100 dark:bg-slate-800 font-semibold"><tr><td class="px-2.5 py-1.5">TOTAL (${A.L.length} fornecedor${A.L.length == 1 ? '' : 'es'})</td><td class="${TD}">${A.n}</td><td class="${TD}">${R(A.vn)}</td><td class="${TD}">${A.pago ? R(A.pago) : '—'}</td><td class="${TD}">${R(A.sd)}</td><td class="${TD}">${A.sd > 0 ? p(1) : '—'}</td></tr></tfoot></table></div>
      <p class="text-xs text-slate-500 mt-2">A pagar = valor negociado (com REIDI) − pagamentos já registrados em Projeção REIDI. Clique no fornecedor para ver as compras dele.</p>
      <div class="flex flex-wrap justify-end gap-2 mt-3"><button type="button" class="btn2" onclick="reidi.apGo()">Abrir na Projeção de Compras</button>${fechar}</div></div>`
  }
  /* desenha a janela; ao atualizar (dados novos) mantém a posição da rolagem, o que estava aberto e o foco */
  function apDesenha(abrir) {
    if (!AP) return; if (!B) { apFecha(); return } const md = document.getElementById('md'), b = document.getElementById('mdb');
    if (!abrir && (!document.getElementById('rap') || md.classList.contains('hidden'))) { AP = null; return }   /* outra janela ocupou o lugar, ou esta foi fechada por outro caminho */
    const a = document.activeElement, dentro = !abrir && !!(a && a.closest && a.closest('#rap')), tr = dentro ? a.closest('tr[data-f]') : null, fid = dentro && a.id ? a.id : '', ff = tr ? tr.dataset.f : null,
      sc = document.getElementById('rap-sc'), t0 = b.scrollTop, s0 = sc ? sc.scrollTop : 0, h = apHtml();
    if (abrir) { mo(h); b.style.maxWidth = '64rem' } else { b.innerHTML = h; b.scrollTop = t0; const n = document.getElementById('rap-sc'); if (n) n.scrollTop = s0 }
    if (fid) { const e = document.getElementById(fid); if (e) e.focus() } else if (ff != null) { const r = [...b.querySelectorAll('tr[data-f]')].find(x => x.dataset.f == ff), bt = r && r.querySelector('button'); if (bt) bt.focus() }
  }
  function apAbre(src, key) {
    if (!B || !/^\d{4}-\d{2}-\d{2}$/.test(key || '')) return;
    AP = { src: src == 'fin' ? 'fin' : 'res', key, ex: new Set(), volta: document.activeElement }; apDesenha(true); const x = document.getElementById('rap-x'); if (x) x.focus()
  }
  function apFecha() { const v = AP && AP.volta; AP = null; closeMd(); if (v && v !== document.body && document.contains(v) && v.focus) try { v.focus() } catch (e) { } }
  /* abre/fecha as compras de um fornecedor sem redesenhar (a rolagem fica onde está) */
  function apF(el) {
    const tr = el && el.closest && el.closest('tr[data-f]'); if (!tr || !AP) return; const k = tr.dataset.f, ab = !AP.ex.has(k), det = tr.nextElementSibling, bt = tr.querySelector('button[aria-expanded]');
    if (ab) AP.ex.add(k); else AP.ex.delete(k); if (det) det.classList.toggle('hidden', !ab); if (bt) { bt.setAttribute('aria-expanded', ab); if (bt.firstElementChild) bt.firstElementChild.textContent = ab ? '▾' : '▸' }
    const A = apAgrega(apItens()), t = document.getElementById('rap-todos'); if (t) t.textContent = A.L.every(o => AP.ex.has(o.f)) ? 'Recolher tudo' : 'Expandir tudo'
  }
  function apX() { if (!AP) return; const A = apAgrega(apItens()); AP.ex = A.L.every(o => AP.ex.has(o.f)) ? new Set() : new Set(A.L.map(o => o.f)); apDesenha() }
  /* leva para a Projeção de Compras já filtrada nesta quinzena (data de pagamento); na Análise Financeira com "Toda a base" inclui também as compras fora do período */
  function apGo() { if (!AP) return; const it = apItens(); if (it.length) { const ds = it.map(x => x.dt).sort(); P.de = ds[0]; P.ate = ds[ds.length - 1]; salva() } AP = null; closeMd(); tab = 'proj'; tela() }
  document.addEventListener('keydown', e => { const m = document.getElementById('md'); if (e.key == 'Escape' && AP && m && !m.classList.contains('hidden') && document.getElementById('rap')) { e.stopPropagation(); apFecha() } });

  function render() {
    Object.values(CH).forEach(c => c.destroy()); CH = {};
    if (tab == 'transf' && !soAdm()) tab = 'res'; /* aba exclusiva do administrador */
    VIEW.classList.toggle('max-w-7xl', !(B && tab == 'proj')); VIEW.classList.toggle('max-w-screen-2xl', !!(B && tab == 'proj')); /* pedido X: a aba Projeção de Compras fica mais larga (1536px em vez de 1280px) para a tabela caber inteira */
    VIEW.innerHTML = head() + (B ? tabs() + (tab == 'res' ? resumo() : tab == 'transf' ? transf() : tab == 'fin' ? fin() : tab == 'real' ? real() : proj()) : vazio());
    if (B) { if (tab == 'res') graficos(); else if (tab == 'transf') { } else if (tab == 'fin') { gfin(); ftbl() } else if (tab == 'real') rtbl(); else tbl() }
    apDesenha()
  }

  /* ---------- dados do Supabase (lançamentos + parâmetros) ---------- */
  const mes1 = () => RDB.hoje().slice(0, 8) + '01';
  function montar() {
    const C = RDB.cfg(), ae = RDB.L.map(x => x.ae).concat(RDB.Ct ? [RDB.Ct] : []).filter(Boolean).sort().pop();
    B = RDB.ok ? { v: 3, doc: C.doc, ref: C.ref, hor: C.hor, saldo: C.saldo, resp: C.resp, c: RDB.L.filter(x => x.dt).map(x => ({ ...x })) } : null;
    META = ae ? BASE.fdh(ae) : ''; const k = RDB.Ct || 'sem-config'; if (P.bst && P.bst != k) limpa(); P.bst = k; salva()
  }
  let PEND = false;
  function atual() {
    montar(); if (VIEW.classList.contains('hidden')) return; const a = document.activeElement;
    if (a && VIEW.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) { PEND = true; return } render()
  }
  async function nuvem() {
    try { ERR = false; await RDB.carregar(); montar(); render() } catch (e) { MSG = 'Não consegui carregar o REIDI: ' + (e.message || e) + '. Confira se o SQL supabase/reidi-lancamentos.sql foi executado.'; ERR = true; render() }
  }
  try { RDB.on(atual, () => !VIEW.classList.contains('hidden')); VIEW.addEventListener('focusout', () => { if (PEND) setTimeout(() => { const a = document.activeElement; if (PEND && !(a && VIEW.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName))) { PEND = false; render() } }, 80) }) } catch (e) { }

  /* ---------- Excel ---------- */
  /* Excel formatado no tema azul do Consórcio, com duas abas (pedido AK): Projeção por Período (quadro por quinzena, a tabela começa logo abaixo do título) e Projeção de Compras (uma linha por compra com saldo a pagar).
     Não há aba de resumo nem bloco de parâmetros: as colunas calculadas da Projeção de Compras (% PIS/COFINS aplicado, alíquota de referência, economia teórica R$ e %) levam o fator de 90% e as alíquotas escritos na própria fórmula,
     e a planilha traz também o valor já calculado (o mesmo da tela), então abre certo em qualquer leitor e continua recalculando se o valor original ou o negociado forem editados */
  async function xl() {
    if (!B) return;
    try {
      const E = XR, c = E.C, C = calc(), q = C.q, wb = XP.book({ titulo: 'REIDI · Projeção Mensal de Compras' }), sd = E.serial;
      const sub = 'Documento nº ' + B.doc + ' · Referência ' + br(q.ref) + ' · Horizonte de ' + q.hor + ' dias (até ' + br(C.fim) + ') · Gerado em ' + E.hoje(), rod = 'Consórcio Santa Dulce · REIDI · Projeção Mensal de Compras';
      const FAT = RDB.FATOR, AA = RDB.ALIQ[0], AB = RDB.ALIQ[1], LIM = RDB.LIM, /* mesmas constantes do cálculo reverso da tela (reidi_dados.js, ident/teor) */
        paF = (r, i, L) => `IF(${L.vo}${r}=0,0,(${L.vo}${r}-${L.vn}${r})/(${L.vo}${r}*${FAT}))`, alF = (r, i, L) => `IF(${L.pa}${r}>=${LIM},${AB},${AA})`, etF = (r, i, L) => `${L.vo}${r}*${L.al}${r}*${FAT}`,
        ecF = (r, i, L) => `${L.vo}${r}-${L.vn}${r}`, pcF = (r, i, L) => `IF(${L.vo}${r}=0,0,${L.ec}${r}/${L.vo}${r})`;

      /* ---- Projeção por Período (quadro por quinzena; o cabeçalho da tabela fica na linha 7) ---- */
      const P1 = E.dados(wb, 'Projeção por Período', { titulo: 'Projeção por período · pagamentos e transferências', sub, rod, rows: C.G, hh: 34,
        cols: [{ h: 'PERÍODO', g: g => g.q + ' (' + g.per + ')', tot: 'TOTAL', b: 1 }, { h: 'PAGAMENTO EM', g: g => sd(g.pg), nf: 'data' }, { h: 'TRANSFERIR ATÉ', g: g => sd(g.tr), nf: 'data' }, { h: 'Nº DE COMPRAS', g: g => g.n, nf: 'int', tot: 'sum', k: 'n' }, { h: 'VALOR DAS COMPRAS', g: g => g.vn, nf: 'moeda', tot: 'sum', k: 'vn' }, { h: 'ECONOMIA REIDI REAL', g: g => g.ec, nf: 'moeda', tot: 'sum', k: 'ec' }, { h: 'ECONOMIA REIDI TEÓRICA', g: g => g.et, nf: 'moeda', tot: 'sum', k: 'et' }, { h: 'A TRANSFERIR', g: g => g.tf, nf: 'moeda', tot: 'sum', k: 'tf' }] });
      P1.ws.o.sel = true;

      /* ---- Projeção de Compras (a linha TOTAL traz só os valores em R$, sem percentuais) ---- */
      const LN = linhas(C);
      E.dados(wb, 'Projeção de Compras', { titulo: 'Projeção de compras · detalhamento', sub: LN.length + ' compra(s) com saldo a pagar' + (perOn() ? ' dentro do período' : '') + ' · ' + E.hoje(), rod, rows: LN, fz: 2,
        cols: [{ h: 'Nº', g: x => x.k + 1, nf: 'int', al: 'center', tot: 'TOTAL' }, { h: 'FORNECEDOR', g: x => x.f, w: 1, maxW: 38 }, { h: 'ITEM / DESCRIÇÃO', g: x => x.i, w: 1, maxW: 48 }, { h: 'CATEGORIA', g: x => x.cat, w: 1, maxW: 28 }, { h: 'Nº PEDIDO / PROCESSO / NF', g: x => x.ped, w: 1, maxW: 24 },
          { h: 'DATA PREVISTA', g: x => sd(x.dt), nf: 'data' }, { h: 'PAGAMENTO', g: x => sd(x.pg), nf: 'data' }, { h: '% PIS/COFINS APLICADO (REVERSO)', g: x => x.pa, nf: 'pct2', al: 'center', k: 'pa', f: paF }, { h: 'ALÍQUOTA DE REFERÊNCIA', g: x => x.pc, nf: 'pct2', al: 'center', k: 'al', f: alF }, { h: 'RESPONSÁVEL', g: x => x.rp, w: 1, maxW: 26 },
          { h: 'VALOR ORIGINAL', g: x => x.vo, nf: 'moeda', tot: 'sum', k: 'vo' }, { h: 'VALOR NEGOCIADO COM O FORNECEDOR', g: x => x.vn, nf: 'moeda', tot: 'sum', k: 'vn' }, { h: 'VALOR PAGO', g: x => x.pago, nf: 'moeda', tot: 'sum', k: 'pago' }, { h: 'SALDO A PAGAR', g: x => x.sd, nf: 'moeda', tot: 'sum', k: 'sd' }, { h: 'ECONOMIA REAL R$', g: x => x.ec, nf: 'moeda', tot: 'sum', k: 'ec', f: ecF, c: c.grn, b: 1 }, { h: 'ECONOMIA REAL %', g: x => x.ecp, nf: 'pct', k: 'ecp', f: pcF },
          { h: 'ECONOMIA TEÓRICA R$', g: x => x.et, nf: 'moeda', tot: 'sum', k: 'et', f: etF }, { h: 'ECONOMIA TEÓRICA %', g: x => x.etp, nf: 'pct', k: 'etp', f: (r, i, L) => `IF(${L.vo}${r}=0,0,${L.et}${r}/${L.vo}${r})` }, { h: 'DATA BASE ATUALIZAÇÃO', g: x => sd(x.ba), nf: 'data' }] });

      await saveAs('reidi_projecao_compras.xlsx', await wb.save())
    } catch (e) { MSG = '⚠ Não consegui gerar o Excel: ' + (e.message || e); ERR = true; render() }
  }

  /* ---------- Termo para assinatura (PDF) — aqui, e só aqui, aparecem os responsáveis ---------- */
  function termo() {
    if (ROLE != 'admin' || !B) return; const R = B.resp || RESP0, d = R.d || RESP0.d, I = (id, l, v, t, ex) => `<label class="block text-sm mb-1">${l}</label><input id="${id}" type="${t || 'text'}" class="inp w-full mb-3" value="${esc(v)}" ${ex || ''}>`,
      C0 = calc(), R0 = C0.R, nada = R0.nq == 0, /* o Termo traz SÓ O QUE FALTA PAGAR (os mesmos números do Resumo Executivo); nada a pagar = nada a assinar */
      aviso = nada ? `<p id="rt-nada" class="text-xs rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-3 py-2 mb-4">${R0.n ? '✔ Tudo pago neste período' : 'Nenhuma compra neste período'}: não há nada a pagar nem a transferir, então não há Termo para assinar. Ajuste o período (De/Até) na tela do relatório.</p>`
        : `<p id="rt-apagar" class="text-xs rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-300 px-3 py-2 mb-4">O Termo traz só o que falta pagar: compras de <b>${f(R0.vn)}</b> (${R0.nq} ${R0.nq == 1 ? 'compra' : 'compras'}) · transferência de <b>${f(R0.T)}</b> até <b>${dmw(dtTermo(C0))}</b>${R0.pago > 0 ? ` — o que já foi pago (${f(R0.pago)}) fica de fora.` : '.'}</p>`;
    mo(`<h2 class="text-lg font-bold mb-1">Termo para assinatura · REIDI</h2><p class="text-sm text-slate-500 mb-4">Resumo Executivo + Projeção de Compras</p>${aviso}${I('rt-n', 'Documento nº', B.doc || '', 'text', 'maxlength="60" placeholder="005/2026" oninput="reidi.termoN()"')}
    <p id="rt-arq" class="text-xs text-slate-500 -mt-2 mb-4 break-all">${esc('Arquivo: ' + nomePdf(B.doc || ''))}</p>
    <p class="text-xs font-semibold uppercase text-slate-500 mb-2">Responsáveis (aparecem só no PDF)</p>${I('rt-e', 'Elaboração', R.el || RESP0.el)}${I('rt-c', 'Conferência', R.cf || RESP0.cf)}${I('rt-1', 'Atesto da Diretoria (1)', d[0] || '')}${I('rt-2', 'Atesto da Diretoria (2)', d[1] || '')}${I('rt-3', 'Atesto da Diretoria (3)', d[2] || '')}
    <div class="flex justify-end gap-2"><button class="btn2" onclick="closeMd()">Cancelar</button>${nada ? '' : '<button class="btn" onclick="reidi.termoOk()">Gerar PDF</button>'}</div>`)
  }
  /* grava os parâmetros compartilhados (quem tem "Alterar os parâmetros"); troca só o que veio em 'o' e mantém o que está publicado AGORA no banco: relê antes de gravar,
     para não desfazer o que outra pessoa publicou nos últimos segundos (a tela só confere a cada 30 s). Publicar um item não apaga o rascunho do outro:
     o período filtrado (De/Até) e o saldo digitado só saem quando são eles mesmos que se publicam. */
  async function cfgSalva(o) {
    if (!adm() || !B) return false;
    const rasc = {}; ['de', 'ate', 'saldo'].forEach(k => { if (P[k] != null) rasc[k] = P[k] });
    const volta = () => { montar(); Object.assign(P, rasc); if ('ref' in o || 'hor' in o) { delete P.de; delete P.ate } if ('saldo' in o) delete P.saldo; salva() }; /* remonta com o que acabou de ser publicado, devolve os rascunhos e tira só o que acabou de ser publicado (período ou saldo) */
    try {
      let ag = {}; try { const r = await BASE.ler(RDB.CFG); if (r && r.dados && typeof r.dados == 'object') ag = r.dados } catch (e) { } /* sem conseguir reler: segue com o que a tela já tinha */
      await RDB.gravarConfig({ doc: B.doc, ref: B.ref, hor: B.hor, saldo: B.saldo, resp: B.resp, ...ag, ...o }); volta();
      try { await RDB.carregar(); volta() } catch (e) { } /* confirma com o banco: uma leitura que já estava em andamento antes da gravação não pode devolver a tela ao valor antigo */
      return true
    } catch (e) { MSG = '⚠ Não salvei os parâmetros: ' + (e.message || e); ERR = true; tela(); return false }
  }
  /* publica o período filtrado (De/Até) como o padrão de TODOS: a data de referência vira o "De" e o horizonte, a contagem de dias até o "Até" (os mesmos campos do ⚙ Parâmetros) */
  async function pubPerOk(ref, hor) {
    if (PUBP || !adm() || !B) return; PUBP = true; MSG = 'Publicando o período para todos…'; ERR = false; tela();
    try {
      if (await cfgSalva({ ref, hor })) {
        const ate = addD(ref, hor - 1); MSG = '✔ Período publicado: ' + br(ref) + ' a ' + br(ate) + ' (' + dd(hor) + '). Todos os usuários passam a ver este período (quem está com o REIDI aberto, em até 30 segundos).'; ERR = false;
        try { uLog('REIDI: publicou o período ' + br(ref) + ' a ' + br(ate) + ' (' + dd(hor) + ') para todos') } catch (e) { }
      }
    } finally { PUBP = false; tela() }
  }
  /* nome do PDF do Termo: <documento>_Proj. REIDI_<dd-mm-aa> a <dd-mm-aa>.pdf — o horizonte do relatório (De = data de referência; Até = De + horizonte − 1), a mesma conta do Resumo e do Excel */
  const nomePdf = doc => { const q = par(); return RDB.nomeExport(doc, q.ref, addD(q.ref, q.hor - 1), 'pdf') };
  function termoN() { const a = document.getElementById('rt-n'), e = document.getElementById('rt-arq'); if (a && e) e.textContent = 'Arquivo: ' + nomePdf(a.value.trim()) }
  function termoOk() {
    if (!B || calc().R.nq == 0) return; /* nada a pagar: não há Termo (a janela nem mostra o botão) */
    const g = id => document.getElementById(id).value.trim(), o = { doc: g('rt-n'), resp: { el: g('rt-e'), cf: g('rt-c'), d: [g('rt-1'), g('rt-2'), g('rt-3')].filter(Boolean) } };
    closeMd(); pdf(o); cfgSalva({ doc: o.doc, resp: o.resp })
  }
  function pdf(o) {
    /* SÓ O QUE FALTA PAGAR (pedido CE): os mesmos números do Resumo Executivo — RP = calc().R (totais em R$), GP = quinzenas com algo a pagar (g.r = o saldo de cada uma), linhas = compras com saldo (x.rs, em centavos) */
    const C = calc(), { q, G } = C, RP = C.R, GP = aPagar(G), T = RP.T, d = new jspdf.jsPDF('l', 'pt', 'a4'), X = 40, asc = s => String(s).replace(/[–—]/g, '-'), m0 = n => 'R$ ' + Math.round(+n || 0).toLocaleString('pt-BR'), m2 = n => 'R$ ' + (+n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), pt = v => ((Math.round((+v || 0) * 10000 + 1e-6)) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%',
      NV = [31, 78, 121], CL = [221, 235, 247], AM = [255, 255, 153], VM = [192, 0, 0], PAL = [[79, 129, 189], [192, 80, 77], [155, 187, 89], [128, 100, 162], [75, 172, 198], [247, 150, 70]];
    const TT = (t, x, y, sz, b, al, cor) => d.setFont('helvetica', b ? 'bold' : 'normal').setFontSize(sz).setTextColor(...(cor || [0, 0, 0])).text(asc(t), x, y, { align: al || 'left' }),
      logo = (w) => d.addImage(LOGO, 'PNG', X, 26, w, w / LR),
      caixa = (x, y, w, t, cor) => { d.setFillColor(...CL).rect(x, y - 10, w, 14, 'F'); TT(t, x + w - 4, y, 9.5, 1, 'right', cor) };
    /* ===== página 1: Resumo Executivo ===== */
    logo(110); const WL = 450;
    d.setFillColor(...NV).rect(X, 82, WL, 20, 'F'); TT('PROJEÇÃO MENSAL DE COMPRAS COM IMPACTO REIDI', X + WL / 2, 96, 11.5, 1, 'center', [255, 255, 255]);
    TT('Documento nº: ', X + WL / 2 - 4, 117, 9, 1, 'right'); TT(o.doc || '', X + WL / 2 - 2, 117, 9, 0);
    TT('Data de referência:', X + 150, 146, 9, 1, 'right'); TT(br(q.ref), X + 160, 146, 9, 0, 'left', VM); TT('Horizonte:', X + 300, 146, 9, 1, 'right'); TT(q.hor + ' dias', X + 306, 146, 9, 0, 'left', VM);
    TT('Saldo em C/C Belov Obras (Santander)', X, 174, 9, 1); caixa(X + 230, 174, 80, m0(q.saldo));
    TT('Valor total das compras – próximos ' + q.hor + ' dias', X, 200, 9, 1); caixa(X + 230, 200, 80, m0(RP.vn));
    TT('Economia tributária estimada (REIDI)', X, 214, 9, 1); caixa(X + 230, 214, 80, m0(RP.ec));
    TT('Nº de processos/compras', X, 228, 9, 1); caixa(X + 230, 228, 80, String(RP.nq));
    TT('RESUMO POR QUINZENA', X, 258, 9.5, 1);
    d.autoTable({ theme: 'plain', startY: 264, tableWidth: 450, margin: { left: X }, styles: { fontSize: 8.5, cellPadding: 2.2, textColor: 0, halign: 'center' }, headStyles: { fillColor: NV, textColor: 255, fontStyle: 'bold', cellPadding: 4 }, footStyles: { fontStyle: 'bold', lineColor: 0, lineWidth: { top: .8 } },
      head: [['PERÍODO', 'Nº COMPRAS', 'VALOR DAS COMPRAS', 'ECONOMIA REIDI REAL', 'ECONOMIA REIDI TEÓRICA']], body: GP.map(g => [asc(g.per), String(g.r.nq), m0(g.r.vn), m0(g.r.ec), m0(g.r.et)]), foot: [['TOTAL', String(RP.nq), m0(RP.vn), m0(RP.ec), m0(RP.et)]] });
    let y = d.lastAutoTable.finalY + 16;
    const dtr = dtTermo(C), ate = dtr ? br(dtr) : '';   /* pedido CG: segunda/quarta a ~10 dias da data de referência (prazoTransf) */
    TT('Saldo em C/C Belov Obras (Santander)', X + 225, y, 8.5, 1, 'right'); caixa(X + 230, y, 115, m0(q.saldo)); y += 8;
    d.setFillColor(255, 255, 0).setDrawColor(0).setLineWidth(1.4).rect(X, y, 345, 17, 'FD'); TT('VALOR A TRANSFERIR PARA A BELOV OBRAS ATÉ ' + ate.slice(0, 5) + ' ==>', X + 3, y + 12, 8.5, 1); TT(m0(T), X + 342, y + 12, 9, 1, 'right', VM); y += 17;
    /* responsáveis */
    const R = o.resp || RESP0, D = (R.d && R.d.length ? R.d : RESP0.d).slice(0, 3), yb = Math.max(y + 24, 350);
    d.setFillColor(...NV).rect(X, yb, WL, 13, 'F'); TT('RESPONSÁVEIS', X + 3, yb + 10, 9, 1, 'left', [255, 255, 255]);
    const ass = (x, y0, w) => { TT('Assinatura:', x, y0, 8.5, 0); d.setFillColor(...AM).setDrawColor(170).setLineWidth(.5).rect(x + 72, y0 - 9, w, 12, 'FD') };
    TT('ELABORAÇÃO', X, yb + 27, 8.5, 1); TT(R.el || '', X, yb + 39, 8.5, 0); ass(X, yb + 51, 110);
    TT('CONFERÊNCIA', X + 235, yb + 27, 8.5, 1); TT(R.cf || '', X + 235, yb + 39, 8.5, 0); ass(X + 235, yb + 51, 110);
    TT('ATESTO DA DIRETORIA', X, yb + 70, 8.5, 1); D.forEach((n, i) => { const y0 = yb + 83 + i * 30; TT(n, X, y0, 8.5, 0); ass(X, y0 + 12, 110) });
    /* gráfico (desenhado direto no PDF) */
    const cx = 520, cy = 82, cw = 282, ch = 225, px = cx + 38, pw = cw - 52, py = cy + 30, ph = ch - 74, mx = Math.max(1, ...GP.map(g => g.r.vn)) * 1.2;
    d.setDrawColor(150).setLineWidth(.6).roundedRect(cx, cy, cw, ch, 8, 8, 'S'); TT('COMPRAS PREVISTAS POR PERÍODO', cx + cw / 2, cy + 16, 7.5, 1, 'center');
    d.setDrawColor(200, 215, 235).setLineWidth(.5); for (let i = 0; i <= 4; i++) d.line(px, py + ph - ph * i / 4, px + pw, py + ph - ph * i / 4);
    d.setFont('helvetica', 'bold').setFontSize(7).setTextColor(0, 0, 0).text('VALOR (R$)', cx + 14, py + ph / 2 + 18, { angle: 90 });
    GP.forEach((g, i) => { const sl = pw / GP.length, bw = Math.min(70, sl * .55), bx = px + sl * i + (sl - bw) / 2, bh = g.r.vn / mx * ph, c = PAL[i % PAL.length]; d.setFillColor(...c).rect(bx, py + ph - bh, bw, bh, 'F'); TT(m0(g.r.vn), bx + bw / 2, py + ph - bh - 5, 10, 1, 'center') });
    /* pedido CF: o MÊS, a quinzena e as datas ficam EMBAIXO de cada coluna (a legenda de baixo saiu: dizia a mesma coisa, longe da coluna). O nome do mês vai por extenso quando cabe no espaço da coluna; senão abreviado (DEZ/26). Cada linha encolhe até caber na coluna */
    const MN = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'], sl = pw / Math.max(1, GP.length),
      lm = t => { d.setFont('helvetica', 'bold').setFontSize(7.5); return d.getTextWidth(asc(t)) },
      fit = (t, b, w) => { let s = 7.5; d.setFont('helvetica', b ? 'bold' : 'normal'); while (s > 5 && (d.setFontSize(s), d.getTextWidth(asc(t))) > w) s -= .25; return s };
    GP.forEach((g, i) => {
      const m = +g.pg.slice(5, 7) - 1, full = MN[m] + '/' + g.pg.slice(0, 4), ab = MN[m].slice(0, 3) + '/' + g.pg.slice(2, 4), mes = lm(full) <= sl - 6 ? full : ab, mx0 = px + sl * i + sl / 2, w = sl - 4;
      [[mes, 1], [g.q.toUpperCase(), 0], [g.per, 0]].forEach(([t, b], k) => TT(t, mx0, py + ph + 11 + k * 9.5, fit(t, b, w), b, 'center'))
    });
    /* ===== página 2: Base detalhada ===== */
    d.addPage('a4', 'l'); logo(70); TT('BASE DETALHADA – PROJEÇÃO DE COMPRAS REIDI', 421, 52, 10, 1, 'center');
    /* só as compras com saldo a pagar (a quitada fica de fora; a paga em parte entra com o saldo: x.rs, em centavos, a mesma regra da Planilha (RDB.saldoLista); a sem pagamento entra inteira) e numeradas 1, 2, 3… na ordem em que aparecem */
    const r = C.I.filter(x => !(x.pago > 0) || x.rs.vn > 0 || x.rs.vo > 0).sort((a, b) => a.k - b.k), v = c => RDB.r2(c), VD = [226, 239, 218], LI = [228, 223, 236],
      GR = [191, 191, 191], gr = { lineColor: GR, lineWidth: .5 }, cp = { lineColor: 0, lineWidth: .9 }, sb = { lineWidth: 0 }; /* BORDAS (pedido CE, como no PDF-modelo): grade cinza fina em todas as células; caixa preta nos grupos "Economia REIDI real/teórica"; linha preta grossa no TOTAL */
    d.autoTable({ theme: 'plain', startY: 70, margin: { left: X, right: X, bottom: 36 }, tableWidth: 762, showFoot: 'lastPage', footStyles: { fontStyle: 'bold', fontSize: 6.4, cellPadding: { top: 2.4, bottom: 2.4, left: 1.5, right: 1.5 }, lineColor: 0, lineWidth: { top: 1.6 } }, /* TOTAL: letra e margem um pouco menores para caber R$ 99.999.999,99 sem quebrar linha */ styles: { fontSize: 6.8, cellPadding: 2.4, textColor: 0, halign: 'center', valign: 'middle', overflow: 'linebreak', ...gr }, headStyles: { fillColor: NV, textColor: 255, fontStyle: 'bold', fontSize: 6.3 },
      head: [[{ content: '', colSpan: 9, styles: { fillColor: false, ...sb } }, { content: 'ECONOMIA REIDI REAL', colSpan: 2, styles: { fillColor: [255, 255, 255], textColor: 0, ...cp } }, { content: 'ECONOMIA REIDI TEÓRICA', colSpan: 2, styles: { fillColor: [255, 255, 255], textColor: 0, ...cp } }],
        ['Nº', 'FORNECEDOR', 'ITEM/DESCRIÇÃO', 'CATEGORIA', 'Nº PEDIDO / PROCESSO / NF', 'DATA PAGAMENTO PREVISTA', 'RESPONSÁVEL', 'VALOR ORIGINAL (R$)', 'VALOR APÓS NEGOCIAÇÃO REIDI (R$)', { content: 'R$\n(I-J)', styles: { fillColor: VD, textColor: 0 } }, { content: '%\n(K/I)', styles: { fillColor: VD, textColor: 0 } }, { content: 'R$\n(I*ref*0,9)', styles: { fillColor: LI, textColor: 0 } }, { content: '%\n(M/I)', styles: { fillColor: LI, textColor: 0 } }]],
      body: r.map((x, n) => { const vo = v(x.rs.vo), ec = v(x.rs.ec), et = v(x.rs.et); return [String(n + 1), x.f, x.i, x.cat, x.ped || '-', br(x.dt), x.rp, m0(vo), m0(v(x.rs.vn)), { content: m0(ec), styles: { fillColor: VD } }, { content: pt(vo ? ec / vo : 0), styles: { fillColor: VD } }, { content: m0(et), styles: { fillColor: LI } }, { content: pt(vo ? et / vo : 0), styles: { fillColor: LI } }] }),
      foot: [[{ content: '' }, { content: 'TOTAL' }, { content: '', colSpan: 5 }, m2(RP.vo), m2(RP.vn), { content: m2(RP.ec), colSpan: 2, styles: { fillColor: VD } }, { content: m2(RP.et), colSpan: 2, styles: { fillColor: LI } }]], /* TOTAL em R$ com centavos e sem percentuais, como no PDF-modelo */
      columnStyles: { 0: { cellWidth: 20 }, 1: { cellWidth: 92 }, 3: { cellWidth: 52 }, 4: { cellWidth: 52 }, 5: { cellWidth: 48 }, 6: { cellWidth: 64 }, 7: { cellWidth: 60 }, 8: { cellWidth: 62 }, 9: { cellWidth: 42 }, 10: { cellWidth: 32 }, 11: { cellWidth: 42 }, 12: { cellWidth: 32 } } });   /* pedido CH: saiu a coluna "% APLICADO (ALÍQ. REF.)" (a de índice 6); a largura dela foi repartida (fornecedor, pedido, responsável e valores) e o item/descrição (auto) ficou com 164 pt */
    saveAs(RDB.nomeExport(o.doc, q.ref, C.fim, 'pdf'), d.output('arraybuffer'))
  }

  /* ---------- ações da tela ---------- */
  const tela = () => render();
  window.reidi = {
    show() { try { VIEW.dataset.ok = 1 } catch (e) { } render(); nuvem() }, t(k) { tab = k == 'fin' || (k == 'transf' && !soAdm()) ? 'res' : k; tela() }, rf(k, v) { if (k == 'm') { RM = v; tela() } else { RQ = v; rtbl() } }, fq(v) { FQF = v; ftbl() }, e(v) { ESC = v == 'all' ? 'all' : 'hor'; tela() }, ba(v) { P.ba = v; salva(); tela() },
    p(k, v) { if (!adm()) return; if (v === '' || (k == 'hor' && isNaN(parseInt(v, 10)))) { delete P[k] } else P[k] = k == 'ref' ? v : k == 'hor' ? Math.max(1, Math.min(365, Math.round(+v))) : +v; salva(); tela() }, saldo(v) { if (!adm()) return; const n = num(v); P.saldo = isNaN(n) ? 0 : Math.max(0, n); salva(); tela() },
    per(k, v) {
      MSG = ''; ERR = false; const q = par(), de0 = q.ref, ate0 = addD(q.ref, q.hor - 1), span = Math.max(1, q.hor);
      if (!v) { delete P.de; delete P.ate; salva(); tela(); return }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) { tela(); return }
      let de = k == 'de' ? v : de0, ate = k == 'ate' ? v : ate0;
      if (ate < de) { if (k == 'de') ate = addD(de, span - 1); else { ate = de; MSG = 'A data final não pode ser anterior à data inicial: ajustei para ' + br(ate) + '.'; ERR = true } }
      P.de = de; P.ate = ate; salva(); tela()
    },
    pre(t) {
      MSG = ''; ERR = false; const h = RDB.hoje(), m1 = h.slice(0, 8) + '01';
      if (t == 'limpar') { delete P.de; delete P.ate }
      else if (t == 'pub') { P.de = B.ref; P.ate = addD(B.ref, (+B.hor || 30) - 1) }
      else if (t == 'mes') { P.de = m1; P.ate = addD(m1, eom(m1) - 1) }
      else if (t == 'prox') { const n = addD(m1, eom(m1)); P.de = n; P.ate = addD(n, eom(n) - 1) }
      else { P.de = h; P.ate = addD(h, 29) }
      salva(); tela()
    },
    rs() { limpa(); salva(); tela() }, desc() { delete P.saldo; salva(); MSG = ''; tela() },
    async pub() {
      if (!adm() || !B || !sujo()) return; const q = par(); MSG = 'Publicando o saldo para todos…'; ERR = false; tela();
      if (await cfgSalva({ saldo: q.saldo })) { delete P.saldo; P.bst = RDB.Ct || 'sem-config'; salva(); MSG = '✔ Saldo (' + f(q.saldo) + ') publicado: todos os usuários passam a ver este valor.'; ERR = false; tela() }
    },
    /* "Publicar período para todos": confirma e grava o período filtrado como o padrão de todos os usuários (pubPerOk) */
    pubPer() {
      if (!adm() || !B || !perOn() || PUBP) return; MSG = ''; ERR = false;
      const q = par(), ate = addD(q.ref, q.hor - 1), pub = B.ref, pubA = addD(B.ref, (+B.hor || 30) - 1);
      if (q.ref == pub && ate == pubA) { tela(); return } /* já é o período publicado: nada a fazer */
      if (!(q.hor >= 1 && q.hor <= 365)) { MSG = '⚠ O período publicado pode ter de 1 a 365 dias; o escolhido (' + br(q.ref) + ' a ' + br(ate) + ') tem ' + dd(q.hor) + '. Ajuste as datas De/Até.'; ERR = true; tela(); return }
      const t = calc().tot;
      dlg('Publicar o período para todos?', `Todos os usuários passarão a abrir o REIDI no período <b>${br(q.ref)} a ${br(ate)}</b> (${dd(q.hor)}), no lugar de ${br(pub)} a ${br(pubA)}. Neste período: <b>${t.n} compra${t.n == 1 ? '' : 's'}</b> · ${f(t.vn)} com REIDI. Quem estiver com o REIDI aberto vê a mudança em até 30 segundos. Fica registrado na Auditoria.`, () => pubPerOk(q.ref, q.hor))
    },
    /* Planilha (modelo) = pergunta o DOCUMENTO e a DATA PREVISTA (De/Até; pedido BV) e baixa SÓ as compras desse período com o SALDO A PAGAR (janela e regra em RDB.expAbrir, js/core/reidi_xlsx.js — a mesma da Projeção REIDI). A janela já abre com o documento
       dos Parâmetros e com o período que a tela mostra; o arquivo sai como "<documento>_Proj. REIDI_<dd-mm-aa> a <dd-mm-aa>.xlsx". */
    exp() {
      if (!soAdm() || !B) return; const q = par();
      RDB.expAbrir({ doc: B.doc, de: q.ref, ate: addD(q.ref, q.hor - 1),
        depois: (r, i) => { const m = RDB.expAviso(r, i); if (m ? m != MSG : /^✔ Planilha \(modelo\)/.test(MSG)) { MSG = m; ERR = false; tela() } }, /* limpa só o aviso de uma planilha anterior, nunca outra mensagem */
        erro: e => { MSG = '⚠ Não consegui gerar a planilha: ' + (e.message || e); ERR = true; tela() } })
    },
    parm() {
      if (!adm() || !B) return; const I = (id, l, v, t, ex) => `<label class="block text-sm mb-1">${l}</label><input id="${id}" type="${t || 'text'}" class="inp w-full mb-3" value="${esc(v)}" ${ex || ''}>`;
      mo(`<h2 class="text-lg font-bold mb-1">Parâmetros do REIDI</h2><p class="text-sm text-slate-500 mb-4">Valem para todos os usuários assim que você salvar.</p>${I('rp-n', 'Documento nº', B.doc)}${I('rp-r', 'Data de referência (início do horizonte)', B.ref, 'date')}${I('rp-h', 'Horizonte (dias)', B.hor, 'number', 'min="1" max="365"')}${I('rp-s', 'Saldo em C/C Belov Obras (Santander)', (+B.saldo || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}
      <p id="rp-e" class="hidden text-sm text-rose-500 mb-3"></p><div class="flex justify-end gap-2"><button class="btn2" onclick="closeMd()">Cancelar</button><button class="btn" onclick="reidi.parmOk()">Salvar para todos</button></div>`)
    },
    async parmOk() {
      const g = id => document.getElementById(id).value.trim(), ref = g('rp-r'), hor = parseInt(g('rp-h'), 10), sd = num(g('rp-s')), e = m => { const x = document.getElementById('rp-e'); x.textContent = m; x.classList.remove('hidden') };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ref)) return e('Informe a data de referência.'); if (!(hor >= 1 && hor <= 365)) return e('Horizonte: de 1 a 365 dias.'); if (isNaN(sd) || sd < 0) return e('Saldo inválido.');
      closeMd(); delete P.de; delete P.ate; delete P.saldo; if (await cfgSalva({ doc: g('rp-n'), ref, hor, saldo: sd })) { MSG = '✔ Parâmetros salvos para todos os usuários.'; ERR = false; tela() }
    },
    fl(k, v) { if (k == 'cat') FCt = v; else if (k == 'rp') FRp = v; else if (k == 'pg') FP = v; else if (k == 'q') FQ = v; else if (k == 'hz') HZ = !!v; if (k == 'q') tbl(); else tela() },
    s(k) { if (SK == k) SD = -SD; else { SK = k; SD = 1 } tbl() }, xl, xr: xlReal, termo, termoN, termoOk, ap: apAbre, apF, apX, apGo, apFecha,
    calc: () => B ? calc() : null, prazoTransf, pascoa, dtTermo: () => B ? dtTermo(calc()) : '', montar, alertas: () => B ? alertas(calc()) : [], _set: b => { B = b }
  };
  render();
  /* abre sozinho quando a tela do REIDI fica visível (mesmo que o menu do site seja uma versão antiga e não chame reidi.show) */
  try { new MutationObserver(() => { if (VIEW.classList.contains('hidden')) { delete VIEW.dataset.ok } else if (!VIEW.dataset.ok) { window.reidi.show() } }).observe(VIEW, { attributes: true, attributeFilter: ['class'] }) } catch (e) { }
})();
