/* Módulo Dashboard Financeiro — Fluxo de Caixa Realizado (interativo).
   MÓDULO ISOLADO: tudo dentro da função; expõe só window.dash. Usa do núcleo: N, saveAs, PERM.
   Base (Upload, só administrador): planilha com abas "Contas a Receber (Realizado)", "Contas a Pagar (Realizado)" e "Plano de Naturezas".
   Parâmetro de CONTA: o painel usa por padrão a conta principal (1ª linha da aba CONTA_BANCARIA); cada lançamento carrega 'Conta Banco'.
   Aba INVESTIMENTO alimenta a aba Saldos (CDB / Compromissadas / Contamax): aplicações e rendimentos somam; resgates, IR sobre resgate (nat. 2.9905) e IOF sobre rendimentos (nat. 2.1006) DEDUZEM o saldo.
   O SENTIDO de cada linha (entra ou sai do produto) vem da coluna TIPO (ENTRADA / SAÍDA); a Natureza só decide quando o TIPO está vazio. A "Conferência" da aba Saldos pareia a aba INVESTIMENTO com o banco
   (Contas a Pagar/Receber) e aponta o que existe só de um lado.
   Regras (conferidas com o Power BI): Entradas = Receber; Saídas = Pagar; Investimentos (CDB/COMPROMISSADA/CONTAMAX)
   e Transferências entre contas ficam fora de Entradas/Saídas. Saldo Final = Saldo Inicial + Entradas − Saídas − variação aplicada + transferências.
   Interação: clique em cartões, células da tabela e barras dos gráficos abre a janela com os lançamentos do PERÍODO FILTRADO (Ano/Mês nas abas Saldos, Fornecedores e Rendimento; De/Até na Visão executiva). Nos valores de posição (saldo, Aplicado) a janela traz a ponte
   "posição anterior + movimento do período = posição" e o botão "Acumulado" (tudo que compõe o saldo);
   na aba Fornecedores, clique em fornecedor/categoria filtra tudo (clique de novo ou fora do gráfico para limpar).
   VISÃO EXECUTIVA: o filtro é o PERÍODO De/Até (js/core/periodo.js, o mesmo da Programação Financeira Quadrimestral) logo abaixo das abas; padrão = os meses do ano mais recente da base. Nada é gravado: vale na tela aberta.
   Clicar no mês do cabeçalho da tabela filtra só aquele mês (clique de novo para voltar). O botão ⇅ de cada coluna ordena as linhas pelo valor (maior→menor, menor→maior, ordem alfabética).
   DISPONIBILIDADES (pedido U): na Visão executiva os cartões “Aplicado” e “Saldo Final” ficam juntos num cartão com esse título. O CONTAMAX está disponível na hora, então ele compõe o SALDO FINAL (conta corrente + posição do Contamax);
   o APLICADO é só o que não está disponível (CDB + Compromissada). O Saldo Inicial segue a mesma regra (= Saldo Final do mês anterior) e Saldo Final + Aplicado (o saldo total) não muda. Na série: sf/si/inv continuam sendo a conta corrente e o total aplicado
   (Saldo Bancário, Saldos); cmx = posição do Contamax; sfd/sid/ivn = Saldo Final, Saldo Inicial e Aplicado da Visão executiva. Sem a aba INVESTIMENTO não dá para separar o Contamax: cmx = 0.
   Gráfico “Saldo Disponível” (pedido BG): colunas com o Saldo Disponível de cada mês (Saldo em Caixa + Aplicado, total de Disponibilidades), acima de “Entradas e Saídas”, que agora tem só barras (sem a linha). Gráfico “Saldo total real × sem a Distribuição Antecipada”: saldo total = Saldo Final + Aplicado; devolve ao saldo o que saiu na natureza 2.9008.
   Aba “Rendimento Financeiro” (VALOR BRUTO): rendimento bruto = linhas da aba INVESTIMENTO com a natureza 1.0301 (RENDIMENTO RECEBIDO), antes do IR sobre resgate (2.9905) e do IOF (2.1006), que não são descontados ali.
   Gráfico = rendimento de cada mês (barras) e acumulado no ano (linha); tabela = operação (CDB / COMPROMISSADA / CONTAMAX) × mês. Valem o Ano e a Conta; o Mês não se aplica (a aba mostra o ano todo).
   “SOMENTE A ABA SAÍDA · FORNECEDORES” (permissão dash.fornecedores, sem dash.ver): o banco NÃO entrega a base completa a esse usuário. Ele lê só a cópia reduzida (public.bases, chave dashboard_fornecedores) com os lançamentos
   de Fornecedores (a mesma regra FOR da aba), que o site do administrador monta e publica junto com a base (ing / sincF). Nesse modo só existe a aba Fornecedores e o Excel sai só com ela (xlF).
   Quem entra assim tem o cache local da base completa apagado já no login (main.js → dash.pronto) e nunca o recria.
   Pedido BD (Dashboard): (1) DISPONIBILIDADES - mês do fim do período: total (Saldo em Caixa + Aplicado); (2) o card “Saldo total · real × Projetado Engenharia” perdeu a legenda de resultado e a dica não traz mais a diferença entre o real e o projetado;
   (3) a aba Saída · Fornecedores entra em “Todas as contas” (TODAS); (4) aba Rendimento: gráfico de colunas por tipo de produto (no pedido BE virou um gráfico por conta, ver abaixo); (5) a tabela “Rendimentos por operação” expande cada produto por conta (EX['rp_'+produto];
   conta de cada lançamento = prefixo mais longo do cadastro, senão o próprio código); (6) tema: um MutationObserver na classe “dark” da página redesenha o painel aberto na hora (sem animação, mesma rolagem) — os gráficos são canvas e guardam as cores de quando nasceram.
   Pedido BE/BF (aba Rendimento Financeiro): o gráfico por tipo de produto virou MÊS A MÊS e POR CONTA — um gráfico para cada conta que tem CDB ou COMPROMISSADA na aba INVESTIMENTO (ordem do cadastro; conta não cadastrada vem depois), com uma coluna por produto (CDB, COMPROMISSADA, cores PC)
   em cada mês do Ano. BE mostrava só o rendimento; BF (o usuário quer TUDO o que há na conta) mostra o SALDO aplicado ao fim de cada mês (aplicações + rendimentos − resgates − IR − IOF desde o começo da base, a mesma conta da coluna Aplicado de Saldos). O título de cada conta traz o TOTAL em CDB + COMPROMISSADA
   no último mês do Ano. O Contamax não entra (é saldo em caixa e tem coluna própria em Saldos). Os gráficos independem do filtro Conta (cada um já é de uma conta, e trocar a Conta não muda o layout); clicar numa coluna abre os lançamentos do mês com a ponte do saldo (fonte 'J' = a aba INVESTIMENTO inteira, não a filtrada).
   O gráfico mensal acumulado (rendimento) e a tabela “Rendimentos por operação” seguem como eram; o gráfico mensal ocupa a linha toda.
   Pedido AO (aba Saldos): as colunas “= SALDO EM CAIXA” e “= DISPONIBILIDADES” (nome novo da coluna que era “= SALDO TOTAL”) ganharam uma cor leve azul-clara (título, valores, linhas do extrato e TOTAL); os números não mudaram.
   Pedido AP (Visão executiva): novo card “Saldo total · real × Projetado Engenharia” logo abaixo do gráfico da Distribuição Antecipada — a linha projetada vem da planilha da Engenharia (botão ⬆ Projetado Engenharia, só dash.publicar; base public.bases, chave projetado_engenharia) e a real é o saldo total da base; ver o bloco “Projetado Engenharia” mais abaixo.
   Pedido AQ (Visão executiva): o gráfico de barras horizontais “Entradas” (maiores origens de entrada, canvas dc4) saiu da tela; a tabela “Fluxo de caixa” passou a ocupar a linha toda. O Excel/PDF do Dashboard não mudou (o resumo exportado continua com “Entradas por origem”).
   Pedido BL: (1) nova aba “Saldo Total x Projetado” (tab 'pj'), logo depois da Visão executiva, com os dois gráficos que eram dela — “Saldo total · real × sem a Distribuição Antecipada” (dc5) e “Saldo total · real × Projetado Engenharia” (dc8) — e o botão ⬆ Projetado Engenharia;
   o filtro Conta dela é de CAIXAS DE MARCAR (CTS: uma, várias ou todas as contas; ver comSel/selR/selI — R e IV das outras abas não mudam) e o período De/Até da Visão executiva (PD) vale para ela também. (2) aba Saída · Fornecedores: o gráfico FORNECEDORES fica ABAIXO de CATEGORIA TIPO, com o nº de compras (lançamentos de saída)
   de cada fornecedor ao lado do valor, e abaixo dele o gráfico de colunas SAÍDA POR MÊS (dc9) do fornecedor escolhido (ou de todos): todos os meses do Ano na base, o filtro Mês não se aplica. (3) aba Saldos: moldura arredondada em volta dos blocos DISPONÍVEL e CAIXA + APLICADO (salMoldura).
   Pedido BI (Visão executiva): a tabela “Fluxo de caixa” abre RECOLHIDA — os blocos ENTRADA, SAÍDAS e TRANSFERÊNCIAS ENTRE CONTAS começam fechados (só o total de cada um por mês) e abrem com um clique (EX inicial ent/sai/tr = 0). Depois de aberto, o estado fica até recarregar a página; o Excel/PDF do Dashboard não mudou.
   Pedido AR (Projetado Engenharia): (1) todas as colunas K a AK viram pontos — a data de AK repete a de AJ na planilha (fórmula =AI1+31) e a coluna é mostrada no mês seguinte (set/2028), antes as duas eram fundidas; (2) o realizado entra inteiro no eixo (1º mês da base → último mês da projeção, sem buracos), inclusive antes do início da projeção; (3) a linha das datas é achada pelo rótulo “PERIODOS ==>” ou, sem ele, pela linha de datas mensais crescentes acima do saldo. Sem SQL novo.
   Pedido AS (Projetado Engenharia): a planilha da Engenharia está no sistema de datas de 1904 (wb.Workbook.WBProps.date1904): o número de série vale 1462 dias a menos que no de 1900 e as datas saíam 4 anos antes (jul/2026 → jul/2022), sem cruzar com o realizado. parsePE agora lê a marca e converte; a base publicada passa a ser v2 (ep = 1904/1900) e a publicada antes (v1) não é usada até a planilha ser reenviada (o card avisa). Sem SQL novo. 
   Pedido BM: (1) aba Saldos: “SALDO EM CAIXA” → “SALDO EM C/C” e “DISPONIBILIDADES” → “CAIXA TOTAL” (cabeçalhos, dicas e títulos das janelas de lançamentos); a moldura passou a ser UMA só, em volta de = SALDO EM C/C + APLICADO = CAIXA TOTAL (os títulos DISPONÍVEL e CAIXA + APLICADO
   do cabeçalho saíram, porque a moldura nova cruzaria o DISPONÍVEL). (2) a aba “Saldo Total x Projetado” virou “Caixa Total x Projetado” e os títulos dos dois gráficos viraram “Caixa total × Sem a Distribuição Antecipada” (sem o “· clique num ponto”; o clique no ponto continua) e “Caixa total × Projetado Engenharia”.
   Ficaram como estavam (só se pediu a aba Saldos e os títulos): o cartão DISPONIBILIDADES e a linha SALDO EM CAIXA do Fluxo de caixa da Visão executiva, os nomes das séries dos gráficos (“Saldo total real”…) e o Excel.
   Pedido BN (aba Saída · Fornecedores): o título do gráfico horizontal virou só “FORNECEDORES” (sem “· valor e nº de compras · clique numa barra para filtrar”; o clique na barra continua filtrando) e o número que acompanha cada barra deixou de ser “N compras” — é a QTDE PAG, a quantidade de pagamentos (lançamentos de saída), pois há pagamentos de serviço e de outras categorias:
   “20.000 · QTDE PAG: 3” na ponta da barra, “QTDE PAG: 3” na dica; a mesma etiqueta vale na dica do gráfico SAÍDA POR MÊS. A conta é a mesma de antes (só mudou o nome).
   Pedido BO (aba Saída · Fornecedores): novo cartão “CURVA ABC · FORNECEDORES” para a análise da diretoria, depois de SAÍDA POR MÊS e antes de LANÇAMENTOS. Critério Pareto 80/15/5 sobre o valor pago por fornecedor (mesma base do gráfico FORNECEDORES: Conta, período, Categoria e Busca):
   A = fornecedores até 80% do valor acumulado, B = até 95%, C = o restante. Três cartões (classe A, B e C: valor, % do valor, nº de fornecedores e % dos fornecedores), o gráfico de Pareto (barra = % do total de cada fornecedor, linha = % acumulado, tracejados em 80% e 95% marcados no eixo; um só eixo, em %) e a tabela de ranking
   (#, fornecedor, classe, valor, % do total, % acumulado, QTDE PAG). Valores clicáveis abrem os lançamentos (cartão = classe; barra/ponto/linha da tabela = fornecedor). Conta em centavos inteiros: veja abcCalc.
   Pedido BP (CURVA ABC): cada cartão de classe ganha um comentário curto do que a classe representa (para quem não conhece a curva ABC) e os dois percentuais ficam explícitos: “do valor pago” (parte do valor) e “do total” (parte dos fornecedores). Só texto; a conta não mudou.
   Pedido BQ (aba Saída · Fornecedores): o gráfico de barras horizontal FORNECEDORES virou uma LISTA com barra: #, FORNECEDOR, barra proporcional ao valor, VALOR (R$ exato), % DO TOTAL, CURVA ABC (selo A/B/C) e QTDE PAG (pílula quando há mais de 1 pagamento).
   Mostra os 10 maiores e o botão “Ver os outros N fornecedores”; clicar na linha filtra pelo fornecedor (de novo, tira), como a barra fazia. Mesma ordem, mesma base e mesmos números da CURVA ABC (abcCalc); quem ficou fora da curva (saldo zero/negativo) vem no fim, sem classe.
   Pedido BR (aba Saída · Fornecedores): o cartão grande “CURVA ABC · FORNECEDORES” (3 cartões, curva de Pareto e tabela de ranking) saiu — era redundante com a lista FORNECEDORES — e entrou o cartão compacto “CURVA ABC DE FORNECEDORES” acima dela: uma barra horizontal A/B/C (largura = valor da classe)
   e uma tabela de 3 linhas (classe, nº de fornecedores e % deles, valor, % do valor). Barra e lista FORNECEDORES em vermelho, como SAÍDA POR MÊS (V; a classe é o mesmo vermelho em dois tons mais claros). Clicar numa classe (barra ou linha) filtra a aba (FK): KPIs, CATEGORIA TIPO, lista FORNECEDORES, SAÍDA POR MÊS, LANÇAMENTOS
   e a exportação mostram só os fornecedores da classe; clicar de novo, no “✕” da etiqueta, em área vazia ou Esc desfaz. A curva em si não muda com a escolha (nem com o fornecedor escolhido): veja abcKs.
   Pedido BY (aba Saída · Fornecedores): (1) os três nomes da CURVA ABC passam a “Até 80%”, “Até 15%” e “Até 5%” (o peso de cada classe no valor: A = 80, B = 95 − 80, C = 100 − 95; os cortes e o cálculo não mudaram);
   (2) a tabela CATEGORIA TIPO abre ordenada pela coluna TOTAL, do MAIOR para o MENOR (empate: nome), também nos fornecedores de uma categoria aberta; o ⇅ de qualquer coluna escolhe outra ordem e, depois de maior→menor e menor→maior,
   volta a esta; (3) cada mês e o TOTAL ganham, ao lado, uma coluna “% MÊS” / “% TOTAL” com o PESO da linha: valor ÷ total da coluna (a linha Total soma 100,0%), calculado em CENTAVOS inteiros sobre os mesmos valores mostrados, com 1 casa.
   Pedido CY (V84): window.dash.rxp() passa a devolver também `saldos` = o “= CAIXA TOTAL” (conta corrente + Contamax + Aplicado em CDB e Compromissada, a mesma conta da aba Saldos; pedido CZ · V85: era o “= SALDO EM C/C” na V84, sem o que está aplicado) de cada conta ao fim de cada mês da base; o relatório Realizado x Projetado usa esse saldo quando o administrador escolhe “Saldo do Dashboard”. Nada muda nas telas do Dashboard. */
(() => {
 'use strict';
 const VIEW=document.querySelector('[data-view="dash"]'),KEY='csd_dash_v4',INV=['CDB','COMPROMISSADA','CONTAMAX'],
  MN=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
 let PL={},PX={},RA=[],IV0=[],CTA=[],R=[],IV=[],CT='',CTP='',CTS=[],CTO=false,CTR=false,SKS=[],MT={},CH={},NOA=false,tab='exe',Y='',M='',FQ='',FC='',FS='',FK='',MSG='',OPEN={},EX={ent:0,sai:0,tr:0,p_TOTAL:1},SK='v',SD=1,DRL=[],KEYS=[],SUPALL=false,DCUR=null,TBL=[],PD=null,SO=null,FO=null,FMT=0,HCV=false,HC=false,MODO='full',SYNC='',PUB='';
 /* linha: [origem R/P, data, nome, histórico, natureza, valor, tipo(TP), título, parcela, conta]
    linha de INVESTIMENTO (IV): R=entra no produto (aplicação/rendimento), P=sai (resgate/IR); [..., conta, rótulo, tipo(ap|rs|rd|ir), produto pela conta] */
 /* A base publicada guarda a classe de cada linha da aba INVESTIMENTO já pronta. Bases gravadas antes do pedido Y trazem o IOF (nat. 2.1006) como resgate, aplicação (TIPO ENTRADA) ou rendimento (TIPO vazio):
    ao carregar, ele é reclassificado como imposto retido, sem precisar reenviar a planilha. Linhas já corretas (e as demais naturezas) passam intactas. n[14] = aviso de TIPO contraditório (o código antigo o leu como aplicação). */
 function ivFix(a){return(a||[]).map(r=>{if(!r||r[4]!='2.1006'||r[11]=='ir')return r;const n=r.slice();n[0]='P';n[10]='IOF sobre rendimentos';n[11]='ir';n[14]=r[11]=='ap'?1:0;return n})}
 /* PRODUTO de cada linha da aba INVESTIMENTO (pedido Z): 1) o nome no histórico (compr / cdb / contamax|automático); 2) senão, o produto DA CONTA, aprendido na própria planilha: o produto que mais aparece nos
    históricos das APLICAÇÕES dessa conta (é a aplicação que cria o produto na conta; um resgate com o nome de outro produto lançado nela não decide) e, se a conta não tiver aplicação com produto no histórico,
    o que mais aparece em todas as linhas dela; empate = não aprende; 3) senão, o mapa fixo de contas guardado na linha (r[12]); 4) senão CONTAMAX. Antes valia só o mapa fixo: quando o nº da conta de um produto
    mudou na planilha (CDB e Compromissada trocaram de conta), o rendimento e o IR dessas contas, que não citam o produto, iam para o produto errado. Roda na leitura da planilha e ao carregar uma base já
    publicada (não muda o que já está certo). */
 function ivProd(a){a=a||[];const cn=r=>String(r[9]==null?'':r[9]).trim(),tx=r=>{const H=String(r[3]==null?'':r[3]).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return /compr/.test(H)?'COMPROMISSADA':/cdb/.test(H)?'CDB':/contamax|automatico/.test(H)?'CONTAMAX':''},ca={},ct={},ap={},
   dec=o=>{const e=Object.entries(o||{}).sort((x,y)=>y[1]-x[1]);return e.length&&(e.length==1||e[0][1]>e[1][1])?e[0][0]:''};
  a.forEach(r=>{const t=tx(r),k=cn(r);if(t&&k){if(r[11]=='ap'){const o=ca[k]??={};o[t]=(o[t]||0)+1}const o=ct[k]??={};o[t]=(o[t]||0)+1}});
  Object.keys(ct).forEach(k=>{ap[k]=dec(ca[k])||dec(ct[k])});
  return a.map(r=>{const p=tx(r)||ap[cn(r)]||r[12]||'CONTAMAX';if(p==r[2])return r;const n=r.slice();n[2]=p;return n})}
 try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.r&&s.r.length){RA=s.r;PL=s.p||PL;PX=s.x||PX;IV0=ivProd(ivFix(s.i));CTA=s.c&&s.c.length?s.c:CTA;FMT=s.v||1}}catch(e){}
 const soFor=()=>!PERM.tem('dash.ver')&&PERM.tem('dash.fornecedores'),CHF='dashboard_fornecedores',KEYF='csd_dash_f1',
  lerCache=k=>{try{const s=JSON.parse(localStorage.getItem(k));return s&&s.r&&s.r.length?s:null}catch(e){return null}};
 const $$=id=>document.getElementById(id),mes=d=>d.slice(0,7),lab=m=>MN[+m.slice(5)-1]+'/'+m.slice(0,4),brd=d=>d.split('-').reverse().join('/'),
  /* r2 = centavos exatos: soma de decimais em ponto flutuante deixa resíduo (ex.: saldo que fecha em 0,00 sai como -0,0000000037); todo total/saldo passa por aqui e o zero sai sem sinal (nunca -0) */
  r2=n=>{const a=Math.abs(+n||0),x=Math.round(+(a*100).toPrecision(15))/100;return x===0?0:n<0?-x:x},
  z=n=>Math.abs(+n||0)<.005?0:+n,fm=n=>z(n).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}),fr=n=>z(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),
  mi=n=>Math.abs(n)>=1e6?(n/1e6).toFixed(2).replace('.',',')+' Mi':(+n||0).toLocaleString('pt-BR',{maximumFractionDigits:0}),sum=(a,k)=>r2(a.reduce((t,x)=>t+x[k],0)),
  esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
  nc=v=>String(v==null?'':v).replace(/\D/g,'').replace(/^0+/,''),ivc=r=>nc(r[9]).startsWith(CT),
  flt=()=>{HCV=HC||RA.some(r=>r[12]);R=CT?RA.filter(r=>r[9]==CT):RA.slice();IV=CT?IV0.filter(ivc):IV0.slice()},
  PR=['CDB','COMPROMISSADA','CONTAMAX'],PC={CDB:'#1565c0',COMPROMISSADA:'#2e7d32',CONTAMAX:'#f9a825'},
  og=r=>r[10]?(r[0]=='R'?'Entrada':'Saída')+' (invest.)':r[0]=='R'?'Receber':'Pagar',
  cat=r=>r[10]||PL[r[4]]||'Sem categoria',nome=r=>r[2]||r[3]||'(sem descrição)',sv=r=>r[0]=='R'?r[5]:-r[5],
  isTr=r=>cat(r).startsWith('Transfer'),
  /* Classe do fluxo: investimentos e (só se o Plano de Naturezas disser 'Transferências') transferências ficam fora; o resto segue a origem Receber=Entrada / Pagar=Saída.
     Com 'CATEGORIA FLUXO DE CAIXA' = Entrada/Saídas para Transferência de Entrada/Saída, elas contam como Entrada e Saída. */
  cls=r=>{const c=cat(r),f=PX[r[4]];return INV.includes(c)||f=='Investimentos'?'inv':(f?f=='Transferências':c.startsWith('Transfer'))?'tr':r[0]=='R'?'ent':'sai'},
  NOFOR=r=>cat(r)=='Distribuição Antecipada'||r[4]=='2.9008'||isTr(r),CL=r=>N(r[12]||''),FOR=r=>cls(r)=='sai'&&(HCV?/^fornecedor/.test(CL(r)):!NOFOR(r)),specF=(t,f,s,st,cb)=>(DRL.push({t,f,s,st,cb}),DRL.length-1),src=s=>s=='I'?IV:s=='J'?IV0:s=='S'?R.concat(IV.filter(r=>r[2]=='CONTAMAX')):s=='D'?R.concat(IV.length?IV:R.filter(r=>cls(r)=='inv').map(r=>{const n=r.slice();n[0]=r[0]=='R'?'P':'R';return n})):R,
  /* JANELA DE LANÇAMENTOS = SÓ O PERÍODO FILTRADO (Ano/Mês ou linha do tempo). Para valores de POSIÇÃO (saldo da conta, Aplicado, Saldo Final) a lista continua sendo a do período,
     mas a janela mostra a ponte "posição antes + movimento do período = posição até" (fecha com o número do cartão) e o botão "Acumulado" para ver tudo que compõe o saldo.
     g = filtro de conta/produto SEM data · s = 'I' (aba INVESTIMENTO) ou vazio (lançamentos bancários) · ms = meses do período · P = rótulo do período · n = nome da posição · sg = -1 só no fallback sem aba INVESTIMENTO */
  specS=(t,g,s,ms,P,n,sg)=>specF(t,r=>g(r)&&inS(r,ms),s,{g,ms,P,n,sg}),
  mkSt=(k,s)=>{const a=src(s),m0=k.ms[0],m1=k.ms[k.ms.length-1],sg=k.sg||1,sm=l=>r2(sg*l.reduce((t,r)=>t+sv(r),0)),
   ant=a.filter(r=>k.g(r)&&mes(r[1])<m0),mov=a.filter(r=>k.g(r)&&inS(r,k.ms)),mid=a.filter(r=>k.g(r)&&mes(r[1])>m0&&mes(r[1])<=m1&&!k.ms.includes(mes(r[1]))),all=a.filter(r=>k.g(r)&&mes(r[1])<=m1);
   return{all,na:ant.length,ant:sm(ant),mov:sm(mov),gap:sm(mid),fim:sm(all),n:k.n,P:k.P,a:lab(m0),z:lab(m1)}},K=s=>(KEYS.push(s),KEYS.length-1),neg=v=>z(v)<0?' text-rose-600':'';
 /* série mensal acumulada (independe dos filtros) */
 function posAt(m){const o={CDB:0,COMPROMISSADA:0,CONTAMAX:0};IV.forEach(r=>{if(mes(r[1])<=m)o[r[2]]=(o[r[2]]||0)+sv(r)});Object.keys(o).forEach(p=>o[p]=r2(o[p]));return o}
 function serie(){const by={};IV.forEach(r=>{by[mes(r[1])]??={ent:0,sai:0,inv:0,tr:0}});R.forEach(r=>{const m=mes(r[1]),k=cls(r),b=by[m]??={ent:0,sai:0,inv:0,tr:0};
   if(k=='ent'||k=='sai')b[k]+=r[5];else if(k=='inv')b.inv+=r[0]=='P'?r[5]:-r[5];else b.tr+=r[0]=='R'?r[5]:-r[5]});
  let si=0,pos=0,sid=0;return Object.keys(by).sort().map(m=>{const b=by[m],ent=r2(b.ent),sai=r2(b.sai),dinv=r2(b.inv),tr=r2(b.tr);pos=r2(pos+dinv);const sf=r2(si+ent-sai-dinv+tr),po=IV.length?posAt(m):null,inv=po?r2(Object.values(po).reduce((t,v)=>t+v,0)):pos,cmx=po?r2(po.CONTAMAX||0):0,
   sfd=r2(sf+cmx),o={m,si,ent,sai,inv,sf,dinv,tr,cmx,sid,sfd,ivn:r2(inv-cmx)};si=sf;sid=sfd;return o})}
 const peOn=()=>tab=='exe'||tab=='pj',scope=()=>{const p=peOn()?pdNow():null;return serie().filter(x=>p?x.m>=p.de&&x.m<=p.ate:(!Y||x.m.startsWith(Y))&&(!M||x.m.slice(5)==M))},inS=(r,ms)=>ms.includes(mes(r[1])),
  maxD=()=>R.concat(IV).reduce((t,r)=>r[1]>t?r[1]:t,'');
 /* Aba “Caixa Total x Projetado” (pedido BL): CTS = contas MARCADAS (vazio = todas as contas). R e IV (filtrados pela Conta única das outras abas) NÃO mudam: os números da aba saem de comSel, que troca R/IV
    pelas linhas das contas marcadas só enquanto calcula e devolve tudo como estava; o clique nos pontos do gráfico usa as mesmas linhas (dash.op). */
 const selR=()=>CTS.length?RA.filter(r=>CTS.some(c=>r[9]==c)):RA.slice(),selI=()=>CTS.length?IV0.filter(r=>CTS.some(c=>nc(r[9]).startsWith(c))):IV0.slice(),
  comSel=f=>{const r0=R,i0=IV;R=selR();IV=selI();try{return f()}finally{R=r0;IV=i0}};
 function kpis(){const s=scope();if(!s.length)return null;const l=s[s.length-1];return{si:s[0].sid,ent:sum(s,'ent'),sai:sum(s,'sai'),inv:l.ivn,sf:l.sfd,cc:l.sf,cmx:l.cmx}}
 const disponivel=x=>r2(x.sfd+x.ivn),tecon=r=>N(nome(r)).replace(/[^a-z0-9]/g,'')=='teconsalvadorsa',
  fsort=(o,ms,ord=FO)=>Object.keys(o).sort((a,b)=>{if(ord&&(ord.c=='TOTAL'||ms.includes(ord.c))){const v=k=>Math.round(Math.abs(ord.c=='TOTAL'?o[k].t:(o[k].m[ord.c]||0))*100);return ord.d*(v(b)-v(a))||a.localeCompare(b,'pt')}return a.localeCompare(b,'pt')}),
  /* pedido BY · ordem em uso na CATEGORIA TIPO: a escolhida pelo ⇅ (se a coluna ainda existe no período) ou, sem escolha, TOTAL do maior para o menor */
  ordEf=ms=>FO&&(FO.c=='TOTAL'||ms.includes(FO.c))?FO:{c:'TOTAL',d:1},
  /* pedido BY · PESO percentual = valor ÷ total, em CENTAVOS inteiros (o que se vê na tela, nunca a sobra de ponto flutuante) e arredondado a 1 casa (meio para cima) com aritmética inteira.
     pesoD devolve DÉCIMOS de ponto percentual com sinal (1000 = 100,0%) ou null se o total é zero; pesoTxt é o texto da célula: “—” (total zero), “0,0%” (valor zero), “<0,1%” / “>-0,1%” (não nulo, mas arredonda a 0,0). */
  cent=v=>Math.round(+((+v||0)*100).toPrecision(15)),
  pesoD=(v,T)=>{const a=cent(v),b=cent(T);if(!b)return null;if(!a)return 0;const n=Math.abs(a)*1000,d=Math.abs(b);let q=Math.floor(n/d);while(n-q*d<0)q--;while(n-q*d>=d)q++;if(2*(n-q*d)>=d)q++;return((a<0)==(b<0)?1:-1)*q},
  pesoTxt=(v,T)=>{const t=pesoD(v,T);if(t===null)return'—';if(t===0)return cent(v)?((cent(v)<0)==(cent(T)<0)?'<0,1%':'>-0,1%'):'0,0%';return(t/10).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%'};
 const grp=(a,f,v)=>{const o={};a.forEach(r=>{const k=f(r);o[k]=(o[k]||0)+v(r)});return Object.entries(o).sort((x,y)=>Math.abs(y[1])-Math.abs(x[1]))};
 /* Distribuição Antecipada (natureza 2.9008): saída que reduz o saldo. distMes = total de cada mês, em centavos (a conta escolhida já está em R) */
 const isDist=r=>cls(r)=='sai'&&(r[4]=='2.9008'||cat(r)=='Distribuição Antecipada'),
  distMes=()=>{const o={};R.filter(isDist).forEach(r=>{const m=mes(r[1]);o[m]=(o[m]||0)+Math.round(r[5]*100)});return o};
 const cor=()=>document.documentElement.classList.contains('dark')?'#cbd5e1':'#334155',G='#2e7d32',V='#c62828',
  /* tema claro: uma barra de valor minúsculo (ex.: 324 mil ao lado de 135 mi, menos de 1,2% do maior valor) virava um fio quase invisível; ela é engrossada para ~3 px (clip:2 deixa a parte abaixo da linha de base aparecer). Valor zero continua sem barra e o dado/tooltip não mudam. */
  fino=mx=>document.documentElement.classList.contains('dark')?{}:{clip:2,inflateAmount:x=>{const v=Math.abs(+x.raw||0);return v&&v<mx*.012?1.5:0}};
 function mk(id,cfg){const c=$$(id);if(!c)return;if(CH[id])CH[id].destroy();if(NOA)cfg.options={...cfg.options,animation:false};CH[id]=new Chart(c,cfg)}
 const dl=(f,sz)=>({display:true,color:cor(),font:{size:sz||10,weight:'bold'},formatter:f||(v=>mi(v)),anchor:'end',align:'end',clip:false}),
  hov=(e,els)=>{if(e&&e.native&&e.native.target)e.native.target.style.cursor=els.length?'pointer':'default'},
  baseO=(o={})=>({responsive:true,maintainAspectRatio:false,onHover:hov,...o,plugins:{legend:{display:false},datalabels:{display:false},tooltip:{callbacks:{label:c=>' '+fr(c.raw)}},...(o.plugins||{})}});
 /* cartões de valor: selo com ícone (SVG de traço, herda a cor do selo) + NOME em destaque (negrito, maiúsculas, cresce com a largura do cartão) + valor numa linha só que se ajusta à largura.
    i = índice de lançamentos (abre a janela de detalhe) ou texto com o comando do clique; sem i o cartão não é clicável. */
 const SV_=d=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`,
  IP={cofre:'<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
   sobe:'<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
   desce:'<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>',
   cofrinho:'<path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z"/><path d="M2 9v1c0 1.1.9 2 2 2h1"/><path d="M16 11h.01"/>',
   bandeira:'<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.3 2q2 0 3.1-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.5"/>',
   recibo:'<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>'},
  IC=Object.fromEntries(Object.entries(IP).map(([k,v])=>[k,SV_(v)])),
  TOM={azul:'bg-sky-500/15 text-sky-600 dark:text-sky-300',ver:'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',verm:'bg-rose-500/15 text-rose-600 dark:text-rose-400',amb:'bg-amber-500/15 text-amber-600 dark:text-amber-400',ind:'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'};
 const kp=(t,v,c,i,ic,tom,s,mx,ix,cx)=>{
  const body=`<div class="w-full" style="container-type:inline-size"><div class="flex items-center gap-2.5"><span class="shrink-0 w-10 h-10 rounded-xl grid place-items-center ${TOM[tom]||TOM.ind}">${IC[ic]||''}</span><div class="min-w-0 break-words font-extrabold uppercase tracking-wide leading-tight text-[13px] text-slate-700 dark:text-slate-200" style="font-size:clamp(.78rem,7.4cqw,1.04rem)">${t}${i==null?'':'&nbsp;<span class="font-normal text-slate-400">↗︎</span>'}</div></div>
   <div class="font-bold mt-3 whitespace-nowrap tabular-nums leading-tight text-xl ${c||''}" style="font-size:clamp(.8rem,10.2cqw,${mx||1.6}rem)">${v}</div>${s?`<div class="text-xs text-slate-500 mt-1">${s}</div>`:''}</div>`;
  const bx=ix?'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-black px-4 py-4':'card py-4'; /* ix = cartão dentro de outro cartão (DISPONIBILIDADES): só o contorno, mesmo fundo do cartão de fora */
  return i==null?`<div data-kp="${t}" class="${bx} min-w-0 flex flex-col justify-center${cx?' '+cx:''}">${body}</div>`:`<button type="button" data-kp="${t}" class="${bx} min-w-0 w-full text-left flex flex-col justify-center cursor-pointer hover:ring-2 hover:ring-indigo-500 transition${cx?' '+cx:''}" title="Clique para ver os lançamentos" onclick="${typeof i=='number'?'dash.dr('+i+')':i}">${body}</button>`};
 const tbl=(h,b,st,fx,h0)=>`<div ${st?'style="max-height:520px;overflow:auto"':'class="overflow-x-auto"'}><table class="w-full text-sm"${fx?` style="table-layout:fixed;min-width:${fx.min}px"`:''}>${fx?`<colgroup><col style="width:${fx.w}px">${'<col>'.repeat(fx.n)}</colgroup>`:''}<thead class="text-xs uppercase text-slate-500 text-left ${st?'sticky top-0 bg-white dark:bg-black':''}">${h0||''}<tr>${h}</tr></thead><tbody>${b}</tbody></table></div>`;
 /* O clique numa barra redesenha a tela (oc → filtro → render, que destrói e recria os gráficos). Isso NÃO pode acontecer dentro do próprio evento do gráfico: o Chart.js 4.4.1 continuaria tratando o clique
    num gráfico já destruído (TypeError "handleEvent" no console). Por isso o oc roda logo DEPOIS do evento (setTimeout 0). */
 const fi=v=>Math.round(+v||0).toLocaleString('pt-BR'),NG={grid:{display:false},border:{display:false}},
  bar=(a,col,n,oc,sel,full,sz)=>{const cn=a.length&&a[0][2]!=null,ct=x=>'QTDE PAG: '+x[2]; /* cn = os itens trazem a quantidade de pagamentos (x[2], pedido BN: antes “N compras”): vai junto do valor na ponta da barra e na dica */
   return{type:'bar',data:{labels:a.slice(0,n).map(x=>x[0]),datasets:[{data:a.slice(0,n).map(x=>Math.abs(x[1])),backgroundColor:a.slice(0,n).map(x=>sel&&x[0]!=sel?col+'55':col),...fino(Math.max(0,...a.slice(0,n).map(x=>Math.abs(x[1]))))}]},
  options:baseO({indexAxis:'y',layout:{padding:{right:cn?190:full?(sz&&sz<12?85:125):70}},onClick:(e,els)=>{if(els.length&&oc){const nm=a[els[0].index][0];setTimeout(()=>oc(nm),0)}},plugins:{datalabels:dl(cn?(v,c)=>fi(v)+' · '+ct(a[c.dataIndex]):full?fi:undefined,sz||(full?13:10)),...(cn?{tooltip:{callbacks:{label:c=>' '+fr(c.raw),afterLabel:c=>ct(a[c.dataIndex])}}}:{})},scales:{x:{display:false,...NG},y:{...NG,ticks:{font:{size:10},callback(v){const l=String(this.getLabelForValue(v));return l.length>30?l.slice(0,29)+'…':l}}}}})}};
 /* rótulo do período: 1 mês = “jul/2026”; vários = “jan/2026 a out/2026” (Visão executiva, De/Até) ou “ano 2026” (demais abas, filtro Ano) */
 const per=s=>s.length==1?lab(s[0].m):peOn()?lab(s[0].m)+' a '+lab(s[s.length-1].m):'ano '+Y;
 /* ---------- cabeçalho ---------- */
 const allM=()=>[...new Set(RA.concat(IV0).map(r=>mes(r[1])))].sort(),
  CY=String(new Date().getFullYear()),
  dM=()=>{const m=allM().filter(x=>x.startsWith(Y));return tab=='exe'||tab=='pj'||tab=='for'||tab=='ren'?'':(m[m.length-1]||'').slice(5)},
  lastPer=()=>{const m=allM(),ys=[...new Set(m.map(x=>x.slice(0,4)))];Y=ys.includes(CY)?CY:(ys[ys.length-1]||'');MT={};M=dM()},
  DK=['Principal','Fundo Reserva','Beop'],
  ctl=c=>{const a=CTA.find(x=>x.c==c);return c+(a&&a.k?' - '+a.k:'')},
  cn=c=>{const a=CTA.find(x=>x.c==c);return a&&a.n?a.n:(c||'conta não identificada')},
  bnk=r=>{const c=nc(r[9]),a=c?CTA.filter(x=>c.startsWith(x.c)).sort((x,y)=>y.c.length-x.c.length)[0]:null;if(!a)return '';const k=N(a.k||a.n||'');return /beop/.test(k)?'BEOP':/fundo|reserva/.test(k)?'F.R. 1%':/principal/.test(k)?'CSD':String(a.k||a.n||'').toUpperCase()},
  trLab=r=>{const o=RA.find(x=>isTr(x)&&x[0]!=r[0]&&x[1]==r[1]&&x[5]==r[5]&&x[9]!=r[9]);return (r[0]=='P'?'Para: ':'De: ')+(o?ctl(o[9]):'conta não identificada')},
  BK={'033':'Santander','001':'Banco do Brasil','237':'Bradesco','341':'Itaú','104':'Caixa','260':'Nubank','077':'Inter'},
  ctaTxt=c=>{const a=CTA.find(x=>x.c==c);return a?'<b>Conta '+a.c+(a.n?' · '+esc(a.n):'')+'</b> · '+(BK[a.b]||'Banco '+a.b)+' ag. '+a.a+(a==CTA[0]?' (principal)':''):'<b>Todas as contas</b>'};
 /* PERÍODO da Visão executiva (De/Até): padrão = os meses do ano mais recente da base (o ano atual, se houver dados nele); PD = escolha da pessoa (null = padrão) */
 const pdPad=()=>{const ms=allM(),ys=[...new Set(ms.map(m=>m.slice(0,4)))],y=ys.includes(CY)?CY:(ys[ys.length-1]||''),a=ms.filter(m=>m.startsWith(y));return a.length?{de:a[0],ate:a[a.length-1]}:null},
  pdNow=()=>PER.fix(PD,allM(),pdPad()),dk=()=>document.documentElement.classList.contains('dark');
  /* texto da(s) conta(s) marcada(s) na aba “Caixa Total x Projetado” e o seletor com caixas de marcar (Todas as contas + uma por conta; nunca fica sem nenhuma) */
 /* o menu abre para a direita do botão “Conta”; se não cabe na tela (celular: o botão fica à esquerda, em 1500 px fica à direita) alinha pela borda direita */
 const ctsPos=()=>{const d=$$('dash-cts'),m=d&&d.querySelector('[role=group]');if(!m)return;const s=d.querySelector('summary').getBoundingClientRect(),w=m.offsetWidth,W=document.documentElement.clientWidth;CTR=s.left+w>W-8&&s.right-w>=8;m.style.left=CTR?'auto':'0';m.style.right=CTR?'0':'auto'};
 const ctsTxt=(l=CTS)=>l.length==0?ctaTxt(''):l.length==1?ctaTxt(l[0]):'<b>'+l.length+' contas selecionadas</b> · '+l.join(', '),
  ctsRot=a=>a.c+(a.n?' · '+esc(a.n):'')+(a.k?' · '+esc(a.k):a===CTA[0]?' · principal':''),
  ctsCtl=()=>{const n=CTS.length,txt=!n?'Todas as contas':n==1?ctsRot(CTA.find(a=>a.c==CTS[0])||{c:CTS[0]}):n+' contas',lb='flex items-center gap-2 rounded-lg px-2 py-1.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800';
   return `<details id="dash-cts" class="relative" data-cts-box${CTO?' open':''} ontoggle="dash.cto(this.open)"><summary class="flt${n?' flt-on':''} cursor-pointer select-none py-1.5 pr-3" title="Marque as contas que entram nos gráficos" aria-label="Conta: ${esc(txt)}">${n?'':'<span aria-hidden="true" style="width:.5rem;height:.5rem;flex-shrink:0"></span>'}Conta <span class="text-sm font-semibold normal-case tracking-normal text-slate-700 dark:text-slate-200${n?' text-indigo-700 dark:text-indigo-200':''}" data-cts-txt>${txt}</span><span aria-hidden="true" class="text-[10px]">▾</span></summary>
    <div class="absolute z-30 mt-1 min-w-[260px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-1.5 text-sm text-slate-700 dark:text-slate-200" role="group" aria-label="Contas" style="${CTR?'right:0;left:auto':'left:0'}">
     <label class="${lb} font-semibold"><input type="checkbox" data-cts-todas ${n?'':'checked'} onchange="dash.cts('')">Todas as contas</label>
     ${CTA.map(a=>`<label class="${lb}"><input type="checkbox" data-cts="${esc(a.c)}" ${!n||CTS.includes(a.c)?'checked':''} onchange="dash.cts('${esc(a.c)}')">${ctsRot(a)}</label>`).join('')}</div></details>`};
 function head(){const ms=allM(),ys=[...new Set(ms.map(m=>m.slice(0,4)))];if(!Y||!ys.includes(Y))Y=ys[ys.length-1]||'';
  const mo=ms.filter(m=>m.startsWith(Y)),
   /* o texto da conta no subtítulo muda de tamanho de uma conta para outra; com ele sozinho, Conta/Ano/Mês pulavam da linha de baixo para a do título (e o resto da página subia ou descia).
      Todas as versões do texto (uma por conta, com a data no tamanho máximo) ficam empilhadas, invisíveis, na MESMA célula do texto visível: o bloco tem sempre o tamanho da maior e a tela não se mexe ao trocar a conta (pedido AA) */
   sb=(c,d,t)=>`${soFor()?'Saída · Fornecedores':'Fluxo de Caixa Realizado'} · atualizado até a data-base: <b>${d}</b> · ${t||ctaTxt(c)}`,cs=[...CTA.map(a=>a.c),''],
   dmx=()=>{const f=()=>R.length||IV.length?brd(maxD()):'—';return tab=='pj'?comSel(f):f()};
  return `<div class="flex flex-wrap items-center gap-2"><div class="mr-auto"><h1 class="text-2xl font-bold leading-tight">Dashboard Financeiro</h1><p class="text-sm text-slate-500" style="display:grid"><span style="grid-area:1/1">${sb(CT,dmx(),tab=='pj'?ctsTxt():'')}</span>${CTA.length>1?`<span aria-hidden="true" style="grid-area:1/1;visibility:hidden">${sb('','00/00/0000',ctsTxt(CTA.map(a=>a.c)))}</span>`:''}${cs.map(c=>`<span aria-hidden="true" style="grid-area:1/1;visibility:hidden">${sb(c,'00/00/0000')}</span>`).join('')}</p></div>
  <div class="flex flex-wrap items-center gap-2">${tab=='sal'?'':tab=='pj'?ctsCtl():`<label class="flt${CT?' flt-on':''}">${CT?'':'<span aria-hidden="true" style="width:.5rem;height:.5rem;flex-shrink:0"></span>'}Conta <select class="inp" title="Conta bancária usada como parâmetro" onchange="dash.f('CT',this.value)">${CTA.map((a,i)=>`<option value="${a.c}" ${a.c==CT?'selected':''}>${a.c}${a.n?' · '+esc(a.n):''}${a.k?' · '+esc(a.k):i==0?' · principal':''}</option>`).join('')}<option value="" ${CT?'':'selected'}>Todas as contas</option></select></label>`}
  ${tab=='exe'||tab=='pj'?'':`<div class="flex items-center gap-2 flex-nowrap"><label class="flt${Y?' flt-on':''}">Ano <select class="inp" onchange="dash.f('Y',this.value)">${ys.map(y=>`<option ${y==Y?'selected':''}>${y}</option>`).join('')}</select></label>
  <label class="flt${M?' flt-on':''}">Mês <select class="inp" ${tab=='ren'?'disabled title="Esta aba mostra todos os meses do ano"':''} onchange="dash.f('M',this.value)"><option value="">Todos</option>${mo.map(m=>`<option value="${m.slice(5)}" ${m.slice(5)==M?'selected':''}>${lab(m)}</option>`).join('')}</select></label></div>`}</div>
  <button class="btn2" data-perm="dash.publicar" title="Lê a planilha e publica a base para todos os usuários" onclick="document.getElementById('dash-fi').click()">⬆ Atualizar base</button><input id="dash-fi" type="file" accept=".xlsx,.xls" class="hidden" onchange="dash.up(this)">${tab=='pj'?`<button class="btn2" data-perm="dash.publicar" title="Lê a planilha da Engenharia (FLUXO_CAIXA_TECON) e publica o saldo projetado até o fim do contrato para todos os usuários" onclick="document.getElementById('dash-fpe').click()">⬆ Projetado Engenharia</button><input id="dash-fpe" type="file" accept=".xlsx,.xlsm,.xls" class="hidden" onchange="dash.upPE(this)">`:''}<button class="btn2" onclick="dash.xl()">Excel</button></div>
  ${!RA.length&&!IV0.length?`<div class="text-sm rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 px-3 py-2">Nenhuma base carregada ainda. ${PERM.tem('dash.publicar')?'Clique em “Atualizar base” e escolha a planilha BASE_FLUXO_DE_CAIXA_REALIZADO.xlsx.':soFor()?'A visão de Saída · Fornecedores ainda não foi publicada: peça ao administrador para abrir o Dashboard Financeiro (ou clicar em “Atualizar base”).':'Peça ao administrador para publicar a planilha.'}</div>`:''}
  ${MSG?`<div class="text-sm rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-3 py-2">${esc(MSG)}</div>`:''}
  ${IV0.length&&FMT<2?`<div class="text-sm rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 px-3 py-2">⚠ Esta base foi publicada por uma versão anterior do cálculo de investimentos e o <b>Aplicado</b> pode estar errado. ${PERM.tem('dash.publicar')?'Clique em “⬆ Atualizar base” e envie a planilha de novo.':'Peça ao administrador para enviar a planilha de novo.'}</div>`:''}
  <div class="flex flex-wrap gap-2">${[['exe','📊','Visão executiva'],['pj','🎯','Caixa Total x Projetado'],['sal','🏦','Saldos'],['for','🧾','Saída · Fornecedores'],['ren','📈','Rendimento Financeiro']].filter(t=>!soFor()||t[0]=='for').map(t=>`<button class="${tab==t[0]?'btn':'btn2'}" onclick="dash.t('${t[0]}')"><span class="mr-1">${t[1]}</span>${t[2]}</button>`).join('')}</div>
  ${tab=='exe'||tab=='pj'?PER.bar({id:'dash-per',ms:allM(),s:pdNow(),pad:pdPad(),fn:'dash.pd',pre:'dash.pdp'}):''}`}
 /* ---------- Visão executiva ---------- */
 function exe(){const k=kpis(),s=scope();if(!k)return '<div class="card">Sem dados no período.</div>';DRL=[];KEYS=[];
  const ms=s.map(x=>x.m),last=ms[ms.length-1],P=per(s),so1=SO&&(SO.c=='TOTAL'||ms.includes(SO.c))?SO:null; /* so1 = ordenação por valor em vigor (coluna e sentido), só se a coluna ainda está no período */
  /* Aplicado: a janela lista os lançamentos de investimento do PERÍODO filtrado (e mostra a ponte posição anterior + movimento = posição); o botão "Acumulado" mostra tudo que compõe a posição */
  const apl=(m_,P_)=>IV.length?['Aplicado · movimentação · '+P_,r=>r[2]!='CONTAMAX','I',m_,P_,'Aplicado',1]:['Investimentos · movimentação · '+P_,r=>cls(r)=='inv','',m_,P_,'Aplicado',-1],
   dI=specS(...apl(ms,P)),cf=PERM.admin?confBanco(last,CT):null,
   aviso=cf&&(cf.solo.length||Math.abs(cf.dif)>=.005)?`<span class="text-amber-600 dark:text-amber-400" title="A aba INVESTIMENTO e o banco (Contas a Pagar/Receber) não fecham. Veja a Conferência na aba Saldos.">⚠ ${dv(cf.dif)} · ver Conferência (aba Saldos)</span>`:'';
  const cell=(i,v,b)=>z(v)==0?`<td class="px-2 py-1.5 text-right ${b?'font-bold':''}">0,00</td>`:`<td class="px-2 py-1.5 text-right cursor-pointer hover:bg-indigo-500/10 ${b?'font-bold':''}${neg(v)}" onclick="event.stopPropagation();dash.dr(${i})">${fm(v)}</td>`;
  const tl=r=>isTr(r)?cat(r)+' · '+trLab(r):cat(r),
  blk=(t,cl,sg,key,lf)=>{const gc=r=>lf?lf(r):cat(r),o={};R.filter(r=>cls(r)==cl&&inS(r,ms)).forEach(r=>{const c=gc(r),b=o[c]??={},m=mes(r[1]);b[m]=(b[m]||0)+sg(r)});
   const cs=Object.keys(o).sort((a,b)=>a.localeCompare(b,'pt')),tot=ms.map(m=>cs.reduce((a,c)=>a+(o[c][m]||0),0));
   if(so1){const vv=c=>Math.round(Math.abs(so1.c=='TOTAL'?ms.reduce((a,m)=>a+(o[c][m]||0),0):(o[c][so1.c]||0))*100);cs.sort((a,b)=>so1.d*(vv(b)-vv(a))||a.localeCompare(b,'pt'))}
   let h=`<tr class="bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer" onclick="dash.x('${key}')"><td class="px-2 py-1.5 whitespace-nowrap">${EX[key]?'▾':'▸'} ${t}</td>${tot.map((v,j)=>cell(specF(t+' · '+lab(ms[j]),r=>cls(r)==cl&&mes(r[1])==ms[j]),v,1)).join('')}${cell(specF(t+' · '+P,r=>cls(r)==cl&&inS(r,ms)),tot.reduce((a,v)=>a+v,0),1)}</tr>`;
   if(EX[key])h+=cs.map(c=>`<tr class="border-t border-slate-200 dark:border-slate-800"><td class="px-2 py-1.5 pl-7 cursor-pointer hover:underline" onclick="dash.dr(${specF(c+' · '+P,r=>cls(r)==cl&&gc(r)==c&&inS(r,ms))})">${esc(c)}</td>${ms.map(m=>cell(specF(c+' · '+lab(m),r=>cls(r)==cl&&gc(r)==c&&mes(r[1])==m),o[c][m]||0)).join('')}${cell(specF(c+' · '+P,r=>cls(r)==cl&&gc(r)==c&&inS(r,ms)),ms.reduce((a,m)=>a+(o[c][m]||0),0))}</tr>`).join('');return h};
  const sb=c=>{const on=so1&&so1.c==c,label=c=='TOTAL'?'TOTAL':lab(c).toUpperCase();return `<button type="button" class="btn2 report-sort" data-ord="${c}" aria-label="Ordenar ${label} por valor ou nome" title="${on?(so1.d>0?'Maior → menor. Clique para inverter.':'Menor → maior. Clique para restaurar.'):'Ordenar do maior para o menor'}" onclick="event.stopPropagation();dash.ord('${c}')">${on?(so1.d>0?'▼':'▲'):'⇅'}</button>`};
  const sortAria=c=>so1&&so1.c==c?(so1.d>0?'descending':'ascending'):'none';
  const hd='<th class="px-2 py-1.5">TIPO</th>'+ms.map(m=>`<th class="px-2 py-1.5 text-right whitespace-nowrap" aria-sort="${sortAria(m)}"><span data-mes="${m}">${lab(m).toUpperCase()}</span>${sb(m)}</th>`).join('')+`<th class="px-2 py-1.5 text-right whitespace-nowrap" aria-sort="${sortAria('TOTAL')}">TOTAL${sb('TOTAL')}</th>`;
  const sfl=`<tr class="border-t-2 border-slate-400 font-bold"><td class="px-2 py-1.5">SALDO EM CAIXA</td>${s.map(x=>cell(specS('Saldo em Caixa · movimentação · '+lab(x.m)+' (conta corrente + Contamax)',()=>true,'S',[x.m],lab(x.m),'Saldo em Caixa'),x.sfd,1)).join('')}${cell(specS('Saldo em Caixa · movimentação · '+P+' (conta corrente + Contamax)',()=>true,'S',ms,P,'Saldo em Caixa'),k.sf,1)}</tr>`;
  setTimeout(()=>{
   const trOn=s.some(x=>x.tr),DSK=['ent','sai',...(trOn?['tr']:[])],cL=dk()?'#3987e5':'#1f65c0',
    tip={callbacks:{label:c=>' '+c.dataset.label+': '+fr(c.raw)}},lgd={display:true,position:'top',align:'start',labels:{color:cor(),font:{size:10},boxWidth:10,boxHeight:10,padding:8,usePointStyle:true,sort:(a,b)=>a.datasetIndex-b.datasetIndex}};
   /* Saldo Disponível (pedido BG): gráfico próprio de COLUNAS, acima de Entradas e Saídas = Saldo em Caixa + Aplicado ao fim de cada mês (a mesma conta do total de Disponibilidades). Clique na coluna abre a movimentação do mês */
   const nL=s.length,stL=Math.max(1,Math.ceil(nL/12));
   mk('dc0',{type:'bar',data:{labels:s.map(x=>lab(x.m)),datasets:[{label:'Saldo Disponível',data:s.map(disponivel),backgroundColor:cL,borderRadius:{topLeft:4,topRight:4},maxBarThickness:72,
     datalabels:{...dl(),display:c=>stL==1||c.dataIndex%stL==0||(c.dataIndex==nL-1&&(nL-1)%stL>=stL/2)}}]},
    options:baseO({layout:{padding:{top:20,right:10}},onClick:(e,els)=>{if(!els.length)return;const m=ms[els[0].index];dash.os('Saldo Disponível · '+lab(m),()=>true,'D',[m],lab(m),'Saldo Disponível')},plugins:{legend:{display:false},datalabels:dl(),tooltip:tip},scales:{x:{...NG},y:{display:false,grace:'20%',...NG}}})});
   /* Entradas e Saídas (barras). Cada conjunto leva sua chave em DSK para o clique */
   const fm1=fino(Math.max(0,...s.flatMap(x=>[x.ent,x.sai,x.tr].map(v=>Math.abs(+v||0)))));
   mk('dc1',{type:'bar',data:{labels:s.map(x=>lab(x.m)),datasets:[{label:'Entradas',data:s.map(x=>x.ent),backgroundColor:G,...fm1,order:2},{label:'Saídas',data:s.map(x=>x.sai),backgroundColor:V,...fm1,order:2},...(trOn?[{label:'Transferências',data:s.map(x=>x.tr),backgroundColor:dk()?'#f9a825':'#b45309',...fm1,order:2,datalabels:{display:c=>c.dataset.data[c.dataIndex]!=0}}]:[])]},
    options:baseO({layout:{padding:{top:20,right:10}},onClick:(e,els)=>{if(!els.length)return;const m=ms[els[0].index],kd=DSK[els[0].datasetIndex];dash.o2({ent:'Entradas · ',sai:'Saídas · ',tr:'Transferências entre contas · '}[kd]+lab(m),r=>cls(r)==kd&&mes(r[1])==m)},plugins:{legend:lgd,datalabels:dl(),tooltip:tip},scales:{x:{...NG},y:{display:false,grace:'20%',...NG}}})});
   },0);
  return `<section class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">${kp('Saldo Inicial',fr(k.si),'',null,'cofre','azul')}${kp('Entradas',fr(k.ent),'',specF('Entradas · '+P,r=>cls(r)=='ent'&&inS(r,ms)),'sobe','ver')}${kp('Saídas',fr(-k.sai),'',specF('Saídas · '+P,r=>cls(r)=='sai'&&inS(r,ms)),'desce','verm',null,null,0,'col-span-2 md:col-span-1')}
   <div class="card min-w-0 col-span-2 md:col-span-3 xl:col-span-2" data-disp><h2 class="mb-3 font-extrabold uppercase tracking-wide text-sm text-slate-700 dark:text-slate-200" data-disp-tit>DISPONIBILIDADES - <span class="normal-case" data-disp-mes>${lab(last)}</span>: <span class="tabular-nums" data-disp-tot>${fr(r2(k.sf+k.inv))}</span></h2><div class="grid grid-cols-2 gap-3">${kp('Aplicado',fr(k.inv),'',dI,'cofrinho','amb',aviso,null,1)}${kp('Saldo em Caixa',fr(k.sf),'',specS('Saldo em Caixa · movimentação · '+P+' (conta corrente + Contamax)',()=>true,'S',ms,P,'Saldo em Caixa'),'bandeira','ind',null,null,1)}</div></div></section>
  <section class="card" data-sd><h2 class="font-semibold mb-2">Saldo Disponível <span class="text-xs font-normal text-slate-500">· clique numa coluna</span></h2><div class="relative h-64"><canvas id="dc0"></canvas></div></section>
  <section class="card"><h2 class="font-semibold mb-2">Entradas e Saídas <span class="text-xs font-normal text-slate-500">· clique numa barra</span></h2><div class="relative h-80"><canvas id="dc1"></canvas></div></section>
  <section class="card"><h2 class="font-semibold mb-2">Fluxo de caixa <span class="text-xs font-normal text-slate-500">· clique em uma categoria ou valor para ver os lançamentos</span></h2>${tbl(hd,blk('ENTRADA','ent',r=>r[5],'ent',tl)+blk('SAÍDAS','sai',r=>-r[5],'sai',tl)+(R.some(r=>cls(r)=='tr')?blk('TRANSFERÊNCIAS ENTRE CONTAS','tr',sv,'tr',trLab):'')+sfl)}</section>
  `}
 /* ---------- Caixa Total x Projetado (pedido BL) ---------- */
 /* Os dois gráficos “Caixa total × Sem a Distribuição Antecipada” (dc5) e “Caixa total × Projetado Engenharia” (dc8) (antes “Saldo total · real × …”, pedido BM) saíram da Visão executiva e vieram para esta aba, sem mudar de conta nem de padrão.
    Filtro de Conta = caixas de marcar (CTS; ver comSel): uma, várias ou todas as contas; o saldo real é a soma das marcadas e a projeção da Engenharia continua sendo a do contrato inteiro.
    O período De/Até é o mesmo da Visão executiva (PD) e vale para o primeiro gráfico; o segundo mostra sempre a base e a projeção inteiras. */
 function pj(){return comSel(()=>{const s=scope(),ms=s.map(x=>x.m),last=ms[ms.length-1];DRL=[];KEYS=[];
  /* simulação “sem a Distribuição Antecipada”: acumulado (em centavos) desde o início da base até cada mês; o Saldo Final da série já carrega tudo desde o início */
  const dm=distMes(),cum={};let dac=0;serie().forEach(x=>{dac+=dm[x.m]||0;cum[x.m]=dac});
  const dtot=cum[last]||0,sim=s.map(x=>{const real=disponivel(x);return{m:x.m,real,conta:x.sfd,apl:x.ivn,dist:r2((cum[x.m]||0)/100),sem:r2(real+(cum[x.m]||0)/100)}}); /* saldo total = Saldo Final (conta corrente + Contamax) + Aplicado (CDB + Compromissada): as disponibilidades somam o que o Consórcio tem em caixa e aplicado */
  setTimeout(()=>{
   const surf=dk()?'#000000':'#ffffff',cL=dk()?'#3987e5':'#1f65c0',cO='#d95926',lgd={display:true,position:'top',align:'start',labels:{color:cor(),font:{size:10},boxWidth:10,boxHeight:10,padding:8,usePointStyle:true,sort:(a,b)=>a.datasetIndex-b.datasetIndex}};
   /* “E se a Distribuição Antecipada não tivesse sido feita?”: cada ponto = Saldo Final do mês + tudo que foi distribuído até ele; as demais movimentações ficam como realizadas */
   if(dtot)mk('dc5',{type:'line',data:{labels:sim.map(x=>lab(x.m)),datasets:[
     {label:'Saldo total real',data:sim.map(x=>x.real),borderColor:cL,backgroundColor:cL,borderWidth:dk()?2:3,tension:.25,pointRadius:4,pointHoverRadius:7,pointBorderColor:surf,pointBorderWidth:2,datalabels:{display:c=>sim.length<=6||c.dataIndex==sim.length-1,anchor:'end',align:'bottom',offset:4,backgroundColor:surf+'e6',borderRadius:3,padding:2}},
     {label:'Saldo total sem a Distribuição Antecipada',data:sim.map(x=>x.sem),borderColor:cO,backgroundColor:cO,borderWidth:dk()?2:3,borderDash:[6,4],tension:.25,pointRadius:4,pointHoverRadius:7,pointBorderColor:surf,pointBorderWidth:2,datalabels:{display:c=>sim.length<=6||c.dataIndex==sim.length-1,anchor:'end',align:'top',offset:4,backgroundColor:surf+'e6',borderRadius:3,padding:2}}]},
    options:baseO({interaction:{mode:'index',intersect:false},layout:{padding:{top:24,right:24,bottom:4}},onClick:(e,els)=>{if(!els.length)return;const m=sim[els[0].index].m;dash.op('Distribuição Antecipada · até '+lab(m),r=>isDist(r)&&mes(r[1])<=m)},
     plugins:{legend:{...lgd,position:'bottom',align:'center',labels:{...lgd.labels,font:{size:11},padding:14}},datalabels:dl(),tooltip:{callbacks:{label:c=>' '+c.dataset.label+': '+fr(c.raw),afterBody:it=>{const x=sim[it[0].dataIndex];return['Real = saldo em caixa '+fr(x.conta)+' + aplicado '+fr(x.apl),'Distribuição Antecipada acumulada: '+fr(x.dist)]}}}},scales:{x:{...NG,offset:true},y:{display:false,grace:'10%',...NG}}})});
   /* Saldo total real × Projetado Engenharia (mesmo padrão do dc5): a projeção cobre o contrato inteiro; o real pára no último mês da base */
   if(pe)mk('dc8',{type:'line',data:{labels:pe.rows.map(x=>lab(x.m)),datasets:[
     {label:'Saldo total real',data:pe.rows.map(x=>x.real),borderColor:cL,backgroundColor:cL,borderWidth:dk()?2:3,tension:.25,pointRadius:pe.rows.length>36?2:pe.rows.length>12?3:4,pointHoverRadius:7,pointBorderColor:surf,pointBorderWidth:2,spanGaps:false,datalabels:{display:c=>c.dataIndex==pe.ir,anchor:'end',align:'bottom',offset:4,backgroundColor:surf+'e6',borderRadius:3,padding:2}},
     {label:'Projetado Engenharia',data:pe.rows.map(x=>x.proj),borderColor:cO,backgroundColor:cO,borderWidth:dk()?2:3,borderDash:[6,4],tension:.25,pointRadius:pe.rows.length>36?2:pe.rows.length>12?3:4,pointHoverRadius:7,pointBorderColor:surf,pointBorderWidth:2,spanGaps:false,datalabels:{display:c=>c.dataIndex==pe.ip,anchor:'end',align:'top',offset:4,backgroundColor:surf+'e6',borderRadius:3,padding:2}}]},
    options:baseO({interaction:{mode:'index',intersect:false},layout:{padding:{top:24,right:24,bottom:4}},
     plugins:{legend:{...lgd,position:'bottom',align:'center',labels:{...lgd.labels,font:{size:11},padding:14}},datalabels:dl(),tooltip:{filter:c=>c.raw!=null,callbacks:{label:c=>' '+c.dataset.label+': '+fr(c.raw)}}},scales:{x:{...NG,offset:true,ticks:{maxRotation:0,minRotation:0,autoSkip:true}},y:{display:false,grace:'10%',...NG}}})});
  },0);
  const fim=sim[sim.length-1],pe=peData(),
   simCard=`<section class="card" data-sim><h2 class="font-semibold">Caixa total × Sem a Distribuição Antecipada</h2>
   ${dtot?`<div class="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm mb-2" data-sim-res><span>Em <b>${lab(fim.m)}</b>:</span><span>saldo real <b class="tabular-nums">${fr(fim.real)}</b></span><span>sem a distribuição <b class="tabular-nums">${fr(fim.sem)}</b></span></div><div class="relative h-72"><canvas id="dc5"></canvas></div>`
   :s.length?'<p class="text-sm text-slate-500 py-6 text-center" data-sim-vazio>Não há lançamentos de Distribuição Antecipada (natureza 2.9008) '+(CTS.length==1||CTA.length==1?'nesta conta':'nas contas marcadas')+' até o fim do período: o saldo sem a distribuição é igual ao real.</p>':'<p class="text-sm text-slate-500 py-6 text-center" data-sim-semdados>Sem dados no período.</p>'}</section>`;
  const peCard=`<section class="card" data-pe><h2 class="font-semibold">Caixa total × Projetado Engenharia</h2>
   ${pe?`<div class="relative h-72"><canvas id="dc8"></canvas></div>`
   :PEOLD?'<p class="text-sm text-slate-500 py-6 text-center" data-pe-velho>A projeção publicada foi lida por uma versão anterior do painel, com as datas 4 anos fora do lugar (a planilha usa o sistema de datas de 1904). O administrador precisa reenviar a planilha.<span data-perm="dash.publicar"> Use o botão “⬆ Projetado Engenharia”, no alto da página, e escolha a planilha da pasta Projetado_Engenharia.</span></p>'
   :'<p class="text-sm text-slate-500 py-6 text-center" data-pe-vazio>A projeção da Engenharia ainda não foi publicada.<span data-perm="dash.publicar"> Use o botão “⬆ Projetado Engenharia”, no alto da página, e escolha a planilha da pasta Projetado_Engenharia.</span></p>'}</section>`;
  return `<div class="space-y-4">${simCard}${peCard}</div>`})}
 /* ---------- Saldos (conta + investimentos) ---------- */
 function ivSerie(){const all=[...new Set(IV.map(r=>mes(r[1])).concat(R.map(r=>mes(r[1]))))].sort(),o={};
  PR.concat(['TOTAL']).forEach(p=>{let si=0;o[p]=all.map(m=>{const b={m,si,ap:0,rs:0,rd:0,ir:0};IV.forEach(r=>{if(mes(r[1])==m&&(p=='TOTAL'||r[2]==p))b[r[11]]+=r[5]});['ap','rs','rd','ir'].forEach(q=>b[q]=r2(b[q]));b.sf=r2(si+b.ap+b.rd-b.rs-b.ir);si=b.sf;return b})});return o}
 const confer=()=>{const g={},dup=[],mm=IV.filter(r=>r[12]&&r[12]!=r[2]);IV.forEach(r=>{const k=[r[2],r[11],r[5],N(r[3])].join('|');(g[k]??=[]).push(r)});Object.values(g).forEach(a=>{if(a.length>1)dup.push(...a)});return{dup,mm}};
/* ---------- Conferência: aba INVESTIMENTO × lado do banco ----------
    O Aplicado vem da aba INVESTIMENTO. Cada aplicação/resgate dela tem um espelho no banco (Contas a Pagar = aplicação · Contas a Receber = resgate/vencimento, categorias CDB / COMPROMISSADA / CONTAMAX).
    Os dois lados são pareados (mesmo sentido, valor e data; 2ª passada: mesmo valor com até 5 dias de diferença). O que sobra de um lado só é duplicidade ou falta na planilha e soma na diferença.
    Aplicação e resgate de mesmo valor no mesmo dia, ambos sem par, são estorno um do outro: anulam-se e não entram na lista. Rendimento (1.0301), IR (2.9905) e IOF (2.1006) não passam pelo banco e ficam fora do pareamento.
    O painel NÃO descarta linha nenhuma: o Aplicado segue a aba INVESTIMENTO; a conferência só aponta o que não fecha para a planilha-base ser corrigida. */
 const dv=d=>'R$\u00a0'+fm(Math.abs(d))+(d<0?' abaixo':' acima')+' do banco';
 function confBanco(last,conta){
  const inC=r=>conta?r[9]==conta:CTA.some(a=>r[9]==a.c),inI=r=>conta?nc(r[9]).startsWith(conta):CTA.some(a=>nc(r[9]).startsWith(a.c)),iv=IV0.filter(r=>inI(r)&&mes(r[1])<=last),bk=RA.filter(r=>INV.includes(cat(r))&&inC(r)&&mes(r[1])<=last),ai=iv.filter(r=>r[11]=='ap'||r[11]=='rs');
  if(!bk.length||!ai.length)return null;
  const ei=r=>r[0]=='R'?r[5]:-r[5],eb=r=>r[0]=='P'?r[5]:-r[5],ct=v=>Math.round(v*100),sg=v=>v<0?-1:1,key=(e,d,v)=>sg(e)+'|'+d+'|'+ct(v),dd=d=>Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))/864e5,mp=new Map();
  bk.forEach(b=>{const k=key(eb(b),b[1],b[5]);if(!mp.has(k))mp.set(k,[]);mp.get(k).push(b)});
  let a=[],tol=0,est=0;
  ai.forEach(x=>{const l=mp.get(key(ei(x),x[1],x[5]));if(l&&l.length)l.shift();else a.push(x)});
  const b=[...mp.values()].flat();
  a=a.filter(x=>{const j=b.findIndex(y=>sg(eb(y))==sg(ei(x))&&ct(y[5])==ct(x[5])&&Math.abs(dd(y[1])-dd(x[1]))<=5);if(j<0)return true;b.splice(j,1);tol++;return false});
  const canc=(l,ef)=>{for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++)if(l[i][1]==l[j][1]&&ct(l[i][5])==ct(l[j][5])&&sg(ef(l[i]))!=sg(ef(l[j]))){l.splice(j,1);l.splice(i,1);est++;i--;break}};
  canc(a,ei);canc(b,eb);
  const rdir=iv.filter(r=>r[11]=='rd'||r[11]=='ir').reduce((t,r)=>t+sv(r),0),aba=r2(iv.reduce((t,r)=>t+sv(r),0)),banco=r2(bk.reduce((t,r)=>t+eb(r),0)+rdir),
   solo=a.map(x=>({o:'aba',id:x[13]||'',d:x[1],p:x[2],h:x[3],e:ei(x)})).concat(b.map(y=>({o:'banco',id:'',d:y[1],p:cat(y),h:y[3],e:eb(y)}))).sort((x,y)=>x.d.localeCompare(y.d)||x.o.localeCompare(y.o));
  return{aba,banco,dif:r2(aba-banco),solo,est,tol,fl:iv.filter(r=>r[14]),n:ai.length}}
 function confHtml(cf,db){if(!cf)return '';
  const bad=cf.solo.length>0||Math.abs(cf.dif)>=.005,
   lin=cf.solo.slice(0,40).map(x=>`<tr class="border-t border-slate-200 dark:border-slate-800"><td class="px-2 py-1 whitespace-nowrap">${x.o=='aba'?'Aba INVESTIMENTO':'Banco (Pagar/Receber)'}</td><td class="px-2 py-1">${esc(x.id||'—')}</td><td class="px-2 py-1 whitespace-nowrap">${brd(x.d)}</td><td class="px-2 py-1">${esc(x.p)}</td><td class="px-2 py-1">${esc(x.h)}</td><td class="px-2 py-1 text-right whitespace-nowrap${neg(x.e)}">${fm(x.e)}</td></tr>`).join('')+(cf.solo.length>40?`<tr><td colspan="6" class="px-2 py-1 text-xs text-slate-500">… e mais ${cf.solo.length-40} linha(s).</td></tr>`:''),
   num_=(t,v,c)=>`<div class="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-2"><div class="text-xs text-slate-500">${t}</div><div class="font-bold tabular-nums ${c||''}">${fr(v)}</div></div>`,
   nt=[cf.est?cf.est+' par(es) de estorno (aplicação e resgate iguais no mesmo dia) sem efeito':'',cf.tol?cf.tol+' lançamento(s) com data diferente em até 5 dias (conferidos)':''].filter(Boolean).join(' · ');
  return `<section class="card space-y-3" id="dconf"><div><h2 class="font-semibold">Conferência dos investimentos <span class="text-xs font-normal text-slate-500">· aba INVESTIMENTO × banco (Contas a Pagar/Receber) · até ${db}</span></h2>
   <p class="text-sm mt-1 ${bad?'text-amber-600 dark:text-amber-400':'text-emerald-600 dark:text-emerald-400'}">${bad?`⚠ Não fecha: a aba INVESTIMENTO fica <b>${dv(cf.dif)}</b>. A diferença vem das linhas abaixo, que existem só de um lado.`:`✔ Fecha com o banco: as ${cf.n} aplicações e resgates da aba INVESTIMENTO têm o lançamento correspondente no banco.`}</p></div>
   <div class="grid sm:grid-cols-3 gap-2">${num_('Aplicado pela aba INVESTIMENTO (o valor do painel)',cf.aba)}${num_('Aplicado pelo banco *',cf.banco)}${num_('Diferença',cf.dif,bad?'text-amber-600 dark:text-amber-400':'')}</div>
   ${bad?`<div class="overflow-x-auto"><table class="w-full text-sm"><thead class="text-xs uppercase text-slate-500 text-left"><tr><th class="px-2 py-1.5">Onde está</th><th class="px-2 py-1.5">ID</th><th class="px-2 py-1.5">Data</th><th class="px-2 py-1.5">Produto / categoria</th><th class="px-2 py-1.5">Histórico</th><th class="px-2 py-1.5 text-right">Efeito no Aplicado</th></tr></thead><tbody>${lin}</tbody></table></div>
   <p class="text-xs text-slate-500">Se forem duplicidades (ou lançamentos que não aconteceram), corrija a planilha-base e use <b>⬆ Atualizar base</b>. O painel não descarta nenhuma linha sozinho: o Aplicado segue a aba INVESTIMENTO${cf.solo.length&&cf.solo.every(x=>x.o=='aba')?'; sem as linhas da aba acima ele fecharia em '+fr(cf.banco):''}.</p>`:''}
   ${cf.fl.length?`<p class="text-xs text-slate-500">ℹ Em ${cf.fl.length} linha(s) a coluna TIPO contradiz a Natureza; o painel seguiu o <b>TIPO</b>: ${cf.fl.slice(0,8).map(r=>'ID '+esc(r[13]||'—')+' ('+esc(String(r[10]||'').toLowerCase())+' de '+fr(r[5])+' em '+brd(r[1])+')').join(' · ')}${cf.fl.length>8?' …':''}.</p>`:''}
   <p class="text-xs text-slate-500">* aplicações − resgates/vencimentos das contas a pagar/receber + rendimentos − IR sobre resgate − IOF sobre rendimentos (estes só existem na aba INVESTIMENTO).${nt?' '+nt+'.':''}</p></section>`}
 /* pedido AO (nomes atuais desde o BM: “= SALDO EM C/C” e “= CAIXA TOTAL”): as colunas da tabela Contas bancárias têm uma cor leve (azul-claro) para se destacarem das colunas de soma simples · classes completas: o Tailwind só gera o que encontra escrito */
 const CDC='bg-sky-500/10',CDH='bg-sky-500/20 text-sky-800 dark:text-sky-300';
 /* ---------- Saldos · tabela "Contas bancárias" (pedido AL) ----------
    As colunas fecham da esquerda para a direita: CONTA CORRENTE + CONTAMAX = SALDO EM C/C (o que está disponível na hora; antes “SALDO EM CAIXA”, pedido BM) · + APLICADO (CDB + Compromissada) = CAIXA TOTAL (antes “DISPONIBILIDADES”, pedido BM; e, antes, “SALDO TOTAL”, pedido AO) — o mesmo critério do cartão DISPONIBILIDADES da Visão executiva, que mantém o nome.
    Ao expandir uma conta as linhas formam um extrato: Saldo inicial do período + Entradas, Saídas, Resgates & Aplicações e Transferências = "= Saldo final em dd/mm/aaaa" (a mesma linha da conta). Os quatro grupos PARTICIONAM os lançamentos da conta
    (transferência = categoria "Transfer…" OU classe "Transferências" do Plano de Naturezas; o resto segue cls()), então o extrato fecha no centavo com a coluna CONTA CORRENTE. As linhas data-fixo (saldo inicial e saldo final) não mudam de lugar na ordenação. */
 function sal(){const sc=scope();if(!sc.length)return '<div class="card">Sem dados no período.</div>';DRL=[];KEYS=[];SKS=[];
  const ms=sc.map(x=>x.m),first=ms[0],last=ms[ms.length-1],upto=r=>mes(r[1])<=last,inP=r=>ms.includes(mes(r[1])),bef=r=>mes(r[1])<first,P=per(sc),
   dmax=a=>a.reduce((t,r)=>r[1]>t?r[1]:t,''),db=brd(dmax(RA.concat(IV0).filter(upto))),sm=(a,f)=>a.reduce((t,r)=>t+f(r),0),
   cell=(i,v,b,sg,t)=>z(v)==0?`<td class="px-2 py-1.5 text-right ${b?'font-bold':''}${t?' '+CDC:''}">0,00</td>`:`<td class="px-2 py-1.5 text-right cursor-pointer hover:bg-indigo-500/10 ${b?'font-bold':''}${neg(v)}${t?' '+CDC:''}" title="Ver os lançamentos" onclick="event.stopPropagation();dash.dr(${i})">${sg&&z(v)>0?'+':''}${fm(v)}</td>`,
   tot=(v,b,t)=>`<td class="px-2 py-1.5 text-right ${b?'font-bold':''}${neg(v)}${t?' '+CDC:''}">${fm(v)}</td>`,
   vz='<td class="px-2 py-1.5"></td>',vt=`<td class="px-2 py-1.5 ${CDC}"></td>`, /* célula vazia das colunas coloridas */
   isCmx=r=>r[2]=='CONTAMAX'&&!!r[11], /* linha da aba INVESTIMENTO (r[11] = tipo ap/rs/rd/ir) no produto Contamax */
   trp=r=>isTr(r)||cls(r)=='tr',
   acts=a=>{const mc=r=>r[9]==a.c,mi_=r=>nc(r[9]).startsWith(a.c),rr=RA.filter(r=>mc(r)&&upto(r)),ii=IV0.filter(r=>mi_(r)&&upto(r)),rp=rr.filter(inP),G=[];
    const byC=(pd,t,id,lf)=>{const rs=rp.filter(pd);if(!rs.length)return;const o={};rs.forEach(r=>{const c=lf?lf(r):cat(r);o[c]=(o[c]||0)+sv(r)});
     G.push({id,t,col:'c',v:r2(sm(rs,sv)),f:r=>mc(r)&&inP(r)&&pd(r),it:Object.keys(o).sort((x,y)=>x.localeCompare(y,'pt')).map(c=>({t:c,v:r2(o[c]),f:r=>mc(r)&&inP(r)&&pd(r)&&(lf?lf(r):cat(r))==c}))})};
    /* conta de destino/origem da transferência: lançamento oposto, mesma data e valor, em outra conta */
    const lt=trLab;
    byC(r=>!trp(r)&&cls(r)=='ent','Entradas','ent');byC(r=>!trp(r)&&cls(r)=='sai','Saídas','sai');byC(r=>!trp(r)&&cls(r)=='inv','Resgates & Aplicações','inv');byC(trp,'Transferências entre contas','tr',lt);
    if(ii.some(r=>r[2]!='CONTAMAX')){const o={};ii.forEach(r=>{o[r[2]]=(o[r[2]]||0)+sv(r)}); /* só com CDB/Compromissada: o Contamax tem coluna própria, então conta só com Contamax não ganha a linha "Aplicado" vazia */
     G.push({id:'iv',t:'Aplicado',col:'a',v:sm(ii.filter(r=>r[2]!='CONTAMAX'),sv),f:r=>mi_(r)&&r[2]!='CONTAMAX',it:PR.filter(p=>p!='CONTAMAX'&&o[p]!=null).map(p=>({t:p,v:o[p],f:r=>mi_(r)&&r[2]==p}))})}
    const cm=r2(sm(ii.filter(r=>r[2]=='CONTAMAX'),sv)),cc=r2(sm(rr,sv)),ap=r2(sm(ii.filter(r=>r[2]!='CONTAMAX'),sv)),ci=r2(sm(rr.filter(bef),sv)),cm0=r2(sm(ii.filter(r=>bef(r)&&r[2]=='CONTAMAX'),sv)),ai=r2(sm(ii.filter(r=>bef(r)&&r[2]!='CONTAMAX'),sv));
    return{G,mc,mi_,cc,cm,ap,cash:r2(cc+cm),ci,cm0,ai,cash0:r2(ci+cm0)}};
  let TC=0,TM=0,TA=0,TX=0;
  const rows=CTA.map((a,i)=>{const X=acts(a),G=X.G,k='a_'+a.c,ex=EX[k],tg=r2(X.cash+X.ap);TC+=X.cc;TM+=X.cm;TA+=X.ap;TX+=X.cash;SKS.push(k);
   const sCC=specS('Conta corrente · '+a.c+' · '+P,X.mc,'',ms,P,'Saldo'),sCM=specS('Contamax · '+a.c+' · '+P,r=>isCmx(r)&&X.mi_(r),'S',ms,P,'Contamax'),sCX=specS('Saldo em C/C · '+a.c+' · '+P,r=>r[10]?X.mi_(r):X.mc(r),'S',ms,P,'Saldo em C/C'),sAP=specS('Aplicado · conta '+a.c+' · '+P,r=>X.mi_(r)&&r[2]!='CONTAMAX','I',ms,P,'Aplicado'),
    nums=b=>cell(sCC,X.cc,b)+cell(sCM,X.cm,b)+cell(sCX,X.cash,b,0,1)+cell(sAP,X.ap,b)+tot(tg,b,1),
    grp=g=>{const gk=k+'_'+g.id,gx=EX[gk];SKS.push(gk);
     let s=`<tr class="border-t border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300" title="${gx?'Recolher':'Detalhar'}" onclick="dash.x('${gk}')"><td class="px-2 py-1.5 pl-7" colspan="3">${gx?'▾':'▸'} ${g.t}${g.col=='c'?' · '+P:''}</td>${g.col=='c'?cell(specF(a.c+' · '+g.t+' · '+P,g.f),g.v,0,1):vz}${vz}${vt}${g.col=='a'?cell(specS(a.c+' · '+g.t+' · '+P,g.f,'I',ms,P,'Aplicado'),g.v):vz}${vt}</tr>`;
     if(gx)s+=g.it.map(x=>`<tr class="border-t border-slate-100 dark:border-slate-800/60 text-xs text-slate-500 dark:text-slate-400"><td class="px-2 py-1 pl-12" colspan="3">${esc(x.t)}</td>${g.col=='c'?cell(specF(a.c+' · '+g.t+' · '+x.t+' · '+P,x.f),x.v,0,1):vz}${vz}${vt}${g.col=='a'?cell(specS(a.c+' · Aplicado · '+x.t+' · '+P,x.f,'I',ms,P,x.t),x.v):vz}${vt}</tr>`).join('');
     return s};
   let h=`<tr class="bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer border-t border-slate-200 dark:border-slate-700" title="${ex?'Recolher':'Expandir'} a conta" onclick="dash.x('${k}')"><td class="px-2 py-1.5"><span class="whitespace-nowrap">${ex?'▾':'▸'} ${a.c}${a.n?' · '+esc(a.n):''}</span>${i==0&&!/principal/.test(N(a.k||''))?' <span class="px-1.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide align-middle bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300">Principal</span>':''}</td><td class="px-2 py-1.5">${a.k?`<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">${esc(a.k)}</span>`:'<span class="text-slate-400">—</span>'}</td><td class="px-2 py-1.5 font-normal"><span class="whitespace-nowrap">${esc(BK[a.b]||a.b)} · ag. ${esc(a.a)}</span> <button class="ml-1 text-xs text-indigo-500 hover:underline whitespace-nowrap" title="Abrir a Visão executiva desta conta" onclick="event.stopPropagation();dash.go('${a.c}')">fluxo ↗︎</button></td>${nums(1)}</tr>`;
   if(ex){
    h+=`<tr class="border-t border-slate-200 dark:border-slate-800 text-slate-500" data-fixo><td class="px-2 py-1.5 pl-7" colspan="3">Saldo inicial do período</td>${cell(specF(a.c+' · saldo inicial de '+P,r=>X.mc(r)&&bef(r)),X.ci)}${cell(specF(a.c+' · Contamax · saldo inicial',r=>X.mi_(r)&&bef(r)&&r[2]=='CONTAMAX','I'),X.cm0)}${cell(specF(a.c+' · saldo inicial em C/C',r=>bef(r)&&(r[10]?X.mi_(r):X.mc(r)),'S'),X.cash0,0,0,1)}${cell(specF(a.c+' · saldo inicial no investimento',r=>X.mi_(r)&&bef(r)&&r[2]!='CONTAMAX','I'),X.ai)}${tot(r2(X.cash0+X.ai),0,1)}</tr>`;
    h+=G.filter(g=>g.col=='c').map(grp).join('');
    h+=`<tr class="border-t-2 border-slate-300 dark:border-slate-600 font-bold bg-slate-50 dark:bg-slate-900" data-fixo><td class="px-2 py-1.5 pl-7" colspan="3">= Saldo final em ${db}</td>${nums(1)}</tr>`;
    h+=G.filter(g=>g.col=='a').map(grp).join('')}
   return h}).join('');
  const dCt=specS('Conta corrente · todas as contas · '+P,r=>CTA.some(a=>r[9]==a.c),'',ms,P,'Saldo'),dMt=specS('Contamax · todas as contas · '+P,r=>isCmx(r)&&CTA.some(a=>nc(r[9]).startsWith(a.c)),'S',ms,P,'Contamax'),dAt=specS('Aplicado · todas as contas · '+P,r=>r[2]!='CONTAMAX'&&CTA.some(a=>nc(r[9]).startsWith(a.c)),'I',ms,P,'Aplicado'),
   tt=`<tr class="border-t-2 border-slate-400 font-bold"><td class="px-2 py-1.5" colspan="3">TOTAL (saldo em ${db})</td>${cell(dCt,r2(TC),1)}${cell(dMt,r2(TM),1)}${cell(specS('Saldo em C/C · todas as contas · '+P,r=>r[10]?CTA.some(a=>nc(r[9]).startsWith(a.c)):CTA.some(a=>r[9]==a.c),'S',ms,P,'Saldo em C/C'),r2(TX),1,0,1)}${cell(dAt,r2(TA),1)}${tot(r2(TX+TA),1,1)}</tr>`,
   th=(t,tip,c)=>`<th class="px-2 py-1.5 text-right${c?' '+CDH:''}" title="${tip}">${t}</th>`,
   H0=`<tr><th colspan="3" class="px-2 pb-1 text-right font-normal normal-case">saldos em <b>${db}</b></th><th colspan="5"></th></tr>`,
   HD='<th class="px-2 py-1.5">CONTA / ATIVIDADE</th><th class="px-2 py-1.5">CLASSE</th><th class="px-2 py-1.5">BANCO / AGÊNCIA</th>'+th('CONTA CORRENTE','Saldo bancário da conta em '+db+', sem o Contamax e sem as aplicações (CDB e Compromissada)')+th('+ CONTAMAX','Posição do Contamax em '+db+' (disponível na hora)')+th('= SALDO EM C/C','Conta corrente + Contamax: o que está disponível na hora em '+db,1)+th('+ APLICADO','CDB + Compromissada em '+db+' (não entra no Saldo em C/C)')+th('= CAIXA TOTAL','Saldo em C/C + Aplicado em '+db+' (o caixa total da conta)',1);
  return `<section class="card" data-sal><div class="flex flex-wrap items-center gap-2 mb-2"><h2 class="font-semibold mr-auto">Contas bancárias <span class="text-xs font-normal text-slate-500">· período <b>${P}</b></span></h2><button class="btn2" onclick="dash.xa(true)">Expandir tudo</button><button class="btn2" onclick="dash.xa(false)">Recolher tudo</button></div>
   ${tbl(HD,rows+tt,0,0,H0)}
   </section>${PERM.admin?confHtml(confBanco(last),db):''}`}
 /* Moldura da aba Saldos (pedido BM, refeita a partir da do BL): UM contorno arredondado em volta das três últimas colunas — = SALDO EM C/C + APLICADO = CAIXA TOTAL —,
    do alto do cabeçalho das colunas até a linha TOTAL. É uma camada por cima da tabela (sem pegar o clique), dentro da rolagem lateral dela, medida nas células do cabeçalho e refeita quando a tabela
    muda de tamanho (abrir/recolher conta, redimensionar, fonte carregando). */
 let SALRO=null;
 function salMoldura(){const t=VIEW.querySelector&&VIEW.querySelector('[data-sal] table');if(!t||!t.tHead||t.tHead.rows.length<2||!t.tBodies[0]||!t.tBodies[0].rows.length)return;
  const w=t.parentElement,H=t.tHead.rows[1].cells,tr=t.tBodies[0].rows[t.tBodies[0].rows.length-1];if(H.length<8)return;
  const wr=w.getBoundingClientRect(),X=v=>v-wr.left+w.scrollLeft,Yy=v=>v-wr.top+w.scrollTop,a=H[5].getBoundingClientRect(),z=H[7].getBoundingClientRect(),
   top=Yy(a.top)-3,bot=Yy(tr.getBoundingClientRect().bottom)-2,l=X(a.left)+2,r=X(z.right)-2;let e=w.querySelector('[data-sal-frame]');
  if(!e){e=document.createElement('div');e.setAttribute('data-sal-frame','1');e.setAttribute('aria-hidden','true');e.className='absolute pointer-events-none rounded-2xl border-2 border-indigo-500/70 dark:border-indigo-400/80';w.appendChild(e)}
  e.style.cssText='left:'+l.toFixed(1)+'px;top:'+top.toFixed(1)+'px;width:'+(r-l).toFixed(1)+'px;height:'+(bot-top).toFixed(1)+'px';w.style.position='relative'}
 function salObserva(){if(SALRO){SALRO.disconnect();SALRO=null}if(tab!='sal'||!VIEW.querySelector)return;salMoldura();const t=VIEW.querySelector('[data-sal] table');if(t&&typeof ResizeObserver!='undefined'){SALRO=new ResizeObserver(()=>salMoldura());SALRO.observe(t)}}
 /* ---------- Saída · Fornecedores ---------- */
 /* CURVA ABC (pedido BO). itens = [[fornecedor, valor pago em R$, QTDE PAG]]. Tudo em CENTAVOS inteiros: a classe é decidida por comparação de inteiros (acumulado × 100 contra 80 × total), nunca por percentual arredondado.
    Ordem: maior valor primeiro (empate: nome). Classe pelo acumulado ANTES do fornecedor: A enquanto o acumulado ainda não chegou a 80% do total, B enquanto não chegou a 95%, C o resto.
    Assim o fornecedor que atravessa o corte fica na classe de cima, e um acumulado exatamente igual a 80% (ou 95%) fecha a classe. Fornecedor com saldo zero ou negativo (estorno maior que o pago) fica fora da curva (volta em "fora"). */
 const ABCV={A:80,B:95};
 /* pedido BP: o que cada classe representa, em uma frase (os cortes vêm de ABCV, os mesmos do cálculo) */
 const ABCD={A:`Poucos fornecedores, maior parte do gasto (até ${ABCV.A}% do valor). Prioridade de negociação e controle.`,B:`Peso intermediário (de ${ABCV.A}% a ${ABCV.B}% do valor). Acompanhamento periódico.`,C:`Muitos fornecedores, pouco peso cada (os últimos ${100-ABCV.B}% do valor). Controle simplificado.`};
 function abcCalc(it){const ce=v=>{const a=Math.round(+(Math.abs(+v||0)*100).toPrecision(15));return +v<0?-a:a},
   x=it.map(a=>({n:a[0],c:ce(a[1]),q:+a[2]||0})),fora=x.filter(a=>a.c<=0),ok=x.filter(a=>a.c>0).sort((a,b)=>b.c-a.c||String(a.n).localeCompare(String(b.n),'pt')),T=ok.reduce((t,a)=>t+a.c,0),cl={A:{n:0,c:0,q:0},B:{n:0,c:0,q:0},C:{n:0,c:0,q:0}};let ac=0;
  const rows=ok.map((a,i)=>{const antes=ac;ac+=a.c;const k=antes*100<ABCV.A*T?'A':antes*100<ABCV.B*T?'B':'C',o=cl[k];o.n++;o.c+=a.c;o.q+=a.q;return{n:a.n,c:a.c,q:a.q,i:i+1,antes,ac,k,pct:a.c*100/T,pac:ac*100/T}});
  return{rows,T,cl,fora}}
 /* pedido BR · filtro por classe (FK): nomes dos fornecedores da classe escolhida, na base da própria curva (Conta, período, Busca e Categoria; nunca o Fornecedor nem a Classe). Sem classe escolhida devolve null. */
 const abcKs=rows=>{if(!FK)return null;const o={};rows.forEach(r=>{const n=nome(r),b=o[n]??={t:0,n:0};b.t+=r[5];b.n++});return new Set(abcCalc(Object.entries(o).map(([n,b])=>[n,b.t,b.n])).rows.filter(a=>a.k==FK).map(a=>a.n))};
 /* critério de "fornecedor": coluna CLASSIFICACAO = FORNECEDORES da aba Contas a Pagar (se a base não tiver a coluna, vale a regra anterior por categoria/natureza) */
 function fnota(ms){const sa=R.filter(r=>cls(r)=='sai'&&inS(r,ms));
  if(!HCV)return `<div class="text-sm rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 px-3 py-2">⚠ Esta base não tem a coluna <b>CLASSIFICACAO</b> na aba Contas a Pagar (Realizado): estou usando a regra anterior (categoria/natureza). ${PERM.tem('dash.publicar')?'Clique em “⬆ Atualizar base” com a planilha nova.':'Peça ao administrador para atualizar a base.'}</div>`;
  const sem=sa.filter(r=>!CL(r));
  /* pedido AF: a legenda “Critério: coluna CLASSIFICACAO = FORNECEDORES …” saiu; fica só o aviso de dados (saídas sem classificação) */
  return sem.length?`<p class="text-xs"><span class="text-amber-600 dark:text-amber-400">⚠ ${sem.length} saída(s) sem classificação ficaram de fora (R$\u00a0${fm(sem.reduce((t,r)=>t+r[5],0))}).</span></p>`:''}
 function forn(){const ms=scope().map(x=>x.m),cs=[...new Set(R.filter(r=>FOR(r)&&inS(r,ms)).map(cat))].sort((a,b)=>a.localeCompare(b,'pt'));
  return `<section class="grid grid-cols-2 lg:grid-cols-4 gap-3"><div id="dkp" class="contents"></div>
   <div class="card col-span-2 flex flex-wrap items-end gap-3"><label class="text-xs text-slate-500 grow">🔎 Pesquise por fornecedor ou histórico<input id="dq" class="inp w-full mt-1" placeholder="Search" value="${esc(FQ)}" oninput="dash.q(this.value)"></label>
    <div class="grid grid-cols-2 gap-3 w-full"><label class="text-xs text-slate-500 min-w-0">Categoria Tipo<select id="dfc" class="inp w-full mt-1" onchange="dash.fv('FC',this.value,1)"><option value="">Todos</option>${cs.map(c=>`<option ${c==FC?'selected':''}>${esc(c)}</option>`).join('')}</select></label>
    <label class="text-xs text-slate-500 min-w-0">Fornecedores<select id="dfs" aria-label="Fornecedores" class="inp block w-full mt-1" onchange="dash.fv('FS',this.value,1)"><option value="">Todos</option>${[...new Set(R.filter(r=>FOR(r)&&inS(r,ms)).map(nome))].sort((a,b)=>a.localeCompare(b,'pt')).map(n=>`<option value="${esc(n)}" ${n==FS?'selected':''}>${esc(n)}</option>`).join('')}</select></label></div>
    <button class="btn2" onclick="dash.clr()">Limpar filtros</button></div></section>${fnota(ms)}<div id="dchips" class="flex flex-wrap gap-2"></div><div id="dres" class="space-y-4"></div>`}
 function fres(){DRL=[];KEYS=[];const s=scope(),ms=s.map(x=>x.m),base=R.filter(r=>FOR(r)&&inS(r,ms)),q=r=>!FQ||N(nome(r)+' '+r[3]).includes(N(FQ)),
  cv=base.filter(r=>q(r)&&(!FC||cat(r)==FC)),ks=abcKs(cv),pv=base.filter(r=>q(r)&&(!FS||nome(r)==FS)&&(!ks||ks.has(nome(r)))),af=pv.filter(r=>!FC||cat(r)==FC),tot=-af.reduce((t,r)=>t+r[5],0);
  $$('dkp').innerHTML=kp('Total saídas',fr(tot),'',"dash.o3('Saídas filtradas')",'desce','verm',per(s),2.1)+kp('Pagamentos (com título)',af.filter(r=>r[7]).length,'',null,'recibo','ind','lançamentos com nº de título',2.1);
  $$('dchips').innerHTML=[['M',M?'Mês: '+lab(Y+'-'+M):''],['FC',FC?'Categoria: '+FC:''],['FS',FS?'Fornecedor: '+FS:''],['FK',FK?'Classe ABC: '+FK:''],['FQ',FQ?'Busca: '+FQ:'']].filter(x=>x[1]).map(x=>`<button class="px-2 py-1 rounded-full text-xs bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/30" onclick="dash.rm('${x[0]}')">${esc(x[1])} ✕</button>`).join('');
  /* pivot CATEGORIA TIPO */
  const ag=(rows,f)=>{const o={};rows.forEach(r=>{const k=f(r),b=o[k]??={t:0,m:{},n:0},m=mes(r[1]);b.m[m]=(b.m[m]||0)+r[5];b.t+=r[5];b.n++});return o},ac=ag(af,cat),
   td=(i,v)=>z(v)==0?'<td class="px-3 py-1 text-right">0,00</td>':`<td class="px-3 py-1 text-right text-rose-600 cursor-pointer hover:bg-indigo-500/10" onclick="event.stopPropagation();dash.dr(${i})">${fm(-v)}</td>`,
   /* pedido BY · pesos: cada valor ÷ o total da sua coluna (mês ou TOTAL), que é o que a linha Total mostra */
   ORD=ordEf(ms),Tt=af.reduce((t,r)=>t+r[5],0),tm=Object.fromEntries(ms.map(m=>[m,af.filter(r=>mes(r[1])==m).reduce((t,r)=>t+r[5],0)])),
   pw=(v,T,c)=>`<td class="px-2 py-1 text-right whitespace-nowrap tabular-nums text-slate-500" data-peso="${c}">${pesoTxt(v,T)}</td>`;
  let pr=fsort(ac,ms,ORD).map(c=>{const o=ac[c],op=OPEN[c],ki=K(c);
   let h=`<tr class="border-t border-slate-200 dark:border-slate-800 ${FC==c?'bg-indigo-500/10':''}"><td class="px-3 py-1 font-semibold whitespace-nowrap"><button class="mr-1 text-slate-500" onclick="dash.ok(${ki})">${op?'⊟':'⊞'}</button><span class="cursor-pointer hover:underline" title="Clique para filtrar" onclick="dash.fk('FC',${ki})">${esc(c)}</span></td>${ms.map(m=>td(specF(c+' · '+lab(m),r=>FOR(r)&&cat(r)==c&&mes(r[1])==m&&(!FS||nome(r)==FS)&&(!ks||ks.has(nome(r)))),o.m[m]||0)+pw(o.m[m]||0,tm[m],m)).join('')}${td(specF(c,r=>FOR(r)&&cat(r)==c&&inS(r,ms)&&(!FS||nome(r)==FS)&&(!ks||ks.has(nome(r)))),o.t)+pw(o.t,Tt,'TOTAL')}</tr>`;
   if(op){const as=ag(pv.filter(r=>cat(r)==c),nome);h+=fsort(as,ms,ORD).map(n=>{const kn=K(n);return `<tr class="text-xs ${FS==n?'bg-indigo-500/10':''}"><td class="px-3 py-0.5 pl-10 cursor-pointer hover:underline" title="Clique para filtrar" onclick="dash.fk('FS',${kn})">${esc(n)}</td>${ms.map(m=>td(specF(n+' · '+lab(m),r=>FOR(r)&&cat(r)==c&&nome(r)==n&&mes(r[1])==m),as[n].m[m]||0)+pw(as[n].m[m]||0,tm[m],m)).join('')}${td(specF(n+' · '+c,r=>FOR(r)&&cat(r)==c&&nome(r)==n&&inS(r,ms)),as[n].t)+pw(as[n].t,Tt,'TOTAL')}</tr>`}).join('')}return h}).join('');
  const pT=-Tt,pwT=(T,c)=>`<td class="px-2 py-2 text-right whitespace-nowrap tabular-nums" data-peso="${c}">${pesoTxt(T,T)}</td>`;
  pr+=`<tr class="border-t-2 border-slate-400 font-bold sticky bottom-0 bg-white dark:bg-black"><td class="px-3 py-2">Total</td>${ms.map(m=>`<td class="px-3 py-2 text-right">${fm(-tm[m])}</td>${pwT(tm[m],m)}`).join('')}<td class="px-3 py-2 text-right">${fm(pT)}</td>${pwT(Tt,'TOTAL')}</tr>`;
  const cb=ag(cv,nome),sup=Object.entries(cb).map(([n,b])=>[n,b.t,b.n]).sort((a,b)=>b[1]-a[1]);   /* [fornecedor, total, QTDE PAG = nº de lançamentos de saída (pedido BN; antes “nº de compras”)] */
  /* tabela de lançamentos */
  const G={tp:r=>r[6],num:r=>r[7],prc:r=>r[8],n:r=>nome(r),v:r=>-r[5],h:r=>r[3],d:r=>r[1],c:r=>cat(r)};TBL=af.slice().sort((a,b)=>{const x=G[SK](a),y=G[SK](b);return(typeof x=='number'?x-y:String(x).localeCompare(String(y),'pt'))*SD});
  const cols=[['tp','TIPO'],['num','TÍTULO'],['prc','PARCELA'],['n','FORNECEDOR'],['v','VALOR'],['h','HISTÓRICO'],['d','DATA DO PAGAMENTO'],['c','CATEGORIA SERVIÇO']],
   th=cols.map(c=>`<th class="px-2 py-1.5 cursor-pointer select-none ${c[0]=='v'?'text-right':''}" onclick="dash.s('${c[0]}')">${c[1]} ${SK==c[0]?(SD>0?'▲':'▼'):''}</th>`).join(''),
   tr=TBL.map((r,i)=>`<tr class="border-t border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-indigo-500/10" onclick="dash.det(${i})"><td class="px-2 py-1 whitespace-nowrap">${esc(r[6])}</td><td class="px-2 py-1 whitespace-nowrap">${esc(r[7])}</td><td class="px-2 py-1 whitespace-nowrap">${esc(r[8])}</td><td class="px-2 py-1">${esc(nome(r))}</td><td class="px-2 py-1 text-right text-rose-600 whitespace-nowrap">${fm(-r[5])}</td><td class="px-2 py-1">${esc(r[3])}</td><td class="px-2 py-1 whitespace-nowrap">${brd(r[1])}</td><td class="px-2 py-1">${esc(cat(r))}</td></tr>`).join('')||'<tr><td colspan="8" class="px-2 py-4 text-center text-slate-500">Nenhum lançamento para os filtros.</td></tr>';
  const fb=c=>{const on=ORD.c==c;return `<button type="button" class="btn2 ml-1 px-1 py-0.5" aria-label="Ordenar ${c=='TOTAL'?'total':lab(c)} por valor" title="${on&&ORD.d>0?'Maior → menor; clique para inverter':'Clique para ordenar'}" onclick="dash.ford('${c}')">${on?(ORD.d>0?'▼':'▲'):'⇅'}</button>`};
  const fhd=c=>`<th class="px-3 py-2 text-right whitespace-nowrap" aria-sort="${ORD.c==c?(ORD.d>0?'descending':'ascending'):'none'}">${c=='TOTAL'?'TOTAL':lab(c).toUpperCase()}${fb(c)}</th>`,
   /* pedido BY · cabeçalho do peso: ao lado do valor da mesma coluna, curto (“% JAN”, “% TOTAL”) para a tabela não alargar demais, e SEM ⇅ (o peso e o valor da coluna têm a mesma ordem: use o ⇅ do valor; data-no-report-sort tira também o ⇅ do ordenador geral) */
   fhw=c=>`<th class="px-2 py-2 text-right whitespace-nowrap" data-no-report-sort data-peso-h="${c}" title="Peso ${c=='TOTAL'?'no total de todo o período':'no total de '+lab(c)}: valor da linha ÷ valor da linha Total">% ${c=='TOTAL'?'TOTAL':lab(c).split('/')[0].toUpperCase()}</th>`;
  /* pedido BR · CURVA ABC DE FORNECEDORES (no lugar do cartão grande do BO/BP): barra horizontal A/B/C (largura = valor de cada classe) e tabela de 3 linhas; mesma base do gráfico FORNECEDORES (Conta, período, Busca e Categoria; o fornecedor
     escolhido e a classe escolhida NÃO mudam a curva). Clicar numa classe (barra ou linha) filtra a aba pelos fornecedores dela (FK; escolher uma classe tira o fornecedor escolhido, que é um nível abaixo; clicar de novo na classe só tira a classe): KPIs, CATEGORIA TIPO, FORNECEDORES, SAÍDA POR MÊS, LANÇAMENTOS e a exportação. Cores: vermelho da aba (V) e dois tons mais claros. */
  const AB=abcCalc(sup),ABN=AB.rows.length,pc=x=>x.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%',
   abcCor={A:V,B:'#e45757',C:'#f19a9a'},
   abcFg=h=>{const l=x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4},u=[1,3,5].map(i=>l(parseInt(h.slice(i,i+2),16))),L=.2126*u[0]+.7152*u[1]+.0722*u[2];return 1.05/(L+.05)>=(L+.05)/.056?'#ffffff':'#0b1220'},
   abBdg=k=>`<span class="inline-block w-5 text-center rounded font-bold" style="background:${abcCor[k]};color:${abcFg(abcCor[k])}">${k}</span>`,
   abLb={A:`Até ${ABCV.A}%`,B:`Até ${ABCV.B-ABCV.A}%`,C:`Até ${100-ABCV.B}%`},   /* pedido BY: o peso de cada classe no valor (80 + 15 + 5) */
   abSeg=k=>{const o=AB.cl[k];return o.n?`<button type="button" data-abc-seg="${k}" aria-pressed="${FK==k}" title="Classe ${k} · ${abLb[k]} do valor · ${o.n} fornecedor${o.n==1?'':'es'} · ${fr(o.c/100)}. Clique para filtrar." class="grid place-items-center h-8 min-w-[1.75rem] text-sm font-bold cursor-pointer hover:brightness-110 transition" style="flex:${o.c} 1 0%;background:${abcCor[k]};color:${abcFg(abcCor[k])}${FK&&FK!=k?';opacity:.35':''}" onclick="dash.fv('FK','${k}')">${k}</button>`:''},
   abRw=k=>{const o=AB.cl[k];return `<tr data-abc-row="${k}" title="${ABCD[k]} Clique para filtrar." class="border-t border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-indigo-500/10${FK==k?' bg-indigo-500/10':''}" onclick="dash.fv('FK','${k}')"><td class="px-2 py-2.5"><span class="inline-flex items-center gap-2"><span class="inline-grid place-items-center w-6 h-6 rounded-md text-xs font-bold" style="background:${abcCor[k]};color:${abcFg(abcCor[k])}">${k}</span><span class="text-slate-600 dark:text-slate-300">${abLb[k]}</span></span></td><td class="px-2 py-2.5 text-right whitespace-nowrap tabular-nums">${o.n} <span class="text-slate-500">(${pc(o.n*100/ABN)})</span></td><td class="px-2 py-2.5 text-right whitespace-nowrap tabular-nums">${fr(o.c/100)}</td><td class="px-2 py-2.5 text-right whitespace-nowrap tabular-nums">${pc(o.c*100/AB.T)}</td></tr>`},
   abcH=`<section class="card" data-for-abc><h2 class="font-semibold mb-3">CURVA ABC DE FORNECEDORES</h2>${ABN?`<div class="flex gap-[3px] overflow-hidden rounded-xl mb-4">${['A','B','C'].map(abSeg).join('')}</div><table id="dabc" data-no-report-sort class="w-full text-xs leading-snug"><thead class="text-[10px] text-slate-500 text-left"><tr><th class="px-2 py-1.5">CLASSE</th><th class="px-2 py-1.5 text-right">FORNECEDORES</th><th class="px-2 py-1.5 text-right">VALOR</th><th class="px-2 py-1.5 text-right">% DO VALOR</th></tr></thead><tbody>${['A','B','C'].map(abRw).join('')}</tbody></table>`:'<p class="text-sm text-slate-500">Nenhum fornecedor com saída para os filtros.</p>'}</section>`;
  /* pedido BQ · FORNECEDORES em lista, com a mesma ordem, base e números da CURVA ABC (AB): barra = valor ÷ maior valor; selo = classe da curva; quem ficou fora da curva (saldo zero/negativo) vem no fim, sem barra nem classe */
  const SUPN=10,supA=AB.rows.concat(AB.fora.slice().sort((a,b)=>b.c-a.c||String(a.n).localeCompare(String(b.n),'pt')).map((a,j)=>({n:a.n,c:a.c,q:a.q,i:ABN+j+1,k:'',pct:null}))),supL=(FK?supA.filter(a=>a.k==FK):supA).map((a,j)=>({...a,p:j+1})),supMax=ABN?AB.rows[0].c:0,
   supQ=n=>n>1?`<span class="inline-block min-w-[1.75rem] px-2 py-0.5 text-center rounded-full font-semibold bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">${n}</span>`:`<span class="inline-block min-w-[1.75rem] px-2 py-0.5 text-center font-bold">${n}</span>`,
   supBr=a=>`<div data-sup-bar class="h-2.5 rounded-full" style="width:${a.c>0&&supMax?a.c*100/supMax:0}%;min-width:${a.c>0?2:0}px;background:${V}${FS&&FS!=a.n?';opacity:.35':''}"></div>`,
   supTr=a=>{const sel=FS==a.n;return `<tr data-sup-row="${a.p}" class="border-t border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-indigo-500/10${sel?' bg-indigo-500/10':''}"${SUPALL||a.p<=SUPN||sel?'':' hidden'} onclick="dash.fk('FS',${K(a.n)})"><td class="px-1.5 sm:px-2 py-2.5 text-slate-500 tabular-nums">${a.i}</td><td class="px-1.5 sm:px-2 py-2.5 lg:w-[34%] max-w-0"><div class="truncate font-semibold" title="${esc(a.n)}">${esc(a.n)}</div><div class="lg:hidden mt-1.5">${supBr(a)}</div></td><td class="px-2 py-2.5 hidden lg:table-cell lg:w-[32%]">${supBr(a)}</td><td class="px-1.5 sm:px-2 py-2.5 text-right whitespace-nowrap tabular-nums font-bold">${fr(a.c/100)}</td><td class="px-2 py-2.5 text-right whitespace-nowrap tabular-nums hidden sm:table-cell">${a.pct==null?'—':pc(a.pct)}</td><td class="px-1.5 sm:px-2 py-2.5 text-center">${a.k?abBdg(a.k):'—'}</td><td class="px-1 sm:px-2 py-2.5 text-right tabular-nums">${supQ(a.q)}</td></tr>`};
  const ocultos=SUPALL?0:supL.filter(a=>a.p>SUPN&&FS!=a.n).length,btn=supL.length>SUPN&&(SUPALL||ocultos>0),
   supH=`<div class="card flex flex-col" data-for-sup><h2 class="font-semibold mb-2">FORNECEDORES</h2>${supL.length?`<div${SUPALL?' style="max-height:640px;overflow:auto"':' class="overflow-x-auto"'}><table id="dfor" data-no-report-sort class="w-full text-xs leading-snug"><thead class="text-[10px] text-slate-500 text-left${SUPALL?' sticky top-0 bg-white dark:bg-black z-10':''}"><tr><th class="px-1.5 sm:px-2 py-1.5">#</th><th class="px-1.5 sm:px-2 py-1.5 lg:w-[34%]">FORNECEDOR</th><th class="px-2 py-1.5 hidden lg:table-cell lg:w-[32%]"><span class="sr-only">Valor em barra</span></th><th class="px-1.5 sm:px-2 py-1.5 text-right whitespace-nowrap">VALOR</th><th class="px-2 py-1.5 text-right whitespace-nowrap hidden sm:table-cell">% DO TOTAL</th><th class="px-1.5 sm:px-2 py-1.5 text-center whitespace-normal sm:whitespace-nowrap">CURVA ABC</th><th class="px-1 sm:px-2 py-1.5 text-right whitespace-normal sm:whitespace-nowrap">QTDE PAG</th></tr></thead><tbody>${supL.map(supTr).join('')}</tbody></table></div>${btn?`<button type="button" data-for-more aria-expanded="${SUPALL}" class="mt-3 w-full rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/10 transition" onclick="dash.sm()">${SUPALL?'Ver só os '+SUPN+' maiores ▴':ocultos==1?'Ver o outro fornecedor ▾':'Ver os outros '+ocultos+' fornecedores ▾'}</button>`:''}`:'<p class="text-sm text-slate-500">Nenhum fornecedor com saída para os filtros.</p>'}</div>`;
  $$('dres').innerHTML=`<div class="card flex flex-col"><h2 class="font-semibold mb-2">CATEGORIA TIPO <span class="text-xs font-normal text-slate-500">· ⊞ expande fornecedores · clique no nome para filtrar · clique no valor para ver lançamentos</span></h2>${tbl('<th class="px-3 py-2">CATEGORIA TIPO</th>'+ms.map(m=>fhd(m)+fhw(m)).join('')+fhd('TOTAL')+fhw('TOTAL'),pr,1)}</div>
   ${abcH}
   ${supH}
   <div class="card" data-for-mes><h2 class="font-semibold mb-2">SAÍDA POR MÊS <span class="text-xs font-normal text-slate-500">· ${FS?esc(FS):FK?'fornecedores da classe '+FK:'todos os fornecedores'}${FC?' · '+esc(FC):''} · ano ${esc(Y)} · clique numa coluna</span></h2><div class="relative h-72"><canvas id="dc9"></canvas></div></div>
   <section class="card"><h2 class="font-semibold mb-2">LANÇAMENTOS <span class="text-xs font-normal text-slate-500">· clique no cabeçalho para ordenar · clique na linha para ver o detalhe</span></h2><div style="max-height:440px;overflow:auto"><table id="dlan" class="w-full text-[11px] leading-snug"><thead class="text-[10px] text-slate-500 text-left sticky top-0 bg-white dark:bg-black"><tr>${th}</tr></thead><tbody>${tr}</tbody><tfoot class="sticky bottom-0 bg-white dark:bg-black font-bold"><tr class="border-t-2 border-slate-400"><td class="px-2 py-1.5" colspan="4">TOTAL</td><td class="px-2 py-1.5 text-right text-rose-600 whitespace-nowrap">${fm(tot)}</td><td colspan="3"></td></tr></tfoot></table></div></section>`;
  /* pedido AF: letra menor (11 px) e margens curtas para a tabela caber toda na tela; só FORNECEDOR, HISTÓRICO e CATEGORIA podem quebrar linha, e só quando o texto não cabe */
  /* pedido BL · SAÍDA POR MÊS: a recorrência da saída mês a mês do Ano (todos os meses do ano na base, sem buraco; o filtro Mês não se aplica) para o fornecedor escolhido (lista, barra ou nome na tabela) ou para todos; valem a Conta, a Categoria e a Busca */
  const ym=(()=>{const a=allM().filter(m=>m.startsWith(Y)),o=[];if(a.length)for(let m=a[0];m<=a[a.length-1]&&o.length<24;m=nxM(m))o.push(m);return o})(),
   fq=r=>FOR(r)&&q(r)&&(!FS||nome(r)==FS)&&(!ks||ks.has(nome(r)))&&(!FC||cat(r)==FC),mrows=R.filter(r=>fq(r)&&ym.includes(mes(r[1]))),
   mv=ym.map(m=>{const a=mrows.filter(r=>mes(r[1])==m);return{m,v:r2(a.reduce((t,r)=>t+r[5],0)),n:a.length}});
  mk('dc9',{type:'bar',data:{labels:mv.map(x=>lab(x.m)),datasets:[{label:'Saída',data:mv.map(x=>x.v),backgroundColor:V,borderRadius:{topLeft:4,topRight:4},maxBarThickness:72,...fino(Math.max(0,...mv.map(x=>x.v)))}]},
   options:baseO({layout:{padding:{top:22,right:10}},onClick:(e,els)=>{if(!els.length)return;const x=mv[els[0].index];if(x.n)dash.o2((FS||(FK?'Classe '+FK:'Saídas'))+' · '+lab(x.m),r=>fq(r)&&mes(r[1])==x.m)},
    plugins:{datalabels:{...dl(fi,11),display:c=>c.dataset.data[c.dataIndex]!=0},tooltip:{callbacks:{label:c=>' '+fr(c.raw),afterLabel:c=>{const x=mv[c.dataIndex];return 'QTDE PAG: '+x.n}}}},scales:{x:{...NG},y:{display:false,beginAtZero:true,grace:'18%',...NG}}})})}
 /* ---------- Rendimento Financeiro · VALOR BRUTO ---------- */
 /* Rendimento bruto = lançamentos da aba INVESTIMENTO com a natureza 1.0301 (RENDIMENTO RECEBIDO), antes do IR sobre resgate (2.9905) e do IOF (2.1006), que NÃO são descontados aqui. É a classe 'rd' lida na planilha (r[11]),
    a mesma da coluna RENDIMENTOS de “Saldos Investimentos” no Excel. Operação = produto da linha (r[2]: CDB / COMPROMISSADA / CONTAMAX, pelo histórico ou, como o rendimento não cita o produto, pela conta).
    Mostra os meses do Ano escolhido que existem na base (o Mês não se aplica) e o acumulado soma mês a mês DENTRO do ano. Respeita a Conta (IV). Barra, ponto ou valor abrem a janela de lançamentos (com as colunas CONTA e BANCO: CSD · BEOP · F.R. 1%).
    ABRE EM "TODAS AS CONTAS" (pedido AB): ao entrar na aba, o filtro Conta vem em Todas as contas (rendimento total do Consórcio), igual à aba Saldos; escolher uma conta vale enquanto você está na aba e, ao sair para outra aba que não seja Saldos, a Conta é a que estiver escolhida por último.
    LAYOUT FIXO (pedido AA): trocar a Conta não muda nada de lugar (no seletor Conta, “Todas as contas” reserva o espaço da bolinha de filtro ativo, senão Ano, Mês e os botões andavam 14 px). A tabela tem largura fixa (1ª coluna de 160 px e as demais iguais), mostra SEMPRE as três operações (CDB, Compromissada, Contamax; zero quando não há) e, se a conta não tem rendimento no ano, o gráfico e a tabela continuam lá, zerados, com o aviso na nota de rodapé. */
 const RD=r=>r[11]=='rd',NA=r=>r[1].slice(0,4)==Y,RBR='#1565c0';
 function ren(){DRL=[];KEYS=[];
  if(!allM().length)return '<div class="card">Sem dados no período.</div>';
  const yr=IV.filter(r=>RD(r)&&NA(r));
  if(!IV0.length)return `<section class="card"><h2 class="font-semibold">Rendimento Financeiro · Valor Bruto</h2><p class="text-sm text-slate-500 mt-1">Esta base não tem a aba INVESTIMENTO, onde ficam os rendimentos (natureza 1.0301).</p></section>`;
  const ms=allM().filter(m=>m.startsWith(Y)),ops=PR,vl=(p,m)=>sum(yr.filter(r=>(!p||r[2]==p)&&(!m||mes(r[1])==m)),5),tot=vl('',''),zz=ms[ms.length-1];
  let ac=0;const mm=ms.map(m=>{const v=vl('',m);ac=r2(ac+v);return{m,v,ac}});
  const sp=(t,f)=>specF('Rendimento (Valor Bruto) · '+t,r=>RD(r)&&NA(r)&&f(r),'I',null,1),
   cell=(i,v,b)=>z(v)==0?`<td class="px-2 py-1.5 text-right ${b?'font-bold':''}">0,00</td>`:`<td class="px-2 py-1.5 text-right cursor-pointer hover:bg-indigo-500/10 ${b?'font-bold':''}${neg(v)}" onclick="event.stopPropagation();dash.dr(${i})">${fm(v)}</td>`,
   hd='<th class="px-2 py-1.5">OPERAÇÃO</th>'+ms.map(m=>`<th class="px-2 py-1.5 text-right">${lab(m).toUpperCase()}</th>`).join('')+'<th class="px-2 py-1.5 text-right">TOTAL</th>',
   /* conta de cada lançamento da aba INVESTIMENTO: o código vem com o sufixo do produto (conta 13010565 + "1"); vale a conta cadastrada de prefixo mais longo (mesma regra do "bnk"). Sem conta cadastrada, o próprio código ('~'+código) — a soma das contas fecha sempre com a linha do produto */
   ctk=r=>{const c=nc(r[9]),a=c?CTA.filter(x=>c.startsWith(x.c)).sort((x,y)=>y.c.length-x.c.length)[0]:null;return a?a.c:'~'+c},
   ctn=k=>{const a=CTA.find(x=>x.c==k);return a?a.c+(a.n?' · '+esc(a.n):''):k.length>1?'Conta '+esc(k.slice(1))+' · não cadastrada':'Sem conta'},ctt=k=>k[0]=='~'?(k.length>1?k.slice(1):'sem conta'):k,
   cix=k=>{const i=CTA.findIndex(a=>a.c==k);return i<0?1e9:i},vc=(p,k,m)=>sum(yr.filter(r=>r[2]==p&&ctk(r)==k&&(!m||mes(r[1])==m)),5),
   sub=p=>[...new Set(yr.filter(r=>r[2]==p).map(ctk))].sort((a,b)=>cix(a)-cix(b)||a.localeCompare(b)).map(k=>`<tr class="border-t border-slate-100 dark:border-slate-800/60 text-xs text-slate-600 dark:text-slate-300" data-rp-conta="${p}|${k}"><td class="px-2 py-1.5 pl-7 whitespace-nowrap">${ctn(k)}</td>${ms.map(m=>cell(sp(p+' · conta '+ctt(k)+' · '+lab(m),r=>r[2]==p&&ctk(r)==k&&mes(r[1])==m),vc(p,k,m))).join('')}${cell(sp(p+' · conta '+ctt(k)+' · '+Y,r=>r[2]==p&&ctk(r)==k),vc(p,k,''),1)}</tr>`).join(''),
   lin=ops.map(p=>{const ex=!!EX['rp_'+p];return `<tr class="border-t border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50" data-rp="${p}" title="${ex?'Recolher':'Expandir'} por conta" onclick="dash.x('rp_${p}')"><td class="px-2 py-1.5 font-semibold whitespace-nowrap"><button type="button" class="font-semibold" aria-expanded="${ex}" aria-label="${ex?'Recolher':'Expandir'} ${p} por conta">${ex?'▾':'▸'} ${p}</button></td>${ms.map(m=>cell(sp(p+' · '+lab(m),r=>r[2]==p&&mes(r[1])==m),vl(p,m))).join('')}${cell(sp(p+' · '+Y,r=>r[2]==p),vl(p,''),1)}</tr>${ex?sub(p):''}`}).join(''),
   tt=`<tr class="border-t-2 border-slate-400 font-bold"><td class="px-2 py-1.5">TOTAL</td>${mm.map(x=>cell(sp('todas as operações · '+lab(x.m),r=>mes(r[1])==x.m),x.v,1)).join('')}${cell(sp('todas as operações · '+Y,()=>true),tot,1)}</tr>`,
   aa=`<tr class="border-t border-slate-200 dark:border-slate-800 font-bold text-emerald-600 dark:text-emerald-400"><td class="px-2 py-1.5">ACUMULADO</td>${mm.map(x=>cell(sp('acumulado até '+lab(x.m),r=>mes(r[1])<=x.m),x.ac,1)).join('')}${cell(sp('acumulado até '+lab(zz),()=>true),tot,1)}</tr>`;
  /* Pedido BF: um gráfico por conta com o SALDO APLICADO (tudo o que a conta tem), não só o rendimento. iv0 guarda a conta de cada lançamento (ctk, regra do prefixo mais longo) para não recalculá-la; AP2 = os produtos que compõem o Aplicado (CDB e COMPROMISSADA; o Contamax é saldo em caixa e tem coluna própria em Saldos);
     pp = posição do produto na conta ao fim do mês m (aplicações + rendimentos − resgates − IR − IOF, da aba INVESTIMENTO inteira, desde o começo da base — a mesma conta da coluna Aplicado de Saldos); pos = CDB + COMPROMISSADA no último mês do Ano; só têm gráfico as contas com CDB ou COMPROMISSADA na aba INVESTIMENTO. */
  const AP2=['CDB','COMPROMISSADA'],iv0=IV0.map(r=>({r,k:ctk(r)})),ck=[...new Set(iv0.filter(x=>x.r[2]!='CONTAMAX').map(x=>x.k))].sort((a,b)=>cix(a)-cix(b)||a.localeCompare(b)),
   pp=(p,k,m)=>r2(iv0.filter(x=>x.k==k&&x.r[2]==p&&mes(x.r[1])<=m).reduce((t,x)=>t+sv(x.r),0)),pos=k=>r2(AP2.reduce((t,p)=>t+pp(p,k,zz),0)),
   /* pedido BG: título "Conta Operacional 13010565" = a classe da conta no cadastro (a mesma que o filtro Conta mostra no fim: Operacional, BEOP, Fundo…; sem classe vale o nome do cadastro) + o código; sem nenhum dos dois, só o código; não cadastrada mantém o aviso; e o valor da coluna maior (SZ px). A escala (min/max) deixa acima da maior coluna — e abaixo da menor, se negativa — a folga que o número em pé ocupa (tamanho da letra × nº de caracteres), DENTRO da área do gráfico, nunca por cima da legenda; o valor negativo vai embaixo da coluna (o plugin de rótulos só entende 'end' como para cima) */
   nm=k=>{const a=CTA.find(x=>x.c==k),v=a&&(a.k||a.n);return v?String(v).replace(/^conta\s+/i,'').trim():''},ln=k=>(nm(k)?nm(k)+' ':'')+ctt(k),tl=k=>k[0]=='~'?ctn(k):'Conta '+esc(ln(k)),
   SZ=13,PH=215,lim=k=>{const v=AP2.flatMap(p=>ms.map(m=>pp(p,k,m))),hd=Math.ceil(Math.max(0,...v.filter(x=>z(x)!=0).map(x=>mi(x).length))*SZ*.62)+10,mx=Math.max(0,...v),mn=Math.min(0,...v),g=hd*(mx-mn)/Math.max(PH-(mx>0&&mn<0?2:1)*hd,40);return{min:mn<0?mn-g:0,max:mx>0?mx+g:mn<0?0:1}};
  setTimeout(()=>{const sf=document.documentElement.classList.contains('dark')?'#000000':'#ffffff',
    /* valor do mês no MEIO da coluna (branco). Todas as colunas usam a MESMA letra: 10 px, ou 9 / 8 se a coluna for estreita (o maior tamanho em que o número de TODAS as colunas que comportam número cabe de lado a lado).
       Fica logo ACIMA da coluna (abaixo, se negativa), na cor do texto, quando a coluna é baixa demais, o ponto verde do acumulado cairia em cima dele (1º mês), o mês não rendeu nada ou nem a letra menor cabe na largura — para nunca sumir sobre o fundo.
       cx devolve a letra do número DESTA coluna se ele vai dentro dela (0 = vai fora); mede a coluna já calculada pelo gráfico (y/base/width), que é ~0,5 px mais baixa que a escala por causa da linha do zero */
    cx=c=>{const ch=c.chart,mt=ch.getDatasetMeta(c.datasetIndex),V=c.dataset.data,s=ch.scales.y,g=ch.ctx,
      ap=(i,f)=>{const e=mt.data[i];if(!e)return null;const p=e.getProps(['y','base','width'],true);return Math.abs(p.y-p.base)>=1.2*f&&Math.abs(s.getPixelForValue(ch.data.datasets[1].data[i])-(p.y+p.base)/2)>=8+.6*f?p.width:null};
     let z=0;g.save();for(const f of [10,9,8]){g.font='bold '+f+'px '+Chart.defaults.font.family;if(V.every((v,i)=>{const w=ap(i,f);return w===null||w>=g.measureText(mi(v)).width+2})){z=f;break}}g.restore();return z&&ap(c.dataIndex,z)!==null?z:0},
    ng=c=>c.dataset.data[c.dataIndex]<0;
   mk('dc7',{type:'bar',data:{labels:mm.map(x=>lab(x.m)),datasets:[
     {type:'bar',label:'Rendimento do mês',data:mm.map(x=>x.v),backgroundColor:RBR,borderRadius:{topLeft:4,topRight:4},maxBarThickness:56,order:1,datalabels:{...dl(),display:'auto',font:c=>({size:cx(c)||10,weight:'bold'}),anchor:c=>cx(c)?'center':ng(c)?'start':'end',align:c=>cx(c)?'center':ng(c)?'bottom':'top',offset:c=>cx(c)?0:9,color:c=>cx(c)?'#ffffff':cor(),textStrokeColor:sf,textStrokeWidth:c=>cx(c)?0:3}},
     {type:'line',label:'Acumulado no ano',data:mm.map(x=>x.ac),borderColor:G,backgroundColor:G,borderWidth:dk()?2:3,tension:0,pointRadius:5,pointHoverRadius:8,pointBackgroundColor:G,pointBorderColor:sf,pointBorderWidth:2,order:0,datalabels:{...dl(),align:'top',display:'auto'}}]},
    options:baseO({layout:{padding:{top:22,right:16}},onClick:(e,els)=>{if(!els.length)return;const x=mm[els[0].index];
      if(els[0].datasetIndex)dash.o2('Rendimento (Valor Bruto) · acumulado até '+lab(x.m),r=>RD(r)&&NA(r)&&mes(r[1])<=x.m,'I',1);else dash.o2('Rendimento (Valor Bruto) · '+lab(x.m),r=>RD(r)&&NA(r)&&mes(r[1])==x.m,'I',1)},
     plugins:{legend:{display:true,position:'top',align:'start',labels:{color:cor(),font:{size:10},boxWidth:10,boxHeight:10,padding:8}},datalabels:{display:false},tooltip:{callbacks:{label:c=>' '+c.dataset.label+': '+fr(c.raw)}}},
     scales:{x:{...NG,ticks:{color:cor()}},y:{display:false,beginAtZero:true,grace:'8%',...NG}}})});
   /* Pedido BF: um gráfico por conta; colunas = produto (CDB e COMPROMISSADA, cor fixa PC) × mês do Ano = SALDO aplicado ao fim do mês. Valor na vertical em cima de cada coluna (nunca se sobrepõe); zero não tem rótulo.
      O ponteiro pega a coluna mais próxima na horizontal (a área de clique é a altura toda); o clique abre os lançamentos do mês com a ponte "saldo antes + movimento = saldo" (botão "Acumulado" = tudo que compõe o saldo), a partir da aba INVESTIMENTO inteira ('J'), mesmo com outra Conta no filtro */
   ck.forEach((k,i)=>mk('dcc'+i,{type:'bar',data:{labels:ms.map(lab),datasets:AP2.map(p=>({label:p,data:ms.map(m=>pp(p,k,m)),backgroundColor:PC[p],borderRadius:{topLeft:4,topRight:4},maxBarThickness:34,
      datalabels:{...dl(v=>mi(v),SZ),display:c=>z(c.dataset.data[c.dataIndex])!=0,rotation:-90,anchor:'end',align:c=>c.dataset.data[c.dataIndex]<0?'bottom':'end',offset:2}}))},
     options:baseO({layout:{padding:{top:4,right:8}},interaction:{mode:'nearest',axis:'x',intersect:false},onClick:(e,els)=>{if(!els.length)return;const p=AP2[els[0].datasetIndex],m=ms[els[0].index];dash.os('Saldo aplicado · '+p+' · conta '+ctt(k)+' · '+lab(m),r=>r[2]==p&&ctk(r)==k,'J',[m],lab(m),'Saldo em '+p)},
      plugins:{legend:{display:true,position:'top',align:'start',labels:{color:cor(),font:{size:10},boxWidth:10,boxHeight:10,padding:8}},datalabels:{display:false},tooltip:{callbacks:{label:c=>' '+c.dataset.label+': '+fr(c.raw)}}},
      scales:{x:{...NG,ticks:{color:cor()}},y:{display:false,...lim(k),...NG}}})}))},0);
  return `<section class="card min-w-0"><h2 class="font-semibold mb-2">Rendimento Financeiro acumulado · Valor Bruto <span class="text-xs font-normal text-slate-500">· mês a mês em ${Y} · clique numa barra ou ponto para ver os lançamentos</span></h2><div class="relative h-72"><canvas id="dc7" role="img" aria-label="Rendimento financeiro bruto de cada mês e acumulado no ano de ${Y}"></canvas></div></section>
  <section class="grid grid-cols-1 gap-4" data-rc-graf>${ck.map((k,i)=>`<div class="card min-w-0" data-rc="${esc(k)}"><h2 class="font-semibold mb-2">${tl(k)} <span class="text-xs font-normal text-slate-500">· saldo aplicado por produto · ${Y}</span> <span class="font-normal">· total em <span data-rc-mes>${lab(zz)}</span>: <b class="tabular-nums" data-rc-tot>${fr(pos(k))}</b></span></h2><div class="overflow-x-auto"><div class="relative h-72" style="min-width:${ms.length*84}px"><canvas id="dcc${i}" role="img" aria-label="${esc('Saldo aplicado da conta '+ln(k)+' no fim de cada mês de '+Y+', por produto. Em '+lab(zz)+': '+AP2.map(p=>p+' '+fr(pp(p,k,zz))).join(', ')+'. Total: '+fr(pos(k)))}"></canvas></div></div></div>`).join('')}</section>
  <section class="card"><h2 class="font-semibold mb-2">Rendimentos por operação · Valor Bruto <span class="text-xs font-normal text-slate-500">· clique no valor para ver os lançamentos</span></h2>${tbl(hd,lin+tt+aa,0,{w:160,n:ms.length+1,min:160+(ms.length+1)*120})}</section>
  ${yr.length?'':`<p class="text-xs text-slate-500">Nenhum rendimento (natureza 1.0301 · RENDIMENTO RECEBIDO) lançado em <b>${Y}</b>${CT?' na conta <b>'+esc(CT)+'</b>':''}.</p>`}`}
 function render(){prepara();if(soFor())tab='for';VIEW.style.maxWidth=tab=='for'?'1900px':'';Object.values(CH).forEach(c=>c.destroy());CH={};VIEW.innerHTML=head()+(tab=='exe'?exe():tab=='pj'?pj():tab=='sal'?sal():tab=='ren'?ren():forn());if(tab=='for')fres();salObserva()}
 /* ---------- janela de lançamentos (drill-through) ---------- */
 function modal(h){let m=$$('dash-md');if(!m){m=document.createElement('div');m.id='dash-md';m.className='hidden fixed inset-0 z-[60] flex items-center justify-center p-3 bg-black/60';m.onclick=e=>{if(e.target===m)dash.cl()};document.body.appendChild(m);
   document.addEventListener('keydown',e=>{if(e.key=='Escape')dash.cl()})}m.innerHTML=h;m.classList.remove('hidden')}
 const dcols=['DATA','ORIGEM','TIPO','TÍTULO','PARCELA','FORNECEDOR / CLIENTE','HISTÓRICO','CATEGORIA','VALOR'];
 function openD(t,rows,st,cb){const so=l=>l.slice().sort((a,b)=>b[1].localeCompare(a[1])||Math.abs(b[5])-Math.abs(a[5]));DCUR={t,rows:so(rows),q:'',mode:'p',cb:!!cb,st:st?{...st,all:so(st.all)}:null};
  modal(`<div class="card w-full max-w-7xl flex flex-col" style="max-height:90vh"><div class="flex flex-wrap items-center gap-2 mb-3"><div class="mr-auto min-w-0"><h2 class="text-lg font-bold">${esc(t)}</h2><p id="dd-sub" class="text-xs text-slate-500"></p><p id="dd-br" class="text-xs text-slate-600 dark:text-slate-300 mt-1"></p></div>
   <div id="dd-tg" class="flex gap-1"></div><input id="dd-q" class="inp" placeholder="🔍 Filtrar lançamentos..." oninput="dash.dq(this.value)"><button class="btn2" onclick="dash.dx()">Excel</button><button class="btn" onclick="dash.cl()">Fechar ✕</button></div>
   <div class="overflow-auto" style="flex:1"><table class="w-full text-sm"><thead class="text-xs text-slate-500 text-left sticky top-0 bg-white dark:bg-black"><tr>${(cb?[...dcols.slice(0,8),'CONTA','BANCO','VALOR']:dcols).map(c=>`<th class="px-2 py-1.5 whitespace-nowrap ${c=='VALOR'?'text-right':''}">${c}</th>`).join('')}</tr></thead><tbody id="dd-body"></tbody></table></div></div>`);fillD()}
 function fillD(){const st=DCUR.st,ac=!!st&&DCUR.mode=='a',q=N(DCUR.q),cb=DCUR.cb,rs=(ac?st.all:DCUR.rows).filter(r=>!q||N([nome(r),r[3],cat(r),r[6],r[7],cb?r[9]+' '+bnk(r):''].join(' ')).includes(q));DCUR.view=rs;
  $$('dd-body').innerHTML=rs.map(r=>`<tr class="border-t border-slate-200 dark:border-slate-800"><td class="px-2 py-1 whitespace-nowrap">${brd(r[1])}</td><td class="px-2 py-1">${og(r)}</td><td class="px-2 py-1">${esc(r[6])}</td><td class="px-2 py-1">${esc(r[7])}</td><td class="px-2 py-1">${esc(r[8])}</td><td class="px-2 py-1">${esc(nome(r))}</td><td class="px-2 py-1">${esc(r[3])}</td><td class="px-2 py-1">${esc(cat(r))}</td>${cb?`<td class="px-2 py-1 whitespace-nowrap">${esc(r[9])}</td><td class="px-2 py-1 whitespace-nowrap">${esc(bnk(r))}</td>`:''}<td class="px-2 py-1 text-right whitespace-nowrap${neg(sv(r))}">${fm(sv(r))}</td></tr>`).join('')||`<tr><td colspan="${cb?11:9}" class="px-2 py-4 text-center text-slate-500">Nenhum lançamento.</td></tr>`;
  $$('dd-sub').textContent=rs.length+' lançamento(s) · total '+fr(rs.reduce((t,r)=>t+sv(r),0))+' (entradas +, saídas −)'+(st?(ac?' · acumulado até '+st.z:' · só o período filtrado'):'');
  const br=$$('dd-br'),tg=$$('dd-tg'),gp=st&&Math.abs(st.gap)>=.005;
  if(br)br.innerHTML=st?`${esc(st.n)} antes de ${st.a}: <b>${fr(st.ant)}</b> &nbsp;+&nbsp; movimento do período (${esc(st.P)}): <b>${fr(st.mov)}</b>${gp?' &nbsp;+&nbsp; meses não selecionados entre os dois: <b>'+fr(st.gap)+'</b>':''} &nbsp;=&nbsp; ${esc(st.n)} até ${st.z}: <b>${fr(st.fim)}</b>`:'';
  if(tg)tg.innerHTML=st&&(st.na||gp)?`<button class="${ac?'btn2':'btn'}" onclick="dash.dm('p')">Só o período (${DCUR.rows.length})</button><button class="${ac?'btn':'btn2'}" onclick="dash.dm('a')" title="Tudo que compõe o saldo, desde o início da base">Acumulado até ${st.z} (${st.all.length})</button>`:''}
 
 /* ---------- leitura da planilha ---------- */
 const iso=v=>v instanceof Date?(isNaN(v)?'':v.toISOString().slice(0,10)):(typeof v=='string'&&/^\d{5}(\.\d+)?$/.test(v.trim()))?iso(+v):typeof v=='number'?new Date(Math.round((v-25569)*864e5)).toISOString().slice(0,10):/^\d{2}\/\d{2}\/\d{4}/.test(String(v))?String(v).slice(0,10).split('/').reverse().join('-'):/^\d{4}-\d{2}-\d{2}/.test(String(v))?String(v).slice(0,10):'';
 const cn_=k=>N(k).replace(/[^a-z0-9]/g,''),
  AL={dtbaixa:'Dt Baixa',databaixa:'Dt Baixa',datadabaixa:'Dt Baixa',dtdabaixa:'Dt Baixa',dtpagamento:'Dt Baixa',datapagamento:'Dt Baixa',dtpagto:'Dt Baixa',
   totalbaixado:'Total Baixado',valorbaixado:'Total Baixado',vlrbaixado:'Total Baixado',vlbaixado:'Total Baixado',totalpago:'Total Baixado',
   valororiginal:'Valor Original',vlroriginal:'Valor Original',vloriginal:'Valor Original',valor:'Valor Original',
   natureza:'Natureza',historico:'Historico',nomeclifor:'NOME CLI/FOR',nomefornecedor:'NOME CLI/FOR',nomecliente:'NOME CLI/FOR',nomeforcli:'NOME CLI/FOR',
   tp:'TP',tipo:'TIPO',classificacao:'CLASSIFICACAO',numero:'Numero',prc:'Prc',contabanco:'Conta Banco',classeconta:'CLASSE CONTA'},
  rw=rs=>rs.map(r=>{const o={};Object.keys(r).forEach(k=>{const a=AL[cn_(k)];if(a&&!(a in o))o[a]=r[k];o[k]=r[k]});return o}),
  num=v=>{if(typeof v=='number')return v;let s=String(v==null?'':v).trim();if(!s)return NaN;const ng=/^\(.*\)$/.test(s)||/^-/.test(s);s=s.replace(/[^0-9.,]/g,'');
   if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf(',')>s.lastIndexOf('.')?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');else if(s.includes(','))s=s.replace(',','.');
   else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');const n=parseFloat(s);return isNaN(n)?NaN:ng?-Math.abs(n):n};
 function parse(wb){const sh=k=>wb.SheetNames.find(n=>N(n).includes(k)),js=n=>XLSX.utils.sheet_to_json(wb.Sheets[n],{defval:'',raw:true}),sp=sh('plano'),pl={},out=[],t=x=>String(x==null?'':x).trim(),inv=[],cta=[];
  const px={};if(sp)js(sp).forEach(r=>{const k=t(r['NATUREZA']),c=t(r['CATEGORIA']),f=t(r['CATEGORIA FLUXO DE CAIXA']);if(k)pl[k]=c;if(k&&f)px[k]=f});
  [['R','receb'],['P','pag']].forEach(([s0,k])=>{const n=sh(k);if(n)rw(js(n)).forEach(r=>{const d=iso(r['Dt Baixa']),v=r['Total Baixado'];if(!d||v===''||isNaN(num(v)))return;
   /* base de cálculo = colunas Dt Baixa (K), Total Baixado (R) e TIPO (Z). O TIPO dá o sentido: SAÍDA = pagamento (valor negativo), ENTRADA = recebimento; sem TIPO vale a aba de origem */
   const tpo=N(r['TIPO']),s=/^sai/.test(tpo)?'P':/^entr/.test(tpo)?'R':s0;
   out.push([s,d,t(r['NOME CLI/FOR']),t(r['Historico']).slice(0,120),t(r['Natureza']),Math.round(num(v)*100)/100,t(r['TP']),t(r['Numero']),t(r['Prc']),nc(r['Conta Banco']),'','',t(r['CLASSIFICACAO'])])})});
  if(!out.length)throw new Error('Não encontrei as abas "Contas a Receber (Realizado)" e "Contas a Pagar (Realizado)" com as colunas Dt Baixa e Total Baixado. Abas deste arquivo: '+wb.SheetNames.join(' | ')+'. '+[['receb'],['pag']].map(([k])=>{const n=sh(k);if(!n)return '';const rs=js(n),r0=rw(rs)[0]||{};return '['+n+'] colunas: '+Object.keys(rs[0]||{}).slice(0,12).join(' | ')+' · 1ª linha: Dt Baixa='+JSON.stringify(r0['Dt Baixa'])+', Total Baixado='+JSON.stringify(r0['Total Baixado'])+', Valor Original='+JSON.stringify(r0['Valor Original'])}).join(' ; '));
  const sc=sh('bancaria');if(sc)js(sc).forEach(r=>{const c=nc(r['CONTA']);if(c){const nk=Object.keys(r).find(k=>/nome|titular|apelido|descri|identific|entidade|finalidade/.test(N(k)));const ck=Object.keys(r).find(k=>/classe|tipo/.test(N(k)));cta.push({c,b:t(r['BANCO']),a:t(r['AGENCIA']),n:nk?t(r[nk]):'',k:ck?t(r[ck]):''})}});
  const cm={};[['receb'],['pag']].forEach(([k])=>{const n=sh(k);if(n)rw(js(n)).forEach(r=>{const c=nc(r['Conta Banco']),v=t(r['CLASSE CONTA']);if(c&&v)cm[c]=v})});cta.forEach((a,i)=>{if(!a.k)a.k=cm[a.c]||DK[i]||''});
  if(!cta.length)[...new Set(out.map(r=>r[9]).filter(Boolean))].forEach((c,i)=>cta.push({c,b:'',a:'',n:'',k:DK[i]||''}));
  const si=sh('investimento');if(si)rw(js(si)).forEach(r=>{const d=iso(r['Dt Baixa']),v=r['Total Baixado'];if(!d||v===''||isNaN(num(v)))return;
   const nt=t(r['Natureza']),h=t(r['Historico']),tp=N(r['TIPO']),cn=t(r['Conta Banco']),H=N(h),
    /* SENTIDO do movimento (é ele que dá o sinal do Aplicado): a coluna TIPO manda — ENTRADA = entra no produto (aplicação), SAÍDA = sai (resgate/vencimento).
       A Natureza (9.0102 = entrada · 9.0101 = saída) só decide quando o TIPO está vazio; sem os dois, vale o texto do histórico. 1.0301 = rendimento; 2.9905 = IR sobre resgate e 2.1006 = IOF sobre rendimentos (impostos retidos na própria aplicação) têm rótulo próprio.
       Antes a Natureza mandava e o TIPO era ignorado: uma aplicação lançada com Natureza 9.0101 e TIPO ENTRADA entrava NEGATIVA (derrubava o Aplicado). */
    sT=/^entr/.test(tp)?'ap':/^sai/.test(tp)?'rs':'',sN=nt=='9.0102'?'ap':nt=='9.0101'?'rs':'',
    kd=nt=='1.0301'?'rd':(nt=='2.9905'||nt=='2.1006')?'ir':sT||sN||(/rendim/.test(H)?'rd':/aplic/.test(H)?'ap':'rs'),
    /* fl = 1: o TIPO e a Natureza se contradizem (o painel seguiu o TIPO) — aparece na Conferência da aba Saldos */
    fl=(sT&&sN&&sT!=sN)||(kd=='rd'&&sT=='rs')||(kd=='ir'&&sT=='ap')?1:0,
    pc={'130105650':'COMPROMISSADA','1301056500':'CDB','013010565':'CONTAMAX','13010565':'CONTAMAX'}[cn]||'',pr=/compr/.test(H)?'COMPROMISSADA':/cdb/.test(H)?'CDB':/contamax|automatico/.test(H)?'CONTAMAX':pc||'CONTAMAX';
   inv.push([kd=='ap'||kd=='rd'?'R':'P',d,pr,h.slice(0,120),nt,Math.round(num(v)*100)/100,'INV','','',cn,nt=='2.1006'?'IOF sobre rendimentos':{ap:'Aplicação',rs:'Resgate',rd:'Rendimento',ir:'IR sobre resgate'}[kd],kd,pc,t(r['ID']),fl])});
  return{v:2,r:out,p:Object.keys(pl).length?pl:PL,x:Object.keys(px).length?px:PX,i:ivProd(inv),c:cta}}

 const TB='dashboard_dados',nv=()=>typeof sb_!='undefined'&&sb_?sb_:null;let NUV='',NST='';
 /* ---------- Projetado Engenharia (pedido AP) ----------
    Planilha da Engenharia (FLUXO_CAIXA_TECON_R6.xlsx, aba FLUXO 01): a linha 1 (células mescladas) traz a DATA de cada período e a linha 53, “SALDO ACUMULADO DO CONTRATO”, o saldo acumulado projetado — a partir da coluna K, até o fim do contrato.
    As duas linhas são achadas pelo TEXTO (“PERIODOS ==>” e “SALDO ACUMULADO DO CONTRATO”) e não só pelo número: se a Engenharia inserir uma linha, o número deixa de apontar para outro valor sem aviso.
    Cada coluna vira um ponto {c: coluna, d: data, m: AAAA-MM, v: saldo em reais, centavos exatos}. TODAS as colunas entram (K a AK, nada é fundido): se uma coluna traz o MESMO mês da anterior (na planilha a data de AK é a fórmula =AI1+31 e repete ago/2028 de AJ), ela é colocada no mês seguinte (set/2028) — o gráfico tem um ponto por coluna e a ordem das colunas manda.
    A linha das datas é a do rótulo “PERIODOS ==>”; sem o rótulo, vale a linha acima do saldo com mais datas (a partir da coluna K).
    DATAS: a planilha da Engenharia está no sistema de datas de 1904 (a marca vem em wb.Workbook.WBProps.date1904): K1 guarda 44742 e isso é 01/07/2026 — no sistema de 1900 seriam 01/07/2022. O número de série é convertido conforme a marca (célula já-data, ISO e dd/mm/aaaa não são afetados).
    A base é publicada em public.bases, chave projetado_engenharia (SQL supabase/projetado-engenharia.sql): quem publica é dash.publicar; quem lê é dash.ver. Ela só alimenta o gráfico da Visão executiva (card “Saldo total · real × Projetado Engenharia”, logo abaixo do gráfico da Distribuição Antecipada). */
 const CPE='projetado_engenharia',KEYPE='csd_dash_pe1';let PE=null,PEST='',PEOLD=false;   /* PEOLD: a base publicada é de uma versão anterior (datas lidas com 4 anos de erro): não é usada até a planilha ser reenviada. Só vale enquanto PE é null (o card dá preferência ao gráfico) e é refeito a cada leitura da nuvem */
 try{const s=JSON.parse(localStorage.getItem(KEYPE));if(s&&Array.isArray(s.p)&&s.p.length&&s.v>=2){PE=s;PEST=s.em||''}}catch(e){}
 const colL=i=>{let t='';for(i++;i>0;i=Math.floor((i-1)/26))t=String.fromCharCode(65+(i-1)%26)+t;return t},colN=t=>[...t].reduce((a,c)=>a*26+c.charCodeAt(0)-64,0)-1,
  peIso=(x,d94)=>{if(!x||x.v==null||x.v==='')return '';const v=x.v,p2=n=>String(n).padStart(2,'0');
   if(Object.prototype.toString.call(v)=='[object Date]')return isNaN(v)?'':v.getFullYear()+'-'+p2(v.getMonth()+1)+'-'+p2(v.getDate());
   if(typeof v=='number')return v>=20000&&v<80000?new Date(Math.round((Math.floor(v)-25569+(d94?1462:0))*864e5)).toISOString().slice(0,10):'';
   const t=String(v).trim(),a=t.match(/^(\d{4})-(\d{2})-(\d{2})/),b=t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);return a?a[1]+'-'+a[2]+'-'+a[3]:b?b[3]+'-'+p2(b[2])+'-'+p2(b[1]):''};
 function parsePE(wb){
  const d94=(v=>v===true||v===1||/^(1|true)$/i.test(String(v)))(wb&&wb.Workbook&&wb.Workbook.WBProps&&wb.Workbook.WBProps.date1904);   /* planilha no sistema de datas de 1904 (a da Engenharia é): o número de série da data vale 1462 dias a menos que no sistema de 1900 */
  const cx=(ws,r,c)=>ws[colL(c)+r],tx=x=>x&&x.v!=null?N(String(x.v)):'',ach=(ws,re,ate)=>{for(let r=1;r<=ate;r++)for(let c=0;c<10;c++)if(re.test(tx(cx(ws,r,c))))return r;return 0},
   nomes=wb.SheetNames||[],ord=nomes.filter(n=>/fluxo/.test(N(n))).concat(nomes.filter(n=>!/fluxo/.test(N(n))));
  for(const nm of ord){const ws=wb.Sheets[nm];if(!ws)continue;const lv=ach(ws,/saldo acumulado do contrato/,400);if(!lv)continue;
   const m=/:([A-Z]+)\d+$/.exec(ws['!ref']||''),fim=m?colN(m[1]):colN('AZ'),q=[],
    dts=r=>{const o=[];for(let c=10;c<=fim;c++){const i=peIso(cx(ws,r,c),d94);if(i)o.push(Date.parse(i))}return o},   /* datas da linha r, da coluna K em diante */
    mensal=o=>o.length>1&&o.every((t,i)=>!i||t>=o[i-1])&&(o[o.length-1]-o[0])/(o.length-1)/864e5>=25&&(o[o.length-1]-o[0])/(o.length-1)/864e5<=40;   /* sem o rótulo: linha de datas = crescente e com passo médio de ~1 mês (valores em reais que valham como número de série de data não passam) */
   let ld=ach(ws,/^periodos/,30);if(!ld||dts(ld).length<2){let b=1,ml=0;for(let r=1;r<lv;r++){const o=dts(r);if(o.length>b&&mensal(o)){b=o.length;ml=r}}ld=ml||ld||1}
   for(let c=10;c<=fim;c++){const d=cx(ws,ld,c),v=cx(ws,lv,c),di=peIso(d,d94),vz=!v||v.v==null||v.v==='',vn=!vz&&v.t!='e'&&typeof v.v=='number'&&isFinite(v.v)?v.v:null;   /* célula com erro (#REF!, #DIV/0!): o SheetJS a entrega como t:'e' com o CÓDIGO do erro em v — não é saldo */
    if(!di&&vz)continue;q.push({c:colL(c),di,vn,vz})}
   while(q.length&&q[q.length-1].vn==null&&q[q.length-1].vz)q.pop();   /* datas à frente sem valor ainda: não entram */
   const p=q.map(x=>{if(!x.di)throw new Error('a coluna '+x.c+' tem valor na linha '+lv+' mas não tem data na linha '+ld);
    if(x.vn==null)throw new Error('a coluna '+x.c+' tem a data '+brd(x.di)+' mas a linha '+lv+' não tem um número (confira se a célula não está com erro)');return{c:x.c,d:x.di,m:x.di.slice(0,7),v:r2(x.vn)}});
   if(!p.length)throw new Error('não achei períodos: datas na linha '+ld+' e valores na linha '+lv+' a partir da coluna K');
   p.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);return{v:2,ep:d94?1904:1900,aba:nm,ld,lv,p}}
  throw new Error('não achei a linha “SALDO ACUMULADO DO CONTRATO” (linha 53 da aba FLUXO 01) em nenhuma aba da planilha')}
 const nxM=m=>{let y=+m.slice(0,4),n=+m.slice(5)+1;if(n>12){y++;n=1}return y+'-'+String(n).padStart(2,'0')},
  pePts=x=>{const o=((x&&x.p)||[]).map(q=>({...q})).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:colN(a.c)-colN(b.c));let pm='';
   o.forEach(q=>{q.mo=q.m;if(pm&&q.m<=pm)q.m=nxM(pm);pm=q.m});return o};   /* um ponto por coluna; mês repetido (AJ e AK = ago/2028) → a coluna seguinte vai para o mês seguinte (mo = mês que a planilha traz). Também conserta base já publicada com AK em ago/2028 */
 /* linhas do gráfico: um mês por ponto, do primeiro mês da base (ou da projeção, o que vier antes) até o último da projeção (ou da base, o que vier depois), SEM buracos — o realizado aparece inteiro, mesmo o anterior ao início da projeção. Projetado = saldo acumulado da planilha no mês (null onde não há coluna). Real = saldo total daquele mês (mesma conta do filtro, sem o filtro de período): mês sem movimento na base herda o saldo anterior; antes do primeiro mês e depois do último mês da base não há real (a linha pára). ir = último mês com real, ip = último mês da projeção */
 function peData(){const pt=pePts(PE);if(!pt.length)return null;
  const sr=serie(),fm=sr.length?sr[0].m:'',lm=sr.length?sr[sr.length-1].m:'',pm={};pt.forEach(q=>{pm[q.m]=q});
  let a=pt[0].m,z=pt[pt.length-1].m;if(sr.length){if(fm<a)a=fm;if(lm>z)z=lm}
  const ms=[];for(let m=a;m<=z&&ms.length<1200;m=nxM(m))ms.push(m);
  let j=-1,ir=-1,ip=-1;
  const rows=ms.map((m,i)=>{let real=null;if(sr.length&&m>=fm&&m<=lm){while(j+1<sr.length&&sr[j+1].m<=m)j++;real=disponivel(sr[j]);ir=i}const q=pm[m];if(q)ip=i;return{m,proj:q?q.v:null,real}});
  return{rows,ir,ip,fim:rows[ip]}}
 async function lePE(){try{const r=await BASE.ler(CPE);if(r&&r.dados&&Array.isArray(r.dados.p)&&r.dados.p.length){PEST=r.atualizado_em;
   if(r.dados.v>=2){PE={...r.dados,arq:r.arquivo||'',em:r.atualizado_em};try{localStorage.setItem(KEYPE,JSON.stringify(PE))}catch(e){}}
   else{PE=null;PEOLD=true;try{localStorage.removeItem(KEYPE)}catch(e){}}}}catch(e){}}   /* v1 = publicada antes do pedido AS (lia as datas da planilha de 1904 como se fossem de 1900: 4 anos atrás) */
 /* envia a planilha: lê, mostra o gráfico na hora e publica para todos (⬆ Projetado Engenharia, só dash.publicar) */
 function ingPE(buf,orig){let x;
  try{x=parsePE(XLSX.read(buf,{type:'array'}))}catch(e){MSG='Erro ao ler a planilha do Projetado Engenharia: '+(e&&e.message||e);render();return}
  const pt=pePts(x),a=pt[0],z=pt[pt.length-1];
  const dup=pt.map((q,i)=>q.mo!=q.m?'a data da coluna '+q.c+' repete a da coluna '+pt[i-1].c+' ('+lab(q.mo)+'): o gráfico a mostra em '+lab(q.m):'').filter(Boolean);
  PE={...x,arq:orig,em:''};PEST='';try{localStorage.setItem(KEYPE,JSON.stringify(PE))}catch(e){}
  const M0='Projetado Engenharia: '+pt.length+' colunas lidas ('+a.c+' a '+z.c+', '+lab(a.m)+' a '+lab(z.m)+') de '+orig+' · saldo acumulado do contrato: '+lab(a.m)+' '+fr(a.v)+' → '+lab(z.m)+' '+fr(z.v)+(x.ep==1904?' · datas lidas no sistema de 1904 do arquivo':'')+(dup.length?' · ⚠ '+dup.join('; '):'')+'.';
  MSG=M0+' Publicando para todos…';render();
  BASE.gravar(CPE,x,orig).then(d=>{PE.em=d.atualizado_em;PEST=d.atualizado_em;try{localStorage.setItem(KEYPE,JSON.stringify(PE))}catch(e){}MSG=M0+' ✔ Publicado para todos os usuários.'})
   .catch(e=>{MSG=M0+' ⚠ Não publicou para os demais usuários: '+(e&&e.message||e)+' — se for a primeira vez, rode o SQL supabase/projetado-engenharia.sql no Supabase.'}).then(render)}
 /* Saldos, Saída · Fornecedores e Rendimento Financeiro entram sempre em "Todas as contas" (pedidos AB e BD); ao sair, a Conta volta para a que estava nas outras abas */
 function TODAS(k){return k=='sal'||k=='for'||k=='ren'}
 function aplica(x){HC=!!(x.f&&x.hc);RA=x.r;PL=x.p;PX=x.x;IV0=ivProd(ivFix(x.i));CTA=x.c||[];FMT=x.v||1;CT=CTA[0]?CTA[0].c:'';CTS=[];flt();if(TODAS(tab)){CTP=CT;CT='';flt()}lastPer();FC='';FS='';FK='';FQ=''}
 const fdh=s=>{const d=new Date(s);return isNaN(d)?'':d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})};
 /* Troca de base conforme a permissão: quem tem só “Somente a aba Saída · Fornecedores” trabalha com a cópia reduzida; o cache local da base COMPLETA é apagado desse navegador (não fica legível para esse usuário). */
 function prepara(){const m=soFor()?'solo':'full';if(m==MODO)return false;MODO=m;
  RA=[];IV0=[];PL={};PX={};CTA=[];FMT=0;HC=false;NST='';NUV='';SYNC='';PUB='';PD=null;SO=null;FO=null;FC='';FS='';FK='';FQ='';M='';MT={};OPEN={};CT='';CTP='';CTS=[];CTO=false;MSG='';tab=m=='solo'?'for':'exe';
  if(m=='solo'){PE=null;PEST='';try{localStorage.removeItem(KEY);localStorage.removeItem(KEYPE)}catch(e){}}
  const c=lerCache(m=='solo'?KEYF:KEY);if(c)aplica(c);else{flt();lastPer()}return true}
 /* a cópia reduzida: só os lançamentos de Fornecedores (regra FOR da aba), com o Plano de Naturezas e as contas só do que aparece neles; fe = carimbo da base completa de onde saiu (para saber se está em dia) */
 const subset=em=>{const rs=RA.filter(FOR),us=new Set(rs.map(r=>r[4])),cs=new Set(rs.map(r=>r[9])),pick=o=>{const p={};Object.keys(o||{}).forEach(k=>{if(us.has(k))p[k]=o[k]});return p};
  return{v:2,f:1,hc:HCV,fe:em,r:rs,p:pick(PL),x:pick(PX),c:CTA.filter((a,i)=>i==0||cs.has(a.c))}};
 /* publicação (admin): grava a cópia em public.bases; devolve '' se deu certo ou o motivo do erro */
 const pubF=async(sub,arq)=>{try{await BASE.gravar(CHF,sub,arq||'');return ''}catch(e){return (e&&e.message||String(e))+' — se for a primeira vez, rode o SQL supabase/dashboard-fornecedores.sql no Supabase'}};
 /* mantém a cópia em dia sozinho: quem pode publicar e abre o Dashboard compara o carimbo da cópia com o da base completa e, se estiver faltando ou velha, refaz a partir da base já carregada */
 async function sincF(em,arq){if(!PERM.tem('dash.publicar')||SYNC==em||PUB!=em)return;const sub=subset(em);
  try{const r=await BASE.ler(CHF);if(r&&r.dados&&r.dados.fe===em){SYNC=em;return}if(!(await pubF(sub,arq)))SYNC=em}catch(e){}}
 async function nuvem(){const c=nv();if(!c)return;prepara();const so=soFor(),pp=so?0:lePE();
  try{let data;if(so)data=await BASE.ler(CHF);else{const r=await c.from(TB).select('dados,arquivo,atualizado_em').eq('id',1).maybeSingle();if(r.error)throw r.error;data=r.data}await pp;
   if(data&&data.dados&&data.dados.r&&data.dados.r.length){NUV=fdh(data.atualizado_em)+(data.arquivo?' · '+data.arquivo:'');if(data.atualizado_em!=NST){NST=data.atualizado_em;aplica(data.dados);PUB=NST;try{localStorage.setItem(so?KEYF:KEY,JSON.stringify(data.dados))}catch(e){}}if(!so)sincF(data.atualizado_em,data.arquivo);render()}
   else if(!RA.length)render()}catch(e){MSG='Não consegui carregar a base publicada: '+(e.message||e)+'. Confira se o SQL supabase/'+(so?'dashboard-fornecedores':'dashboard-dados')+'.sql foi executado.';render()}}
 /* Atualização automática: quando o admin publica uma base nova, quem está com o Dashboard Financeiro aberto recebe sozinho (confere a cada 30 s e ao voltar para a aba do navegador; só baixa a base se o carimbo de publicação mudou) */
 const dashAberto=()=>!!document.querySelector('[data-view="dash"]:not(.hidden)');
 async function confere(){const c=nv();if(!c||document.hidden||!dashAberto())return;prepara();
  try{const{data}=soFor()?await c.from('bases').select('atualizado_em').eq('chave',CHF).maybeSingle():await c.from(TB).select('atualizado_em').eq('id',1).maybeSingle();
   if(data&&data.atualizado_em&&data.atualizado_em!=NST){const ant=NST;await nuvem();if(NST!=ant){MSG='🔄 Base atualizada automaticamente (publicada em '+NUV+').';render()}}}catch(e){}
  if(!soFor())try{const{data}=await c.from('bases').select('atualizado_em').eq('chave',CPE).maybeSingle();if(data&&data.atualizado_em&&data.atualizado_em!=PEST){await lePE();if(PEST==data.atualizado_em)render()}}catch(e){}}
 setInterval(confere,30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)confere()});
 /* Saída · Fornecedores: o fornecedor escolhido numa barra do gráfico sai clicando de novo na mesma barra, fora do gráfico (área sem controle: fundo, cartões, títulos) ou com Esc.
    Botões, campos, filtros, tabelas e a janela de lançamentos não desfazem. Dentro do gráfico, em cima de uma barra, quem trata é o onClick (o Chart.js o entrega depois que o clique já subiu até aqui). */
 const mdAberta=()=>{const m=$$('dash-md');return !!m&&!m.classList.contains('hidden')};
 document.addEventListener('click',e=>{
  if(tab!='for'||(!FS&&!FK)||VIEW.classList.contains('hidden')||mdAberta())return;const t=e.target;if(!t||!t.closest||!t.isConnected)return;
  if(t.id=='dc9')return;   /* gráfico SAÍDA POR MÊS: clicar nele (numa coluna ou no vazio) não tira o fornecedor escolhido */
  if(t.closest('button,a,input,select,textarea,label,summary,table,#dchips,#dash-md'))return;   /* janela de detalhe: clicar no fundo escuro dela (que a fecha) não pode tirar a classe nem o fornecedor escolhidos */
  FS='';FK='';refresh()});
 document.addEventListener('keydown',e=>{
  if(e.key!='Escape'||tab!='for'||(!FS&&!FK)||VIEW.classList.contains('hidden')||mdAberta())return;const a=document.activeElement;if(a&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName))return;FS='';FK='';refresh()});
 /* seletor de Conta da aba “Caixa Total x Projetado” (caixas de marcar): fecha ao clicar fora dele ou com Esc; clicar nas caixas não fecha (dá para marcar várias seguidas) */
 document.addEventListener('click',e=>{if(!CTO)return;const d=$$('dash-cts'),t=e.target;if(d&&d.open&&t&&t.isConnected&&!d.contains(t))d.open=false});
 document.addEventListener('keydown',e=>{if(e.key!='Escape'||!CTO)return;const d=$$('dash-cts');if(d&&d.open){d.open=false;const m=d.querySelector('summary');if(m)m.focus()}});
 function ing(buf,orig){try{const x=parse(XLSX.read(buf,{type:'array'}));aplica(x);PUB='';
   const sem=R.filter(r=>!PL[r[4]]).length;const cf=PERM.admin?confBanco(maxD().slice(0,7)):null;
   MSG=RA.length+' lançamentos + '+IV0.length+' de investimento lidos de '+orig+' (base até '+brd(maxD())+', conta '+(CT||'todas')+')'+(sem?' · '+sem+' sem natureza no Plano de Naturezas':'')+(cf&&(cf.solo.length||Math.abs(cf.dif)>=.005)?' · ⚠ a aba INVESTIMENTO fica '+dv(cf.dif)+': veja a Conferência na aba Saldos':'')+'.';
   try{localStorage.setItem(KEY,JSON.stringify(x))}catch(e){}
   const c=nv();if(c){const M0=MSG;MSG+=' Publicando para todos…';render();c.from(TB).upsert({id:1,dados:x,arquivo:orig}).select('atualizado_em').single().then(({data,error})=>{if(error){MSG=M0+' ⚠ Não publicou para os demais usuários: '+error.message;}else{NST=data.atualizado_em;PUB=NST;NUV=fdh(data.atualizado_em)+' · '+orig;MSG=M0+' ✔ Publicado para todos os usuários.';SYNC='';const em=data.atualizado_em;
    pubF(subset(em),orig).then(e=>{if(e)MSG+=' ⚠ A visão “Somente a aba Saída · Fornecedores” não foi publicada: '+e+'.';else SYNC=em;render()})}render()});return}
  }catch(e){MSG='Erro ao ler a planilha: '+e.message}render()}
 /* ---------- exportação Excel (formatada, tema azul do Consórcio) ---------- */
 const CLS={ent:'Entrada',sai:'Saída',inv:'Investimento',tr:'Transferência'},LNF='[>=1000000]#,##0.0,," Mi";[>=1000]#,##0," mil";#,##0',cut=(s,n)=>{s=String(s==null?'':s);return s.length>n?s.slice(0,n-1)+'…':s},sd_=m=>XR.serial(m+'-01'),
  subX=()=>{const sc=scope(),ms=sc.map(x=>x.m);return (CT?'Conta '+ctl(CT):'Todas as contas')+' · Período: '+(sc.length?(peOn()||sc.length==1?per(sc):(lab(ms[0])+' a '+lab(ms[ms.length-1]))):'—')+' · Base até '+(R.length||IV.length?brd(maxD()):'—')+' · Gerado em '+XR.hoje()};
 async function xl(){
  if(soFor())return xlF();
  try{
   const s=scope();if(!s.length){MSG='⚠ Não há dados no período selecionado para exportar.';render();return}
   const E=XR,c=E.C,ms=s.map(x=>x.m),k=kpis(),P=per(s),wb=XP.book({titulo:'Dashboard Financeiro · Fluxo de Caixa Realizado'}),sub=subX(),rod='Consórcio Santa Dulce · Dashboard Financeiro · Fluxo de Caixa Realizado',SBN='Saldo Bancário';
   const R0=wb.sheet('Resumo Executivo',{tab:c.navy,grid:false,sel:true,rod,zoom:90}),last=s[s.length-1];
   const rows=R.filter(r=>inS(r,ms)),fo=rows.filter(FOR),res=r2(k.ent-k.sai);

   /* ---- abas de dados ---- */
   /* Saldo Bancário: o CONSOLIDADO de cada conta (resultado final do período) fica logo abaixo do cabeçalho (linha 7); depois vem a evolução mensal de cada conta.
      Entram todas as contas do cadastro, independente da conta escolhida na tela. */
   const CT0=CT,AC=CTA.length?CTA:[{c:CT0,k:'',n:''}],GC=[],FD=[],cta=a=>ctl(a.c)||'Todas as contas';
   try{AC.forEach(a=>{CT=a.c;flt();const sc=scope();if(sc.length){GC.push({a,sc});sc.forEach(x=>FD.push(Object.assign({conta:cta(a)},x)))}})}finally{CT=CT0;flt()}
   const nC=GC.length,CONS=[];let off=8+nC; /* dados começam na linha 8 (cabeçalho na 7): consolidados primeiro, depois o detalhe mensal de cada conta */
   GC.forEach(g=>{const d1=off,d2=off+g.sc.length-1,f0=g.sc[0],l0=g.sc[g.sc.length-1];off=d2+1;
    CONS.push({cons:1,conta:'CONSOLIDADO ('+cta(g.a)+')',mt:g.sc.length==1?lab(f0.m):lab(f0.m)+' a '+lab(l0.m),d1,d2,si:f0.si,ent:sum(g.sc,'ent'),sai:sum(g.sc,'sai'),dinv:sum(g.sc,'dinv'),tr:sum(g.sc,'tr'),sf:l0.sf,inv:l0.inv})});
   const cf=fn=>(r,i,Lt,x)=>x.cons?fn(Lt,x):null,sm=q=>cf((Lt,x)=>`SUM(${Lt[q]}${x.d1}:${Lt[q]}${x.d2})`);
   const FM=E.dados(wb,SBN,{titulo:'Saldo bancário por conta · consolidado do período e evolução mensal',sub:sub.replace(/^[^·]*·/,'Contas: '+AC.length+' (todas as do cadastro) ·'),rod,rows:CONS.concat(FD),hh:34,fz:2,cent:1,cols:[
    {h:'CONTA',g:x=>x.conta,b:1,w:1,maxW:44},
    {h:'MÊS / PERÍODO',g:x=>x.cons?x.mt:sd_(x.m),nf:'mes',al:'center',k:'m'},
    {h:'SALDO INICIAL',g:x=>x.si,nf:'moedaZ',k:'si',f:cf((Lt,x)=>`${Lt.si}${x.d1}`)},
    {h:'ENTRADAS',g:x=>x.ent,nf:'moedaZ',k:'ent',c:c.grn,f:sm('ent')},
    {h:'SAÍDAS',g:x=>-x.sai,nf:'moedaZ',k:'sai',f:sm('sai')},
    {h:'APLICAÇÕES EM INVESTIMENTO',g:x=>-x.dinv,nf:'moedaZ',k:'apl',f:sm('apl')},
    {h:'TRANSFERÊNCIAS ENTRE CONTAS',g:x=>x.tr,nf:'moedaZ',k:'tr',f:sm('tr')},
    {h:'SALDO FINAL',g:x=>x.sf,nf:'moedaZ',k:'sf',b:1,f:(r,i,L,x)=>x.cons?`${L.sf}${x.d2}`:`${L.si}${r}+${L.ent}${r}+${L.sai}${r}+${L.apl}${r}+${L.tr}${r}`},
    {h:'INVESTIMENTO (POSIÇÃO NO FIM DO MÊS)',g:x=>x.inv,nf:'moedaZ',k:'inv',f:cf((Lt,x)=>`${Lt.inv}${x.d2}`)}]});
   if(FM.t.r1!=8)throw new Error('Layout da aba '+SBN+' mudou (1ª linha de dados = '+FM.t.r1+').');
   if(nC){FM.ws.fillR(FM.t.r1,2,FM.t.r1+nC-1,10,{fg:c.sky2,b:1,c:c.navy});FM.ws.fillR(FM.t.r1+nC-1,2,FM.t.r1+nC-1,10,{bb:['medium',c.navy]})}
   const LC=E.dados(wb,'Lançamentos',{titulo:'Lançamentos do período',sub,rod,rows:rows.slice().sort((a,b)=>a[1].localeCompare(b[1])||String(nome(a)).localeCompare(String(nome(b)),'pt')),fz:1,cent:1,cols:[
    {h:'DATA',g:r=>XP.serial(r[1]),nf:'data'},{h:'ORIGEM',g:r=>og(r)},{h:'CLASSE',g:r=>CLS[cls(r)]},{h:'TIPO',g:r=>r[6],al:'center'},{h:'TÍTULO',g:r=>r[7]},{h:'PARCELA',g:r=>r[8],al:'center'},
    {h:'FORNECEDOR / CLIENTE',g:r=>nome(r),maxW:42,w:1},{h:'HISTÓRICO',g:r=>r[3],maxW:52,w:1},{h:'CATEGORIA',g:r=>cat(r),maxW:30,w:1},{h:'NATUREZA',g:r=>r[4]},{h:'CONTA',g:r=>r[9]},
    {h:'VALOR (ENTRADA + / SAÍDA −)',g:r=>sv(r),nf:'moedaZ',tot:'sum',k:'v'}]});
   LC.t.rt&&LC.ws.put(LC.t.rt,2,'TOTAL (FILTRÁVEL)',{b:1,c:c.navy,fg:c.sky2,box:c.line,bt:['medium',c.navy],v:'center',ind:1});
   let SDS=null;
   if(IV.length){
    /* Saldos Investimentos: só o TOTAL de cada período (todos os produtos juntos) + o total do período inteiro, para ver como encerrou */
    const S=ivSerie(),tt=S.TOTAL.filter(b=>ms.includes(b.m));
    if(tt.length){
     SDS=E.dados(wb,'Saldos Investimentos',{titulo:'Saldos de investimentos · total por período',sub,rod,rows:tt,fz:1,cent:1,cols:[
      {h:'MÊS',g:x=>sd_(x.m),nf:'mes',al:'center',W:21},{h:'SALDO INICIAL',g:x=>x.si,nf:'moedaZ',k:'si',tot:{f:(rt,Lt,r1)=>`${Lt.si}${r1}`,v:tt[0].si}},{h:'APLICAÇÕES',g:x=>x.ap,nf:'moedaZ',k:'ap',tot:'sum'},{h:'RESGATES',g:x=>-x.rs,nf:'moedaZ',k:'rs',tot:'sum'},{h:'RENDIMENTOS',g:x=>x.rd,nf:'moedaZ',k:'rd',c:c.grn,tot:'sum'},{h:'IR E IOF',g:x=>-x.ir,nf:'moedaZ',k:'ir',tot:'sum'},
      {h:'SALDO FINAL (ENCERRAMENTO)',g:x=>x.sf,nf:'moedaZ',k:'sf',b:1,f:(r,i,L)=>`${L.si}${r}+${L.ap}${r}+${L.rs}${r}+${L.rd}${r}+${L.ir}${r}`,tot:{f:(rt,Lt,r1,r2)=>`${Lt.sf}${r2}`,v:tt[tt.length-1].sf}}]});
     SDS.t.rt&&SDS.ws.put(SDS.t.rt,2,'TOTAL DO PERÍODO',{b:1,c:c.navy,fg:c.sky2,box:c.line,bt:['medium',c.navy],v:'center',ind:1})
    }
    E.dados(wb,'Investimentos',{titulo:'Movimentação de investimentos',sub,rod,rows:IV.filter(r=>inS(r,ms)).sort((a,b)=>a[1].localeCompare(b[1])),fz:1,cent:1,cols:[
     {h:'DATA',g:r=>XP.serial(r[1]),nf:'data'},{h:'PRODUTO',g:r=>r[2],b:1},{h:'TIPO',g:r=>r[10]},{h:'HISTÓRICO',g:r=>r[3],maxW:56,w:1},{h:'NATUREZA',g:r=>r[4]},{h:'CONTA',g:r=>r[9]},{h:'VALOR (APLICAÇÃO + / RESGATE −)',g:r=>sv(r),nf:'moedaZ',tot:'sum'}]})
   }

   /* ================= RESUMO EXECUTIVO ================= */
   /* grade: colunas B e I largas (33) e C..H de 16,5 → os 5 cartões saem do mesmo tamanho (B | C-D | E-F | G-H | I) */
   [33,16.5,16.5,16.5,16.5,16.5,16.5,33].forEach((w,i)=>R0.width(2+i,w));
   let r=E.cab(R0,9,{titulo:'Resumo Executivo · Fluxo de Caixa Realizado',sub});
   const pct=(a,b)=>b?a/b:0;
   /* cartões · uma linha, nesta ordem: SALDO INICIAL · ENTRADAS · SAÍDAS · APLICADO EM INVESTIMENTOS · SALDO FINAL */
   /* ícones dos cartões: os mesmos da tela, desenhados em PNG (se o navegador não conseguir, o cartão sai só com o nome) */
   const ico=(k,bg,fg)=>new Promise(res=>{try{const sv=`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="24" fill="#${bg}"/><g transform="translate(24 24) scale(2)" fill="none" stroke="#${fg}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IP[k]}</g></svg>`,im=new Image();
    im.onload=()=>{try{const cv=document.createElement('canvas');cv.width=cv.height=96;cv.getContext('2d').drawImage(im,0,0,96,96);res(cv.toDataURL('image/png'))}catch(e){res(null)}};im.onerror=()=>res(null);im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(sv)}catch(e){res(null)}});
   const ICX=await Promise.all([['cofre','E0F2FE','0284C7'],['sobe','D1FAE5','059669'],['desce','FFE4E6','E11D48'],['cofrinho','FEF3C7','D97706'],['bandeira','E0E7FF','4F46E5']].map(a=>ico(...a)));
   const CD={lsz:10,lc:c.navy,lind:4,hs:[28,17,17,20]};
   /* faixa “DISPONIBILIDADES” sobre os dois últimos cartões (Aplicado e Saldo Final, colunas G a I) */
   R0.height(r,20);E.blk(R0,r,7,r,9,'DISPONIBILIDADES',{b:1,sz:10,c:'FFFFFF',fg:c.navy,h:'left',v:'center',ind:1},r,7,r,9,{l:['thin',c.navy],r:['thin',c.navy],t:['thin',c.navy],b:['thin',c.navy]});r++;
   E.kpi(R0,r,2,{...CD,w:1,label:'SALDO INICIAL',v:r2(s[0].sid),sub:'início de '+lab(s[0].m),cor:c.blue});
   E.kpi(R0,r,3,{...CD,w:2,label:'ENTRADAS',v:r2(k.ent),sub:rows.filter(x=>cls(x)=='ent').length+' lançamento(s) de recebimento',cor:c.grn});
   E.kpi(R0,r,5,{...CD,w:2,label:'SAÍDAS',v:r2(k.sai),sub:rows.filter(x=>cls(x)=='sai').length+' lançamento(s) de pagamento',cor:c.red,vc:c.red});
   E.kpi(R0,r,7,{...CD,w:2,label:'APLICADO EM INVESTIMENTOS',v:r2(last.ivn),sub:'posição ao fim de '+lab(last.m),cor:c.yel,vc:c.ink});
   const dsf=r2(last.sfd-s[0].sid); /* variação do saldo no período, em centavos exatos: sem variação não mostra seta nem sinal */
   E.kpi(R0,r,9,{...CD,w:1,label:'SALDO EM CAIXA',v:r2(last.sfd),sub:'fim de '+lab(last.m)+' · '+(dsf==0?'sem variação':(dsf>0?'▲ ':'▼ ')+fr(dsf)),cor:c.navy});
   [2,3,5,7,9].forEach((cc,i)=>{if(ICX[i])R0.image(ICX[i],r,cc,26,26,8,5)});
   r+=4;R0.height(r,10);r++;
   /* categorias e fornecedores (saídas a fornecedores) */
   const gc=(a,key)=>{const o={};a.forEach(x=>{const n=key(x),b=o[n]??={n:0,v:0,cats:{}};b.n++;b.v+=x[5];b.cats[cat(x)]=(b.cats[cat(x)]||0)+x[5]});Object.values(o).forEach(b=>b.v=r2(b.v));return o};
   const CO=gc(fo,cat),CL0=Object.entries(CO).map(([n,b])=>({cat:n,n:b.n,v:b.v})).sort((a,b)=>b.v-a.v);
   let CL=CL0;if(CL0.length>9){const rest=CL0.slice(8).reduce((a,x)=>({cat:'Demais categorias',n:a.n+x.n,v:r2(a.v+x.v)}),{cat:'Demais categorias',n:0,v:0});CL=CL0.slice(0,8).concat([rest])}
   const FO=gc(fo,nome),FL=Object.entries(FO).map(([n,b])=>({f:cut(n,40),fn:n,n:b.n,v:b.v,cat:Object.entries(b.cats).sort((a,b)=>b[1]-a[1])[0][0]})).sort((a,b)=>b.v-a.v).slice(0,10),F10=r2(FL.reduce((t,x)=>t+x.v,0));
   const EN=rows.filter(x=>cls(x)=='ent'&&tecon(x)),EO=gc(EN,nome),enT=r2(EN.reduce((t,x)=>t+x[5],0)),EL0=Object.entries(EO).map(([n,b])=>({f:cut(n,40),n:b.n,v:b.v})).sort((a,b)=>b.v-a.v);
   let EL=EL0;if(EL0.length>9){const rest=EL0.slice(8).reduce((a,x)=>({f:'Demais origens',n:a.n+x.n,v:r2(a.v+x.v)}),{f:'Demais origens',n:0,v:0});EL=EL0.slice(0,8).concat([rest])}

   /* gráficos (os quadros que os alimentam estão logo abaixo) */
   r=E.sec(R0,r,2,9,'Evolução mensal');const gA=r;r+=16;R0.height(r,10);r++;
   R0.brk(r);r=E.sec(R0,r,2,9,'Saídas por tipo');const gB=r;r+=18;R0.height(r,10);r++;
   const temPos=!!(SDS&&PR.some(p=>ivSerie()[p].filter(b=>ms.includes(b.m)).length&&Math.abs(ivSerie()[p].filter(b=>ms.includes(b.m)).slice(-1)[0].sf)>.005));
   R0.brk(r);r=E.sec(R0,r,2,9,temPos?'Entradas por origem e posição em investimentos':'Entradas por origem');const gC=r;r+=16;R0.height(r,10);r++;

   /* quadros: cada um fica inteiro na página — se não couber no que sobra, começa uma nova (altura estimada em pontos: título 21 + cabeçalho 30 + linhas + total 22 + respiro 15) */
   let PG=0;const CAP=560,fit=(n,h)=>{const t=88+n*h;if(PG&&PG+t>CAP){R0.brk(r);PG=0}PG+=t};
   R0.brk(r);fit(s.length,15);r=E.sec(R0,r,2,9,'Quadro · resumo mensal');
   const T1=E.tabela(R0,r,2,[{h:'MÊS',g:x=>lab(x.m),tot:'PERÍODO',b:1},{h:'SALDO INICIAL',g:x=>x.sid,nf:'moedaZ',k:'si',tot:{f:(rt,Lt,r1)=>`${Lt.si}${r1}`,v:s[0].sid}},{h:'ENTRADAS',g:x=>x.ent,nf:'moedaZ',tot:'sum',k:'ent',c:c.grn},{h:'SAÍDAS',g:x=>x.sai,nf:'moedaZ',tot:'sum',k:'sai'},
    {h:'RESULTADO',g:x=>x.ent-x.sai,nf:'moedaZ',k:'rs',b:1,f:(rr,i,Lt)=>`${Lt.ent}${rr}-${Lt.sai}${rr}`,tot:{f:(rt,Lt,r1,r2)=>`SUBTOTAL(109,${Lt.rs}${r1}:${Lt.rs}${r2})`,v:res}},{h:'APLICADO (POSIÇÃO)',g:x=>x.ivn,nf:'moedaZ',tot:{f:(rt,Lt,r1,r2)=>`G${r2}`,v:last.ivn}},
    {h:'SALDO EM CAIXA',g:x=>x.sfd,nf:'moedaZ',k:'sf',b:1,tot:{f:(rt,Lt,r1,r2)=>`${Lt.sf}${r2}`,v:last.sfd}}],s,{hh:30,cent:1});
   r=T1.end+1;

   fit(CL.length,15);r=E.sec(R0,r,2,9,'Quadro · saídas a fornecedores por categoria');
   const T2=E.tabela(R0,r,2,[{h:'CATEGORIA',g:x=>x.cat,tot:'TOTAL',b:1,w:1},{h:'Nº DE LANÇAMENTOS',g:x=>x.n,nf:'int',tot:'sum'},{h:'VALOR PAGO',g:x=>x.v,nf:'moedaZ',tot:'sum',k:'v'}],CL,{hh:30,cent:1});
   if(CL.length)R0.dataBar(T2.r1,4,T2.r2,4,'5B9BD5');r=T2.end+1;

   /* % = participação de cada fornecedor no total do próprio Top 10 (a coluna fecha em 100%); fórmula na planilha, valor em cache igual ao recalculado */
   fit(FL.length,27);r=E.sec(R0,r,2,9,'Quadro · maiores fornecedores');
   const FR0=r,T3=E.tabela(R0,r,2,[{h:'FORNECEDOR',g:x=>x.f,w:1,b:1,tot:'TOTAL (TOP '+FL.length+')'},{h:'Nº DE LANÇAMENTOS',g:x=>x.n,nf:'int',tot:'sum'},{h:'VALOR PAGO',g:x=>x.v,nf:'moedaZ',tot:'sum',k:'v'},
    {h:'% DO TOP '+FL.length,g:x=>pct(x.v,F10),nf:'pct0',k:'sh',f:(rr,i,Lt)=>`IF(SUM(${Lt.v}$${FR0+1}:${Lt.v}$${FR0+FL.length})=0,0,${Lt.v}${rr}/SUM(${Lt.v}$${FR0+1}:${Lt.v}$${FR0+FL.length}))`,tot:{f:(rt,Lt,r1,r2)=>`SUM(${Lt.sh}${r1}:${Lt.sh}${r2})`,v:F10?1:0}},
    {h:'CATEGORIA PRINCIPAL',g:x=>x.cat,w:1}],FL,{hh:30,cent:1});
   if(FL.length)R0.dataBar(T3.r1,5,T3.r2,5,'5B9BD5');r=T3.end+1;

   fit(EL.length,15);r=E.sec(R0,r,2,9,'Quadro · entradas por origem');
   const T4=E.tabela(R0,r,2,[{h:'ORIGEM DO RECEBIMENTO',g:x=>x.f,w:1,b:1,tot:'TOTAL'},{h:'Nº DE LANÇAMENTOS',g:x=>x.n,nf:'int',tot:'sum'},{h:'VALOR RECEBIDO',g:x=>x.v,nf:'moedaZ',tot:'sum',k:'v'}],EL,{hh:30,cent:1});
   if(EL.length)R0.dataBar(T4.r1,4,T4.r2,4,'5B9BD5');r=T4.end+1;

   let T5=null,PL5=[];
   if(temPos){
    const S=ivSerie(),mAll=S.TOTAL.map(b=>b.m),i0=mAll.indexOf(ms[0]),i1=mAll.indexOf(ms[ms.length-1]),furo=i0<0||i1<0||i1-i0!=ms.length-1; /* furo = há mês fora da seleção entre o primeiro e o último: saldo inicial + movimentos não fecha com o saldo final, então este vai como valor (o da tela), sem fórmula */
    PL5=PR.map(p=>{const a=S[p].filter(b=>ms.includes(b.m));return a.length?{p,si:a[0].si,ap:sum(a,'ap'),rs:sum(a,'rs'),rd:sum(a,'rd'),ir:sum(a,'ir'),sf:a[a.length-1].sf}:null}).filter(x=>x&&Math.abs(x.si)+Math.abs(x.ap)+Math.abs(x.rs)+Math.abs(x.rd)+Math.abs(x.ir)+Math.abs(x.sf)>.005);
    fit(PL5.length,15);r=E.sec(R0,r,2,9,'Quadro · posição dos investimentos');
    T5=E.tabela(R0,r,2,[{h:'PRODUTO',g:x=>x.p,b:1,tot:'TOTAL'},{h:'SALDO INICIAL',g:x=>x.si,nf:'moedaZ',tot:'sum',k:'si'},{h:'APLICAÇÕES',g:x=>x.ap,nf:'moedaZ',tot:'sum',k:'ap'},{h:'RESGATES',g:x=>-x.rs,nf:'moedaZ',tot:'sum',k:'rs'},{h:'RENDIMENTOS',g:x=>x.rd,nf:'moedaZ',tot:'sum',k:'rd',c:c.grn},{h:'IR E IOF',g:x=>-x.ir,nf:'moedaZ',tot:'sum',k:'ir'},
     {h:'SALDO FINAL',g:x=>x.sf,nf:'moedaZ',tot:'sum',k:'sf',b:1,f:furo?null:(rr,i,Lt)=>`${Lt.si}${rr}+${Lt.ap}${rr}+${Lt.rs}${rr}+${Lt.rd}${rr}+${Lt.ir}${rr}`}],PL5,{hh:30,cent:1});r=T5.end+1
   }

   s.forEach((x,i)=>R0.put(T1.r1+i,11,disponivel(x),{nf:'moedaZ'}));R0.width(11,24);R0.put(T1.r1-1,11,'SALDO DISPONÍVEL',{b:1});
   /* gráficos */
   R0.chart({kind:'col',title:'Entradas × Saídas (colunas) e Saldo Disponível (linha)',r1:gA,c1:2,r2:gA+15,c2:9,cats:{sh:R0,r1:T1.r1,c1:2,r2:T1.r2,c2:2},legend:'b',lnf:LNF,vnf:LNF,asz:800,
    series:[{name:'Entradas',vals:{sh:R0,r1:T1.r1,c1:4,r2:T1.r2,c2:4},color:c.blue,labels:true,lsz:800},{name:'Saídas',vals:{sh:R0,r1:T1.r1,c1:5,r2:T1.r2,c2:5},color:c.yel,labels:true,lsz:800},{name:'Saldo Disponível',vals:{sh:R0,r1:T1.r1,c1:11,r2:T1.r2,c2:11},type:'line',axis:2, color:c.navy,labels:true,lsz:800}]});
   if(CL.length)R0.chart({kind:'bar',title:'Saídas a fornecedores por categoria',r1:gB,c1:2,r2:gB+17,c2:5,cats:{sh:R0,r1:T2.r1,c1:2,r2:T2.r2,c2:2},vnf:LNF,asz:800,gap:40,legend:null,series:[{name:'Valor pago',vals:{sh:R0,r1:T2.r1,c1:4,r2:T2.r2,c2:4},color:c.blue,labels:true,lnf:LNF,lsz:800}]});
   if(FL.length)R0.chart({kind:'bar',title:'Maiores fornecedores (top '+FL.length+')',r1:gB,c1:6,r2:gB+17,c2:9,cats:{sh:R0,r1:T3.r1,c1:2,r2:T3.r2,c2:2},vnf:LNF,asz:800,gap:40,legend:null,series:[{name:'Valor pago',vals:{sh:R0,r1:T3.r1,c1:4,r2:T3.r2,c2:4},color:c.navy,labels:true,lnf:LNF,lsz:800}]});
   if(EL.length)R0.chart({kind:'bar',title:'Entradas por origem',r1:gC,c1:2,r2:gC+15,c2:temPos?5:9,cats:{sh:R0,r1:T4.r1,c1:2,r2:T4.r2,c2:2},vnf:LNF,asz:800,gap:40,legend:null,series:[{name:'Valor recebido',vals:{sh:R0,r1:T4.r1,c1:4,r2:T4.r2,c2:4},color:c.verde,labels:true,lnf:LNF,lsz:800}]});
   /* posição dos investimentos: barras horizontais, uma cor por produto, com o valor em cada barra */
   if(T5&&T5.r2>=T5.r1){const COLP={CDB:c.blue,COMPROMISSADA:c.navy,CONTAMAX:c.yel};
    R0.chart({kind:'bar',title:'Posição em investimentos por produto',r1:gC,c1:6,r2:gC+15,c2:9,cats:{sh:R0,r1:T5.r1,c1:2,r2:T5.r2,c2:2},vnf:LNF,asz:900,gap:45,legend:null,vmax:Math.max(1,...PL5.map(x=>x.sf))*1.45, /* folga à direita para o rótulo do valor caber dentro do quadro */
     series:[{name:'Saldo final',vals:{sh:R0,r1:T5.r1,c1:8,r2:T5.r2,c2:8},color:c.blue,colors:PL5.map(x=>COLP[x.p]||c.blue),labels:true,lnf:'"R$" #,##0',lsz:900}]})}
   await saveAs('dashboard_financeiro.xlsx',await wb.save())
  }catch(e){MSG='⚠ Não consegui gerar o Excel: '+(e.message||e);render()}
 }
 /* Excel de quem tem só “Somente a aba Saída · Fornecedores”: três abas com o que ele enxerga (lançamentos, por categoria e por fornecedor), respeitando os filtros da tela */
 async function xlF(){
  try{
   const s=scope();if(!s.length){MSG='⚠ Não há dados no período selecionado para exportar.';render();return}
   const E=XR,ms=s.map(x=>x.m),q=r=>!FQ||N(nome(r)+' '+r[3]).includes(N(FQ)),
    ks=abcKs(R.filter(r=>FOR(r)&&inS(r,ms)&&q(r)&&(!FC||cat(r)==FC))),af=R.filter(r=>FOR(r)&&inS(r,ms)&&q(r)&&(!FC||cat(r)==FC)&&(!FS||nome(r)==FS)&&(!ks||ks.has(nome(r)))).sort((a,b)=>a[1].localeCompare(b[1])||String(nome(a)).localeCompare(String(nome(b)),'pt'));
   if(!af.length){MSG='⚠ Nenhum lançamento para os filtros atuais: não há o que exportar.';render();return}
   const fl=[FC?'Categoria: '+FC:'',FS?'Fornecedor: '+FS:'',FK?'Classe ABC: '+FK:'',FQ?'Busca: “'+FQ+'”':''].filter(Boolean),sub=subX()+(fl.length?' · '+fl.join(' · '):''),
    wb=XP.book({titulo:'Dashboard Financeiro · Saída · Fornecedores'}),rod='Consórcio Santa Dulce · Dashboard Financeiro · Saída · Fornecedores',
    ag=f=>{const o={};af.forEach(r=>{const k=f(r),b=o[k]??={t:0,n:0,m:{},c:{}},m=mes(r[1]),c=cat(r);b.t+=r[5];b.n++;b.m[m]=(b.m[m]||0)+r[5];b.c[c]=(b.c[c]||0)+r[5]});return o};
   E.dados(wb,'Lançamentos',{titulo:'Saída · Fornecedores · lançamentos',sub,rod,rows:af,fz:1,cent:1,cols:[
    {h:'DATA DO PAGAMENTO',g:r=>XP.serial(r[1]),nf:'data',tot:'TOTAL'},{h:'FORNECEDOR',g:r=>nome(r),maxW:42,w:1,b:1},{h:'CATEGORIA SERVIÇO',g:r=>cat(r),maxW:30,w:1},{h:'TIPO',g:r=>r[6],al:'center'},{h:'TÍTULO',g:r=>r[7]},{h:'PARCELA',g:r=>r[8],al:'center'},
    {h:'HISTÓRICO',g:r=>r[3],maxW:52,w:1},{h:'CONTA',g:r=>r[9]},{h:'VALOR PAGO (SAÍDA −)',g:r=>sv(r),nf:'moedaZ',tot:'sum'}]});
   const CA=ag(cat),cs=Object.keys(CA).sort((a,b)=>a.localeCompare(b,'pt'));
   E.dados(wb,'Por categoria',{titulo:'Saída · Fornecedores · por categoria de serviço',sub,rod,rows:cs.map(k=>({k,...CA[k]})),fz:1,cent:1,cols:[{h:'CATEGORIA TIPO',g:x=>x.k,b:1,w:1,maxW:40,tot:'TOTAL'}]
    .concat(ms.map(m=>({h:lab(m).toUpperCase(),g:x=>r2(-(x.m[m]||0)),nf:'moedaZ',tot:'sum'}))).concat([{h:'TOTAL',g:x=>r2(-x.t),nf:'moedaZ',b:1,tot:'sum'}])});
   const FO=ag(nome),fs=Object.keys(FO).sort((a,b)=>FO[b].t-FO[a].t||a.localeCompare(b,'pt'));
   E.dados(wb,'Por fornecedor',{titulo:'Saída · Fornecedores · por fornecedor',sub,rod,rows:fs.map(f=>({f,...FO[f],cat:Object.entries(FO[f].c).sort((a,b)=>b[1]-a[1])[0][0]})),fz:1,cent:1,cols:[
    {h:'FORNECEDOR',g:x=>x.f,b:1,w:1,maxW:46,tot:'TOTAL'},{h:'CATEGORIA PRINCIPAL',g:x=>x.cat,w:1,maxW:30},{h:'Nº DE LANÇAMENTOS',g:x=>x.n,nf:'int',tot:'sum'},{h:'VALOR PAGO (SAÍDA −)',g:x=>r2(-x.t),nf:'moedaZ',b:1,tot:'sum'}]});
   await saveAs('saida_fornecedores.xlsx',await wb.save())
  }catch(e){MSG='⚠ Não consegui gerar o Excel: '+(e.message||e);render()}
 }
 async function dx(){
  if(!DCUR)return;
  try{
   const E=XR,c=E.C,rs=(DCUR.view||DCUR.rows),tt=DCUR.t+(DCUR.st&&DCUR.mode=='a'?' · acumulado até '+DCUR.st.z:''),wb=XP.book({titulo:'Lançamentos · '+tt}),rod='Consórcio Santa Dulce · Dashboard Financeiro · Lançamentos';
   E.dados(wb,'Lançamentos',{titulo:tt,sub:subX()+(DCUR.q?' · Filtro: “'+DCUR.q+'”':''),rod,rows:rs,fz:1,cent:1,cols:[
    {h:'DATA',g:r=>XP.serial(r[1]),nf:'data',tot:'TOTAL'},{h:'ORIGEM',g:r=>og(r)},{h:'TIPO',g:r=>r[6],al:'center'},{h:'TÍTULO',g:r=>r[7]},{h:'PARCELA',g:r=>r[8],al:'center'},{h:'FORNECEDOR / CLIENTE',g:r=>nome(r),maxW:42,w:1},{h:'HISTÓRICO',g:r=>r[3],maxW:52,w:1},{h:'CATEGORIA',g:r=>cat(r),maxW:30,w:1},
    ...(DCUR.cb?[{h:'CONTA',g:r=>String(r[9]==null?'':r[9]),al:'center'},{h:'BANCO',g:r=>bnk(r),al:'center'}]:[]),
    {h:'VALOR (ENTRADA + / SAÍDA −)',g:r=>sv(r),nf:'moedaZ',tot:'sum'}]});
   await saveAs('lancamentos_fluxo_caixa.xlsx',await wb.save())
  }catch(e){MSG='⚠ Não consegui gerar o Excel: '+(e.message||e);const m=$$('dash-md');if(m)m.classList.add('hidden');render()}
 }
 /* Pedido BD · tema: os gráficos são canvas e guardam as cores de quando foram desenhados; ao trocar claro/escuro (setTheme, em main.js, só liga/desliga a classe "dark" da página) o painel aberto se redesenha NA HORA,
    sem a animação e no mesmo ponto da rolagem. Com o Dashboard fechado nada é feito: show() já desenha com o tema em vigor. quieto = desenha sem animação (a flag NOA só vale até o fim desta rodada, que cria os gráficos) */
 const quieto=f=>{NOA=true;try{f()}finally{setTimeout(()=>{NOA=false},0)}};
 try{let TEMA=dk();new MutationObserver(()=>{const d=dk();if(d===TEMA)return;TEMA=d;if(VIEW.classList.contains('hidden'))return;const y=window.scrollY;quieto(render);window.scrollTo(0,y)}).observe(document.documentElement,{attributes:true,attributeFilter:['class']})}catch(e){}
 const refresh=()=>{if(tab=='for'){const e=$$('dfc');if(e)e.value=FC;const f=$$('dfs');if(f)f.value=FS;fres()}else render()};
 CT=CTA[0]?CTA[0].c:'';CTP=CT;flt();lastPer();
 /* LEITOR do Realizado x Projetado (pedido CN) — SOMENTE LEITURA, não desenha nada nem muda filtro, aba ou conta do Dashboard. Usa as MESMAS regras do relatório: cls() (o que é entrada, saída, investimento e transferência),
    tecon()/nome() (o cliente), FOR() (o critério da aba Saída · Fornecedores: coluna CLASSIFICACAO = FORNECEDORES, ou a regra por categoria/natureza se a base não tiver a coluna) e cat() (categoria pelo Plano de Naturezas).
    Carrega a base como o Dashboard (cache do navegador; sem base na memória baixa a publicada; com base, só confere o carimbo) e devolve valores em R$ já arredondados em centavos.
    PEDIDO CO (V74): o realizado deixou de ser o Caixa Total. Quem chama (realizado_projetado.js) passa o que vale: o = { cliente, contas }.
      ENTRADAS = lançamentos de entrada (cls = 'ent') só do cliente informado (o mesmo critério do quadro de entradas “TECON SALVADOR S/A” deste relatório: nome sem acento, caixa e pontuação), em qualquer conta;
      SAÍDAS   = só o que a aba Saída · Fornecedores conta (FOR), e só das contas informadas (o código da conta é comparado só pelos dígitos, sem zeros à esquerda). Sem cliente ou sem contas, o filtro correspondente não se aplica.
    Devolve { ok, vazio, ate: última data da base, em: publicada em, meses: { 'AAAA-MM': { ent, sai, nEnt, nSai } }, cats: { 'AAAA-MM': { categoria: saída } }, plano: [categorias do Plano],
              lanc: [{ t: 'ent'|'sai', m: 'AAAA-MM', d: data, f: cliente/fornecedor, h: histórico, ti: título, pa: parcela, tp: TP, c: categoria do Plano, co: conta, bk: banco, v: valor da base }] (pedido CT · V79: os lançamentos contados acima),
              fonte: { cliente, contas: [{ c, achou: tem lançamento nessa conta na base }], nEnt: nº de entradas do cliente na base, nSai: nº de saídas de fornecedores nas contas, hcv: a base tem a coluna CLASSIFICACAO },
              saldos: { 'AAAA-MM': { conta: “= CAIXA TOTAL” da aba Saldos (conta corrente + Contamax + Aplicado) ao fim do mês } } (pedido CY · V84, CAIXA TOTAL desde o CZ · V85: do 1º ao último mês da base, só as contas que têm lançamento na base; independe do cliente e do filtro de saídas) }.
    Os meses são os que a base cobre (mesma lista do relatório). Sem permissão do dashboard ou com erro, { ok:false, erro/motivo }. */
 async function rxpCarga(c){const r=await c.from(TB).select('dados,arquivo,atualizado_em').eq('id',1).maybeSingle();if(r.error)throw r.error;const d=r.data;
  if(d&&d.dados&&d.dados.r&&d.dados.r.length&&d.atualizado_em!=NST){NST=d.atualizado_em;NUV=fdh(d.atualizado_em)+(d.arquivo?' · '+d.arquivo:'');aplica(d.dados);PUB=NST;try{localStorage.setItem(KEY,JSON.stringify(d.dados))}catch(e){}}}
 async function rxpLe(o){
  if(soFor())return{ok:false,motivo:'fornecedores'};
  o=o||{};prepara();const c=nv();let erro='';
  if(c)try{if(!RA.length)await rxpCarga(c);else{const q=await c.from(TB).select('atualizado_em').eq('id',1).maybeSingle();if(q.error)throw q.error;if(q.data&&q.data.atualizado_em&&q.data.atualizado_em!=NST)await rxpCarga(c)}}catch(e){erro=e&&e.message||String(e)}
  if(!RA.length)return erro?{ok:false,erro}:{ok:true,vazio:true};
  const r0=R,i0=IV;R=RA.slice();IV=IV0.slice();
  try{const kc=s=>N(s).replace(/[^a-z0-9]/g,''),cli=o.cliente?kc(o.cliente):'',cts=(o.contas||[]).map(nc).filter(Boolean),
    okE=r=>cls(r)=='ent'&&(!cli||kc(nome(r))==cli),okS=r=>FOR(r)&&(!cts.length||cts.includes(nc(r[9]))),
    meses={},cats={},achou={},lanc=[];let nEnt=0,nSai=0;
   /* pedido CT · V79: os lançamentos que formam esses valores (para clicar no Realizado e ver a tabela): só os que a regra acima contou, com a categoria do Plano e o banco da conta. v = valor como está na base (positivo; entrada soma, saída subtrai) */
   const lc=(r,t,m)=>lanc.push({t,m,d:r[1],f:nome(r),h:r[3],ti:r[7],pa:r[8],tp:r[6],c:cat(r),co:r[9],bk:bnk(r),v:r[5]});
   R.concat(IV).forEach(r=>{meses[mes(r[1])]??={ent:0,sai:0,nEnt:0,nSai:0}});
   R.forEach(r=>{const m=mes(r[1]),b=meses[m],k=nc(r[9]);if(cts.includes(k))achou[k]=true;
    if(okE(r)){b.ent+=r[5];b.nEnt++;nEnt++;lc(r,'ent',m)}
    else if(okS(r)){b.sai+=r[5];b.nSai++;nSai++;const g=cats[m]??={},t=cat(r);g[t]=(g[t]||0)+r[5];lc(r,'sai',m)}});
   Object.values(meses).forEach(b=>{b.ent=r2(b.ent);b.sai=r2(b.sai)});
   Object.values(cats).forEach(g=>Object.keys(g).forEach(k=>{g[k]=r2(g[k])}));
   /* pedido CY · V84 / CZ · V85: o saldo de cada conta ao fim de cada mês, o mesmo número da coluna “= CAIXA TOTAL” da aba Saldos (CONTA CORRENTE = soma de TODOS os lançamentos da conta, entradas, saídas, aplicações e transferências, desde o começo da base,
      + a posição do CONTAMAX + o APLICADO em CDB e Compromissada: toda linha da aba INVESTIMENTO da conta, na mesma regra do prefixo da conta; o pedido CZ trocou o “= SALDO EM C/C” da V84 por este, porque o que está investido também é caixa do Consórcio). Independe do filtro Conta e do período da tela; vem em centavos inteiros (a soma de decimais em ponto flutuante deixa resíduo). Todos os meses do 1º ao último da base (mês sem lançamento repete o anterior);
      conta sem nenhum lançamento na base fica de fora (não tem saldo a mostrar). O último mês vai até a última data da base. */
   const saldos={},ck=[...new Set(cts)],mk=Object.keys(meses).sort(),prox=m=>m.slice(5)=='12'?(+m.slice(0,4)+1)+'-01':m.slice(0,5)+String(+m.slice(5)+1).padStart(2,'0');
   if(mk.length&&ck.length){const nt={},ac={};ck.forEach(k=>{nt[k]={};ac[k]=0});
    RA.forEach(r=>{const g=nt[nc(r[9])];if(g){const m=mes(r[1]);g[m]=(g[m]||0)+Math.round(sv(r)*100)}});
    IV0.forEach(r=>{const c=nc(r[9]);ck.forEach(k=>{if(c.startsWith(k)){const m=mes(r[1]);nt[k][m]=(nt[k][m]||0)+Math.round(sv(r)*100)}})});
    for(let m=mk[0];m<=mk[mk.length-1];m=prox(m)){const q={};ck.forEach(k=>{ac[k]+=nt[k][m]||0;if(achou[k])q[k]=r2(ac[k]/100)});saldos[m]=q}}
   return{ok:true,vazio:false,ate:maxD(),em:NUV,meses,cats,lanc,saldos,plano:[...new Set(Object.values(PL).filter(Boolean))],erro,
    fonte:{cliente:o.cliente||'',contas:(o.contas||[]).map(x=>({c:x,achou:!!achou[nc(x)]})),nEnt,nSai,hcv:!!HCV}}}
 finally{R=r0;IV=i0}}
 /* LEITOR da Prestação de Contas (pedido DB · V87) — SOMENTE LEITURA, não desenha nada nem muda filtro, aba ou conta do Dashboard. Devolve os pagamentos (origem Pagar) do tipo PA = adiantamento, de TODAS as contas,
    para o módulo Prestação de Contas oferecer o vínculo de cada PA a quem recebeu o adiantamento (o FORNECEDOR da linha). Carrega a base como o rxp() (cache do navegador; sem base baixa a publicada; com base, só confere o carimbo)
    e exige a base completa (dash.ver): quem só tem “Somente a aba Saída · Fornecedores” recebe { ok:false, motivo:'fornecedores' }. Mesmo título + parcela + conta em mais de uma linha vira UMA (valores somados, data da primeira).
    Devolve { ok, vazio, ate: última data da base, em: publicada em, lanc: [{ d: data AAAA-MM-DD, f: fornecedor, h: histórico, ti: título, pa: parcela, co: conta, bk: banco, v: valor em R$ (positivo) }] }. Sem permissão ou com erro, { ok:false, erro }. */
 async function paLe(){
  if(soFor())return{ok:false,motivo:'fornecedores'};
  prepara();const c=nv();let erro='';
  if(c)try{if(!RA.length)await rxpCarga(c);else{const q=await c.from(TB).select('atualizado_em').eq('id',1).maybeSingle();if(q.error)throw q.error;if(q.data&&q.data.atualizado_em&&q.data.atualizado_em!=NST)await rxpCarga(c)}}catch(e){erro=e&&e.message||String(e)}
  if(!RA.length)return erro?{ok:false,erro}:{ok:true,vazio:true};
  const t=x=>String(x==null?'':x).trim(),m=new Map();
  RA.forEach(r=>{if(r[0]!='P'||N(t(r[6]))!='pa')return;const k=t(r[7]).toLowerCase()+'|'+t(r[8]).toLowerCase()+'|'+nc(r[9]),x=m.get(k);
   if(x){x.v=r2(x.v+r[5]);if(r[1]<x.d)x.d=r[1]}else m.set(k,{d:r[1],f:nome(r),h:t(r[3]),ti:t(r[7]),pa:t(r[8]),co:t(r[9]),bk:bnk(r),v:r2(r[5])})});
  const lanc=[...m.values()].filter(x=>x.v>0).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:a.ti<b.ti?-1:a.ti>b.ti?1:0);
  return{ok:true,vazio:false,ate:maxD(),em:NUV,lanc,erro}}
 window.dash={rxp:rxpLe,pa:paLe,confere,abc:abcCalc,sm(){SUPALL=!SUPALL;const y=window.scrollY;quieto(refresh);window.scrollTo(0,y)},show(){render();nuvem()},pronto(){prepara()},t(x){if(soFor()&&x!='for')return;CTO=false;if(TODAS(x)&&!TODAS(tab)){CTP=CT;CT='';flt()}else if(TODAS(x)&&x!=tab){CT='';flt()}else if(!TODAS(x)&&TODAS(tab)){CT=CTP;flt()}MT[tab]=M;M=x in MT?MT[x]:(tab=x,dM());tab=x;render()},
  /* Visão executiva · período De/Até: pd = lista De/Até · pdp = atalhos (all = todos os meses, pad = padrão) · pm = mês do cabeçalho da tabela (1 mês; de novo volta) · ord = ordenar a tabela pelo valor da coluna */
  pd(k,v){const t=PER.set(pdNow(),k,v);PD=PER.igual(t,pdPad())?null:t;render()},
  pdp(a){const ms=allM(),t=a=='all'&&ms.length?{de:ms[0],ate:ms[ms.length-1]}:null;PD=t&&!PER.igual(t,pdPad())?t:null;render()},
  ord(c){SO=!SO||SO.c!=c?{c,d:1}:SO.d>0?{c,d:-1}:null;render();Array.from(VIEW.querySelectorAll('[data-ord]')).find(b=>b.dataset.ord==c)?.focus()},
  go(c){CT=c;CTP=c;tab='exe';flt();render()},
  /* aba Caixa Total x Projetado: cts('') = todas as contas; cts(código) = marca/desmarca a conta (a última marcada não sai); cto = a lista de contas está aberta; op = lançamentos das contas marcadas */
  cts(c){const all=CTA.map(a=>a.c);let l=CTS.length?CTS.slice():all.slice();if(c===''||c==null)l=all.slice();else if(l.includes(c)){if(l.length>1)l=l.filter(x=>x!=c)}else l.push(c);l=all.filter(x=>l.includes(x));CTS=l.length==all.length?[]:l;quieto(render);const e=VIEW.querySelector(c===''||c==null?'[data-cts-todas]':'[data-cts="'+c+'"]');if(e)e.focus()},
  cto(v){CTO=!!v;if(CTO)ctsPos()},op(t,f){openD(t,selR().filter(f))},
  f(k,v){if(k=='Y'){Y=v;M=''}else if(k=='CT'){CT=v;CTP=v;flt();FC='';FS='';FK=''}else if(k=='M')M=(v==M?'':v);render()},
  fv(k,v,set){if(k=='FC')FC=set?v:(FC==v?'':v);else if(k=='FK'){if(FK==v)FK='';else{FK=v;FS=''}}else FS=set?v:(FS==v?'':v);refresh()},fk(k,i){this.fv(k,KEYS[i])},
  rm(k){if(k=='M'){M='';render();return}if(k=='FC')FC='';else if(k=='FS')FS='';else if(k=='FK')FK='';else{FQ='';const e=$$('dq');if(e)e.value=''}refresh()},
  clr(){FC='';FS='';FK='';FQ='';FO=null;lastPer();render()},q(v){FQ=v;fres()},ok(i){OPEN[KEYS[i]]=!OPEN[KEYS[i]];fres()},x(k){EX[k]=!EX[k];if(k.startsWith('rp_')){quieto(render);VIEW.querySelector('[data-rp="'+k.slice(3)+'"] button')?.focus()}else render()},xa(v){SKS.concat(CTA.map(a=>'a_'+a.c)).forEach(k=>EX[k]=v);if(v)CTA.forEach(a=>['ent','sai','inv','tr','iv'].forEach(g=>EX['a_'+a.c+'_'+g]=true));else Object.keys(EX).filter(k=>k.startsWith('a_')).forEach(k=>EX[k]=false);render()},
  ford(c){const e=ordEf(scope().map(x=>x.m));FO=e.c!=c?{c,d:1}:e.d>0?{c,d:-1}:null;fres()},
  s(k){if(SK==k)SD=-SD;else{SK=k;SD=1}fres()},
  dr(i){const sp=DRL[i];if(sp)openD(sp.t,src(sp.s).filter(sp.f),sp.st?mkSt(sp.st,sp.s):null,sp.cb)},o2(t,f,s,cb){openD(t,src(s).filter(f),null,cb)},
  os(t,g,s,ms,P,n,sg){openD(t,src(s).filter(r=>g(r)&&inS(r,ms)),mkSt({g,ms,P,n,sg},s))},dm(m){if(DCUR&&DCUR.st){DCUR.mode=m;fillD()}},
  o3(t){const ms=scope().map(x=>x.m),q=r=>!FQ||N(nome(r)+' '+r[3]).includes(N(FQ));const ks=abcKs(R.filter(r=>FOR(r)&&inS(r,ms)&&q(r)&&(!FC||cat(r)==FC)));openD(t,R.filter(r=>FOR(r)&&inS(r,ms)&&q(r)&&(!FC||cat(r)==FC)&&(!FS||nome(r)==FS)&&(!ks||ks.has(nome(r)))))},
  det(i){const r=TBL[i];if(!r)return;const L=[['Tipo',r[6]],['Título',r[7]],['Parcela',r[8]],['Fornecedor / Cliente',nome(r)],['Valor',fr(sv(r))],['Data do pagamento',brd(r[1])],['Natureza',r[4]],['Categoria serviço',cat(r)],['Histórico',r[3]]];
   modal(`<div class="card w-full max-w-lg"><h2 class="text-lg font-bold mb-3">Detalhe do lançamento</h2><dl class="grid grid-cols-3 gap-x-3 gap-y-2 text-sm">${L.map(x=>`<dt class="text-slate-500 text-xs uppercase pt-0.5">${x[0]}</dt><dd class="col-span-2 break-words">${esc(x[1])||'—'}</dd>`).join('')}</dl><div class="flex justify-end mt-4"><button class="btn" onclick="dash.cl()">Fechar</button></div></div>`)},
  cl(){const m=$$('dash-md');if(m)m.classList.add('hidden')},dq(v){if(DCUR){DCUR.q=v;fillD()}},
  up(i){if(!PERM.tem('dash.publicar')){i.value='';return}const fl=i.files[0];i.value='';if(!fl)return;const rd=new FileReader();rd.onload=()=>ing(rd.result,fl.name);rd.readAsArrayBuffer(fl)},
  upPE(i){if(!PERM.tem('dash.publicar')){i.value='';return}const fl=i.files[0];i.value='';if(!fl)return;const rd=new FileReader();rd.onload=()=>ingPE(rd.result,fl.name);rd.readAsArrayBuffer(fl)},
  xl,dx,calc:{setCTS:v=>{CTS=v},serieSel:()=>comSel(()=>serie()),peDataSel:()=>comSel(()=>peData()),parsePE,pePts,peData:()=>peData(),setPE:v=>{PE=v},serie,disponivel,tecon,fsort,ordEf,peso:pesoTxt,pesoD,kpis:()=>kpis(),pd:()=>pdNow(),dist:()=>({isDist,distMes}),ivSerie,confer,confBanco,posAt,setCT:v=>{CT=v;flt()},rows:()=>R,iv:()=>IV,iv0:()=>IV0,fmt:()=>FMT,subset,soFor,modo:()=>MODO}};
})();
