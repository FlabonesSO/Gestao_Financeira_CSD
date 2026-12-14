/* Módulo Realizado x Projetado (pedido CN) — compara, mês a mês, o que o Consórcio REALIZOU (Dashboard Financeiro) com o que a Programação Financeira Quadrimestral PROJETOU.
   NADA É DUPLICADO NEM COPIADO: o realizado vem do Dashboard (dash.rxp(): as mesmas regras de cliente, saída de fornecedores e categoria do relatório, com o filtro de REAL logo abaixo) e o projetado, da
   Programação (fluxo.rxp(): o mesmo fluxo que a tela dela monta, com o saldo inicial por mês, as entradas, as saídas por categoria e o saldo acumulado). Os dois leitores só LEEM (js/modulos/dashboard.js e
   fluxo_caixa.js); a leitura passa pelo Supabase como nos módulos de origem (cache do navegador do Dashboard; BASE.ler da Programação) e a segurança continua nas regras (RLS) de cada base:
   quem não pode ler uma delas (dash.ver / fluxo.ver) vê um aviso, nunca números. Único dado gravado aqui: o saldo bancário digitado pelo administrador (BASE · 'rxp_saldos'); não cria tabela e não guarda valor no código.
   PERMISSÃO: rxp.ver (js/core/permissoes.js; supabase/rxp-permissao.sql). Sem ela, rota e menu mandam para “Acesso negado” (main.js: go()); show() confere de novo.
   CRUZAMENTO: mês + categoria. A referência são as categorias da Programação (as 15 do fluxo e as que vierem a mais). Os nomes do Dashboard (Plano de Naturezas) são comparados sem acento, maiúsculas e pontuação;
   o que ainda não bater entra em MAPA (logo abaixo). O que continuar sem par aparece num aviso em âmbar e vira linha própria “⚠ sem par” na tabela (o total das saídas continua fechando com o Dashboard).
   VAR. % (pedido CS · V78): quanto o realizado ficou acima (+) ou abaixo (−) do projetado, em %. Entradas e saldos: (Realizado − Projetado) ÷ |Projetado| × 100, maior = VERDE, menor = VERMELHO.
   SAÍDAS (a linha “(−) SAÍDAS” e as categorias; aparecem NEGATIVAS, como na Programação): a conta é sobre o valor pago — (|Realizado| − |Projetado|) ÷ |Projetado| × 100 —, então pagou MENOS que o previsto = −x% VERDE
   e pagou MAIS = +x% VERMELHO. Sem faixa de equilíbrio: só fica neutro (cinza) quando realizado e projetado são iguais no centavo. Projetado = 0 ou mês sem realizado = “–” (sem cálculo).
   PERÍODO: o da Programação (publicado pelo administrador ou os 4 primeiros meses), com De/Até em chips .flt e js/core/periodo.js (PER) para normalizar; a escolha vale só na tela da pessoa.
   REALIZADO (pedido CO · V74) = só o que a REAL (logo abaixo) manda ler do relatório “Dashboard Financeiro”: ENTRADAS = os recebimentos do cliente REAL.cliente (TECON SALVADOR S/A), em qualquer conta; SAÍDAS = só o que a
   aba “Saída · Fornecedores” conta (critério CLASSIFICACAO = FORNECEDORES), e só das contas REAL.contas (Principal 13010565 e Beop 13010584). Rendimentos, transferências e as demais entradas e saídas ficam de fora.
   SALDO REALIZADO (pedido CP · V75) = o saldo REAL DE BANCO que o administrador digita no quadro “Saldo bancário real” (fechamento de cada mês, por conta: Principal 13010565 e Beop 13010584; o saldo do mês é a SOMA das duas,
   e só vale quando as duas foram digitadas). SALDO INICIAL do mês = fechamento do mês anterior (o 1º mês do período usa o “mês anterior ao período”, também digitado). Os valores ficam só no banco (public.bases · chave
   'rxp_saldos'; supabase/rxp-saldos.sql): leitura para quem tem rxp.ver, gravação só do administrador (RLS); nada vai para o código nem para o GitHub. Entradas e saídas vêm do Dashboard e NÃO mexem no saldo: o SALDO DO
   PERÍODO do realizado é entradas − saídas desse filtro, então inicial + período pode diferir do acumulado (a diferença é o que o banco movimentou fora do filtro: rendimentos, transferências, outras contas).
   SÓ O SALDO INICIAL (pedido CX · V83): o administrador pode escolher, no quadro “Saldo bancário real”, digitar SÓ o saldo inicial de um mês (ex.: out/2026 = o saldo de banco no fim de set/2026, nas duas contas) em vez do fechamento de cada mês.
   Nesse modo o saldo realizado VARIA pelo SALDO ACUMULADO, como na Programação: SALDO ACUMULADO do mês = SALDO INICIAL + SALDO DO PERÍODO (entradas − saídas do realizado) e o SALDO INICIAL do mês seguinte = SALDO ACUMULADO do mês anterior,
   até o último mês com realizado; o gráfico “Saldo de Caixa Acumulado” e o Total acumulado acompanham. Vale para todos os usuários e fica em rxp_saldos.modo / rxp_saldos.iniM (mesmo registro; sem SQL novo). O saldo inicial digitado é o saldo
   de banco de fechamento do mês anterior ao escolhido, guardado onde os fechamentos já ficavam (rxp_saldos.s). O saldo calculado NÃO enxerga o que o banco movimentou fora do filtro do realizado (rendimentos, transferências, outras contas).
   SALDO DO DASHBOARD (pedido CY · V84): terceira opção do quadro “Saldo bancário real” (rxp_saldos.modo = 'dash'; mesmo registro, sem SQL novo): NADA a digitar. O saldo realizado de cada mês é o saldo do Dashboard Financeiro —
   aba Saldos, coluna “= CAIXA TOTAL” (conta corrente + Contamax + Aplicado em CDB e Compromissada; pedido CZ · V85, na V84 era o “= SALDO EM C/C”), de cada conta de REAL.contas, ao fim do mês (window.dash.rxp().saldos; soma de TUDO o que passou pela conta, não só o filtro do realizado) — e só vale com as duas contas.
   SALDO ACUMULADO do mês = o saldo do fim do próprio mês; SALDO INICIAL = o do fim do mês anterior (o do 1º mês do período também; o do 1º mês da base é 0, como no Dashboard); no mês em andamento vai até a última data da base.
   Os saldos digitados nas outras opções ficam guardados e, no quadro do administrador, aparecem ao lado só para conferir (Digitado × Dashboard × Diferença). Entradas, saídas e Var. % não mudam.
   MÊS FECHADO = já terminou e a base do Dashboard o cobre inteiro; o mês corrente (ou o último da base) é “parcial” (o administrador pode digitar o saldo de hoje nele, ou deixar em branco).
   TOTAL ACUMULADO = soma dos meses COM realizado (projetado dos mesmos meses, para comparar o que é comparável); sem nenhum mês realizado, o projetado do período inteiro. No saldo, é o do último mês com saldo digitado.
   Gráficos: Chart.js (Saldo de Caixa Acumulado e Saídas Mensal), sem linhas de grade nem de borda de fundo e sem a linha “Hoje” (pedido CQ · V76). Tabela: cabeçalho, 1ª coluna e rolagem fixos; ordenação pelos botões de js/core/tabelas_ordenacao.js (só as categorias; os saldos ficam no lugar).
   SEM CARTÕES (pedido CT · V79): a tela não tem mais os 4 cartões (saldo atual, entradas e saídas acumuladas, saldo previsto); nem o Excel nem o PDF os trazem.
   LANÇAMENTOS (pedido CT · V79): na tabela, clicar no valor — Projetado ou Realizado — de ENTRADAS, (−) SAÍDAS ou de uma categoria abre a lista dos lançamentos que formam aquele valor (mês ou Total acumulado),
   com a MESMA soma e o MESMO sinal da célula e a conferência “confere com a tabela”. Realizado = lançamentos do Dashboard (dash.rxp().lanc: os mesmos que a regra do REAL contou); Projetado = lançamentos da
   Programação (fluxo.rxp().itens), em duas abas — Protheus e Outras fontes; as entradas projetadas não são lançamentos: abrem a lista semanal de ⚙ Parâmetros (fluxo.rxp().entSem). Saldos não abrem (são digitados ou calculados).
   Exportar: Excel (js/core/xlsx_pro.js + xlsx_rel.js) e PDF (jsPDF + autotable); o Excel traz também o quadro dos saldos bancários digitados.
   MÓDULO ISOLADO: expõe só window.rxp. Usa de js/core: $, f, N, PERM, PER, XP/XR, LOGO/LR, saveAs, Chart, jspdf e negado (main.js). */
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
  const realCurto = (base, m) => { const pre = 'Realizado: Dashboard (entradas de ' + REAL.cliente + '; saídas da aba Saída · Fornecedores, contas ' + contasTxt() + '; base até ' + (base ? base.slice(8, 10) + '/' + base.slice(5, 7) + '/' + base.slice(0, 4) : '–') + ')';
    const md = m && m.saldos && m.saldos.modo;
    return md == 'ini' ? pre + ' · Saldo realizado: ' + calcTxt(m) : md == 'dash' ? pre + ' · Saldo realizado: ' + dashTxt() : pre + ' · Saldo realizado: saldo bancário digitado (contas ' + contasTxt() + ')' };
  /* pedido CX · V83: no modo “só o saldo inicial” o saldo realizado é calculado — de onde ele vem, em uma frase */
  const calcTxt = m => 'calculado a partir do saldo inicial de ' + PER.lb(m.saldos.iniM) + ' (saldo bancário digitado, contas ' + contasTxt() + ') + entradas − saídas de cada mês';
  /* pedido CY · V84: no modo “Saldo do Dashboard” o saldo realizado é o da aba Saldos do Dashboard (= CAIXA TOTAL), de cada conta, ao fim de cada mês — de onde ele vem, em uma frase */
  const dashTxt = () => 'saldo do Dashboard Financeiro (aba Saldos · = CAIXA TOTAL, contas ' + contasTxt() + ') ao fim de cada mês';
  /* avisos do filtro em texto simples (Excel e PDF) */
  const filtroTxt = () => { const fo = D && D.fonte, A = []; if (fo && !D.vazio) { if (!fo.nEnt) A.push('Sem entradas de ' + REAL.cliente + ' na base do Dashboard'); (fo.contas || []).filter(x => !x.achou).forEach(x => A.push('Sem lançamentos da conta ' + x.c + ' na base do Dashboard (as saídas dela não entram)')) } return A };
  const contasTxt = () => REAL.contas.map(x => x.n + ' ' + x.c).join(' e '), realTxt = () => 'entradas de ' + REAL.cliente + ' · saídas da aba Saída · Fornecedores (contas ' + contasTxt() + ')';
  /* =============================================================================================================================================================== */

  /* ===== PERÍODO DO RELATÓRIO (pedido CV · V81) ===================================================================================================================
     O período é PRÓPRIO deste relatório (não segue mais o período publicado na Programação Financeira). Sem nada definido pelo administrador, abre em PADRAO_INI e mostra PADRAO_N meses
     (ou até o último mês da Programação). O administrador pode definir outro período para todos no botão “📤 Definir período para todos” (fica gravado junto dos saldos, em rxp_saldos.per). */
  const PADRAO_INI = '2026-10', PADRAO_N = 4;
  const padraoRxp = (ML, per) => {
    if (!ML || !ML.length) return { de: '', ate: '' };
    if (per && ML.includes(per.de) && ML.includes(per.ate) && per.de <= per.ate) return { de: per.de, ate: per.ate };
    let i = ML.findIndex(m => m >= PADRAO_INI); if (i < 0) i = Math.max(0, ML.length - PADRAO_N);   /* base toda anterior ao início padrão: os últimos meses */
    return { de: ML[i], ate: ML[Math.min(i + PADRAO_N - 1, ML.length - 1)] };
  };
  /* =============================================================================================================================================================== */

  const LS = 'csd_rxp_v1', LSV = 2;   /* LSV 2: a escolha guardada no navegador antes do período próprio (que vinha da Programação) é descartada */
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
    proxMes = m => { let y = +m.slice(0, 4), mo = +m.slice(5, 7) + 1; if (mo > 12) { y++; mo = 1 } return y + '-' + pad(mo) },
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
  /* Var. % do realizado sobre o projetado. null = sem cálculo (sem realizado, sem projetado ou projetado zero).
     Entradas e saldos: (R − P) ÷ |P| × 100. Saídas (saida = true; valores NEGATIVOS): (|R| − |P|) ÷ |P| × 100 = −(R − P) ÷ |P| × 100, ou seja, positivo = pagou MAIS que o previsto.
     t: 'bom' (verde: entrou/sobrou mais, ou pagou menos), 'ruim' (vermelho) ou 'eq' (iguais no centavo: único caso neutro, não há faixa de tolerância).
     p vem com 1 casa; se arredondar para 0,0 mas houver diferença, vem com 2 casas (mínimo 0,01) para a seta e a cor nunca ficarem com “0,0%” enganoso. */
  function variacao(real, proj, saida) {
    if (real == null || proj == null || !isFinite(real) || !isFinite(proj) || Math.abs(proj) < .005) return null;
    const d = real - proj;
    if (Math.abs(d) < .005) return { p: 0, t: 'eq' };
    const p = (saida ? -d : d) / Math.abs(proj) * 100;
    let q = Math.round(p * 10) / 10;
    if (q === 0) q = (p < 0 ? -1 : 1) * Math.max(Math.round(Math.abs(p) * 100) / 100, .01);
    return { p: q, t: d > 0 ? 'bom' : 'ruim' };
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
    /* SALDO DO DASHBOARD (pedido CY · V84): o.modo == 'dash' → o saldo de um mês NÃO é digitado nem calculado por entradas − saídas: é o D.saldos do Dashboard (= CAIXA TOTAL da aba Saldos: conta corrente + Contamax + Aplicado,
       de cada conta, ao fim do mês, somando TUDO o que passou pela conta). SALDO ACUMULADO do mês = o saldo do fim do próprio mês; SALDO INICIAL = o do fim do mês anterior (o do 1º mês da base é 0, como no Dashboard).
       Só vale com as duas contas (como o digitado). Os valores digitados não entram na conta: ficam só para conferir. DSm vem sempre do Dashboard (o quadro do administrador mostra a prévia mesmo antes de salvar o modo). */
    const modoDash = o.modo == 'dash', DSm = (D && D.saldos) || {}, DK = Object.keys(DSm).sort(), FD = {};
    const fd = m => FD[m] || (FD[m] = (() => {
      const s = DSm[m] || {}, vs = cod.map(c => typeof s[c] == 'number' && isFinite(s[c]) ? s[c] : null), ok = vs.filter(v => v != null);
      return { v: ok.length == cod.length ? r2(ok.reduce((a, b) => a + b, 0)) : null, falta: cod.filter((c, i) => vs[i] == null), algum: ok.length > 0, por: Object.fromEntries(cod.map((c, i) => [c, vs[i]])) };
    })());
    const abre = m => DK.length > 0 && m == mesAnt(DK[0]) && !DSm[m];   /* o mês anterior ao 1º mês da base: saldo 0 (a base começa com as contas abertas) */
    const iniD = m => { const p = mesAnt(m); return DSm[p] ? fd(p).v : abre(p) ? 0 : null };
    /* SÓ O SALDO INICIAL (pedido CX · V83): o.modo == 'ini' → o saldo de um mês NÃO é digitado, é encadeado a partir do saldo inicial de o.iniM (o fechamento do mês anterior a ele, digitado nas duas contas):
       SALDO ACUMULADO do mês = SALDO INICIAL + SALDO DO PERÍODO (entradas − saídas, as mesmas da tabela) e o SALDO INICIAL do mês seguinte = SALDO ACUMULADO do mês anterior. Para no primeiro mês sem realizado
       (a partir dele, tudo “–”); meses antes do mês do saldo inicial ficam sem saldo. Sem o saldo inicial (ou com só uma conta digitada), nenhum mês tem saldo. */
    const modoIni = o.modo == 'ini', am = modoIni ? (/^\d{4}-(0[1-9]|1[0-2])$/.test(o.iniM || '') ? o.iniM : ms[0]) : '', amAnt = modoIni ? mesAnt(am) : '', iniV = modoIni ? fs(amAnt).v : null, CAD = {};
    if (modoIni) { let ini = iniV; for (let m = am; m <= ms[n - 1]; m = proxMes(m)) { const d = dm[m]; if (ini == null || !d) { CAD[m] = { ini: d ? ini : null, acc: null }; ini = null; continue } const acc = r2(ini + r2(d.ent - d.sai)); CAD[m] = { ini, acc }; ini = acc } }
    const mes = ms.map((m, i) => {
      const d = dm[m] || null, tem = !!d, fechado = tem && base >= fimMes(m) && hoje > fimMes(m), acc = modoIni ? (CAD[m] ? CAD[m].acc : null) : modoDash ? fd(m).v : fs(m).v;
      return { m, lb: PER.lb(m), tem, fechado, parcial: tem && !fechado, ent: tem ? d.ent : null, sai: tem ? d.sai : null, acc, ini: modoIni ? (tem && CAD[m] ? CAD[m].ini : null) : tem || acc != null ? (modoDash ? iniD(m) : fs(mesAnt(m)).v) : null };
    });
    const W = mes.map((x, i) => x.tem ? i : -1).filter(i => i >= 0), jw = W.length ? W[W.length - 1] : -1, TI = W.length ? W : ms.map((_, i) => i);
    const WA = mes.map((x, i) => x.acc != null ? i : -1).filter(i => i >= 0), ja = WA.length ? WA[WA.length - 1] : -1;
    /* categorias: referência = as da Programação; as do Dashboard sem par viram linha própria */
    const refK = new Map(F.CT.map(k => [chave(k), k])), L = {}, ordem = [];
    const linha = (k, semPar) => L[k] || (ordem.push(k), L[k] = { k, semPar: !!semPar, dn: [], P: ms.map(() => 0), R: mes.map(x => x.tem ? 0 : null) });   /* dn = nomes das categorias do Dashboard que caem nesta linha (para abrir os lançamentos do Realizado · pedido CT) */
    F.CT.forEach(k => { const l = linha(k); l.P = ms.map((_, i) => ng(r2(F.cat[k][i]))) });
    const semPar = {}, plano = new Set((D && D.plano) || []), vistos = new Set();
    mes.forEach((x, i) => {
      if (!x.tem) return;
      Object.entries(dc[x.m] || {}).forEach(([nome, v]) => {
        vistos.add(nome); const ref = casar(nome, refK); const l = ref ? linha(ref) : linha(nome, true);
        if (!l.dn.includes(nome)) l.dn.push(nome);
        if (!ref) semPar[nome] = r2((semPar[nome] || 0) + v);
        l.R[i] = r2(l.R[i] - v) || 0;
      });
    });
    const cats = ordem.map(k => L[k]);
    cats.forEach(l => { l.T = { P: soma(l.P, TI), R: W.length ? soma(l.R, W) : null } });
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
    const semSaldoIni = ms.filter((m, i) => F.acc[i] == null);
    /* gráficos (pedido CR · V77): um ponto por mês do período = SALDO FINAL ACUMULADO do mês (realizado = saldo bancário digitado; projetado = saldo acumulado da Programação). Sem o ponto “Início” */
    const G = {
      labels: mes.map(x => x.lb),
      saldoR: mes.map(x => x.acc),
      saldoP: lin.acc.P.slice(),
      entP: lin.ent.P, entR: lin.ent.R, saiP: lin.sai.P.map(ng), saiR: lin.sai.R.map(v => v == null ? null : ng(v))
    };
    /* saldos bancários digitados: o que a tela, o Excel e os avisos precisam (ant = mês anterior ao período; dig = valores por conta e total de cada mês mostrado) */
    const dig = {}; [ant].concat(ms, modoIni ? [amAnt] : []).forEach(m => { const q = fs(m); dig[m] = { ...q.por, tot: q.v } });
    /* pedido CY · V84: dd = o saldo do Dashboard por conta e total de cada mês mostrado (e do mês anterior ao período): a prévia do quadro do administrador e a conferência com o digitado */
    const dd = {}; [ant].concat(ms).forEach(m => { const q = fd(m); dd[m] = abre(m) ? { ...Object.fromEntries(cod.map(c => [c, 0])), tot: 0, abertura: true } : { ...q.por, tot: q.v } });
    const saldos = { ant, cod, dig, dd, modo: modoIni ? 'ini' : modoDash ? 'dash' : 'mes', algum: modoIni ? fs(amAnt).algum : modoDash ? [ant].concat(ms).some(m => fd(m).algum) : fs(ant).algum || ms.some(m => fs(m).algum), antV: fs(ant).v,
      falta: modoIni ? [] : modoDash ? mes.filter(x => x.fechado && x.acc == null).map(x => ({ m: x.m, lb: x.lb, falta: fd(x.m).falta, algum: fd(x.m).algum })) : mes.filter(x => x.fechado && x.acc == null).map(x => ({ m: x.m, lb: x.lb, falta: fs(x.m).falta, algum: fs(x.m).algum })),
      antFalta: fs(ant).falta, antPrecisa: !modoIni && !modoDash && (mes[0].tem || mes[0].acc != null) && fs(ant).v == null,
      /* modo “só o saldo inicial”: iniM = mês do saldo inicial, iniAnt = mês do fechamento digitado, iniV = o total digitado (null = falta alguma conta), iniFalta = contas sem valor, antes = meses do período antes do iniM (sem saldo) */
      iniM: am, iniAnt: amAnt, iniV, iniFalta: modoIni ? fs(amAnt).falta : [], antes: modoIni ? ms.filter(m => m < am) : [] };
    return { ms, n, mes, cats, lin, T: { W, TI, parcialAte: hasW ? ms[jw] : null }, G, semParD, semSaldoIni, saldos, modo: saldos.modo, hoje, base, jw, ja };
  }

  /* ---------- estado ---------- */
  let S = { de: '', ate: '', pub: '' }, P = null, D = null, M = null, ERR = '', SEM = null, LOAD = false, OPEN = true, CH = {}, STAMP = '', PUBLICADO = false;
  /* saldo bancário digitado: SD = o que está gravado ({ s: { 'AAAA-MM': { conta: valor } }, em, ok }); DRAFT = o que o administrador digitou e ainda não salvou (id do campo → texto); SDMSG = recado do quadro; SDOPEN = quadro aberto (null = decide sozinho) */
  let SD = { s: {}, per: null, modo: 'mes', iniM: '', em: '', ok: true, erro: '' }, DRAFT = {}, SDMSG = null, SDOPEN = null, SALVANDO = false, PERMSG = null;
  /* pedido CX · V83: o que o administrador escolheu no quadro e ainda não salvou — modo (null = o gravado) e mês do saldo inicial (null = o gravado ou o início do período padrão) */
  let MODO_D = null, INIM_D = null;
  try { const o = JSON.parse(localStorage.getItem(LS)); if (o && o.v === LSV) Object.assign(S, { de: o.de || '', ate: o.ate || '', pub: o.pub || '' }) } catch (e) { }
  const salva = () => { try { localStorage.setItem(LS, JSON.stringify({ v: LSV, de: S.de, ate: S.ate, pub: S.pub })) } catch (e) { } };
  const visivel = () => !VIEW.classList.contains('hidden');

  /* ---------- saldo bancário digitado (BASE · rxp_saldos) ---------- */
  const COD = () => REAL.contas.map(x => x.c), SDKEY = 'rxp_saldos', SDARQ = 'Saldos bancários (digitado)';
  /* só entram meses AAAA-MM, contas de REAL.contas e números finitos */
  function limpaSaldos(s) {
    const o = {}, cod = COD(); if (!s || typeof s != 'object') return o;
    Object.keys(s).forEach(m => { if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m) || !s[m] || typeof s[m] != 'object') return; const q = {}; cod.forEach(c => { const v = s[m][c]; if (typeof v == 'number' && isFinite(v)) q[c] = r2(v) }); if (Object.keys(q).length) o[m] = q });
    return o;
  }
  /* período definido pelo administrador (rxp_saldos.per): só AAAA-MM válidos, De não depois de Até */
  const limpaPer = p => p && typeof p == 'object' && /^\d{4}-(0[1-9]|1[0-2])$/.test(p.de) && /^\d{4}-(0[1-9]|1[0-2])$/.test(p.ate) && p.de <= p.ate ? { de: p.de, ate: p.ate, em: typeof p.em == 'string' ? p.em : '' } : null;
  /* pedido CX · V83: modo de lançar o saldo — 'mes' (o fechamento de cada mês; o que vale quando nada foi gravado) ou 'ini' (só o saldo inicial de iniM, AAAA-MM) ·
     pedido CY · V84: ou 'dash' (o saldo vem do Dashboard, aba Saldos · = CAIXA TOTAL; nada a digitar) */
  const limpaModo = d => d && d.modo === 'ini' ? { modo: 'ini', iniM: typeof d.iniM == 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(d.iniM) ? d.iniM : '' } : d && d.modo === 'dash' ? { modo: 'dash', iniM: '' } : { modo: 'mes', iniM: '' };
  /* o registro como vai para o banco: o modo só é gravado quando é “só o saldo inicial” ou “Saldo do Dashboard” (sem ele vale o de cada mês) */
  const payload = (s, per, mo) => ({ v: 1, s, ...(per ? { per } : {}), ...(mo && mo.modo == 'ini' ? { modo: 'ini', ...(mo.iniM ? { iniM: mo.iniM } : {}) } : mo && mo.modo == 'dash' ? { modo: 'dash' } : {}) });
  async function lerSaldos() {
    try {
      if (typeof BASE == 'undefined') return { s: {}, per: null, modo: 'mes', iniM: '', em: '', ok: false, erro: 'o módulo de bases não foi carregado' };
      const r = await BASE.ler(SDKEY);
      return { s: limpaSaldos(r && r.dados && r.dados.s), per: limpaPer(r && r.dados && r.dados.per), ...limpaModo(r && r.dados), em: (r && r.atualizado_em) || '', ok: true, erro: '' };
    } catch (e) { return { s: {}, per: null, modo: 'mes', iniM: '', em: '', ok: false, erro: (e && e.message) || String(e) } }
  }
  const monta = (pp, d) => pp.ok && !pp.vazio && d.ok ? calc(pp, d, { hoje: hojeISO(), saldos: SD.s, modo: SD.modo, iniM: SD.iniM }) : null;

  /* ---------- carga ---------- */
  function ajusta(p, per) {
    if (!p || !p.ML || !p.ML.length) return false;
    const pd = padraoRxp(p.ML, per);
    if (per && PER.igual(per, pd)) { const k = kPer(per); if (S.pub !== k) { S.pub = k; S.de = per.de; S.ate = per.ate } } /* período definido pelo administrador, novo: vale uma vez; depois a pessoa muda à vontade (só na própria tela) */
    const s = PER.fix(S, p.ML, pd); S.de = s.de; S.ate = s.ate; salva();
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
      if (p.ok && !p.vazio && ajusta(p, sd.per)) pp = await window.fluxo.rxp(S.de, S.ate, true);
      const key = [pp.ok, pp.vazio, pp.em, pp.de, pp.ate, d.ok, d.vazio, d.em, d.ate, pp.rascunho, sd.ok, sd.em, JSON.stringify(sd.s), JSON.stringify(sd.per), sd.modo, sd.iniM].join('|');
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
  /* % da variação: 1 casa; 2 casas quando a diferença é menor que 0,1% (nunca mostra “0,0%” para valores diferentes) */
  const pcv = p => { const a = Math.abs(p); return (a > 0 && a < .1 ? a.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : pc1(a)) };
  const varHtml = v => {
    if (!v) return '<span class="text-slate-400">–</span><span class="sr-only"> sem variação calculada</span>';
    if (v.t == 'eq') return '<span class="text-slate-500 dark:text-slate-400">0,0%</span><span class="sr-only"> igual ao projetado</span>';
    const bom = v.t == 'bom', alta = v.p > 0;   /* cor = bom/ruim para o caixa; seta e sinal = o realizado ficou acima (▲ +) ou abaixo (▼ −) do projetado */
    return `<span class="font-semibold ${bom ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}"><span aria-hidden="true">${alta ? '▲' : '▼'}</span> ${alta ? '+' : '−'}${pcv(v.p)}%</span><span class="sr-only"> ${alta ? 'acima' : 'abaixo'} do projetado (${bom ? 'melhor' : 'pior'} para o caixa)</span>`;
  };
  const varTxt = v => !v ? '–' : v.t == 'eq' ? '0,0%' : (v.p > 0 ? '+' : '-') + pcv(v.p) + '%';
  const sv = v => v == null ? '' : ` data-sort-value="${Math.round(v * 100)}"`; /* valor de ordenação em centavos (sem ponto/vírgula: o ordenador lê como número) */
  const sd = v => v == null ? '' : ` data-sort-value="${Math.round(v.p * 100)}"`;
  const nz = (v, ok) => v == null ? '<span class="text-slate-400">–</span><span class="sr-only">sem realizado</span>' : Math.abs(v) < .005 ? '<span class="text-slate-400">0,00</span>' : fn(v);
  const neg = v => v != null && v < -.005 ? ' text-rose-600 dark:text-rose-400' : '';

  /* avisos do saldo bancário digitado (HTML para a tela e texto simples para o Excel e o PDF) */
  const contasN = (cods) => cods.map(c => { const k = REAL.contas.find(y => y.c == c); return k ? k.n + ' ' + c : c }).join(' e ');
  function saldoAvisos(m) {
    const sb = m.saldos, A = [], adm = PERM.admin;
    if (SD && !SD.ok) A.push({ h: `⚠ Não consegui ler os <b>saldos bancários digitados</b> (${esc(SD.erro)}). Se ainda não rodou <code>supabase/rxp-saldos.sql</code> no Supabase, rode (veja o COMO_ATUALIZAR.txt).`, t: 'Não consegui ler os saldos bancários digitados (' + SD.erro + ')' });
    if (sb.modo == 'dash') {   /* pedido CY · V84: saldo do Dashboard — nada é digitado; só avisa o que o Dashboard não trouxe */
      if (!sb.algum) A.push({ h: '⚠ O <b>Dashboard</b> não trouxe saldo das contas ' + esc(contasTxt()) + ' para este período: o saldo realizado fica “–”. Confira a base do Dashboard (⬆ Atualizar base) e os códigos das contas em <code>REAL</code> no topo de <code>js/modulos/realizado_projetado.js</code>.', t: 'O Dashboard não trouxe saldo das contas ' + contasTxt() + ' para o período: saldo realizado indisponível' });
      else if (sb.falta.length) { const l = sb.falta.map(x => x.lb + (x.algum ? ' (falta ' + contasN(x.falta) + ')' : '')); A.push({ h: `⚠ O <b>Dashboard</b> não tem o saldo de ${l.map(esc).join(', ')}: o saldo realizado desse mês fica “–” (vale a soma das duas contas, só com as duas na base).`, t: 'O Dashboard não tem o saldo de ' + l.join(', ') }) }
      return A;
    }
    if (sb.modo == 'ini') {   /* pedido CX · V83: só o saldo inicial — não se cobra o saldo de cada mês, só o inicial */
      const li = PER.lb(sb.iniM), cmp = sb.iniFalta.length && sb.iniFalta.length < sb.cod.length ? ' — falta ' + contasN(sb.iniFalta) : '';
      if (sb.iniV == null) A.push({ h: `⚠ Falta o <b>saldo inicial de ${esc(li)}</b> (saldo de banco no fim de ${esc(PER.lb(sb.iniAnt))}, nas duas contas)${esc(cmp)}: sem ele o saldo realizado fica “–”. ${adm ? 'Digite no quadro “Saldo bancário real” logo abaixo dos avisos.' : 'Peça ao administrador para digitar.'}`, t: 'Falta o saldo inicial de ' + li + ' (saldo de banco no fim de ' + PER.lb(sb.iniAnt) + ')' + cmp + ': saldo realizado indisponível' });
      else if (sb.antes.length) A.push({ h: `⚠ O saldo inicial foi lançado para <b>${esc(li)}</b>: ${sb.antes.map(x => esc(PER.lb(x))).join(', ')} ${sb.antes.length == 1 ? 'fica' : 'ficam'} sem saldo realizado (“–”).`, t: 'O saldo inicial foi lançado para ' + li + ': ' + sb.antes.map(x => PER.lb(x)).join(', ') + ' sem saldo realizado' });
      return A;
    }
    if (!sb.algum) { A.push({ h: '⚠ Ainda não há <b>saldo bancário real</b> digitado para este período: o saldo realizado fica “–”. ' + (adm ? 'Digite no quadro “Saldo bancário real” logo abaixo dos avisos.' : 'Peça ao administrador para digitar o saldo de banco de cada mês.'), t: 'Sem saldo bancário real digitado para o período: saldo realizado indisponível.' }); return A }
    if (sb.falta.length) { const l = sb.falta.map(x => x.lb + (x.algum ? ' (falta ' + contasN(x.falta) + ')' : '')); A.push({ h: `⚠ Falta o <b>saldo bancário real</b> de ${l.map(esc).join(', ')}: o saldo realizado desse mês fica “–” (vale a soma das duas contas, só com as duas digitadas).${adm ? '' : ' Peça ao administrador para digitar.'}`, t: 'Falta o saldo bancário real de ' + l.join(', ') }) }
    if (sb.antPrecisa) A.push({ h: `⚠ Falta o saldo bancário de <b>${esc(PER.lb(sb.ant))}</b> (mês anterior ao período)${sb.antFalta.length < sb.cod.length ? ' — falta ' + esc(contasN(sb.antFalta)) : ''}: é o saldo inicial de ${esc(PER.lb(m.ms[0]))}.`, t: 'Falta o saldo bancário de ' + PER.lb(sb.ant) + ' (mês anterior ao período), que é o saldo inicial de ' + PER.lb(m.ms[0]) });
    return A;
  }
  const saldoAvisosHtml = m => saldoAvisos(m).map(x => x.h), saldoAvisosTxt = m => saldoAvisos(m).map(x => x.t);
  function avisos(m) {
    const A = [], amb = t => `<div class="rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 px-3 py-2 text-sm" role="status">${t}</div>`;
    if (m.semParD.length) A.push(amb(`⚠ <b>Categorias do Dashboard sem par na Programação</b> (entram na tabela como “sem par”, sem projetado): ${m.semParD.map(x => `<b>${esc(x.k)}</b> (${f(x.v)})`).join(', ')}. Para parear, acrescente o nome no <code>MAPA</code> no topo de <code>js/modulos/realizado_projetado.js</code>.`));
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
  /* modo e mês do saldo inicial em vigor no quadro do administrador: o que ele escolheu e ainda não salvou, senão o gravado (mês: ou o início do período padrão) */
  const modoEf = () => MODO_D || SD.modo || 'mes';
  const iniMEf = () => INIM_D || (SD.modo == 'ini' && SD.iniM) || (P && P.ML && P.ML.length ? padraoRxp(P.ML, SD.per).de : '');
  function quadroSaldos(m) {
    if (!PERM.admin) return '';
    const sb = m.saldos, ehIni = modoEf() == 'ini', ehDash = modoEf() == 'dash', iniM = ehIni ? iniMEf() : '', iniAnt = iniM ? mesAnt(iniM) : '', linhas = ehIni ? [iniAnt] : [sb.ant].concat(m.ms), nDig = m.ms.filter(x => sb.dig[x].tot != null).length, aberto = SDOPEN == null ? !sb.algum : SDOPEN, cts = REAL.contas,
      mesesIni = [...new Set(((P && P.ML) || []).concat(iniM ? [iniM] : []))].sort();
    const cab = `<th scope="col" class="px-3 py-2 text-left">Mês</th>` + cts.map(x => `<th scope="col" class="px-3 py-2 text-right whitespace-nowrap">${esc(x.n)} <span class="font-normal text-slate-500">${esc(x.c)}</span></th>`).join('') + `<th scope="col" class="px-3 py-2 text-right">Total</th>`;
    const lin = mm => {
      const i = m.ms.indexOf(mm), x = i >= 0 ? m.mes[i] : null, ehAnt = !ehIni && mm == sb.ant,
        nome = ehIni ? `<label for="rxp-sd-inim" class="block text-xs font-normal text-slate-500">Saldo inicial de</label><select id="rxp-sd-inim" class="inp !py-1 font-semibold" onchange="rxp.sdIniM(this.value)">${mesesIni.map(x => `<option value="${x}" ${x == iniM ? 'selected' : ''}>${esc(PER.lb(x))}</option>`).join('')}</select><span class="mt-1 block max-w-[13rem] whitespace-normal text-[11px] font-normal leading-tight text-slate-500">= saldo de banco no fim de ${esc(PER.lb(mm))}</span>`
          : ehAnt ? `${esc(PER.lb(mm))} <span class="block max-w-[12rem] whitespace-normal text-[11px] font-normal leading-tight text-slate-500">mês anterior ao período · saldo inicial de ${esc(PER.lb(m.ms[0]))}</span>` : `${esc(PER.lb(mm))}${x && x.parcial ? ' <span class="ml-1 rounded bg-amber-500/20 px-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300" title="Mês em andamento: digite o saldo de hoje ou deixe em branco">parcial</span>' : ''}`;
      return `<tr class="border-t border-slate-200 dark:border-slate-800"><th scope="row" class="px-3 py-1.5 text-left font-semibold whitespace-nowrap">${nome}</th>`
        + cts.map(c => `<td class="px-2 py-1"><input id="${idSd(mm, c.c)}" data-sd="1" data-m="${mm}" data-c="${c.c}" class="inp w-full min-w-[9.5rem] !px-2 !py-1.5 text-right text-sm font-semibold" value="${esc(valSd(mm, c.c))}" placeholder="digite o saldo" inputmode="decimal" autocomplete="off" aria-label="${ehIni ? 'Saldo inicial de ' + esc(PER.lb(iniM)) + ' (fim de ' + esc(PER.lb(mm)) + ')' : 'Saldo bancário'} da conta ${esc(c.n)} ${esc(c.c)}${ehIni ? '' : ' no fim de ' + esc(PER.lb(mm))}" onfocus="this.select()" oninput="rxp.sdIn('${mm}')"></td>`).join('')
        + `<td class="px-3 py-1.5 text-right font-bold tabular-nums whitespace-nowrap" id="rxp-sdt-${mm}">${totSd(mm)}</td></tr>`;
    };
    /* pedido CY · V84: modo “Saldo do Dashboard” — tabela só de leitura: o saldo de cada conta no Dashboard, o total, o que foi digitado antes (se houver) e a diferença */
    const cabD = `<th scope="col" class="px-3 py-2 text-left">Mês</th>` + cts.map(x => `<th scope="col" class="px-3 py-2 text-right whitespace-nowrap">${esc(x.n)} <span class="font-normal text-slate-500">${esc(x.c)}</span></th>`).join('') + `<th scope="col" class="px-3 py-2 text-right">Total (Dashboard)</th><th scope="col" class="px-3 py-2 text-right">Digitado</th><th scope="col" class="px-3 py-2 text-right">Diferença</th>`;
    const linD = mm => {
      const q = sb.dd[mm] || {}, dg = sb.dig[mm] || {}, i = m.ms.indexOf(mm), x = i >= 0 ? m.mes[i] : null, ehAnt = mm == sb.ant, df = q.tot != null && dg.tot != null ? r2(q.tot - dg.tot) : null,
        nome = ehAnt ? `${esc(PER.lb(mm))} <span class="block max-w-[12rem] whitespace-normal text-[11px] font-normal leading-tight text-slate-500">mês anterior ao período · saldo inicial de ${esc(PER.lb(m.ms[0]))}${q.abertura ? ' (início da base: 0,00)' : ''}</span>` : `${esc(PER.lb(mm))}${x && x.parcial ? ' <span class="ml-1 rounded bg-amber-500/20 px-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300" title="Mês em andamento: o saldo vai até a última data da base do Dashboard">parcial</span>' : ''}`,
        conf = df == null ? '<span class="text-slate-400">–</span>' : Math.abs(df) < .005 ? '<span class="text-emerald-600 dark:text-emerald-400">✔ confere</span>' : `<span class="font-semibold text-amber-700 dark:text-amber-300" title="O saldo digitado e o do Dashboard são diferentes">⚠ ${fn(df)}</span>`;
      return `<tr class="border-t border-slate-200 dark:border-slate-800" data-dash-m="${mm}"><th scope="row" class="px-3 py-1.5 text-left font-semibold whitespace-nowrap">${nome}</th>`
        + cts.map(c => `<td class="px-3 py-1.5 text-right tabular-nums whitespace-nowrap">${q[c.c] == null ? '–' : fn(q[c.c])}</td>`).join('')
        + `<td class="px-3 py-1.5 text-right font-bold tabular-nums whitespace-nowrap">${q.tot == null ? '–' : fn(q.tot)}</td><td class="px-3 py-1.5 text-right tabular-nums whitespace-nowrap text-slate-500 dark:text-slate-400">${dg.tot == null ? '–' : fn(dg.tot)}</td><td class="px-3 py-1.5 text-right whitespace-nowrap">${conf}</td></tr>`;
    };
    const tom = SDMSG ? (SDMSG.tom == 'erro' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400') : '';
    /* pedido CX · V83: a escolha entre digitar o saldo de cada mês (como era) e digitar só o saldo inicial (o resto varia pelo SALDO ACUMULADO) */
    const modos = `<fieldset id="rxp-sd-modo" class="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm"><legend class="sr-only">Como lançar o saldo bancário real</legend>`
      + [['mes', 'Digitar o saldo de cada mês', 'o fechamento de cada mês, como antes'], ['ini', 'Digitar só o saldo inicial', 'os meses seguintes variam pelo SALDO ACUMULADO'], ['dash', 'Saldo do Dashboard', 'sem digitar: vem da aba Saldos (= CAIXA TOTAL, com o que está aplicado)']].map(([v, t, d]) => `<label class="inline-flex cursor-pointer items-start gap-2"><input type="radio" name="rxp-sd-modo" id="rxp-sd-modo-${v}" value="${v}" ${modoEf() == v ? 'checked' : ''} class="mt-1" onchange="rxp.sdModo('${v}')"><span><b>${t}</b><span class="block text-xs text-slate-500 dark:text-slate-400">${d}</span></span></label>`).join('') + `</fieldset>`;
    const dica = ehDash
      ? `O saldo realizado de cada mês é o <b>saldo do Dashboard Financeiro</b>: aba Saldos, coluna <b>= CAIXA TOTAL</b> (conta corrente + Contamax + o que está aplicado em CDB e Compromissada), somado nas duas contas, no fim do mês; o SALDO INICIAL de cada mês é o do fim do mês anterior (o 1º mês do período também). <b>Não precisa digitar nada</b>: o saldo acompanha a base do Dashboard e vale para todos os usuários depois de “Salvar saldos”. Como é o saldo de toda a conta (rendimentos, transferências, tarifas e o que está aplicado incluídos), SALDO INICIAL + SALDO DO PERÍODO pode diferir do SALDO ACUMULADO. Os saldos que você já digitou continuam guardados e aparecem ao lado só para conferir (Digitado × Dashboard); no mês em andamento o saldo vai até a última data da base.`
      : ehIni
      ? `Digite só o saldo de banco com que as projeções começam: o saldo no <b>fim do mês anterior</b> ao mês escolhido, em cada conta (ex.: 1.234.567,89; saldo negativo com “-”). Os meses seguintes são <b>calculados</b>: SALDO ACUMULADO = SALDO INICIAL + SALDO DO PERÍODO (entradas − saídas do Dashboard) e o SALDO INICIAL do mês seguinte é o SALDO ACUMULADO do mês anterior, como na tabela Fluxo de Caixa; o gráfico Saldo de Caixa Acumulado acompanha. Não considera o que o banco movimentou fora do filtro do realizado (rendimentos, transferências, outras contas). Os saldos que você já digitou em outros meses ficam guardados e voltam a valer se você escolher “Digitar o saldo de cada mês”. Os valores ficam só no banco de dados do Supabase.`
      : `Digite, para cada mês, o saldo de banco no <b>fim do mês</b> em cada conta (ex.: 1.234.567,89; saldo negativo com “-”). O saldo realizado do mês é a <b>soma das duas contas</b> e só vale quando as duas estão preenchidas. A 1ª linha (mês anterior ao período) é o saldo inicial do 1º mês. Campo em branco = sem saldo. Os valores ficam só no banco de dados do Supabase.`;
    const resumo = ehDash ? `${m.ms.filter(x => sb.dd[x] && sb.dd[x].tot != null).length} de ${m.ms.length} ${m.ms.length == 1 ? 'mês' : 'meses'} com saldo do Dashboard` : ehIni ? (totSd(iniAnt) != '–' ? 'saldo inicial de ' + esc(PER.lb(iniM)) + ' digitado' : 'falta o saldo inicial de ' + esc(PER.lb(iniM))) : `${nDig} de ${m.ms.length} ${m.ms.length == 1 ? 'mês digitado' : 'meses digitados'}`;
    return `<details class="card" id="rxp-sd" ${aberto ? 'open' : ''} ontoggle="rxp.sdAb(this.open)"><summary class="cursor-pointer font-semibold select-none">💰 Saldo bancário real (${ehDash ? 'saldo do Dashboard' : ehIni ? 'saldo inicial' : 'fechamento do mês'}) <span class="ml-2 text-xs font-normal text-slate-500">só o administrador vê${ehDash ? '' : ' e digita'} · ${resumo}</span></summary>
      ${modos}
      <p class="mt-2 text-xs text-slate-500 dark:text-slate-400" id="rxp-sd-dica">${dica}</p>
      <div class="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800"><table class="w-full text-[13px]" data-no-report-sort><caption class="sr-only">${ehDash ? 'Saldo do Dashboard por mês e por conta, com o saldo digitado para conferência' : ehIni ? 'Saldo inicial por conta' : 'Saldo bancário real por mês e por conta'}</caption><thead class="bg-slate-100 dark:bg-slate-800 text-xs uppercase tracking-wide"><tr>${ehDash ? cabD : cab}</tr></thead><tbody>${ehDash ? [sb.ant].concat(m.ms).map(linD).join('') : linhas.map(lin).join('')}</tbody></table></div>
      <div class="mt-3 flex flex-wrap items-center gap-2"><button type="button" class="btn disabled:opacity-50" id="rxp-sd-salvar" ${SALVANDO ? 'disabled' : ''} onclick="rxp.sdSalva()">💾 Salvar saldos</button><button type="button" class="btn2" id="rxp-sd-desc" onclick="rxp.sdDesc()">↺ Descartar alterações</button>
        <span id="rxp-sd-msg" class="text-sm ${tom}" role="status" aria-live="polite">${SDMSG ? esc(SDMSG.t) : ''}</span></div></details>`;
  }

  function periodo() {
    const ML = P.ML, pd = padraoRxp(ML, SD.per), difere = !PER.igual(S, pd), on = difere ? ' flt-on' : '', adm = !!PERM.admin, defOk = !!SD.per && PER.igual(SD.per, pd),
      sel = (k, v) => `<label class="flt${on}">${on ? '' : SPC}${k == 'de' ? 'De' : 'Até'} <select id="rxp-${k}" class="inp" onchange="rxp.per('${k}',this.value)">${ML.map(x => `<option value="${x}" ${x == v ? 'selected' : ''}>${PER.lb(x)}</option>`).join('')}</select></label>`,
      txp = PER.lb(pd.de) + (pd.de == pd.ate ? '' : ' a ' + PER.lb(pd.ate)), txs = PER.lb(S.de) + (S.de == S.ate ? '' : ' a ' + PER.lb(S.ate));
    return `<div class="flex flex-wrap items-center gap-2" id="rxp-per" role="group" aria-label="Período do relatório"><span class="text-xs font-bold uppercase tracking-wide text-slate-500">📅 Período</span>${sel('de', S.de)}${sel('ate', S.ate)}`
      + (difere ? `<button type="button" id="rxp-padrao" class="btn2" title="Voltar ao período padrão (${txp}${defOk ? ', definido pelo administrador' : ''})" onclick="rxp.padrao()">↺ Padrão</button>` : '')
      + (adm && difere ? `<button type="button" id="rxp-defper" class="btn2" title="Faz de ${txs} o período com que o relatório abre para todos os usuários" onclick="rxp.defPer()">📤 Definir período para todos</button><span id="rxp-perinfo" class="text-xs text-slate-500">só você vê este período</span>` : '')
      + (adm && SD.per ? `<button type="button" id="rxp-autoper" class="btn2" title="Apaga o período definido e volta ao padrão automático (a partir de ${PER.lb(PADRAO_INI)})" onclick="rxp.autoPer()">✕ Voltar ao automático</button>` : '')
      + (defOk && !difere ? `<span id="rxp-perinfo" class="text-xs text-slate-500">padrão definido pelo administrador</span>` : '')
      + (adm && SD.per && !PER.igual(SD.per, pd) ? `<span id="rxp-perinfo" class="text-xs text-amber-700 dark:text-amber-300">⚠ o período definido (${txPer(SD.per)}) tem meses que não existem na Programação: valendo o padrão automático</span>` : '')
      + `</div>`;
  }

  function cabeca() {
    const ok = !!M;
    return `<div class="flex flex-wrap items-center gap-x-4 gap-y-3"><h1 class="text-2xl font-bold">Realizado x Projetado</h1>${P && P.ok && !P.vazio ? periodo() : ''}
      <div class="ml-auto flex flex-wrap items-center gap-2"><button type="button" class="btn2 disabled:opacity-50" id="rxp-pdf" ${ok ? '' : 'disabled'} onclick="rxp.pdf()">📄 PDF</button><button type="button" class="btn disabled:opacity-50" id="rxp-xl" ${ok ? '' : 'disabled'} onclick="rxp.xl()">📊 Excel</button></div></div><div id="rxp-exp" class="hidden mt-2 text-sm text-rose-600 dark:text-rose-400" role="alert"></div>${PERMSG ? `<div id="rxp-permsg" class="mt-2 text-sm ${PERMSG.tom == 'erro' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}" role="status">${esc(PERMSG.t)}</div>` : ''}`;
  }
  const fonte = () => `<p class="text-xs text-slate-500 dark:text-slate-400" id="rxp-fonte" title="${M && M.modo == 'ini' ? 'Saldo realizado calculado: o administrador digitou só o saldo inicial de ' + esc(PER.lb(M.saldos.iniM)) + ' (' + esc(contasTxt()) + '); SALDO ACUMULADO = SALDO INICIAL + SALDO DO PERÍODO (entradas − saídas do Dashboard) e o SALDO INICIAL do mês seguinte é o SALDO ACUMULADO do mês anterior. Não considera o que o banco movimentou fora do filtro do realizado.' : M && M.modo == 'dash' ? 'Saldo realizado = saldo do Dashboard Financeiro (aba Saldos, coluna = CAIXA TOTAL: conta corrente + Contamax + Aplicado) das contas ' + esc(contasTxt()) + ' no fim de cada mês; o saldo inicial de um mês é o do fim do mês anterior. Considera tudo o que passou pelas contas (rendimentos, transferências, tarifas e o que está aplicado); entradas e saídas vêm do Dashboard e não alteram esse saldo.' : 'Saldo realizado = soma do saldo bancário real digitado pelo administrador (' + esc(contasTxt()) + ') no fim do mês; o saldo inicial de um mês é o fechamento do mês anterior. Entradas e saídas vêm do Dashboard e não alteram esse saldo.'}">Realizado: Dashboard Financeiro (${esc(realTxt())}${D && D.ate ? ' · base até ' + esc(brd(D.ate)) : ''}) · Saldo realizado: ${M && M.modo == 'ini' ? esc(calcTxt(M)) : M && M.modo == 'dash' ? esc(dashTxt()) : 'saldo bancário digitado (' + esc(contasTxt()) + ')'} · Projetado: Programação Financeira Quadrimestral${P && P.em ? ' (publicada em ' + esc(P.em.split(' · ')[0]) + ')' : ''} · valores em R$</p>`;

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
      const v = variacao(r, p, !!(o.sai || o.cat)), bg = o.tot ? ' bg-slate-50 dark:bg-slate-900' : '', bl = o.bl ? ' border-l-2 border-slate-300 dark:border-slate-700' : '', bb = ' border-b border-slate-200 dark:border-slate-800';
      const cp = neg(p), cr = neg(r), b = o.b ? ' font-bold' : '';
      /* pedido CT · V79: Entradas, Saídas e as categorias abrem os lançamentos ao clicar no valor (Projetado ou Realizado); saldos não (são digitados ou calculados). Sem valor (– ou 0,00) não há o que abrir */
      const bt = (w, v, t) => o.dk != null && v != null && Math.abs(v) >= .005
        ? `<button type="button" class="rxp-dr rounded px-1 -mx-1 underline decoration-dotted decoration-slate-400 underline-offset-2 hover:bg-indigo-500/10 hover:decoration-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500" data-dr="${w}" onclick="rxp.dr('${w}','${o.dk}',${o.i})" title="${t}" aria-label="${t}: ${fn(v)}">${nz(v)}</button>` : nz(v);
      return `<td class="px-3 py-1 text-right whitespace-nowrap tabular-nums${bg}${bl}${bb}${b}${cp}"${sv(p)}>${p == null ? '<span class="text-slate-400">–</span><span class="sr-only">sem projetado</span>' : bt('P', p, 'Ver os lançamentos do projetado (Protheus e Outras fontes)')}</td>`
        + `<td class="px-3 py-1 text-right whitespace-nowrap tabular-nums${bg}${bb}${b}${cr}"${sv(r)}>${bt('R', r, 'Ver os lançamentos do realizado (Dashboard)')}</td>`
        + `<td class="px-3 py-1 text-right whitespace-nowrap tabular-nums${bg}${bb}"${sd(v)}>${varHtml(v)}</td>`;
    };
    const FC = 'sticky left-0 z-10 px-3 py-1 whitespace-nowrap border-b border-slate-200 dark:border-slate-800';
    const row = (titulo, L, o = {}) => `<tr class="${o.bg || ''}"><td class="${FC} ${o.bg ? 'bg-slate-100 dark:bg-slate-800' : 'bg-white dark:bg-black'} ${o.b ? 'font-bold' : ''} ${o.c || ''}">${titulo}</td>`
      + mes.map((x, i) => cel(L.P[i], L.R[i], { b: o.b, bl: 1, sai: o.sai, dk: o.dk, i })).join('') + cel(L.T.P, L.T.R, { b: 1, bl: 1, tot: 1, sai: o.sai, dk: o.dk, i: -1 }) + '</tr>';
    let b = '';
    b += row('SALDO INICIAL', m.lin.ini, { b: 1, c: 'text-indigo-600 dark:text-indigo-300' });
    b += row('(+) ENTRADAS <span class="font-normal text-xs text-slate-500">(NF líquida de sinal e retenção)</span>', m.lin.ent, { b: 1, c: 'text-emerald-700 dark:text-emerald-400', dk: 'ent' });
    b += row(`<button type="button" id="rxp-tg" class="inline-block w-5 text-center rounded hover:bg-indigo-500/20" aria-expanded="${OPEN}" title="Expandir ou recolher as categorias de saída" onclick="rxp.tg()">${OPEN ? '▾' : '▸'}</button>(−) SAÍDAS`, m.lin.sai, { b: 1, bg: 'bg-slate-100 dark:bg-slate-800', sai: 1, dk: 'sai' });
    m.cats.forEach((l, ci) => {
      const zero = !l.semPar && !l.T.P && !(l.T.R) && !l.P.some(v => v) && !l.R.some(v => v);
      b += `<tr data-sub="1" class="${OPEN ? '' : 'hidden'}"><td class="${FC} bg-white dark:bg-black pl-8 ${l.semPar ? 'text-amber-700 dark:text-amber-300' : zero ? 'text-slate-500' : ''}">${l.semPar ? '<span title="Categoria do Dashboard sem par na Programação (veja o aviso em âmbar)">⚠ ' + esc(l.k) + ' <span class="text-[10px]">(sem par)</span></span>' : esc(l.k)}</td>`
        + m.mes.map((x, i) => cel(l.P[i], l.R[i], { bl: 1, cat: 1, dk: 'c' + ci, i })).join('') + cel(l.T.P, l.T.R, { bl: 1, tot: 1, cat: 1, dk: 'c' + ci, i: -1 }) + '</tr>';
    });
    b += row('SALDO DO PERÍODO', m.lin.sal, { b: 1, bg: 'bg-slate-100 dark:bg-slate-800' });
    b += row('SALDO ACUMULADO', m.lin.acc, { b: 1, c: 'text-indigo-600 dark:text-indigo-300' });
    /* a tabela não tem <tbody> de rodapé: o ordenador só mexe nas categorias (linhas entre “(−) SAÍDAS” e “SALDO DO PERÍODO”) */
    return `<div class="card p-0"><div class="px-4 pt-4 pb-2"><h2 class="font-semibold">Fluxo de Caixa · ${esc(PER.lb(S.de))}${S.de == S.ate ? '' : ' a ' + esc(PER.lb(S.ate))}</h2>
      <p id="rxp-dica" class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Clique num valor de <b>Entradas</b>, <b>Saídas</b> ou de uma categoria, no <b>Projetado</b> (Protheus e Outras fontes) ou no <b>Realizado</b> (Dashboard), para ver os lançamentos que o formam.</p>${m.modo == 'ini' ? `<p id="rxp-dica-saldo" class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Saldo realizado calculado a partir do saldo inicial de <b>${esc(PER.lb(m.saldos.iniM))}</b>: o <b>SALDO ACUMULADO</b> de cada mês é o SALDO INICIAL + o SALDO DO PERÍODO, e vira o <b>SALDO INICIAL</b> do mês seguinte.</p>` : m.modo == 'dash' ? `<p id="rxp-dica-saldo" class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Saldo realizado = <b>saldo do Dashboard</b> (aba Saldos · = CAIXA TOTAL) no fim de cada mês; o <b>SALDO INICIAL</b> é o do fim do mês anterior. Como o saldo do Dashboard inclui tudo o que passou pelas contas (rendimentos, transferências, tarifas e o que está aplicado), SALDO INICIAL + SALDO DO PERÍODO pode diferir do SALDO ACUMULADO.</p>` : ''}</div>
      <div id="rxp-tw" class="overflow-auto max-h-[72vh] relative rounded-b-2xl" tabindex="0" role="region" aria-label="Tabela Fluxo de Caixa: realizado x projetado, com rolagem horizontal"><table id="rxp-tab" class="w-full text-[13px] border-separate border-spacing-0"><caption class="sr-only">Fluxo de caixa por mês e total acumulado: valor projetado, valor realizado e variação percentual. Saídas aparecem com sinal negativo.</caption>
      <thead><tr>${h1}</tr><tr>${h2}</tr></thead><tbody>${b}</tbody></table></div></div>`;
  }

  /* lançamentos por trás de cada valor (pedido CT · V79) ----------------------------------------------------------------------------------------------------- */
  /* PURO (testável): o que a janela mostra ao clicar num valor da tabela.
     w = 'R' (Realizado: lançamentos do Dashboard que a regra do REAL contou, lista 'R') | 'P' (Projetado: lançamentos da Programação — desde o pedido CW · V82 numa lista ÚNICA 'T', com TOTVS e Outras Fontes juntos e a coluna ORIGEM
         (js/core/lancamentos_origem.js); a origem só identifica de onde o lançamento veio, NÃO decide se é realizado ou projetado; nas ENTRADAS não há lançamento individual, só o que o administrador lançou em ⚙ Parâmetros, por semana: lista 'E')
     k = 'ent' | 'sai' | 'c<n>' (n = posição da categoria em m.cats) · i = posição do mês (−1 = coluna “Total acumulado”: os MESMOS meses que a coluna soma — W no realizado, TI no projetado).
     Os valores têm o MESMO sinal da célula (saídas negativas); soma = Σ da lista e ok = confere com a célula (1 centavo de tolerância). Célula sem valor (– ou 0,00) = null (nada a abrir). */
  function lancamentos(m, Pf, Dd, w, k, i) {
    if (!m || (w != 'R' && w != 'P')) return null;
    const ci = /^c(\d+)$/.exec(k || ''), l = k == 'ent' ? m.lin.ent : k == 'sai' ? m.lin.sai : ci ? m.cats[+ci[1]] : null;
    if (!l || !Number.isInteger(i) || (i >= 0 && !m.mes[i])) return null;
    const tot = i < 0, alvo = tot ? l.T[w] : l[w][i];
    if (alvo == null || Math.abs(alvo) < .005) return null;
    const idx = tot ? (w == 'R' ? m.T.W : m.T.TI) : [i], ms = idx.map(j => m.mes[j].m), set = new Set(ms),
      rot = tot ? 'Total acumulado · ' + PER.lb(ms[0]) + (ms.length > 1 ? ' a ' + PER.lb(ms[ms.length - 1]) : '') : PER.lb(ms[0]),
      nome = k == 'ent' ? '(+) Entradas' : k == 'sai' ? '(−) Saídas' : l.k,
      ord = (a, b) => window.LANC.ordem(a, b);   /* a mesma ordem cronológica da Programação (data crescente; na mesma data, o maior valor primeiro) */
    let L;
    if (w == 'R') {
      L = { R: ((Dd && Dd.lanc) || []).filter(x => set.has(x.m) && (k == 'ent' ? x.t == 'ent' : x.t == 'sai' && (k == 'sai' || l.dn.includes(String(x.c))))).map(x => ({ ...x, v: x.t == 'ent' ? x.v : ng(x.v) })) };
    } else if (k == 'ent') {
      L = { E: [] }; ms.forEach(mm => (((Pf && Pf.entSem) || {})[mm] || []).forEach((c, n) => { if (Math.abs(c.v) >= .005) L.E.push({ m: mm, n: n + 1, a: c.a, b: c.b, v: c.v }) }));
    } else {
      const A = ((Pf && Pf.itens) || []).filter(x => set.has(x.d.slice(0, 7)) && (k == 'sai' || x.c == l.k)).map(x => ({ ...x, v: ng(x.v) }));
      L = { T: A };   /* TOTVS (s:'P') e Outras Fontes (s:'O') numa lista só: cada item continua com o seu s, que é a ORIGEM; nada é somado nem descartado por origem */
    }
    Object.values(L).forEach(a => a.sort(ord));
    const todos = [].concat(...Object.values(L)), soma = r2(todos.reduce((t, x) => t + x.v, 0));
    return { w, k, i, tot, rot, ms, nome, alvo, L, abas: Object.keys(L), soma, n: todos.length, ok: Math.abs(soma - alvo) < .015 };
  }
  let DR = null;   /* janela aberta: { d: resultado de lancamentos(), aba: lista mostrada, q: texto do filtro } */
    /* colunas de cada lista: t = título, g = valor (ordenar e filtrar), h = célula em HTML, r = alinhada à direita */
  function colunas(d, a) {
    const txt = (t, g) => ({ t, g, h: x => { const v = g(x); return `<td class="px-2 py-1 max-w-[260px] truncate" title="${esc(v)}">${esc(v) || '—'}</td>` } }),
      dta = (t, g) => ({ t, g, h: x => `<td class="px-2 py-1 whitespace-nowrap">${brd(g(x))}</td>` }),
      val = { t: 'Valor (R$)', r: 1, g: x => x.v, h: x => `<td class="px-2 py-1 text-right tabular-nums whitespace-nowrap${neg(x.v)}">${fn(x.v)}</td>` },
      ct = d.k == 'sai' ? [txt('Categoria', x => x.c)] : [];   /* a coluna Categoria só aparece em “todas as categorias” (Saídas) */
    if (a == 'T') return window.LANC.colunas({ esc, brd, fn, neg, cat: d.k == 'sai' });   /* Projetado: as MESMAS colunas da Programação (Data prevista, Fornecedor, Título, Setor, Responsável, Histórico, [Categoria], Valor, ORIGEM) */
    if (a == 'E') return [txt('Mês', x => PER.lb(x.m)), txt('Semana', x => 'Semana ' + x.n), txt('Período', x => brd(x.a) + ' a ' + brd(x.b)), val];
    return [dta('Data', x => x.d), txt('Cliente / Fornecedor', x => x.f), txt('Histórico', x => x.h), txt('Título', x => [x.tp, x.ti].filter(Boolean).join(' ') + (x.pa ? ' · parc. ' + x.pa : '')), ...ct, txt('Conta', x => [x.bk, x.co].filter(Boolean).join(' · ')), val];
  }
  const drKey = () => 'rxp-dr-' + DR.aba + (DR.d.k == 'sai' ? 'c' : '');
  /* corpo da janela (o que muda com o filtro e com a ordem): tabela + nota; o texto do filtro fica fora, para não perder o foco ao digitar */
  function drCorpo() {
    const MAXL = DR.aba == 'T' ? 1200 : 600 /* linhas desenhadas: o Projetado tinha 600 por origem, agora é uma lista só (1200) */, d = DR.d, aba = DR.aba, C = colunas(d, aba), base = d.L[aba], all = aba == 'T' ? window.LANC.filtra(base, DR.o) : base, q = N(DR.q || '').trim(),
      F = q ? all.filter(x => N(C.map(c => c.g(x)).concat(fn(x.v)).join(' ')).includes(q)) : all,
      A = window.ORDT ? ORDT.order(F, drKey(), C.map(c => c.g)) : F, vazio = q ? 'Nenhum lançamento com esse texto.' : 'Nenhum lançamento' + (aba == 'T' && DR.o != 'T' ? ' ' + (DR.o == 'P' ? window.LANC.ORIGEM.P : 'de ' + window.LANC.ORIGEM.O) : '') + ' neste valor.',
      filtrado = !!q || all.length != base.length;
    return `<div class="overflow-auto" style="max-height:50vh"><table class="w-full text-xs whitespace-nowrap" data-tab="rxpdr${aba}" data-sort-key="${drKey()}"><thead class="sticky top-0 bg-slate-100 dark:bg-slate-800 uppercase text-slate-500"><tr>${C.map(window.LANC.th).join('')}</tr></thead>
      <tbody>${A.slice(0, MAXL).map(x => '<tr class="border-t border-slate-200 dark:border-slate-800">' + C.map(c => c.h(x)).join('') + '</tr>').join('') || `<tr><td class="px-2 py-6 text-center text-slate-500" colspan="${C.length}">${vazio}</td></tr>`}</tbody></table></div>`
      + (A.length > MAXL ? `<p class="text-xs text-slate-500 mt-1">Mostrando os ${MAXL} primeiros de ${A.length} lançamentos${filtrado ? ' filtrados' : ''}: use o filtro acima para achar o que procura.</p>` : '')
      + (filtrado ? `<p class="text-xs text-slate-500 mt-1" id="rxp-drf">Filtro: ${F.length} de ${base.length} lançamento(s)${aba == 'T' && DR.o != 'T' ? ' · ' + esc(window.LANC.ORIGEM[DR.o]) : ''} · soma <b class="tabular-nums">${fn(F.reduce((t, x) => t + x.v, 0))}</b></p>` : '');
  }
  function drHtml() {
    const d = DR.d, aba = DR.aba, W = d.w == 'R';
    const fonte = W ? 'Realizado: lançamentos do Dashboard Financeiro — ' + realTxt() + '.'
      : d.k == 'ent' ? 'Projetado: entradas lançadas em ⚙ Parâmetros da Programação Financeira, por semana (as entradas não vêm do Protheus nem de Outras fontes).'
        : 'Projetado: lançamentos da Programação Financeira — TOTVS e Outras Fontes numa tabela só (coluna Origem).';
    return `<h2 class="text-lg font-bold mb-1">${esc(d.nome)} · ${W ? 'Realizado' : 'Projetado'}</h2>
      <p class="text-sm text-slate-500 mb-1" id="rxp-drt">${esc(d.rot)} · ${d.n} lançamento(s) · total <b class="tabular-nums${neg(d.soma)}">${fn(d.soma)}</b> ${d.ok ? '<span class="text-emerald-600 dark:text-emerald-400">✔ confere com a tabela</span>' : '<span class="text-rose-600 dark:text-rose-400">⚠ diferença de ' + fn(r2(d.soma - d.alvo)) + ' em relação à tabela (' + fn(d.alvo) + ')</span>'}</p>
      <p class="text-xs text-slate-500 mb-3">${esc(fonte)}</p>
      ${aba == 'T' ? window.LANC.barra({ pre: 'rxp-do', on: 'rxp.dra', atual: DR.o, res: window.LANC.resumo(d.L.T), fmt: fn }) : ''}
      <div class="mb-2"><input id="rxp-drq" type="search" class="inp w-full" placeholder="🔍 Filtrar esta lista (fornecedor, histórico, categoria, valor…)" aria-label="Filtrar os lançamentos" autocomplete="off" oninput="rxp.drq(this.value)" value="${esc(DR.q)}"></div>
      <div id="rxp-drp"><div id="rxp-drc">${drCorpo()}</div></div>
      <div class="flex justify-end mt-3"><button class="btn2" onclick="closeMd()">Fechar</button></div>`;
  }
  document.addEventListener('report-sort', e => { if (e.detail && String(e.detail.key).startsWith('rxp-dr-') && DR) { const c = document.getElementById('rxp-drc'); if (c) c.innerHTML = drCorpo() } });
  function abreLanc(w, k, i) {
    if (!window.LANC) { mo('<h2 class="text-lg font-bold mb-2">Não abri os lançamentos</h2><p class="text-sm text-slate-600 dark:text-slate-300 mb-3">Falta carregar o arquivo <b>js/core/lancamentos_origem.js</b>. Atualize a página (Ctrl+F5); se continuar, envie o site completo de novo.</p><div class="flex justify-end"><button class="btn2" onclick="closeMd()">Fechar</button></div>'); return }   /* página antiga em cache + arquivos novos */
    const d = lancamentos(M, P, D, w, k, +i); if (!d) return;
    DR = { d, aba: d.abas[0], o: 'T', q: '' };   /* o = filtro de origem (T todas · P TOTVS · O Outras Fontes); q = texto do filtro */
    mo('<div id="rxp-drw">' + drHtml() + '</div>'); const wd = document.getElementById('mdb'); if (wd) wd.style.maxWidth = d.k == 'ent' && d.w == 'P' ? '44rem' : d.w == 'R' ? '80rem' : d.k == 'sai' ? '88rem' : '76rem';
  }

  /* gráficos ------------------------------------------------------------------------------------------------------------------------------------------------- */
  const cores = () => document.documentElement.classList.contains('dark')
    ? { real: '#818cf8', proj: '#94a3b8', ent: '#34d399', sai: '#fb7185', fundo: '#000000', tx: '#e2e8f0' } : { real: '#4338ca', proj: '#64748b', ent: '#059669', sai: '#e11d48', fundo: '#ffffff', tx: '#1e293b' };
  function graficos() {
    Object.values(CH).forEach(c => { try { c.destroy() } catch (e) { } }); CH = {};
    if (!M || typeof Chart == 'undefined') return;
    const e1 = document.getElementById('rxp-c1'), e2 = document.getElementById('rxp-c2'), C = cores(), G = M.G, ip = M.mes.findIndex(x => x.parcial);   /* ip = posição do mês em andamento no eixo (-1 = nenhum): o ponto dele é vazado, porque o realizado vai só até hoje */
    const base = { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { x: { grid: { display: false }, border: { display: false } }, y: { grid: { display: false }, border: { display: false }, ticks: { callback: v => cmp(v) } } } };
    /* valor sobre as colunas (pedidos CS · V78 e CU · V80): reais inteiros, sem R$ nem centavos, com ponto de milhar e SINAL (saldo pode ficar negativo); fica na camada externa (acima da coluna; abaixo, se negativa);
       fonte 13 px em negrito (V80: era 10 px no Saídas Mensal); display 'auto' = em tela estreita o rótulo que bateria em outro some em vez de ficar por cima; mês sem valor (null) não leva rótulo */
    const un = v => Math.round(Math.abs(v)).toLocaleString('pt-BR'), us = v => (v < 0 && Math.round(Math.abs(v)) > 0 ? '-' : '') + un(v), LSZ = 13;
    const rot = fmt => ({ display: c => c.dataset.data[c.dataIndex] != null ? 'auto' : false, anchor: 'end', align: 'end', offset: 2, clip: false, color: C.tx, font: { size: LSZ, weight: 'bold' }, formatter: v => v == null ? '' : fmt(v) });
    /* Saldo de Caixa Acumulado (pedido CS · V78): colunas lado a lado, uma dupla por mês (Projetado translúcido com borda, Realizado cheio; o realizado do mês em andamento sai mais claro porque vai só até hoje); V80: com o valor em cima de cada coluna */
    if (e1) CH.c1 = new Chart(e1, { type: 'bar', data: { labels: G.labels, datasets: [
      { label: 'Realizado', data: G.saldoR, backgroundColor: c => c.dataIndex === ip ? C.real + '88' : C.real, borderColor: C.real, borderWidth: 2 },
      { label: 'Projetado', data: G.saldoP, backgroundColor: C.proj + '55', borderColor: C.proj, borderWidth: 2 }] },
      options: { ...base, layout: { padding: { top: 30 } }, scales: { ...base.scales, y: { ...base.scales.y, grace: '8%' } }, plugins: { legend: { position: 'bottom' }, datalabels: rot(us), tooltip: { callbacks: { label: c => c.dataset.label + ': ' + (c.parsed.y == null ? '–' : f(c.parsed.y)) + (c.datasetIndex === 0 && c.parsed.y != null && M.modo == 'ini' ? ' (calculado)' : c.datasetIndex === 0 && c.parsed.y != null && M.modo == 'dash' ? ' (Dashboard)' : '') + (c.datasetIndex === 0 && c.dataIndex === ip ? ' (realizado até ' + brd(M.base || M.hoje).slice(0, 5) + ', mês em andamento)' : '') } } } } });
    /* Saídas Mensal (pedido CS · V78): só saídas, projetado e realizado; o valor em reais inteiros (sem R$ nem centavos) sai acima de cada coluna; display 'auto' = em tela estreita, o rótulo que bateria em outro some em vez de ficar por cima */
    if (e2) CH.c2 = new Chart(e2, { type: 'bar', data: { labels: M.mes.map(x => x.lb), datasets: [
      { label: 'Saídas · Projetado', data: G.saiP, backgroundColor: C.sai + '55', borderColor: C.sai, borderWidth: 2 },
      { label: 'Saídas · Realizado', data: G.saiR, backgroundColor: C.sai, borderColor: C.sai, borderWidth: 2 }] },
      options: { ...base, layout: { padding: { top: 30 } }, plugins: { legend: { position: 'bottom' },
        datalabels: rot(un),
        tooltip: { callbacks: { label: c => c.dataset.label + ': ' + (c.parsed.y == null ? '–' : f(c.parsed.y)) } } } } });
  }
  const bloco = (id, titulo, alt) => `<div class="card"><h2 class="font-semibold mb-2">${titulo}</h2><div class="relative w-full" style="height:320px"><canvas id="${id}" role="img" aria-label="${esc(alt)}"></canvas></div></div>`;
  function altSaldo(m) { return 'Gráfico de colunas do saldo de caixa acumulado no fim de cada mês, realizado e projetado, de ' + PER.lb(S.de) + ' a ' + PER.lb(S.ate) + '.' + (m.modo == 'ini' ? ' O saldo realizado é calculado a partir do saldo inicial de ' + PER.lb(m.saldos.iniM) + '.' : m.modo == 'dash' ? ' O saldo realizado é o saldo do Dashboard (aba Saldos, caixa total: conta corrente, Contamax e aplicações).' : '') + ' ' + m.mes.map((x, i) => x.lb + ': projetado ' + (m.lin.acc.P[i] == null ? 'sem saldo' : f(m.lin.acc.P[i])) + (x.tem ? ', realizado ' + f(x.acc) : ', sem realizado')).join('; ') + '.' }
  function altBarras(m) { return 'Gráfico de colunas das saídas por mês, projetadas e realizadas, com o valor acima de cada coluna. ' + m.mes.map((x, i) => x.lb + ': saídas projetadas ' + f(-m.lin.sai.P[i]) + (x.tem ? ', realizadas ' + f(x.sai) : ', sem realizado')).join('; ') + '.' }

  /* tela ------------------------------------------------------------------------------------------------------------------------------------------------------ */
  const msg = (t, tom) => `<div class="card py-10 text-center" id="rxp-msg"><div class="text-4xl mb-2">⚖️</div><p class="${tom == 'erro' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'} max-w-2xl mx-auto">${t}</p></div>`;
  function corpo() {
    if (SEM) { const falta = [!SEM.pd ? '<b>Dashboard Financeiro</b> (Visualizar o relatório)' : '', !SEM.pf ? '<b>Programação Financeira Quadrimestral</b> (Visualizar o relatório)' : ''].filter(Boolean).join(' e '); return msg('Você pode abrir o Realizado x Projetado, mas os números vêm de outros relatórios e o seu acesso ainda não inclui: ' + falta + '. Peça ao administrador para liberar em Usuários.', 'erro') }
    if (LOAD && !M) return msg('Carregando o realizado (Dashboard) e o projetado (Programação)…');
    if (ERR) return msg(esc(ERR), 'erro');
    if (P && P.ok && P.vazio) return msg('A Programação Financeira Quadrimestral ainda não tem base publicada: sem o projetado não há o que comparar.');
    if (!M) return msg('Sem dados para mostrar.');
    return fonte() + avisos(M) + (D && D.vazio ? '<div class="rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 px-3 py-2 text-sm" role="status">⚠ O Dashboard ainda não tem base publicada: o realizado aparece como “–”.</div>' : '')
      + quadroSaldos(M) + bloco('rxp-c1', 'Saldo de Caixa Acumulado', altSaldo(M)) + bloco('rxp-c2', 'Saídas Mensal', altBarras(M)) + tabela(M);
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
        sub = 'Período: ' + per + ' · ' + realCurto(m.base, m) + ' · Projetado: Programação Financeira Quadrimestral · Gerado em ' + E.hoje();
      const R0 = wb.sheet('Resumo', { tab: c.navy, grid: false, sel: true, rod, zoom: 90 });
      [30, 16, 16, 16, 16, 16, 16, 30].forEach((w, i) => R0.width(2 + i, w));
      E.cab(R0, 9, { titulo: 'Realizado x Projetado · ' + per, sub });
      let r = 7;
      filtroTxt().forEach(t => { r = E.alerta(R0, r, 2, 9, 'warn', t) });
      m.semParD.forEach(x => { r = E.alerta(R0, r, 2, 9, 'warn', 'Categoria do Dashboard sem par na Programação: ' + x.k + ' (' + fn(x.v) + ')') });
      saldoAvisosTxt(m).forEach(t => { r = E.alerta(R0, r, 2, 9, 'warn', t) });
      if (m.semSaldoIni.length) r = E.alerta(R0, r, 2, 9, 'warn', 'Sem saldo inicial lançado na Programação para ' + m.semSaldoIni.map(PER.lb).join(', ') + ': saldo projetado indisponível.');
      r = E.sec(R0, r, 2, 9, 'Dados dos gráficos'); const GR = r;
      const G = m.G, linhas = [['Mês', 'Saldo · Realizado', 'Saldo · Projetado', 'Saídas · Projetado', 'Saídas · Realizado']];
      const T1 = E.tabela(R0, GR, 2, linhas[0].map((h, j) => ({ h, g: x => x[j], nf: j ? 'moedaZ' : null, al: j ? 'right' : 'left' })), m.mes.map((x, i) => [x.lb, G.saldoR[i], G.saldoP[i], G.saiP[i], G.saiR[i]]), { total: false, hh: 30 });
      r = T1.end + 1; const g1 = r; r += 16; R0.height(r, 8); r++; const g2 = r; r += 16;
      const LSX = 1000;   /* tamanho do valor sobre as colunas no Excel, em centésimos de ponto: 10 pt (V80; era 8 pt) */
      const cat = { sh: R0, r1: T1.r1, c1: 2, r2: T1.r2, c2: 2 }, sr = (nm, col, cor, t, ax) => ({ name: nm, vals: { sh: R0, r1: T1.r1, c1: col, r2: T1.r2, c2: col }, color: cor, type: t });
      R0.chart({ kind: 'col', title: 'Saldo de Caixa Acumulado (fim de cada mês)', r1: g1, c1: 2, r2: g1 + 15, c2: 9, cats: cat, legend: 'b', vnf: '#,##0', asz: 800, semGrade: true, series: [Object.assign(sr('Realizado', 3, c.blue), { labels: true, lsz: LSX }), Object.assign(sr('Projetado', 4, '7B8794'), { labels: true, lsz: LSX })] });
      const sbq = m.saldos, cabSb = ['Mês'].concat(REAL.contas.map(x => x.n + ' ' + x.c), ['Total (saldo realizado)']);
      R0.chart({ kind: 'col', title: 'Saídas Mensal', r1: g2, c1: 2, r2: g2 + 15, c2: 9, cats: cat, legend: 'b', vnf: '#,##0', asz: 800, semGrade: true, series: [Object.assign(sr('Saídas · Projetado', 5, 'EBA7A7'), { labels: true, lsz: LSX }), Object.assign(sr('Saídas · Realizado', 6, c.red), { labels: true, lsz: LSX })] });
      /* saldo bancário real digitado (a origem do saldo realizado), uma linha por mês — a 1ª é o mês anterior ao período */
      if (sbq.modo == 'dash') {
        /* pedido CY · V84: saldo do Dashboard — por conta e total ao fim de cada mês (a 1ª linha é o mês anterior ao período = o saldo inicial); o digitado e a diferença só para o administrador (é ele quem vê o quadro de conferência) */
        r = E.sec(R0, r, 2, 9, 'Saldo do Dashboard (aba Saldos · = CAIXA TOTAL)');
        const adm = !!PERM.admin, cabD = ['Mês'].concat(REAL.contas.map(x => x.n + ' ' + x.c), ['Total (saldo do Dashboard)'], adm ? ['Digitado', 'Diferença'] : []);
        E.tabela(R0, r, 2, cabD.map((h, j) => ({ h, g: x => x[j], nf: j ? 'moedaZ' : null, al: j ? 'right' : 'left' })),
          [sbq.ant].concat(m.ms).map(mm => { const q = sbq.dd[mm] || {}, dg = sbq.dig[mm] || {}; return [PER.lb(mm) + (mm == sbq.ant ? ' (mês anterior ao período)' : '') + (m.mes[m.ms.indexOf(mm)] && m.mes[m.ms.indexOf(mm)].parcial ? ' (parcial)' : '')].concat(REAL.contas.map(x => q[x.c] == null ? null : q[x.c]), [q.tot == null ? null : q.tot], adm ? [dg.tot == null ? null : dg.tot, q.tot != null && dg.tot != null ? r2(q.tot - dg.tot) : null] : []) }), { total: false, hh: 30 });
      } else if (sbq.modo == 'ini') {
        /* pedido CX · V83: só o saldo inicial — a 1ª linha é o saldo digitado (fim do mês anterior ao mês do saldo inicial); as demais, o saldo calculado de cada mês do período (inicial + saldo do período = acumulado) */
        r = E.sec(R0, r, 2, 9, 'Saldo inicial digitado e saldo realizado calculado');
        const cabC = ['Mês'].concat(REAL.contas.map(x => x.n + ' ' + x.c), ['Total (saldo inicial digitado)', 'Saldo inicial', 'Saldo do período', 'Saldo acumulado (calculado)']);
        E.tabela(R0, r, 2, cabC.map((h, j) => ({ h, g: x => x[j], nf: j ? 'moedaZ' : null, al: j ? 'right' : 'left' })),
          [[PER.lb(sbq.iniAnt) + ' (saldo inicial de ' + PER.lb(sbq.iniM) + ')'].concat(REAL.contas.map(x => sbq.dig[sbq.iniAnt][x.c]), [sbq.iniV, null, null, null])]
            .concat(m.mes.map((x, i) => [x.lb + (x.parcial ? ' (parcial)' : '')].concat(REAL.contas.map(() => null), [null, m.lin.ini.R[i], m.lin.sal.R[i], x.acc]))), { total: false, hh: 30 });
      } else {
        r = E.sec(R0, r, 2, 9, 'Saldo bancário real digitado (fechamento do mês)');
        E.tabela(R0, r, 2, cabSb.map((h, j) => ({ h, g: x => x[j], nf: j ? 'moedaZ' : null, al: j ? 'right' : 'left' })),
          [sbq.ant].concat(m.ms).map(mm => [PER.lb(mm) + (mm == sbq.ant ? ' (mês anterior ao período)' : '')].concat(REAL.contas.map(x => sbq.dig[mm][x.c]), [sbq.dig[mm].tot])), { total: false, hh: 30 });
      }

      /* aba da tabela: Categoria + (Projetado | Realizado | Var. %) por mês e no Total acumulado */
      const rows = [{ t: 'SALDO INICIAL', L: m.lin.ini, k: 'tot' }, { t: '(+) ENTRADAS (NF líquida de sinal e retenção)', L: m.lin.ent, k: 'tot' }, { t: '(−) SAÍDAS', L: m.lin.sai, k: 'sai', s: 1 }]
        .concat(m.cats.map(l => ({ t: '      ' + (l.semPar ? '⚠ ' + l.k + ' (sem par)' : l.k), L: l, k: 'cat', s: 1 }))).concat([{ t: 'SALDO DO PERÍODO', L: m.lin.sal, k: 'sai' }, { t: 'SALDO ACUMULADO', L: m.lin.acc, k: 'tot' }]);
      const vx = (a, b, sai) => { const v = variacao(b, a, sai); return v == null ? null : v.t == 'eq' ? 0 : v.p / 100 };
      const cols = [{ h: 'CATEGORIA (R$)', g: x => x.t, w: 1, maxW: 48 }];
      const grupos = m.mes.map((x, i) => ({ lb: x.lb.toUpperCase() + (x.parcial ? ' (parcial)' : ''), at: L => [L.P[i], L.R[i]] })).concat([{ lb: 'TOTAL ACUMULADO', at: L => [L.T.P, L.T.R] }]);
      grupos.forEach(gp => {
        cols.push({ h: 'PROJETADO', g: x => gp.at(x.L)[0], nf: 'moedaZ' }, { h: 'REALIZADO', g: x => gp.at(x.L)[1], nf: 'moedaZ' }, { h: 'VAR. %', g: x => { const [a, b] = gp.at(x.L); return vx(a, b, !!x.s) }, nf: 'pctV', nfr: x => x.s ? 'pctS' : 'pctV', al: 'right' });
      });
      const FM = E.dados(wb, 'Fluxo de Caixa', { titulo: 'Fluxo de Caixa · ' + per + ' · Realizado x Projetado', sub, rod, rows, cols, fz: 1, cent: 1, total: false, hh: 30 });
      const ws = FM.ws, HR = 7; ws.height(HR - 1, 18);
      const gs = { b: 1, c: c.white, fg: c.navy, h: 'center', v: 'center', sz: 9, bl: ['thin', c.white], br: ['thin', c.white] };
      grupos.forEach((gp, i) => ws.merge(HR - 1, 3 + i * 3, HR - 1, 5 + i * 3, gp.lb, gs));
      rows.forEach((x, i) => { const rr = FM.t.r1 + i; if (x.k != 'cat') ws.fillR(rr, 2, rr, FM.last, { fg: x.t.startsWith('(−)') || x.t == 'SALDO DO PERÍODO' ? c.sky2 : c.sky, b: 1, c: c.navy }) });
      ws.fillR(FM.t.r1, FM.last - 2, FM.t.r2, FM.last, { fg: c.sky });
      const rL = FM.t.r2 + 2; ws.put(rL, 2, 'Var. % = quanto o realizado ficou acima (+) ou abaixo (−) do projetado. Entradas e saldos: (Realizado − Projetado) ÷ |Projetado|, maior = verde, menor = vermelho. Saídas: (|Realizado| − |Projetado|) ÷ |Projetado|, ou seja, pagou menos que o previsto = verde (−), pagou mais = vermelho (+). Sem faixa de tolerância: 0,0% só quando os valores são iguais. Projetado zero ou mês sem realizado = vazio. Total acumulado = meses com realizado.', { i: 1, sz: 9, c: c.mute });
      if (m.modo == 'dash') ws.put(rL + 1, 2, 'Saldo realizado = saldo do Dashboard Financeiro (aba Saldos, coluna = CAIXA TOTAL: conta corrente + Contamax + Aplicado) das contas ' + contasTxt() + ' no fim de cada mês; o SALDO INICIAL de um mês é o do fim do mês anterior. Considera tudo o que passou pelas contas (rendimentos, transferências, tarifas e o que está aplicado), por isso SALDO INICIAL + SALDO DO PERÍODO pode diferir do SALDO ACUMULADO.', { i: 1, sz: 9, c: c.mute });
      if (m.modo == 'ini') ws.put(rL + 1, 2, 'Saldo realizado calculado a partir do saldo inicial de ' + PER.lb(m.saldos.iniM) + ': SALDO ACUMULADO = SALDO INICIAL + SALDO DO PERÍODO (entradas − saídas do Dashboard) e o SALDO INICIAL do mês seguinte é o SALDO ACUMULADO do mês anterior. Não considera o que o banco movimentou fora do filtro do realizado.', { i: 1, sz: 9, c: c.mute });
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
      d.setFontSize(8).text(realCurto(m.base, m), X + 36 * LR + 14, 66, { maxWidth: W - 2 * X - 36 * LR - 14 });
      let y = 82;
      const av = [].concat(filtroTxt(), m.semParD.map(x => 'Categoria do Dashboard sem par na Programação: ' + x.k + ' (' + f(x.v) + ')'), saldoAvisosTxt(m), m.semSaldoIni.length ? ['Sem saldo inicial lançado na Programação para ' + m.semSaldoIni.map(PER.lb).join(', ')] : []);
      if (av.length) { d.setFontSize(8.5).setTextColor(180, 83, 9); av.forEach(t => { d.text('! ' + t, X, y += 11) }); d.setTextColor(0); y += 6 }
      /* gráficos como imagem (o que está na tela) */
      try {
        const hw = (W - 2 * X - 12) / 2, HMAX = 175, caixa = [];   /* duas imagens lado a lado, cada uma na proporção do próprio gráfico (sem esticar), cabendo numa caixa de hw × HMAX */
        [CH.c1, CH.c2].forEach((c, i) => { if (!c || !c.canvas || !c.canvas.width) return; const ar = c.canvas.height / c.canvas.width, w = Math.min(hw, HMAX / ar); caixa.push({ img: c.toBase64Image('image/png', 1), x: X + i * (hw + 12) + (hw - w) / 2, w, h: w * ar }) });
        if (caixa.length) { const h = Math.max(...caixa.map(q => q.h)); if (y + h > d.internal.pageSize.getHeight() - 40) { d.addPage(); y = 40 } caixa.forEach(q => d.addImage(q.img, 'PNG', q.x, y, q.w, q.h)); y += h + 8 }
      } catch (e) { }
      const head1 = [{ content: '', styles: { halign: 'left' } }].concat(m.mes.map(x => ({ content: x.lb.toUpperCase() + (x.parcial ? ' (parcial)' : ''), colSpan: 3, styles: { halign: 'center' } })), [{ content: 'TOTAL ACUMULADO', colSpan: 3, styles: { halign: 'center' } }]);
      const head2 = ['Categoria (R$)']; for (let i = 0; i <= m.mes.length; i++) head2.push('Projetado', 'Realizado', 'Var. %');
      const tom = {}, cl = (p, r, sai, k) => { const v = variacao(r, p, sai); tom[k] = v ? v.t : ''; return [p == null ? '–' : fn(p), r == null ? '–' : fn(r), varTxt(v)] };   /* tom[linha:coluna] = bom | ruim | eq → a cor do Var. % vem de ser bom ou ruim para o caixa, não do sinal */
      const bold = new Set(), body = [], lin = (t, L, sai) => { const ri = body.length; return [t].concat(m.mes.flatMap((x, i) => cl(L.P[i], L.R[i], sai, ri + ':' + (3 + 3 * i))), cl(L.T.P, L.T.R, sai, ri + ':' + (3 + 3 * m.mes.length))) };
      const add = (t, L, b, sai) => { if (b) bold.add(body.length); body.push(lin(t, L, sai)) };
      add('SALDO INICIAL', m.lin.ini, 1); add('(+) ENTRADAS (NF líquida de sinal e retenção)', m.lin.ent, 1); add('(-) SAÍDAS', m.lin.sai, 1, 1);
      m.cats.forEach(l => add('   ' + (l.semPar ? '(sem par) ' : '') + l.k, l, 0, 1)); add('SALDO DO PERÍODO', m.lin.sal, 1); add('SALDO ACUMULADO', m.lin.acc, 1);
      d.autoTable({ startY: y, head: [head1, head2], body, theme: 'grid', margin: { left: X, right: X, bottom: 40 }, styles: { fontSize: 6.5, cellPadding: 2, halign: 'right', lineColor: [200, 205, 215], lineWidth: .3 }, headStyles: { fillColor: [79, 70, 229], halign: 'center' },
        columnStyles: { 0: { halign: 'left', cellWidth: 130 } }, horizontalPageBreak: true, horizontalPageBreakRepeat: 0,
        didParseCell: h => {
          if (h.section != 'body') return; if (bold.has(h.row.index)) h.cell.styles.fontStyle = 'bold';
          const col = h.column.index; if (col > 0 && (col - 1) % 3 == 2) { const t = tom[h.row.index + ':' + col]; h.cell.styles.textColor = t == 'bom' ? [4, 120, 87] : t == 'ruim' ? [190, 18, 60] : [100, 116, 139] }
        } });
      d.setFontSize(7).setTextColor(100).text('Var. % = quanto o realizado ficou acima (+) ou abaixo (-) do projetado. Entradas e saldos: (Realizado - Projetado) / |Projetado|, maior = verde, menor = vermelho. Saídas (aparecem negativas): (|Realizado| - |Projetado|) / |Projetado|, pagou menos que o previsto = verde (-), pagou mais = vermelho (+). 0,0% só quando os valores são iguais; - = sem cálculo. ' + (m.modo == 'ini' ? 'Saldo realizado calculado a partir do saldo inicial de ' + PER.lb(m.saldos.iniM) + ' (saldo bancário real digitado, Principal + Beop): saldo acumulado = saldo inicial + saldo do período (entradas - saídas do Dashboard) e o saldo inicial do mês seguinte = saldo acumulado do mês anterior; não considera o que o banco movimentou fora do filtro. ' : m.modo == 'dash' ? 'Saldo realizado = saldo do Dashboard Financeiro (aba Saldos, = CAIXA TOTAL: conta corrente + Contamax + Aplicado; Principal + Beop) no fim do mês; saldo inicial = saldo do fim do mês anterior; considera tudo o que passou pelas contas, por isso saldo inicial + saldo do período pode diferir do saldo acumulado. ' : 'Saldo realizado = saldo bancário real digitado (Principal + Beop) no fim do mês; saldo inicial = fechamento do mês anterior; entradas e saídas vêm do Dashboard. ') + 'Total acumulado = meses com realizado.', X, d.internal.pageSize.getHeight() - 22, { maxWidth: W - 2 * X });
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
      /* pedido CX · V83: o modo (cada mês × só o saldo inicial) e o mês do saldo inicial só mudam se o administrador mexeu neles; senão fica o que está no banco */
      const tocou = MODO_D != null || INIM_D != null, modoN = tocou ? (MODO_D || atual.modo) : atual.modo,
        mo = { modo: modoN, iniM: modoN == 'ini' ? (tocou ? (INIM_D || (atual.modo == 'ini' && atual.iniM) || iniMEf()) : atual.iniM) : '' }, modoMud = mo.modo != atual.modo || mo.iniM != atual.iniM;
      if (!mud && !modoMud) { SDMSG = { tom: 'ok', t: 'Nenhuma alteração para salvar.' }; SD = atual; SALVANDO = false; DRAFT = {}; MODO_D = INIM_D = null; M = monta(P, D); STAMP = ''; render(); return }
      const r = await BASE.gravar(SDKEY, payload(s, atual.per, mo), SDARQ);   /* o período definido pelo administrador fica como está */
      SD = { s: limpaSaldos(s), per: atual.per, modo: mo.modo, iniM: mo.iniM, em: (r && r.atualizado_em) || '', ok: true, erro: '' }; DRAFT = {}; MODO_D = INIM_D = null; STAMP = '';
      const tm = !modoMud ? '' : mo.modo == 'ini' ? ' O saldo realizado agora varia pelo SALDO ACUMULADO a partir do saldo inicial de ' + PER.lb(mo.iniM || (M && M.ms[0]) || '') + '.' : mo.modo == 'dash' ? ' O saldo realizado agora vem do Dashboard (aba Saldos · = CAIXA TOTAL), sem digitar.' : ' O saldo realizado volta a ser o fechamento digitado de cada mês.';
      SDMSG = { tom: 'ok', t: mud ? '✔ Saldos salvos (' + mud + (mud == 1 ? ' valor alterado' : ' valores alterados') + ').' + tm : '✔ Modo salvo.' + tm };
      M = monta(P, D); SALVANDO = false; render();
    } catch (e) { SALVANDO = false; SDMSG = { tom: 'erro', t: erroSalvar(e) }; render() }
  }
  function sdDesc() { DRAFT = {}; MODO_D = INIM_D = null; SDMSG = null; render() }
  /* pedido CX · V83: escolher entre “o saldo de cada mês” e “só o saldo inicial” e o mês do saldo inicial (rascunho até “Salvar saldos”) */
  const avisoRascunho = () => { SDMSG = { tom: 'ok', t: 'Escolha feita: clique em “Salvar saldos” para valer para todos os usuários.' } };
  function sdModo(v) {
    if (!PERM.admin || SALVANDO || !M || (v != 'mes' && v != 'ini' && v != 'dash')) return;
    if (v == 'ini' && !INIM_D) INIM_D = iniMEf(); MODO_D = v; avisoRascunho(); render();
    const b = document.getElementById('rxp-sd-modo-' + v); if (b && b.focus) b.focus();
  }
  function sdIniM(v) {
    if (!PERM.admin || SALVANDO || !M || !/^\d{4}-(0[1-9]|1[0-2])$/.test(v || '')) return;
    INIM_D = v; if (!MODO_D) MODO_D = 'ini'; avisoRascunho(); render();
    const b = document.getElementById('rxp-sd-inim'); if (b && b.focus) b.focus();
  }

  /* ---------- período para todos (só o administrador) ---------- */
  const txPer = p => PER.lb(p.de) + (p.de == p.ate ? '' : ' a ' + PER.lb(p.ate));
  /* grava o período definido (per) ou o apaga (per = null), relendo antes o que está no banco para não desfazer saldos digitados nos últimos instantes */
  async function gravaPer(per, okMsg) {
    if (!PERM.admin || SALVANDO || !P || !P.ML) return;
    SALVANDO = true; PERMSG = { tom: 'ok', t: 'Salvando o período…' }; render();
    try {
      const atual = await lerSaldos(); if (!atual.ok) throw new Error('não consegui ler o que já está gravado (' + atual.erro + '): nada foi gravado');
      if (per && !(P.ML.includes(per.de) && P.ML.includes(per.ate) && per.de <= per.ate)) throw new Error('esses meses não existem na Programação Financeira: confira o De/Até');
      const nova = per ? { de: per.de, ate: per.ate, em: new Date().toISOString() } : null;
      const r = await BASE.gravar(SDKEY, payload(atual.s, nova, atual), SDARQ);   /* o modo do saldo (cada mês × só o saldo inicial) fica como está */
      SD = { s: limpaSaldos(atual.s), per: nova, modo: atual.modo, iniM: atual.iniM, em: (r && r.atualizado_em) || '', ok: true, erro: '' }; STAMP = '';
      if (nova) S.pub = kPer(nova); else { const pd = padraoRxp(P.ML, null); S.de = pd.de; S.ate = pd.ate }
      salva(); PERMSG = { tom: 'ok', t: okMsg }; SALVANDO = false;
      const pp = await window.fluxo.rxp(S.de, S.ate, true); P = pp; M = monta(pp, D); render();
    } catch (e) { SALVANDO = false; PERMSG = { tom: 'erro', t: erroSalvar(e).replace(/^Não consegui salvar: /, 'Não consegui salvar o período: ') }; render() }
  }
  function defPer() {
    if (!PERM.admin || !P || !P.ML) return;
    const per = { de: S.de, ate: S.ate }, n = P.ML.filter(m => m >= per.de && m <= per.ate).length, pd = padraoRxp(P.ML, SD.per);
    dlg('Definir o período para todos?', `Todos os usuários passarão a abrir o <b>Realizado x Projetado</b> em <b>${esc(txPer(per))}</b> (${n} ${n == 1 ? 'mês' : 'meses'}), no lugar de ${esc(txPer(pd))}. Quem está com o relatório aberto vê a mudança em até 60 segundos; depois cada pessoa pode mudar o De/Até só na própria tela. Não muda a Programação Financeira.`,
      () => gravaPer(per, '✔ Período ' + txPer(per) + ' definido para todos. Quem está com o relatório aberto vê em até 60 segundos.'));
  }
  function autoPer() {
    if (!PERM.admin || !P || !P.ML || !SD.per) return;
    const pd = padraoRxp(P.ML, null);
    dlg('Voltar ao período automático?', `Apaga o período definido (${esc(txPer(SD.per))}). O relatório volta a abrir em <b>${esc(txPer(pd))}</b> (a partir de ${esc(PER.lb(PADRAO_INI))}), para quem ainda não escolheu outro na própria tela.`,
      () => gravaPer(null, '✔ Período definido apagado: o relatório volta a abrir em ' + txPer(pd) + '.'));
  }

  /* ---------- ações ---------- */
  new MutationObserver(() => { if (M && visivel()) graficos() }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); /* tema claro/escuro: refaz as cores dos gráficos */
  setInterval(() => { if (visivel() && !document.hidden && PERM.tem('rxp.ver')) carrega(true) }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visivel() && PERM.tem('rxp.ver')) carrega(true) });

  window.rxp = {
    show() {
      if (!PERM.tem('rxp.ver')) { if (typeof negado == 'function' && typeof MODS != 'undefined') negado(MODS.find(x => x.id == 'rxp')); return } /* sem permissão: “Acesso negado” (a rota de main.js já faz o mesmo; aqui é a segunda trava) */
      if (M) render(); return carrega();
    },
    per(k, v) { const s = PER.set(S, k, v); S.de = s.de; S.ate = s.ate; PERMSG = null; salva(); recalcula() },
    padrao() { if (!P || !P.ML || !P.ML.length) return; const pd = padraoRxp(P.ML, SD.per); S.de = pd.de; S.ate = pd.ate; PERMSG = null; salva(); recalcula() },
    defPer, autoPer,
    tg() { OPEN = !OPEN; const b = document.getElementById('rxp-tg'); if (b) { b.textContent = OPEN ? '▾' : '▸'; b.setAttribute('aria-expanded', OPEN) } VIEW.querySelectorAll('tr[data-sub]').forEach(r => r.classList.toggle('hidden', !OPEN)) },
    sdIn, sdSalva, sdDesc, sdModo, sdIniM, sdAb(o) { SDOPEN = !!o },
    xl, pdf,
    /* clicar num valor da tabela abre os lançamentos (pedido CT · V79): dr = abrir · dra = filtro de origem (T todas · P TOTVS · O Outras Fontes; pedido CW · V82) · drq = filtrar pelo texto */
    dr: abreLanc,
    dra(o) { const w = document.getElementById('rxp-drw'); if (!DR || !w || DR.aba != 'T' || (o != 'T' && o != 'P' && o != 'O')) return; DR.o = o; w.innerHTML = drHtml(); const b = document.getElementById('rxp-do-' + o); if (b) b.focus() },
    drq(v) { if (!DR) return; DR.q = String(v == null ? '' : v); const c = document.getElementById('rxp-drc'); if (c) c.innerHTML = drCorpo() },
    /* ajudantes puros, para os testes */
    calc, casar, chave, variacao, varHtml, num, MAPA, _padrao: padraoRxp, _lanc: lancamentos, _dr: () => DR, _modelo: () => M, _saldos: () => SD, _carrega: carrega
  };
})();
