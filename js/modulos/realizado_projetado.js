/* Módulo Realizado x Projetado (pedido CN) — compara, mês a mês, o que o Consórcio REALIZOU (Dashboard Financeiro) com o que a Programação Financeira Quadrimestral PROJETOU.
   NADA É DUPLICADO NEM COPIADO: o realizado vem do Dashboard (dash.rxp(): as mesmas regras de cliente, saída de fornecedores e categoria do relatório, com o filtro de REAL logo abaixo) e o projetado, da
   Programação (fluxo.rxp(): o mesmo fluxo que a tela dela monta, com o saldo inicial por mês, as entradas, as saídas por categoria e o saldo acumulado). Os dois leitores só LEEM (js/modulos/dashboard.js e
   fluxo_caixa.js); a leitura passa pelo Supabase como nos módulos de origem (cache do navegador do Dashboard; BASE.ler da Programação) e a segurança continua nas regras (RLS) de cada base:
   quem não pode ler uma delas (dash.ver / fluxo.ver) vê um aviso, nunca números. Único dado gravado aqui: o saldo bancário digitado pelo administrador (BASE · 'rxp_saldos'); não cria tabela e não guarda valor no código.
   PERMISSÃO: rxp.ver (js/core/permissoes.js; supabase/rxp-permissao.sql). Sem ela, rota e menu mandam para “Acesso negado” (main.js: go()); show() confere de novo.
   CRUZAMENTO: mês + categoria. A referência são as categorias da Programação (as 15 do fluxo e as que vierem a mais). Os nomes do Dashboard (Plano de Naturezas) são comparados sem acento, maiúsculas e pontuação;
   o que ainda não bater entra em MAPA (logo abaixo). O que continuar sem par aparece num aviso em âmbar e vira linha própria “⚠ sem par” na tabela (o total das saídas continua fechando com o Dashboard).
   SINAIS: saídas aparecem NEGATIVAS (como na Programação), então a mesma fórmula serve para tudo: Var. % = (Realizado − Projetado) ÷ |Projetado| × 100 — positivo é sempre melhor que o projetado
   (entrada ou saldo maior; saída menor), negativo é pior. Dentro de ±0,5% = em equilíbrio; Projetado = 0 ou mês sem realizado = “–” (sem cálculo).
   PERÍODO: o da Programação (publicado pelo administrador ou os 4 primeiros meses), com De/Até em chips .flt e js/core/periodo.js (PER) para normalizar; a escolha vale só na tela da pessoa.
   REALIZADO (pedido CO · V74) = só o que a REAL (logo abaixo) manda ler do relatório “Dashboard Financeiro”: ENTRADAS = os recebimentos do cliente REAL.cliente (TECON SALVADOR S/A), em qualquer conta; SAÍDAS = só o que a
   aba “Saída · Fornecedores” conta (critério CLASSIFICACAO = FORNECEDORES), e só das contas REAL.contas (Principal 13010565 e Beop 13010584). Rendimentos, transferências e as demais entradas e saídas ficam de fora.
   SALDO REALIZADO (pedido CP · V75) = o saldo REAL DE BANCO que o administrador digita no quadro “Saldo bancário real” (fechamento de cada mês, por conta: Principal 13010565 e Beop 13010584; o saldo do mês é a SOMA das duas,
   e só vale quando as duas foram digitadas). SALDO INICIAL do mês = fechamento do mês anterior (o 1º mês do período usa o “mês anterior ao período”, também digitado). Os valores ficam só no banco (public.bases · chave
   'rxp_saldos'; supabase/rxp-saldos.sql): leitura para quem tem rxp.ver, gravação só do administrador (RLS); nada vai para o código nem para o GitHub. Entradas e saídas vêm do Dashboard e NÃO mexem no saldo: o SALDO DO
   PERÍODO do realizado é entradas − saídas desse filtro, então inicial + período pode diferir do acumulado (a diferença é o que o banco movimentou fora do filtro: rendimentos, transferências, outras contas).
   MÊS FECHADO = já terminou e a base do Dashboard o cobre inteiro; o mês corrente (ou o último da base) é “parcial” (o administrador pode digitar o saldo de hoje nele, ou deixar em branco).
   TOTAL ACUMULADO = soma dos meses COM realizado (projetado dos mesmos meses, para comparar o que é comparável); sem nenhum mês realizado, o projetado do período inteiro. No saldo, é o do último mês com saldo digitado.
   Gráficos: Chart.js (Saldo de Caixa Acumulado, com a linha “Hoje”; Entradas vs Saídas Mensal). Tabela: cabeçalho, 1ª coluna e rolagem fixos; ordenação pelos botões de js/core/tabelas_ordenacao.js (só as categorias; os saldos ficam no lugar).
   Exportar: Excel (js/core/xlsx_pro.js + xlsx_rel.js) e PDF (jsPDF + autotable); o Excel traz também o quadro dos saldos bancários digitados.
   MÓDULO ISOLADO: expõe só window.rxp. Usa de js/core: $, f, N, PERM, PER, CRT, XP/XR, LOGO/LR, saveAs, Chart, jspdf e negado (main.js). */
(() => {
  'use strict';
  const VIEW = document.querySelector('[data-view="rxp"]'); if (!VIEW) return;

  /* ===== MAPA DE CORRESPONDÊNCIA DE CATEGORIAS ======================================================================================================================
     'nome da categoria no Dashboard (Plano de Naturezas)': 'nome da categoria na Programação Financeira' — o da direita precisa ser igual a uma das categorias da Programação.
     Só é preciso para nomes que a comparação automática (sem acento, maiúsculas e pontuação) não resolve. Os abaixo são apelidos comuns: ajuste ao seu Plano de Naturezas. */
  const MAPA = {
    'Aluguel de Imóveis': 'Locação de Imóveis',
    'Aluguel de Equipamentos/Veículos': 'Locação de Equipamentos/Veículos',
    'Notas de Débito': 'Nota de Débito',
    'Serviços Terceiros': 'Serviços de Terceiros'
  };
  /* =============================================================================================================================================================== */

  /* ===== O QUE ENTRA NO REALIZADO (pedido CO) =====================================================================================================================
     cliente = nome do cliente cujas ENTRADAS valem (comparado sem acento, maiúsculas e pontuação, como o quadro de entradas do Dashboard).
     contas  = contas cujas SAÍDAS DE FORNECEDORES (aba Saída · Fornecedores) valem: c = código da conta no Dashboard (só os dígitos contam), n = nome para exibir. Para mudar, edite aqui. */
  const REAL = { cliente: 'TECON SALVADOR S/A', contas: [{ c: '13010565', n: 'Principal' }, { c: '13010584', n: 'Beop' }] };
  const realCurto = base => 'Realizado: Dashboard (entradas de ' + REAL.cliente + '; saídas da aba Saída · Fornecedores, contas ' + contasTxt() + '; base até ' + (base ? base.slice(8, 10) + '/' + base.slice(5, 7) + '/' + base.slice(0, 4) : '–') + ') · Saldo realizado: saldo bancário digitado (contas ' + contasTxt() + ')';
  /* avisos do filtro em texto simples (Excel e PDF) */
  const filtroTxt = () => { const fo = D && D.fonte, A = []; if (fo && !D.vazio) { if (!fo.nEnt) A.push('Sem entradas de ' + REAL.cliente + ' na base do Dashboard'); (fo.contas || []).filter(x => !x.achou).forEach(x => A.push('Sem lançamentos da conta ' + x.c + ' na base do Dashboard (as saídas dela não entram)')) } return A };
  const contasTxt = () => REAL.contas.map(x => x.n + ' ' + x.c).join(' e '), realTxt = () => 'entradas de ' + REAL.cliente + ' · saídas da aba Saída · Fornecedores (contas ' + contasTxt() + ')';
  /* =============================================================================================================================================================== */

  const LS = 'csd_rxp_v1', LIM = 0.5; /* LIM = faixa de equilíbrio da Var. % (± 0,5%) */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    pad = n => String(n).padStart(2, '0'), r2 = v => { const a = Math.abs(+v || 0), x = Math.round(+(a * 100).toPrecision(15)) / 100; return x === 0 ? 0 : v < 0 ? -x : x },
    eom = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate(), fimMes = m => m + '-' + pad(eom(m)),
    ng = v => v ? -v : 0,   /* inverte o sinal sem gerar “-0” */
    fn = v => (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    pc1 = v => (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    brd = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '',
    hojeISO = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) },
    cmp = v => { const a = Math.abs(v), s = v < 0 ? '-' : ''; return a >= 1e6 ? s + (a / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' mi' : a >= 1e3 ? s + Math.round(a / 1e3).toLocaleString('pt-BR') + ' mil' : s + Math.round(a) },
    soma = (a, idx) => r2(idx.reduce((t, i) => t + (+a[i] || 0), 0)),
    kPer = p => p.de + '|' + p.ate + '|' + (p.em || ''),
    mesAnt = m => { let y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1; if (mo < 1) { y--; mo = 12 } return y + '-' + pad(mo) },
    /* valor digitado em reais (aceita 1.234,56 · 1234,56 · 1234.56 · -1.234,56 · (1.234,56)); NaN se não der para ler */
    num = v => { if (typeof v == 'number') return v; let t = String(v == null ? '' : v).trim(); if (!t) return NaN; const n = /^\(.*\)$/.test(t) || /^-/.test(t);
      t = t.replace(/^\(\s*|\s*\)$/g, '').replace(/^[-+]\s*/, '').replace(/^R\$\s*/i, '').replace(/\s/g, ''); if (!/^\d[\d.,]*$/.test(t)) return NaN;   /* rígido: depois do R$, do sinal e dos parênteses só podem sobrar dígitos, ponto e vírgula (“12x34” não vira 1234) */
      if (t.includes(',') && t.includes('.')) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''); else if (t.includes(',')) t = t.replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
      const x = parseFloat(t); return isNaN(x) ? NaN : n ? -Math.abs(x) : x };

  /* ---------- cruzamento por categoria ---------- */
  /* chave de comparação: sem acento, minúsculas, sem pontuação, sem “e” / “de” (“Materiais, Peças e Ferramentas” = “Materiais/Peças/Ferramentas”) */
  const chave = s => N(s).replace(/[\/,;:\-–—_.()&]+/g, ' ').replace(/\s+(e)\s+/g, ' ').replace(/(^|\s)(de|da|do|das|dos)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
  const MAPA_K = Object.fromEntries(Object.entries(MAPA).map(([a, b]) => [chave(a), b]));
  /* nome do Dashboard → nome da Programação (ou null). refK = Map(chave → nome da Programação) */
  function casar(nome, refK, mapa) {
    const k = chave(nome); if (refK.has(k)) return refK.get(k);
    const alvo = (mapa || MAPA_K)[k]; if (alvo && refK.has(chave(alvo))) return refK.get(chave(alvo));
    return null;
  }

  /* ---------- Var. % ---------- */
  /* (Realizado − Projetado) ÷ |Projetado| × 100. null = sem cálculo (sem realizado, sem projetado ou projetado zero). t: 'up' (melhor), 'down' (pior) ou 'eq' (até ±0,5%) */
  function variacao(real, proj) {
    if (real == null || proj == null || !isFinite(real) || !isFinite(proj) || Math.abs(proj) < .005) return null;
    const p = (real - proj) / Math.abs(proj) * 100, a = Math.abs(p);
    return { p: Math.round(p * 10) / 10, t: a <= LIM ? 'eq' : p > 0 ? 'up' : 'down' };
  }

  /* ---------- modelo: junta o projetado (Programação) e o realizado (Dashboard) ----------
     P = fluxo.rxp(...) · D = dash.rxp(...) · o.hoje = 'AAAA-MM-DD'. Função pura (testada com dados fictícios). Cada linha tem P[] e R[] por mês (R = null onde não há realizado) e T = Total acumulado. */
  function calc(P, D, o = {}) {
    const hoje = o.hoje || hojeISO(), F = P.R, ms = P.meses, n = ms.length, dm = (D && D.meses) || {}, dc = (D && D.cats) || {}, base = (D && D.ate) || '';
    /* saldos de banco digitados (o.saldos = { 'AAAA-MM': { '13010565': valor, '13010584': valor } }): o saldo de um mês é a SOMA das contas de REAL.contas e só vale com todas digitadas */
    const SDm = o.saldos || {}, cod = REAL.contas.map(x => x.c), FS = {};
    const fs = m => FS[m] || (FS[m] = (() => {
      const s = SDm[m] || {}, vs = cod.map(c => typeof s[c] == 'number' && isFinite(s[c]) ? s[c] : null), ok = vs.filter(v => v != null);
      return { v: ok.length == cod.length ? r2(ok.reduce((a, b) => a + b, 0)) : null, falta: cod.filter((c, i) => vs[i] == null), algum: ok.length > 0, por: Object.fromEntries(cod.map((c, i) => [c, vs[i]])) };
    })());
    const ant = mesAnt(ms[0]);
    const mes = ms.map((m, i) => {
      const d = dm[m] || null, tem = !!d, fechado = tem && base >= fimMes(m) && hoje > fimMes(m), acc = fs(m).v;
      return { m, lb: PER.lb(m), tem, fechado, parcial: tem && !fechado, ent: tem ? d.ent : null, sai: tem ? d.sai : null, acc, ini: tem || acc != null ? fs(mesAnt(m)).v : null };
    });
    const W = mes.map((x, i) => x.tem ? i : -1).filter(i => i >= 0), jw = W.length ? W[W.length - 1] : -1, TI = W.length ? W : ms.map((_, i) => i);
    const WA = mes.map((x, i) => x.acc != null ? i : -1).filter(i => i >= 0), ja = WA.length ? WA[WA.length - 1] : -1;
    /* categorias: referência = as da Programação; as do Dashboard sem par viram linha própria */
    const refK = new Map(F.CT.map(k => [chave(k), k])), L = {}, ordem = [];
    const linha = (k, semPar) => L[k] || (ordem.push(k), L[k] = { k, semPar: !!semPar, P: ms.map(() => 0), R: mes.map(x => x.tem ? 0 : null) });
    F.CT.forEach(k => { const l = linha(k); l.P = ms.map((_, i) => ng(r2(F.cat[k][i]))) });
    const semPar = {}, plano = new Set((D && D.plano) || []), vistos = new Set();
    mes.forEach((x, i) => {
      if (!x.tem) return;
      Object.entries(dc[x.m] || {}).forEach(([nome, v]) => {
        vistos.add(nome); const ref = casar(nome, refK); const l = ref ? linha(ref) : linha(nome, true);
        if (!ref) semPar[nome] = r2((semPar[nome] || 0) + v);
        l.R[i] = r2(l.R[i] - v) || 0;
      });
    });
    const cats = ordem.map(k => L[k]);
    cats.forEach(l => { l.T = { P: soma(l.P, TI), R: W.length ? soma(l.R, W) : null } });
    /* categorias da Programação sem par no Dashboard: têm projetado no período e nenhuma categoria do Dashboard (Plano ou lançamentos) casa com o nome */
    const nomesD = [...new Set([...plano, ...vistos, ...Object.values(dc).flatMap(o => Object.keys(o))])], chavesD = new Set(nomesD.map(x => { const r = casar(x, refK); return chave(r || x) }));
    const semParP = F.CT.filter(k => !chavesD.has(chave(k)) && Math.abs(soma(F.cat[k], ms.map((_, i) => i))) >= .005 && D && !D.vazio).map(k => ({ k, v: soma(F.cat[k], ms.map((_, i) => i)) }));
    const semParD = Object.entries(semPar).filter(([, v]) => Math.abs(v) >= .005).map(([k, v]) => ({ k, v: r2(v) })).sort((a, b) => b.v - a.v);
    /* linhas de totais */
    const rowM = (pa, ra) => ({ P: pa, R: ra }), real = g => mes.map(x => x.tem ? r2(g(x)) : null);
    const lin = {
      ini: rowM(F.ini.map(v => v == null ? null : r2(v)), mes.map(x => x.ini)),
      ent: rowM(F.ent.map(r2), real(x => x.ent)),
      sai: rowM(F.sai.map(v => ng(r2(v))), real(x => ng(x.sai))),
      sal: rowM(F.sal.map(r2), real(x => x.ent - x.sai)),
      acc: rowM(F.acc.map(v => v == null ? null : r2(v)), mes.map(x => x.acc))
    };
    const i0 = TI[0], iL = TI[TI.length - 1], hasW = W.length > 0;
    lin.ini.T = { P: lin.ini.P[i0], R: lin.ini.R[i0] };
    lin.ent.T = { P: soma(lin.ent.P, TI), R: hasW ? soma(lin.ent.R, W) : null };
    lin.sai.T = { P: soma(lin.sai.P, TI), R: hasW ? soma(lin.sai.R, W) : null };
    lin.sal.T = { P: soma(lin.sal.P, TI), R: hasW ? soma(lin.sal.R, W) : null };
    lin.acc.T = ja >= 0 ? { P: lin.acc.P[ja], R: lin.acc.R[ja] } : { P: lin.acc.P[iL], R: null };   /* saldo: o do último mês com saldo digitado (e o projetado desse mesmo mês) */
    /* cartões */
    /* previsto no fim do período = saldo bancário do último mês FECHADO com saldo digitado + a variação projetada dali até o fim (sem saldo digitado de mês fechado: sem previsão) */
    const fe = mes.map((x, i) => x.fechado && x.acc != null ? i : -1).filter(i => i >= 0), ifc = fe.length ? fe[fe.length - 1] : -1, last = n - 1, accL = lin.acc.P[last];
    let previsto = null;
    if (accL != null && ifc >= 0 && lin.acc.P[ifc] != null) previsto = r2(mes[ifc].acc + accL - lin.acc.P[ifc]);
    const K = {
      atual: { R: ja >= 0 ? mes[ja].acc : null, P: ja >= 0 ? lin.acc.P[ja] : null, m: ja >= 0 ? ms[ja] : null, ate: base, parcial: ja >= 0 && mes[ja].parcial },
      ent: { R: hasW ? lin.ent.T.R : null, P: lin.ent.T.P }, sai: { R: hasW ? -lin.sai.T.R : null, P: -lin.sai.T.P },
      prev: { V: previsto, P: accL, fechadoAte: ifc >= 0 ? ms[ifc] : null }
    };
    K.atual.v = variacao(K.atual.R, K.atual.P); K.prev.v = variacao(K.prev.V, K.prev.P);
    K.ent.pct = K.ent.R == null || Math.abs(K.ent.P) < .005 ? null : K.ent.R / K.ent.P * 100; K.sai.pct = K.sai.R == null || Math.abs(K.sai.P) < .005 ? null : K.sai.R / K.sai.P * 100;
    const semSaldoIni = ms.filter((m, i) => F.acc[i] == null);
    /* gráficos: ponto “Início” (saldo inicial do 1º mês) + um ponto por mês (saldo no fim do mês) */
    const G = {
      labels: ['Início'].concat(mes.map(x => x.lb)),
      saldoR: [mes[0].ini].concat(mes.map(x => x.acc)),
      saldoP: [lin.ini.P[0]].concat(lin.acc.P),
      entP: lin.ent.P, entR: lin.ent.R, saiP: lin.sai.P.map(ng), saiR: lin.sai.R.map(v => v == null ? null : ng(v))
    };
    /* saldos bancários digitados: o que a tela, o Excel e os avisos precisam (ant = mês anterior ao período; dig = valores por conta e total de cada mês mostrado) */
    const dig = {}; [ant].concat(ms).forEach(m => { const q = fs(m); dig[m] = { ...q.por, tot: q.v } });
    const saldos = { ant, cod, dig, algum: fs(ant).algum || ms.some(m => fs(m).algum), antV: fs(ant).v,
      falta: mes.filter(x => x.fechado && x.acc == null).map(x => ({ m: x.m, lb: x.lb, falta: fs(x.m).falta, algum: fs(x.m).algum })),
      antFalta: fs(ant).falta, antPrecisa: (mes[0].tem || mes[0].acc != null) && fs(ant).v == null };
    return { ms, n, mes, cats, lin, T: { W, TI, parcialAte: hasW ? ms[jw] : null }, K, G, semParD, semParP, semSaldoIni, saldos, hoje, base, jw, ja };
  }
  /* posição do “Hoje” no eixo do gráfico de saldo: 0 = início do 1º mês; i + dia/dias-do-mês dentro do mês i; null fora do período */
  function posHoje(ms, hoje) { const i = ms.indexOf(hoje.slice(0, 7)); return i < 0 ? null : i + (+hoje.slice(8, 10)) / eom(hoje.slice(0, 7)) }

  /* ---------- estado ---------- */
  let S = { de: '', ate: '', pub: '' }, P = null, D = null, M = null, ERR = '', SEM = null, LOAD = false, OPEN = false, CH = {}, STAMP = '', PUBLICADO = false;
  /* saldo bancário digitado: SD = o que está gravado ({ s: { 'AAAA-MM': { conta: valor } }, em, ok }); DRAFT = o que o administrador digitou e ainda não salvou (id do campo → texto); SDMSG = recado do quadro; SDOPEN = quadro aberto (null = decide sozinho) */
  let SD = { s: {}, em: '', ok: true, erro: '' }, DRAFT = {}, SDMSG = null, SDOPEN = null, SALVANDO = false;
  try { Object.assign(S, JSON.parse(localStorage.getItem(LS)) || {}) } catch (e) { }
  const salva = () => { try { localStorage.setItem(LS, JSON.stringify({ de: S.de, ate: S.ate, pub: S.pub })) } catch (e) { } };
  const visivel = () => !VIEW.classList.contains('hidden');

  /* ---------- saldo bancário digitado (BASE · rxp_saldos) ---------- */
  const COD = () => REAL.contas.map(x => x.c), SDKEY = 'rxp_saldos', SDARQ = 'Saldos bancários (digitado)';
  /* só entram meses AAAA-MM, contas de REAL.contas e números finitos */
  function limpaSaldos(s) {
    const o = {}, cod = COD(); if (!s || typeof s != 'object') return o;
    Object.keys(s).forEach(m => { if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m) || !s[m] || typeof s[m] != 'object') return; const q = {}; cod.forEach(c => { const v = s[m][c]; if (typeof v == 'number' && isFinite(v)) q[c] = r2(v) }); if (Object.keys(q).length) o[m] = q });
    return o;
  }
  async function lerSaldos() {
    try {
      if (typeof BASE == 'undefined') return { s: {}, em: '', ok: false, erro: 'o módulo de bases não foi carregado' };
      const r = await BASE.ler(SDKEY);
      return { s: limpaSaldos(r && r.dados && r.dados.s), em: (r && r.atualizado_em) || '', ok: true, erro: '' };
    } catch (e) { return { s: {}, em: '', ok: false, erro: (e && e.message) || String(e) } }
  }
  const monta = (pp, d) => pp.ok && !pp.vazio && d.ok ? calc(pp, d, { hoje: hojeISO(), saldos: SD.s }) : null;

  /* ---------- carga ---------- */
  function ajusta(p) {
    if (!p || !p.ML || !p.ML.length) return false;
    if (p.pub) { const k = kPer(p.pub); if (S.pub !== k) { S.pub = k; S.de = p.pub.de; S.ate = p.pub.ate } } /* período publicado novo: vale uma vez; depois a pessoa muda à vontade */
    const s = PER.fix(S, p.ML, p.padrao); S.de = s.de; S.ate = s.ate; salva();
    return S.de !== p.de || S.ate !== p.ate;
  }
  async function carrega(quieto) {
    if (LOAD) return;
    if (quieto && SALVANDO) return;
    if (quieto && document.activeElement && document.activeElement.closest && document.activeElement.closest('#rxp-sd')) return;   /* o administrador está digitando: não refaz a tela por baixo dele */
    const pd = PERM.tem('dash.ver'), pf = PERM.tem('fluxo.ver');
    if (!pd || !pf) { SEM = { pd, pf }; P = D = M = null; ERR = ''; render(); return }
    SEM = null; LOAD = true; if (!quieto && !M) render();
    try {
      const [p, d, sd] = await Promise.all([window.fluxo ? window.fluxo.rxp(S.de, S.ate) : { ok: false, erro: 'O módulo Programação Financeira Quadrimestral não foi carregado.' }, window.dash ? window.dash.rxp({ cliente: REAL.cliente, contas: REAL.contas.map(x => x.c) }) : { ok: false, erro: 'O módulo Dashboard Financeiro não foi carregado.' }, lerSaldos()]);
      let pp = p;
      if (p.ok && !p.vazio && ajusta(p)) pp = await window.fluxo.rxp(S.de, S.ate, true);
      const key = [pp.ok, pp.vazio, pp.em, pp.de, pp.ate, d.ok, d.vazio, d.em, d.ate, pp.rascunho, sd.ok, sd.em, JSON.stringify(sd.s)].join('|');
      if (quieto && key === STAMP && M) { LOAD = false; return }
      STAMP = key; P = pp; D = d; ERR = ''; SD = sd;
      M = monta(pp, d);
      if (!pp.ok) ERR = 'Não consegui ler a Programação Financeira Quadrimestral: ' + pp.erro; else if (!d.ok) ERR = d.motivo == 'fornecedores' ? 'Seu acesso ao Dashboard é só da aba Saída · Fornecedores: este relatório precisa do Dashboard completo (“Visualizar o relatório”).' : 'Não consegui ler o Dashboard Financeiro: ' + d.erro;
    } catch (e) { M = null; ERR = 'Não consegui carregar os dados: ' + ((e && e.message) || e) }
    LOAD = false; render();
  }
  /* troca de período: só recalcula o projetado (a base já está na memória) */
  async function recalcula() {
    if (!P || !P.ok || P.vazio || !D || !D.ok) return;
    const pp = await window.fluxo.rxp(S.de, S.ate, true); P = pp; M = monta(pp, D); STAMP = ''; render();
  }

  /* ---------- peças de tela ---------- */
  const SPC = '<span aria-hidden="true" style="width:.5rem;height:.5rem;flex-shrink:0"></span>';
  const varHtml = v => {
    if (!v) return '<span class="text-slate-400">–</span><span class="sr-only"> sem variação calculada</span>';
    if (v.t == 'eq') return '<span class="text-slate-500 dark:text-slate-400">– 0,0%</span><span class="sr-only"> em equilíbrio</span>';
    const up = v.t == 'up';
    return `<span class="font-semibold ${up ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}"><span aria-hidden="true">${up ? '▲' : '▼'}</span> ${up ? '+' : '−'}${pc1(Math.abs(v.p))}%</span><span class="sr-only"> ${up ? 'acima' : 'abaixo'} do projetado</span>`;
  };
  const varTxt = v => !v ? '–' : v.t == 'eq' ? '0,0%' : (v.p > 0 ? '+' : '-') + pc1(Math.abs(v.p)) + '%';
  const sv = v => v == null ? '' : ` data-sort-value="${Math.round(v * 100)}"`; /* valor de ordenação em centavos (sem ponto/vírgula: o ordenador lê como número) */
  const sd = v => v == null ? '' : ` data-sort-value="${Math.round(v.p * 100)}"`;
  const nz = (v, ok) => v == null ? '<span class="text-slate-400">–</span><span class="sr-only">sem realizado</span>' : Math.abs(v) < .005 ? '<span class="text-slate-400">0,00</span>' : fn(v);
  const neg = v => v != null && v < -.005 ? ' text-rose-600 dark:text-rose-400' : '';

  function cartoes(m) {
    const K = m.K, $v = v => v == null ? '–' : f(v), cor = v => v != null && v < -.005 ? 'text-rose-600 dark:text-rose-400' : '',
      at = K.atual, mAt = at.m ? PER.lb(at.m) : '', pct = v => v == null ? '–' : pc1(v) + '%';
    const c1 = CRT.kpi({ t: 'Saldo atual', v: $v(at.R), c: cor(at.R), ic: 'banco', tom: 'ind', mx: 1.5,
      s: at.R == null ? 'Sem saldo bancário digitado no período' : `Projetado: <b>${$v(at.P)}</b> · ${varHtml(at.v)}<br>Saldo bancário real de ${esc(mAt)}${at.parcial ? ' (mês em andamento)' : ''}` });
    const c2 = CRT.kpi({ t: 'Entradas acumuladas', v: $v(K.ent.R), ic: 'sobe', tom: 'ver', mx: 1.5,
      s: K.ent.R == null ? 'Sem realizado no período' : `<b>${pct(K.ent.pct)}</b> do projetado (${$v(K.ent.P)})` });
    const c3 = CRT.kpi({ t: 'Saídas acumuladas', v: $v(K.sai.R), ic: 'desce', tom: 'verm', mx: 1.5,
      s: K.sai.R == null ? 'Sem realizado no período' : `<b>${pct(K.sai.pct)}</b> do projetado (${$v(K.sai.P)})` });
    const pv = K.prev, c4 = CRT.kpi({ t: 'Saldo previsto no fim do quadrimestre', v: $v(pv.V), c: cor(pv.V), ic: 'bandeira', tom: 'amb', mx: 1.5,
      s: pv.V == null ? 'Sem saldo bancário digitado de um mês fechado' : `Projetado: <b>${$v(pv.P)}</b> · ${varHtml(pv.v)}<br>Saldo bancário de ${esc(PER.lb(pv.fechadoAte))} + variação projetada dos meses seguintes` });
    return `<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" id="rxp-cards">${c1}${c2}${c3}${c4}</div>`;
  }

  /* avisos do saldo bancário digitado (HTML para a tela e texto simples para o Excel e o PDF) */
  const contasN = (cods) => cods.map(c => { const k = REAL.contas.find(y => y.c == c); return k ? k.n + ' ' + c : c }).join(' e ');
  function saldoAvisos(m) {
    const sb = m.saldos, A = [], adm = PERM.admin;
    if (SD && !SD.ok) A.push({ h: `⚠ Não consegui ler os <b>saldos bancários digitados</b> (${esc(SD.erro)}). Se ainda não rodou <code>supabase/rxp-saldos.sql</code> no Supabase, rode (veja o COMO_ATUALIZAR.txt).`, t: 'Não consegui ler os saldos bancários digitados (' + SD.erro + ')' });
    if (!sb.algum) { A.push({ h: '⚠ Ainda não há <b>saldo bancário real</b> digitado para este período: o saldo realizado fica “–”. ' + (adm ? 'Digite no quadro “Saldo bancário real” logo abaixo dos cartões.' : 'Peça ao administrador para digitar o saldo de banco de cada mês.'), t: 'Sem saldo bancário real digitado para o período: saldo realizado indisponível.' }); return A }
    if (sb.falta.length) { const l = sb.falta.map(x => x.lb + (x.algum ? ' (falta ' + contasN(x.falta) + ')' : '')); A.push({ h: `⚠ Falta o <b>saldo bancário real</b> de ${l.map(esc).join(', ')}: o saldo realizado desse mês fica “–” (vale a soma das duas contas, só com as duas digitadas).${adm ? '' : ' Peça ao administrador para digitar.'}`, t: 'Falta o saldo bancário real de ' + l.join(', ') }) }
    if (sb.antPrecisa) A.push({ h: `⚠ Falta o saldo bancário de <b>${esc(PER.lb(sb.ant))}</b> (mês anterior ao período)${sb.antFalta.length < sb.cod.length ? ' — falta ' + esc(contasN(sb.antFalta)) : ''}: é o saldo inicial de ${esc(PER.lb(m.ms[0]))}.`, t: 'Falta o saldo bancário de ' + PER.lb(sb.ant) + ' (mês anterior ao período), que é o saldo inicial de ' + PER.lb(m.ms[0]) });
    return A;
  }
  const saldoAvisosHtml = m => saldoAvisos(m).map(x => x.h), saldoAvisosTxt = m => saldoAvisos(m).map(x => x.t);
  function avisos(m) {
    const A = [], amb = t => `<div class="rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 px-3 py-2 text-sm" role="status">${t}</div>`;
    if (m.semParD.length) A.push(amb(`⚠ <b>Categorias do Dashboard sem par na Programação</b> (entram na tabela como “sem par”, sem projetado): ${m.semParD.map(x => `<b>${esc(x.k)}</b> (${f(x.v)})`).join(', ')}. Para parear, acrescente o nome no <code>MAPA</code> no topo de <code>js/modulos/realizado_projetado.js</code>.`));
    if (m.semParP.length) A.push(amb(`⚠ <b>Categorias da Programação sem par no Dashboard</b> (nenhuma categoria do Plano de Naturezas com esse nome; o realizado fica zerado): ${m.semParP.map(x => `<b>${esc(x.k)}</b> (projetado ${f(x.v)})`).join(', ')}.`));
    const fo = D && D.fonte;
    if (fo && !D.vazio) {
      if (!fo.nEnt) A.push(amb(`⚠ Não encontrei <b>entradas de ${esc(REAL.cliente)}</b> na base do Dashboard: o realizado das entradas fica zerado. Confira o nome em <code>REAL</code> no topo de <code>js/modulos/realizado_projetado.js</code>.`));
      const sc = (fo.contas || []).filter(x => !x.achou).map(x => { const k = REAL.contas.find(y => y.c == x.c); return (k ? k.n + ' ' : '') + x.c });
      if (sc.length) A.push(amb(`⚠ Nenhum lançamento da conta <b>${esc(sc.join(' e '))}</b> na base do Dashboard: confira o código em <code>REAL</code> no topo de <code>js/modulos/realizado_projetado.js</code>. As saídas dessa conta não entram no realizado.`));
      if (fo.hcv === false) A.push(amb('⚠ A base do Dashboard não tem a coluna <b>CLASSIFICACAO</b>: as saídas de fornecedores seguem a regra anterior por categoria e natureza (a mesma da aba Saída · Fornecedores).'));
    }
    saldoAvisosHtml(m).forEach(t => A.push(amb(t)));
    if (m.semSaldoIni.length) A.push(amb(`⚠ A Programação não tem <b>saldo inicial</b> lançado para ${m.semSaldoIni.map(x => esc(PER.lb(x))).join(', ')}: o saldo projetado desses meses fica “–”.`));
    if (P && P.rascunho) A.push(amb('⚠ A Programação está em <b>rascunho</b> (ainda não publicada): o projetado é o da sua tela.'));
    if (D && D.erro) A.push(amb('⚠ Não consegui atualizar o Dashboard agora (' + esc(D.erro) + '): estou usando a última base carregada neste navegador.'));
    return A.length ? `<div class="space-y-2" id="rxp-avisos">${A.join('')}</div>` : '';
  }

  /* quadro do administrador: saldo bancário real no fechamento de cada mês, por conta (só PERM.admin vê; o banco também só deixa o administrador gravar) ------------------------------ */
  const idSd = (m, c) => 'rxp-sd-' + m + '-' + c;
  const valSd = (m, c) => { const id = idSd(m, c); if (DRAFT[id] != null) return DRAFT[id]; const v = SD.s[m] && SD.s[m][c]; return typeof v == 'number' ? fn(v) : '' };
  const totSd = m => { const vs = COD().map(c => num(valSd(m, c))); return vs.every(v => isFinite(v)) ? fn(r2(vs.reduce((a, b) => a + b, 0))) : '–' };
  function quadroSaldos(m) {
    if (!PERM.admin) return '';
    const sb = m.saldos, linhas = [sb.ant].concat(m.ms), nDig = m.ms.filter(x => sb.dig[x].tot != null).length, aberto = SDOPEN == null ? !sb.algum : SDOPEN, cts = REAL.contas;
    const cab = `<th scope="col" class="px-3 py-2 text-left">Mês</th>` + cts.map(x => `<th scope="col" class="px-3 py-2 text-right whitespace-nowrap">${esc(x.n)} <span class="font-normal text-slate-500">${esc(x.c)}</span></th>`).join('') + `<th scope="col" class="px-3 py-2 text-right">Total</th>`;
    const lin = mm => {
      const i = m.ms.indexOf(mm), x = i >= 0 ? m.mes[i] : null, ehAnt = mm == sb.ant,
        nome = ehAnt ? `${esc(PER.lb(mm))} <span class="block max-w-[12rem] whitespace-normal text-[11px] font-normal leading-tight text-slate-500">mês anterior ao período · saldo inicial de ${esc(PER.lb(m.ms[0]))}</span>` : `${esc(PER.lb(mm))}${x && x.parcial ? ' <span class="ml-1 rounded bg-amber-500/20 px-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300" title="Mês em andamento: digite o saldo de hoje ou deixe em branco">parcial</span>' : ''}`;
      return `<tr class="border-t border-slate-200 dark:border-slate-800"><th scope="row" class="px-3 py-1.5 text-left font-semibold whitespace-nowrap">${nome}</th>`
        + cts.map(c => `<td class="px-2 py-1"><input id="${idSd(mm, c.c)}" data-sd="1" data-m="${mm}" data-c="${c.c}" class="inp w-full min-w-[9.5rem] !px-2 !py-1.5 text-right text-sm font-semibold" value="${esc(valSd(mm, c.c))}" placeholder="digite o saldo" inputmode="decimal" autocomplete="off" aria-label="Saldo bancário da conta ${esc(c.n)} ${esc(c.c)} no fim de ${esc(PER.lb(mm))}" onfocus="this.select()" oninput="rxp.sdIn('${mm}')"></td>`).join('')
        + `<td class="px-3 py-1.5 text-right font-bold tabular-nums whitespace-nowrap" id="rxp-sdt-${mm}">${totSd(mm)}</td></tr>`;
    };
    const tom = SDMSG ? (SDMSG.tom == 'erro' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400') : '';
    return `<details class="card" id="rxp-sd" ${aberto ? 'open' : ''} ontoggle="rxp.sdAb(this.open)"><summary class="cursor-pointer font-semibold select-none">💰 Saldo bancário real (fechamento do mês) <span class="ml-2 text-xs font-normal text-slate-500">só o administrador vê e digita · ${nDig} de ${m.ms.length} ${m.ms.length == 1 ? 'mês digitado' : 'meses digitados'}</span></summary>
      <p class="mt-2 text-xs text-slate-500 dark:text-slate-400">Digite, para cada mês, o saldo de banco no <b>fim do mês</b> em cada conta (ex.: 1.234.567,89; saldo negativo com “-”). O saldo realizado do mês é a <b>soma das duas contas</b> e só vale quando as duas estão preenchidas. A 1ª linha (mês anterior ao período) é o saldo inicial do 1º mês. Campo em branco = sem saldo. Os valores ficam só no banco de dados do Supabase.</p>
      <div class="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800"><table class="w-full text-[13px]" data-no-report-sort><caption class="sr-only">Saldo bancário real por mês e por conta</caption><thead class="bg-slate-100 dark:bg-slate-800 text-xs uppercase tracking-wide"><tr>${cab}</tr></thead><tbody>${linhas.map(lin).join('')}</tbody></table></div>
      <div class="mt-3 flex flex-wrap items-center gap-2"><button type="button" class="btn disabled:opacity-50" id="rxp-sd-salvar" ${SALVANDO ? 'disabled' : ''} onclick="rxp.sdSalva()">💾 Salvar saldos</button><button type="button" class="btn2" id="rxp-sd-desc" onclick="rxp.sdDesc()">↺ Descartar alterações</button>
        <span id="rxp-sd-msg" class="text-sm ${tom}" role="status" aria-live="polite">${SDMSG ? esc(SDMSG.t) : ''}</span></div></details>`;
  }

  function periodo() {
    const ML = P.ML, pd = P.padrao, difere = !PER.igual(S, pd), on = difere ? ' flt-on' : '',
      sel = (k, v) => `<label class="flt${on}">${on ? '' : SPC}${k == 'de' ? 'De' : 'Até'} <select id="rxp-${k}" class="inp" onchange="rxp.per('${k}',this.value)">${ML.map(x => `<option value="${x}" ${x == v ? 'selected' : ''}>${PER.lb(x)}</option>`).join('')}</select></label>`;
    return `<div class="flex flex-wrap items-center gap-2" id="rxp-per" role="group" aria-label="Período (quadrimestre da Programação Financeira)"><span class="text-xs font-bold uppercase tracking-wide text-slate-500">📅 Período</span>${sel('de', S.de)}${sel('ate', S.ate)}${difere ? `<button type="button" id="rxp-padrao" class="btn2" title="Voltar ao período da Programação (${PER.lb(pd.de)} a ${PER.lb(pd.ate)})" onclick="rxp.padrao()">↺ Padrão</button>` : ''}</div>`;
  }

  function cabeca() {
    const ok = !!M;
    return `<div class="flex flex-wrap items-center gap-x-4 gap-y-3"><h1 class="text-2xl font-bold">Realizado x Projetado</h1>${P && P.ok && !P.vazio ? periodo() : ''}
      <div class="ml-auto flex flex-wrap items-center gap-2"><button type="button" class="btn2 disabled:opacity-50" id="rxp-pdf" ${ok ? '' : 'disabled'} onclick="rxp.pdf()">📄 PDF</button><button type="button" class="btn disabled:opacity-50" id="rxp-xl" ${ok ? '' : 'disabled'} onclick="rxp.xl()">📊 Excel</button></div></div><div id="rxp-exp" class="hidden mt-2 text-sm text-rose-600 dark:text-rose-400" role="alert"></div>`;
  }
  const fonte = () => `<p class="text-xs text-slate-500 dark:text-slate-400" id="rxp-fonte" title="Saldo realizado = soma do saldo bancário real digitado pelo administrador (${esc(contasTxt())}) no fim do mês; o saldo inicial de um mês é o fechamento do mês anterior. Entradas e saídas vêm do Dashboard e não alteram esse saldo.">Realizado: Dashboard Financeiro (${esc(realTxt())}${D && D.ate ? ' · base até ' + esc(brd(D.ate)) : ''}) · Saldo realizado: saldo bancário digitado (${esc(contasTxt())}) · Projetado: Programação Financeira Quadrimestral${P && P.em ? ' (publicada em ' + esc(P.em.split(' · ')[0]) + ')' : ''} · valores em R$</p>`;

  /* tabela ---------------------------------------------------------------------------------------------------------------------------------------------------- */
  function tabela(m) {
    const { mes, T } = m, H1 = 'sticky top-0 z-20 h-9 bg-slate-100 dark:bg-slate-800 text-center border-b border-slate-300 dark:border-slate-700',
      H2 = 'sticky top-9 z-20 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-right whitespace-nowrap border-b border-slate-300 dark:border-slate-700';
    let h1 = `<th class="${H1} sticky left-0 z-30" aria-hidden="true"></th>`, h2 = `<th scope="col" class="${H2.replace('text-right', 'text-left')} sticky left-0 z-30 min-w-[17rem]">Categoria (R$)</th>`;
    const grp = (lb, sub) => {
      const bl = 'border-l-2 border-slate-300 dark:border-slate-700';
      h1 += `<th colspan="3" scope="colgroup" class="${H1} ${bl} px-3 whitespace-nowrap uppercase tracking-wide text-xs">${esc(lb)}${sub || ''}</th>`;
      h2 += `<th scope="col" class="${H2} ${bl} min-w-[7.5rem]">Projetado<span class="sr-only"> (valor projetado em reais)</span></th><th scope="col" class="${H2} min-w-[7.5rem]">Realizado<span class="sr-only"> (valor realizado em reais)</span></th><th scope="col" class="${H2} min-w-[6.5rem]">Var. %<span class="sr-only"> (variação do valor realizado sobre o projetado)</span></th>`;
    };
    mes.forEach(x => grp(x.lb, x.parcial ? ' <span class="ml-1 rounded bg-amber-500/20 px-1 text-[10px] font-semibold normal-case tracking-normal text-amber-700 dark:text-amber-300" title="Mês em andamento: realizado até ' + esc(brd(m.base)) + '">parcial</span>' : ''));
    const w = T.W.length ? T.W : null, ate = T.parcialAte;
    grp('Total acumulado', w ? ` <span class="block text-[10px] font-normal normal-case tracking-normal text-slate-500">${esc(PER.lb(mes[w[0]].m))}${w.length > 1 ? ' a ' + esc(PER.lb(ate)) : ''}</span>` : ` <span class="block text-[10px] font-normal normal-case tracking-normal text-slate-500">período inteiro (sem realizado)</span>`);
    const cel = (p, r, o = {}) => { /* três células: Projetado | Realizado | Var. % */
      const v = variacao(r, p), bg = o.tot ? ' bg-slate-50 dark:bg-slate-900' : '', bl = o.bl ? ' border-l-2 border-slate-300 dark:border-slate-700' : '', bb = ' border-b border-slate-200 dark:border-slate-800';
      const cp = o.sai || o.cat ? neg(p) : neg(p), cr = neg(r), b = o.b ? ' font-bold' : '';
      return `<td class="px-3 py-1 text-right whitespace-nowrap tabular-nums${bg}${bl}${bb}${b}${cp}"${sv(p)}>${p == null ? '<span class="text-slate-400">–</span><span class="sr-only">sem projetado</span>' : nz(p)}</td>`
        + `<td class="px-3 py-1 text-right whitespace-nowrap tabular-nums${bg}${bb}${b}${cr}"${sv(r)}>${nz(r)}</td>`
        + `<td class="px-3 py-1 text-right whitespace-nowrap tabular-nums${bg}${bb}"${sd(v)}>${varHtml(v)}</td>`;
    };
    const FC = 'sticky left-0 z-10 px-3 py-1 whitespace-nowrap border-b border-slate-200 dark:border-slate-800';
    const row = (titulo, L, o = {}) => `<tr class="${o.bg || ''}"><td class="${FC} ${o.bg ? 'bg-slate-100 dark:bg-slate-800' : 'bg-white dark:bg-black'} ${o.b ? 'font-bold' : ''} ${o.c || ''}">${titulo}</td>`
      + mes.map((x, i) => cel(L.P[i], L.R[i], { b: o.b, bl: 1, sai: o.sai })).join('') + cel(L.T.P, L.T.R, { b: 1, bl: 1, tot: 1, sai: o.sai }) + '</tr>';
    let b = '';
    b += row('SALDO INICIAL', m.lin.ini, { b: 1, c: 'text-indigo-600 dark:text-indigo-300' });
    b += row('(+) ENTRADAS <span class="font-normal text-xs text-slate-500">(NF líquida de sinal e retenção)</span>', m.lin.ent, { b: 1, c: 'text-emerald-700 dark:text-emerald-400' });
    b += row(`<button type="button" id="rxp-tg" class="inline-block w-5 text-center rounded hover:bg-indigo-500/20" aria-expanded="${OPEN}" title="Expandir ou recolher as categorias de saída" onclick="rxp.tg()">${OPEN ? '▾' : '▸'}</button>(−) SAÍDAS`, m.lin.sai, { b: 1, bg: 'bg-slate-100 dark:bg-slate-800', sai: 1 });
    m.cats.forEach(l => {
      const zero = !l.semPar && !l.T.P && !(l.T.R) && !l.P.some(v => v) && !l.R.some(v => v);
      b += `<tr data-sub="1" class="${OPEN ? '' : 'hidden'}"><td class="${FC} bg-white dark:bg-black pl-8 ${l.semPar ? 'text-amber-700 dark:text-amber-300' : zero ? 'text-slate-500' : ''}">${l.semPar ? '<span title="Categoria do Dashboard sem par na Programação (veja o aviso em âmbar)">⚠ ' + esc(l.k) + ' <span class="text-[10px]">(sem par)</span></span>' : esc(l.k)}</td>`
        + m.mes.map((x, i) => cel(l.P[i], l.R[i], { bl: 1, cat: 1 })).join('') + cel(l.T.P, l.T.R, { bl: 1, tot: 1, cat: 1 }) + '</tr>';
    });
    b += row('SALDO DO PERÍODO', m.lin.sal, { b: 1, bg: 'bg-slate-100 dark:bg-slate-800' });
    b += row('SALDO ACUMULADO', m.lin.acc, { b: 1, c: 'text-indigo-600 dark:text-indigo-300' });
    /* a tabela não tem <tbody> de rodapé: o ordenador só mexe nas categorias (linhas entre “(−) SAÍDAS” e “SALDO DO PERÍODO”) */
    return `<div class="card p-0"><div class="px-4 pt-4 pb-2"><h2 class="font-semibold">Fluxo de Caixa · ${esc(PER.lb(S.de))}${S.de == S.ate ? '' : ' a ' + esc(PER.lb(S.ate))}</h2></div>
      <div id="rxp-tw" class="overflow-auto max-h-[72vh] relative rounded-b-2xl" tabindex="0" role="region" aria-label="Tabela Fluxo de Caixa: realizado x projetado, com rolagem horizontal"><table id="rxp-tab" class="w-full text-[13px] border-separate border-spacing-0"><caption class="sr-only">Fluxo de caixa por mês e total acumulado: valor projetado, valor realizado e variação percentual. Saídas aparecem com sinal negativo.</caption>
      <thead><tr>${h1}</tr><tr>${h2}</tr></thead><tbody>${b}</tbody></table></div></div>`;
  }

  /* gráficos ------------------------------------------------------------------------------------------------------------------------------------------------- */
  const cores = () => document.documentElement.classList.contains('dark')
    ? { real: '#818cf8', proj: '#94a3b8', ent: '#34d399', sai: '#fb7185', hoje: '#fbbf24', fundo: '#000000' } : { real: '#4338ca', proj: '#64748b', ent: '#059669', sai: '#e11d48', hoje: '#b45309', fundo: '#ffffff' };
  const hojePlugin = { id: 'rxpHoje', afterDatasetsDraw(c, a, o) {
    if (!o || o.x == null) return; const xs = c.scales.x, ys = c.scales.y; if (!xs || !ys) return;
    const x = xs.getPixelForValue(o.x); /* o.x já vem em unidades do eixo (0 = “Início”, i + dia/dias = dentro do mês i) */
    if (x < xs.left - 1 || x > xs.right + 1) return;
    const g = c.ctx; g.save(); g.strokeStyle = o.cor; g.fillStyle = o.cor; g.lineWidth = 1.5; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(x, ys.top); g.lineTo(x, ys.bottom); g.stroke(); g.setLineDash([]);
    g.font = 'bold 11px ' + Chart.defaults.font.family; g.textAlign = x > xs.right - 40 ? 'right' : 'left'; g.textBaseline = 'top'; g.fillText('Hoje', x + (g.textAlign == 'left' ? 4 : -4), ys.top + 2); g.restore();
  } };
  function graficos() {
    Object.values(CH).forEach(c => { try { c.destroy() } catch (e) { } }); CH = {};
    if (!M || typeof Chart == 'undefined') return;
    const e1 = document.getElementById('rxp-c1'), e2 = document.getElementById('rxp-c2'), C = cores(), G = M.G, hx = posHoje(M.ms, M.hoje), ip = M.mes.findIndex(x => x.parcial) + 1 || -1;   /* ip = posição do mês em andamento no eixo (0 = “Início”): o ponto dele é vazado, porque o realizado vai só até hoje */
    const base = { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { y: { ticks: { callback: v => cmp(v) } } } };
    if (e1) CH.c1 = new Chart(e1, { type: 'line', plugins: [hojePlugin], data: { labels: G.labels, datasets: [
      { label: 'Realizado', data: G.saldoR, borderColor: C.real, backgroundColor: C.real, borderWidth: 3, pointRadius: 4, pointHoverRadius: 6, tension: 0, spanGaps: false, pointBorderWidth: 2, pointBorderColor: C.real, pointBackgroundColor: c => c.dataIndex === ip ? C.fundo : C.real },
      { label: 'Projetado', data: G.saldoP, borderColor: C.proj, backgroundColor: C.proj, borderWidth: 2, borderDash: [3, 5], pointRadius: 3, pointStyle: 'rectRot', tension: 0, spanGaps: false }] },
      options: { ...base, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, pointStyle: 'line', boxWidth: 36 } }, datalabels: { display: false }, rxpHoje: { x: hx, cor: C.hoje }, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + (c.parsed.y == null ? '–' : f(c.parsed.y)) + (c.datasetIndex === 0 && c.dataIndex === ip ? ' (realizado até ' + brd(M.base || M.hoje).slice(0, 5) + ', mês em andamento)' : '') } } } } });
    if (e2) CH.c2 = new Chart(e2, { type: 'bar', data: { labels: M.mes.map(x => x.lb), datasets: [
      { label: 'Entradas · Projetado', data: G.entP, backgroundColor: C.ent + '55', borderColor: C.ent, borderWidth: 2 },
      { label: 'Entradas · Realizado', data: G.entR, backgroundColor: C.ent, borderColor: C.ent, borderWidth: 2 },
      { label: 'Saídas · Projetado', data: G.saiP, backgroundColor: C.sai + '55', borderColor: C.sai, borderWidth: 2 },
      { label: 'Saídas · Realizado', data: G.saiR, backgroundColor: C.sai, borderColor: C.sai, borderWidth: 2 }] },
      options: { ...base, plugins: { legend: { position: 'bottom' }, datalabels: { display: false }, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + (c.parsed.y == null ? '–' : f(c.parsed.y)) } } } } });
  }
  const bloco = (id, titulo, alt) => `<div class="card"><h2 class="font-semibold mb-2">${titulo}</h2><div class="relative w-full" style="height:320px"><canvas id="${id}" role="img" aria-label="${esc(alt)}"></canvas></div></div>`;
  function altSaldo(m) { return 'Gráfico de linhas do saldo de caixa acumulado, realizado e projetado, de ' + PER.lb(S.de) + ' a ' + PER.lb(S.ate) + '. ' + m.mes.map((x, i) => x.lb + ': projetado ' + (m.lin.acc.P[i] == null ? 'sem saldo' : f(m.lin.acc.P[i])) + (x.tem ? ', realizado ' + f(x.acc) : ', sem realizado')).join('; ') + '.' }
  function altBarras(m) { return 'Gráfico de barras de entradas e saídas por mês, realizado e projetado. ' + m.mes.map((x, i) => x.lb + ': entradas projetadas ' + f(m.lin.ent.P[i]) + (x.tem ? ', realizadas ' + f(x.ent) : ', sem realizado') + '; saídas projetadas ' + f(-m.lin.sai.P[i]) + (x.tem ? ', realizadas ' + f(x.sai) : '')).join('; ') + '.' }

  /* tela ------------------------------------------------------------------------------------------------------------------------------------------------------ */
  const msg = (t, tom) => `<div class="card py-10 text-center" id="rxp-msg"><div class="text-4xl mb-2">⚖️</div><p class="${tom == 'erro' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'} max-w-2xl mx-auto">${t}</p></div>`;
  function corpo() {
    if (SEM) { const falta = [!SEM.pd ? '<b>Dashboard Financeiro</b> (Visualizar o relatório)' : '', !SEM.pf ? '<b>Programação Financeira Quadrimestral</b> (Visualizar o relatório)' : ''].filter(Boolean).join(' e '); return msg('Você pode abrir o Realizado x Projetado, mas os números vêm de outros relatórios e o seu acesso ainda não inclui: ' + falta + '. Peça ao administrador para liberar em Usuários.', 'erro') }
    if (LOAD && !M) return msg('Carregando o realizado (Dashboard) e o projetado (Programação)…');
    if (ERR) return msg(esc(ERR), 'erro');
    if (P && P.ok && P.vazio) return msg('A Programação Financeira Quadrimestral ainda não tem base publicada: sem o projetado não há o que comparar.');
    if (!M) return msg('Sem dados para mostrar.');
    return fonte() + avisos(M) + (D && D.vazio ? '<div class="rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 px-3 py-2 text-sm" role="status">⚠ O Dashboard ainda não tem base publicada: o realizado aparece como “–”.</div>' : '')
      + cartoes(M) + quadroSaldos(M) + bloco('rxp-c1', 'Saldo de Caixa Acumulado', altSaldo(M)) + bloco('rxp-c2', 'Entradas vs Saídas Mensal', altBarras(M)) + tabela(M);
  }
  function render() {
    const tw = document.getElementById('rxp-tw'), sl = tw ? tw.scrollLeft : 0, st = tw ? tw.scrollTop : 0, y = window.scrollY;
    VIEW.innerHTML = cabeca() + '<div class="space-y-6 mt-6">' + corpo() + '</div>';
    const t2 = document.getElementById('rxp-tw'); if (t2) { t2.scrollLeft = sl; t2.scrollTop = st }
    if (M) graficos();
    if (y && visivel()) window.scrollTo(0, y);
  }

  /* ---------- exportar: Excel ---------- */
  const NOME = () => 'realizado_x_projetado_' + S.de + '_a_' + S.ate;
  const exErro = t => { const e = document.getElementById('rxp-exp'); if (e) { e.textContent = t; e.classList.remove('hidden') } };
  async function xl() {
    if (!M) return;
    try {
      const E = XR, c = E.C, m = M, wb = XP.book({ titulo: 'Realizado x Projetado' }), rod = 'Consórcio Santa Dulce · Realizado x Projetado', per = PER.lb(S.de) + (S.de == S.ate ? '' : ' a ' + PER.lb(S.ate)),
        sub = 'Período: ' + per + ' · ' + realCurto(m.base) + ' · Projetado: Programação Financeira Quadrimestral · Gerado em ' + E.hoje();
      const R0 = wb.sheet('Resumo', { tab: c.navy, grid: false, sel: true, rod, zoom: 90 });
      [30, 16, 16, 16, 16, 16, 16, 30].forEach((w, i) => R0.width(2 + i, w));
      E.cab(R0, 9, { titulo: 'Realizado x Projetado · ' + per, sub });
      let r = 7;
      const K = m.K, pv = v => v == null ? 'sem cálculo' : varTxt(v);
      const kp = (col, label, v, cor, sbt) => E.kpi(R0, r, col, { w: 2, label, v: v == null ? '–' : v, nf: 'moedaZ', cor, sub: sbt, rows: 4 });
      kp(2, 'SALDO ATUAL (realizado)', K.atual.R, c.blue, 'Projetado ' + (K.atual.P == null ? '–' : fn(K.atual.P)) + ' · Var. ' + pv(K.atual.v));
      kp(4, 'ENTRADAS ACUMULADAS', K.ent.R, c.grn, K.ent.pct == null ? 'sem cálculo' : pc1(K.ent.pct) + '% do projetado (' + fn(K.ent.P) + ')');
      kp(6, 'SAÍDAS ACUMULADAS', K.sai.R, c.red, K.sai.pct == null ? 'sem cálculo' : pc1(K.sai.pct) + '% do projetado (' + fn(K.sai.P) + ')');
      kp(8, 'SALDO PREVISTO NO FIM DO QUADRIMESTRE', K.prev.V, c.amb, 'Projetado ' + (K.prev.P == null ? '–' : fn(K.prev.P)) + ' · Var. ' + pv(K.prev.v));
      r += 5; R0.height(r, 8); r++;
      filtroTxt().forEach(t => { r = E.alerta(R0, r, 2, 9, 'warn', t) });
      m.semParD.forEach(x => { r = E.alerta(R0, r, 2, 9, 'warn', 'Categoria do Dashboard sem par na Programação: ' + x.k + ' (' + fn(x.v) + ')') });
      m.semParP.forEach(x => { r = E.alerta(R0, r, 2, 9, 'warn', 'Categoria da Programação sem par no Dashboard: ' + x.k + ' (projetado ' + fn(x.v) + ')') });
      saldoAvisosTxt(m).forEach(t => { r = E.alerta(R0, r, 2, 9, 'warn', t) });
      if (m.semSaldoIni.length) r = E.alerta(R0, r, 2, 9, 'warn', 'Sem saldo inicial lançado na Programação para ' + m.semSaldoIni.map(PER.lb).join(', ') + ': saldo projetado indisponível.');
      r = E.sec(R0, r, 2, 9, 'Dados dos gráficos'); const GR = r;
      const G = m.G, linhas = [['Mês', 'Saldo · Realizado', 'Saldo · Projetado', 'Entradas · Projetado', 'Entradas · Realizado', 'Saídas · Projetado', 'Saídas · Realizado']];
      const T1 = E.tabela(R0, GR, 2, linhas[0].map((h, j) => ({ h, g: x => x[j], nf: j ? 'moedaZ' : null, al: j ? 'right' : 'left' })), m.mes.map((x, i) => [x.lb, G.saldoR[i + 1], G.saldoP[i + 1], G.entP[i], G.entR[i], G.saiP[i], G.saiR[i]]), { total: false, hh: 30 });
      r = T1.end + 1; const g1 = r; r += 16; R0.height(r, 8); r++; const g2 = r; r += 16;
      const cat = { sh: R0, r1: T1.r1, c1: 2, r2: T1.r2, c2: 2 }, sr = (nm, col, cor, t, ax) => ({ name: nm, vals: { sh: R0, r1: T1.r1, c1: col, r2: T1.r2, c2: col }, color: cor, type: t });
      R0.chart({ kind: 'line', title: 'Saldo de Caixa Acumulado (fim de cada mês)', r1: g1, c1: 2, r2: g1 + 15, c2: 9, cats: cat, legend: 'b', vnf: '#,##0', asz: 800, series: [sr('Realizado', 3, c.blue), sr('Projetado', 4, '7B8794')] });
      const sbq = m.saldos, cabSb = ['Mês'].concat(REAL.contas.map(x => x.n + ' ' + x.c), ['Total (saldo realizado)']);
      R0.chart({ kind: 'col', title: 'Entradas vs Saídas Mensal', r1: g2, c1: 2, r2: g2 + 15, c2: 9, cats: cat, legend: 'b', vnf: '#,##0', asz: 800, series: [sr('Entradas · Projetado', 5, 'A5D6B7'), sr('Entradas · Realizado', 6, c.grn), sr('Saídas · Projetado', 7, 'EBA7A7'), sr('Saídas · Realizado', 8, c.red)] });
      /* saldo bancário real digitado (a origem do saldo realizado), uma linha por mês — a 1ª é o mês anterior ao período */
      r = E.sec(R0, r, 2, 9, 'Saldo bancário real digitado (fechamento do mês)');
      E.tabela(R0, r, 2, cabSb.map((h, j) => ({ h, g: x => x[j], nf: j ? 'moedaZ' : null, al: j ? 'right' : 'left' })),
        [sbq.ant].concat(m.ms).map(mm => [PER.lb(mm) + (mm == sbq.ant ? ' (mês anterior ao período)' : '')].concat(REAL.contas.map(x => sbq.dig[mm][x.c]), [sbq.dig[mm].tot])), { total: false, hh: 30 });

      /* aba da tabela: Categoria + (Projetado | Realizado | Var. %) por mês e no Total acumulado */
      const rows = [{ t: 'SALDO INICIAL', L: m.lin.ini, k: 'tot' }, { t: '(+) ENTRADAS (NF líquida de sinal e retenção)', L: m.lin.ent, k: 'tot' }, { t: '(−) SAÍDAS', L: m.lin.sai, k: 'sai' }]
        .concat(m.cats.map(l => ({ t: '      ' + (l.semPar ? '⚠ ' + l.k + ' (sem par)' : l.k), L: l, k: 'cat' }))).concat([{ t: 'SALDO DO PERÍODO', L: m.lin.sal, k: 'sai' }, { t: 'SALDO ACUMULADO', L: m.lin.acc, k: 'tot' }]);
      const vx = (a, b) => { const v = variacao(b, a); return v == null ? null : v.t == 'eq' ? 0 : v.p / 100 };
      const cols = [{ h: 'CATEGORIA (R$)', g: x => x.t, w: 1, maxW: 48 }];
      const grupos = m.mes.map((x, i) => ({ lb: x.lb.toUpperCase() + (x.parcial ? ' (parcial)' : ''), at: L => [L.P[i], L.R[i]] })).concat([{ lb: 'TOTAL ACUMULADO', at: L => [L.T.P, L.T.R] }]);
      grupos.forEach(gp => {
        cols.push({ h: 'PROJETADO', g: x => gp.at(x.L)[0], nf: 'moedaZ' }, { h: 'REALIZADO', g: x => gp.at(x.L)[1], nf: 'moedaZ' }, { h: 'VAR. %', g: x => { const [a, b] = gp.at(x.L); return vx(a, b) }, nf: 'pct', al: 'right' });
      });
      const FM = E.dados(wb, 'Fluxo de Caixa', { titulo: 'Fluxo de Caixa · ' + per + ' · Realizado x Projetado', sub, rod, rows, cols, fz: 1, cent: 1, total: false, hh: 30 });
      const ws = FM.ws, HR = 7; ws.height(HR - 1, 18);
      const gs = { b: 1, c: c.white, fg: c.navy, h: 'center', v: 'center', sz: 9, bl: ['thin', c.white], br: ['thin', c.white] };
      grupos.forEach((gp, i) => ws.merge(HR - 1, 3 + i * 3, HR - 1, 5 + i * 3, gp.lb, gs));
      rows.forEach((x, i) => { const rr = FM.t.r1 + i; if (x.k != 'cat') ws.fillR(rr, 2, rr, FM.last, { fg: x.t.startsWith('(−)') || x.t == 'SALDO DO PERÍODO' ? c.sky2 : c.sky, b: 1, c: c.navy }) });
      ws.fillR(FM.t.r1, FM.last - 2, FM.t.r2, FM.last, { fg: c.sky });
      const rL = FM.t.r2 + 2; ws.put(rL, 2, 'Var. % = (Realizado − Projetado) ÷ |Projetado|; até ±0,5% = em equilíbrio (–); projetado zero ou mês sem realizado = vazio. Saídas negativas: positivo = melhor que o projetado. Total acumulado = meses com realizado.', { i: 1, sz: 9, c: c.mute });
      ws.o.titles = [HR - 1, HR]; ws.o.zoom = 90;
      await saveAs(NOME() + '.xlsx', await wb.save());
    } catch (e) { exErro('Não consegui gerar o Excel: ' + ((e && e.message) || e)) }
  }

  /* ---------- exportar: PDF ---------- */
  function pdf() {
    if (!M) return;
    try {
      const m = M, d = new jspdf.jsPDF('l', 'pt', 'a4'), per = PER.lb(S.de) + (S.de == S.ate ? '' : ' a ' + PER.lb(S.ate)), W = d.internal.pageSize.getWidth(), X = 36;
      try { d.addImage(LOGO, 'PNG', X, 22, 36 * LR, 36) } catch (e) { }
      d.setFontSize(16).text('Gestão Financeira CSD · Realizado x Projetado', X + 36 * LR + 14, 38);
      d.setFontSize(9).text('Período: ' + per + ' · Projetado: Programação Financeira Quadrimestral · Gerado em ' + new Date().toLocaleString('pt-BR'), X + 36 * LR + 14, 54);
      d.setFontSize(8).text(realCurto(m.base), X + 36 * LR + 14, 66, { maxWidth: W - 2 * X - 36 * LR - 14 });
      const K = m.K, vv = v => v == null ? '–' : varTxt(v), mv = v => v == null ? '–' : f(v);
      d.autoTable({ startY: 82, head: [['Indicador', 'Realizado', 'Projetado', 'Var. % / % do projetado']], theme: 'grid', styles: { fontSize: 8.5 }, headStyles: { fillColor: [79, 70, 229] }, margin: { left: X, right: X }, body: [
        ['Saldo atual (' + (K.atual.m ? PER.lb(K.atual.m) : '–') + ')', mv(K.atual.R), mv(K.atual.P), vv(K.atual.v)],
        ['Entradas acumuladas', mv(K.ent.R), mv(K.ent.P), K.ent.pct == null ? '–' : pc1(K.ent.pct) + '% do projetado'],
        ['Saídas acumuladas', mv(K.sai.R), mv(K.sai.P), K.sai.pct == null ? '–' : pc1(K.sai.pct) + '% do projetado'],
        ['Saldo previsto no fim do quadrimestre', mv(K.prev.V), mv(K.prev.P), vv(K.prev.v)]] });
      let y = d.lastAutoTable.finalY + 10;
      const av = [].concat(filtroTxt(), m.semParD.map(x => 'Categoria do Dashboard sem par na Programação: ' + x.k + ' (' + f(x.v) + ')'), m.semParP.map(x => 'Categoria da Programação sem par no Dashboard: ' + x.k + ' (projetado ' + f(x.v) + ')'), saldoAvisosTxt(m), m.semSaldoIni.length ? ['Sem saldo inicial lançado na Programação para ' + m.semSaldoIni.map(PER.lb).join(', ')] : []);
      if (av.length) { d.setFontSize(8.5).setTextColor(180, 83, 9); av.forEach(t => { d.text('! ' + t, X, y += 11) }); d.setTextColor(0); y += 6 }
      /* gráficos como imagem (o que está na tela) */
      try {
        const hw = (W - 2 * X - 12) / 2, HMAX = 175, caixa = [];   /* duas imagens lado a lado, cada uma na proporção do próprio gráfico (sem esticar), cabendo numa caixa de hw × HMAX */
        [CH.c1, CH.c2].forEach((c, i) => { if (!c || !c.canvas || !c.canvas.width) return; const ar = c.canvas.height / c.canvas.width, w = Math.min(hw, HMAX / ar); caixa.push({ img: c.toBase64Image('image/png', 1), x: X + i * (hw + 12) + (hw - w) / 2, w, h: w * ar }) });
        if (caixa.length) { const h = Math.max(...caixa.map(q => q.h)); if (y + h > d.internal.pageSize.getHeight() - 40) { d.addPage(); y = 40 } caixa.forEach(q => d.addImage(q.img, 'PNG', q.x, y, q.w, q.h)); y += h + 8 }
      } catch (e) { }
      const head1 = [{ content: '', styles: { halign: 'left' } }].concat(m.mes.map(x => ({ content: x.lb.toUpperCase() + (x.parcial ? ' (parcial)' : ''), colSpan: 3, styles: { halign: 'center' } })), [{ content: 'TOTAL ACUMULADO', colSpan: 3, styles: { halign: 'center' } }]);
      const head2 = ['Categoria (R$)']; for (let i = 0; i <= m.mes.length; i++) head2.push('Projetado', 'Realizado', 'Var. %');
      const cl = (p, r) => [p == null ? '–' : fn(p), r == null ? '–' : fn(r), varTxt(variacao(r, p))];
      const lin = (t, L) => [t].concat(m.mes.flatMap((x, i) => cl(L.P[i], L.R[i])), cl(L.T.P, L.T.R)), bold = new Set(), body = [];
      const add = (t, L, b) => { if (b) bold.add(body.length); body.push(lin(t, L)) };
      add('SALDO INICIAL', m.lin.ini, 1); add('(+) ENTRADAS (NF líquida de sinal e retenção)', m.lin.ent, 1); add('(-) SAÍDAS', m.lin.sai, 1);
      m.cats.forEach(l => add('   ' + (l.semPar ? '(sem par) ' : '') + l.k, l, 0)); add('SALDO DO PERÍODO', m.lin.sal, 1); add('SALDO ACUMULADO', m.lin.acc, 1);
      d.autoTable({ startY: y, head: [head1, head2], body, theme: 'grid', margin: { left: X, right: X, bottom: 40 }, styles: { fontSize: 6.5, cellPadding: 2, halign: 'right', lineColor: [200, 205, 215], lineWidth: .3 }, headStyles: { fillColor: [79, 70, 229], halign: 'center' },
        columnStyles: { 0: { halign: 'left', cellWidth: 130 } }, horizontalPageBreak: true, horizontalPageBreakRepeat: 0,
        didParseCell: h => {
          if (h.section != 'body') return; if (bold.has(h.row.index)) h.cell.styles.fontStyle = 'bold';
          const col = h.column.index; if (col > 0 && (col - 1) % 3 == 2) { const t = String(h.cell.raw); h.cell.styles.textColor = t[0] == '+' ? [4, 120, 87] : t[0] == '-' ? [190, 18, 60] : [100, 116, 139] }
        } });
      d.setFontSize(7).setTextColor(100).text('Var. % = (Realizado - Projetado) / |Projetado|; positivo = acima do projetado (melhor), negativo = abaixo (pior), 0,0% = em equilíbrio (até ±0,5%); - = sem cálculo. Saídas negativas. Saldo realizado = saldo bancário real digitado (Principal + Beop) no fim do mês; saldo inicial = fechamento do mês anterior; entradas e saídas vêm do Dashboard. Total acumulado = meses com realizado.', X, d.internal.pageSize.getHeight() - 22, { maxWidth: W - 2 * X });
      saveAs(NOME() + '.pdf', d.output('arraybuffer'));
    } catch (e) { exErro('Não consegui gerar o PDF: ' + ((e && e.message) || e)) }
  }

  /* ---------- digitar e salvar os saldos (só o administrador) ---------- */
  function sdIn(mm) {
    COD().forEach(c => { const el = document.getElementById(idSd(mm, c)); if (el) DRAFT[idSd(mm, c)] = el.value });
    const t = document.getElementById('rxp-sdt-' + mm); if (t) t.textContent = totSd(mm);
    if (SDMSG) { SDMSG = null; const e = document.getElementById('rxp-sd-msg'); if (e) e.textContent = '' }
  }
  const erroSalvar = e => { const t = String((e && (e.message || e.error_description)) || e || '');
    return /row-level security|bases_chave_check|violates check|permission denied|not authorized|unauthorized/i.test(t) ? 'O banco ainda não aceita gravar os saldos: rode o arquivo supabase/rxp-saldos.sql no Supabase (veja o COMO_ATUALIZAR.txt) e tente de novo.' : 'Não consegui salvar: ' + t };
  async function sdSalva() {
    if (!PERM.admin || !M || SALVANDO) return;
    const campos = [...VIEW.querySelectorAll('input[data-sd]')], novos = {}, erros = [];
    campos.forEach(el => {
      const mm = el.dataset.m, c = el.dataset.c, t = el.value.trim(); (novos[mm] = novos[mm] || {});
      if (t === '') { novos[mm][c] = null; return }
      const v = num(t); if (!isFinite(v) || Math.abs(v) >= 1e12) erros.push(PER.lb(mm) + ' · ' + c); else novos[mm][c] = r2(v);
    });
    if (erros.length) { SDMSG = { tom: 'erro', t: 'Valor inválido em: ' + erros.join('; ') + '. Use números como 1.234.567,89.' }; render(); return }
    SALVANDO = true; SDMSG = { tom: 'ok', t: 'Salvando…' }; const b = document.getElementById('rxp-sd-salvar'); if (b) b.disabled = true; const e0 = document.getElementById('rxp-sd-msg'); if (e0) e0.textContent = 'Salvando…';
    try {
      const atual = await lerSaldos(); if (!atual.ok) { SALVANDO = false; SDMSG = { tom: 'erro', t: 'Não consegui ler os saldos já gravados antes de salvar (' + atual.erro + '): nada foi gravado.' }; render(); return }   /* lê de novo e troca só os meses mostrados: não apaga o que foi digitado fora deste período */
      /* só vão para o banco os campos que o administrador MUDOU em relação ao que a tela carregou (SD): o que ele não tocou fica como está no banco, mesmo que outro administrador tenha digitado no meio-tempo */
      const s = JSON.parse(JSON.stringify(atual.s)); let mud = 0;
      Object.keys(novos).forEach(mm => COD().forEach(c => {
        const v = novos[mm][c], orig = SD.s[mm] && typeof SD.s[mm][c] == 'number' ? SD.s[mm][c] : null;
        if (v === undefined || v === orig) return; mud++;
        if (v == null) { if (s[mm]) { delete s[mm][c]; if (!Object.keys(s[mm]).length) delete s[mm] } } else (s[mm] = s[mm] || {})[c] = v;
      }));
      if (!mud) { SDMSG = { tom: 'ok', t: 'Nenhuma alteração para salvar.' }; SD = atual; SALVANDO = false; DRAFT = {}; M = monta(P, D); STAMP = ''; render(); return }
      const r = await BASE.gravar(SDKEY, { v: 1, s }, SDARQ);
      SD = { s: limpaSaldos(s), em: (r && r.atualizado_em) || '', ok: true, erro: '' }; DRAFT = {}; STAMP = '';
      SDMSG = { tom: 'ok', t: '✔ Saldos salvos (' + mud + (mud == 1 ? ' valor alterado' : ' valores alterados') + ').' };
      M = monta(P, D); SALVANDO = false; render();
    } catch (e) { SALVANDO = false; SDMSG = { tom: 'erro', t: erroSalvar(e) }; render() }
  }
  function sdDesc() { DRAFT = {}; SDMSG = null; render() }

  /* ---------- ações ---------- */
  new MutationObserver(() => { if (M && visivel()) graficos() }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); /* tema claro/escuro: refaz as cores dos gráficos */
  setInterval(() => { if (visivel() && !document.hidden && PERM.tem('rxp.ver')) carrega(true) }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visivel() && PERM.tem('rxp.ver')) carrega(true) });

  window.rxp = {
    show() {
      if (!PERM.tem('rxp.ver')) { if (typeof negado == 'function' && typeof MODS != 'undefined') negado(MODS.find(x => x.id == 'rxp')); return } /* sem permissão: “Acesso negado” (a rota de main.js já faz o mesmo; aqui é a segunda trava) */
      if (M) render(); return carrega();
    },
    per(k, v) { const s = PER.set(S, k, v); S.de = s.de; S.ate = s.ate; salva(); recalcula() },
    padrao() { if (!P || !P.padrao) return; S.de = P.padrao.de; S.ate = P.padrao.ate; salva(); recalcula() },
    tg() { OPEN = !OPEN; const b = document.getElementById('rxp-tg'); if (b) { b.textContent = OPEN ? '▾' : '▸'; b.setAttribute('aria-expanded', OPEN) } VIEW.querySelectorAll('tr[data-sub]').forEach(r => r.classList.toggle('hidden', !OPEN)) },
    sdIn, sdSalva, sdDesc, sdAb(o) { SDOPEN = !!o },
    xl, pdf,
    /* ajudantes puros, para os testes */
    calc, casar, chave, variacao, posHoje, varHtml, num, MAPA, _modelo: () => M, _saldos: () => SD, _carrega: carrega
  };
})();
