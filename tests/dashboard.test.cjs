const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const path=require('node:path');
const root=path.join(__dirname,'..');
function load(){const ctx={window:{},document:{querySelector:()=>({classList:{contains:()=>false}}),addEventListener(){}},localStorage:{getItem:()=>null},setInterval(){},N:v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim(),PERM:{tem:()=>true}};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(root,'js/modulos/dashboard.js'),'utf8'),ctx);return ctx.window.dash.calc}
test('Saldo Disponível soma Saldo em Caixa e Aplicado',()=>{const c=load();assert.equal(c.disponivel({sfd:1200.10,ivn:800.20}),2000.30)});
test('Entradas horizontais incluem somente TECON SALVADOR S/A',()=>{const c=load();assert.equal(c.tecon(['','','TECON SALVADOR S/A']),true);assert.equal(c.tecon(['','','tecon salvador s/a']),true);assert.equal(c.tecon(['','','OUTRA EMPRESA']),false);assert.equal(c.tecon(['','','TECON SALVADOR S/A FILIAL']),false)});
test('Categoria Tipo ordena mês por magnitude maior e menor, incluindo zero',()=>{const c=load(),o={A:{t:200,m:{'2026-01':10}},B:{t:300,m:{'2026-01':90}},C:{t:400,m:{}}};assert.deepEqual(Array.from(c.fsort(o,['2026-01'],{c:'2026-01',d:1})),['B','A','C']);assert.deepEqual(Array.from(c.fsort(o,['2026-01'],{c:'2026-01',d:-1})),['C','A','B'])});
test('Categoria Tipo ordena total sem alterar ordem cronológica dos meses',()=>{const c=load(),o={A:{t:200,m:{}},B:{t:300,m:{}}};assert.deepEqual(Array.from(c.fsort(o,['2026-01'],{c:'TOTAL',d:1})),['B','A']);assert.deepEqual(Array.from(c.fsort(o,['2026-01'],{c:'TOTAL',d:-1})),['A','B'])});
test('Saldos: Conta corrente + Contamax = Saldo em C/C; + Aplicado (só CDB e Compromissada) = Caixa total (antes Saldo em Caixa e Disponibilidades, pedido BM), sem duplicar produtos',()=>{
 const row=(side,name,value,account,label='',kind='')=>[side,'2026-10-01',name,name,'',value,'','','',account,label,kind];
 const data={v:2,r:[row('R','Receita',1000,'123')],p:{},x:{},c:[{c:'123',n:'Principal'}],i:[row('R','CDB',200,'1231','Aplicação','ap'),row('R','COMPROMISSADA',300,'1232','Aplicação','ap'),row('R','CONTAMAX',50,'1233','Aplicação','ap')]};
 const view={style:{},classList:{contains:()=>false},innerHTML:''},ctx={window:{},document:{querySelector:()=>view,documentElement:{classList:{contains:()=>false}},getElementById:()=>null,addEventListener(){}},localStorage:{getItem:()=>JSON.stringify(data)},setInterval(){},setTimeout(){},N:v=>String(v||'').toLowerCase(),PERM:{tem:()=>true,admin:false}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(root,'js/core/periodo.js'),'utf8'),ctx);vm.runInContext(fs.readFileSync(path.join(root,'js/modulos/dashboard.js'),'utf8'),ctx);ctx.window.dash.t('sal');
 const values=[...view.innerHTML.matchAll(/<td[^>]*>([\d.,]+)<\/td>/g)].map(m=>Number(m[1].replace(/\./g,'').replace(',','.')));
 assert.deepEqual(values.slice(0,5),[1000,50,1050,500,1550]);assert.deepEqual(values.slice(-5),[1000,50,1050,500,1550]); /* CONTA CORRENTE · + CONTAMAX · = SALDO EM C/C · + APLICADO · = CAIXA TOTAL (linha da conta e linha TOTAL) */
 const h=view.innerHTML.match(/<thead[\s\S]*?<\/thead>/)[0].replace(/<[^>]+>/g,'|').replace(/\|+/g,'|');
 for(const t of ['CONTA CORRENTE','+ CONTAMAX','= SALDO EM C/C','+ APLICADO','= CAIXA TOTAL'])assert.ok(h.includes(t),'cabeçalho sem '+t);
 assert.deepEqual(h.split('|').filter(x=>/^[=+] |^CONTA CORRENTE$/.test(x)),['CONTA CORRENTE','+ CONTAMAX','= SALDO EM C/C','+ APLICADO','= CAIXA TOTAL'],'as cinco colunas de valor, nesta ordem');
 for(const t of ['SALDO EM CAIXA','DISPONIBILIDADES','DISPONÍVEL','CAIXA + APLICADO','Saldo em Caixa'])assert.ok(!view.innerHTML.includes(t),'a aba Saldos não tem mais "'+t+'"');
 assert.equal((view.innerHTML.match(/data-sal-frame/g)||[]).length,0,'a moldura é desenhada no navegador, não no HTML');
});

/* ---------- Pedido BD (Dashboard Financeiro) ---------- */
function monta({data,dark=false,oculto=false}){const els={},charts=[],cb=[],scroll=[],pend=[],st={dark,oculto};
 const view={style:{},classList:{contains:c=>c=='hidden'&&st.oculto},innerHTML:'',querySelector:()=>null},
  ctx={window:{scrollY:300,scrollTo:(x,y)=>scroll.push(y)},document:{querySelector:()=>view,documentElement:{classList:{contains:c=>c=='dark'&&st.dark}},getElementById:id=>els[id]??={id,innerHTML:'',value:'',style:{},classList:{add(){},remove(){}}},addEventListener(){}},
   localStorage:{getItem:k=>k=='csd_dash_v4'?JSON.stringify(data):null,setItem(){},removeItem(){}},setInterval(){},setTimeout:f=>pend.push(f),N:v=>String(v||'').toLowerCase(),PERM:{tem:()=>true,admin:false},
   Chart:class{constructor(c,cfg){charts.push({id:c.id,cfg})}destroy(){}},MutationObserver:class{constructor(f){cb.push(f)}observe(){}}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(root,'js/core/periodo.js'),'utf8'),ctx);vm.runInContext(fs.readFileSync(path.join(root,'js/modulos/dashboard.js'),'utf8'),ctx);
 ctx.dash=ctx.window.dash; // o código chama dash.os(...) pelo nome global, como no navegador
 const flush=()=>{while(pend.length)pend.shift()()},d=ctx.window.dash,w=n=>(...a)=>{const r=d[n](...a);flush();return r};
 return {dash:{t:w('t'),x:w('x'),f:w('f'),pd:w('pd'),cts:w('cts'),cto:w('cto'),calc:d.calc,abc:d.abc,rxp:d.rxp,fv:w('fv'),q:w('q'),fk:w('fk'),sm:w('sm'),o3:w('o3'),cl:w('cl'),rm:w('rm'),clr:w('clr'),dr:w('dr'),ford:w('ford'),ok:w('ok')},view,charts,st,els,scroll,mudou:()=>{cb.forEach(f=>f());flush()},txt:()=>view.innerHTML.replace(/<[^>]+>/g,'').replace(/&nbsp;|\u00a0/g,' ')};}
const linha=(side,d,nome,valor,conta,label='',kind='',hist,nat='',cls='')=>[side,d,nome,hist||nome,nat,valor,'','','',conta,label,kind,cls];
const BASE_BD={v:2,f:1,hc:true,p:{},x:{},c:[{c:'123',n:'Principal'},{c:'456',n:'Obras'}],
 r:[linha('R','2026-10-01','Receita',1000.10,'123'),linha('R','2026-10-02','Receita',500.20,'456'),linha('P','2026-10-03','FORN X',100.30,'123','','','FORN X','2.0101','FORNECEDORES'),linha('P','2026-10-04','FORN Y',50.05,'456','','','FORN Y','2.0101','FORNECEDORES')],
 i:[linha('R','2026-09-10','CDB',200.10,'1231','Aplicação','ap'),linha('R','2026-10-12','COMPROMISSADA',300.20,'1232','Aplicação','ap'),linha('R','2026-10-12','CONTAMAX',50.05,'1233','Aplicação','ap'),
    linha('R','2026-09-20','CDB',0.10,'1231','Rendimento','rd','RENDIMENTO RECEBIDO CDB'),linha('R','2026-10-20','CDB',0.20,'1231','Rendimento','rd','RENDIMENTO RECEBIDO CDB'),linha('R','2026-10-21','CDB',0.30,'4561','Rendimento','rd','RENDIMENTO RECEBIDO CDB'),
    linha('R','2026-10-22','CDB',7.77,'99991','Rendimento','rd','RENDIMENTO RECEBIDO CDB'),linha('R','2026-10-23','CONTAMAX',1.15,'4563','Rendimento','rd','RENDIMENTO RECEBIDO CONTAMAX')]};
test('BD · DISPONIBILIDADES traz o mês do fim do período e o total (Saldo em Caixa + Aplicado), sem perder centavo',()=>{
 const m=monta({data:BASE_BD});m.dash.t('exe');const t=m.txt();
 const tit=t.match(/DISPONIBILIDADES - ([a-z]{3}\/\d{4}): (-?R\$ [\d.,]+)/);assert.ok(tit,'título sem mês e total: '+t.slice(0,300));assert.equal(tit[1],'out/2026');
 const k=m.dash.calc.kpis(),total=Math.round(k.sf*100)+Math.round(k.inv*100);assert.equal(tit[2],'R$ '+(total/100).toLocaleString('pt-BR',{minimumFractionDigits:2}));
 assert.ok(/data-disp-mes>out\/2026</.test(m.view.innerHTML)&&/normal-case/.test(m.view.innerHTML.match(/<span[^>]*data-disp-mes/)[0]),'mês fora das maiúsculas');
 assert.ok(total>0&&Math.round(total)===total,'o total é em centavos inteiros: '+total);
 m.dash.pd('ate','2026-09');assert.ok(/DISPONIBILIDADES - set\/2026: /.test(m.txt()),'o mês acompanha o fim do período');
});
test('BD · aba Caixa Total x Projetado (pedido BL: o card saiu da Visão executiva): sem a legenda "Em out/2026… real − projetado" no card do Projetado Engenharia e sem a diferença na dica',()=>{
 const m=monta({data:BASE_BD});m.dash.t('pj');const h=m.view.innerHTML;assert.ok(/data-pe/.test(h),'o card do Projetado está na aba nova');
 assert.ok(!/data-pe-res/.test(h)&&!/real − projetado/.test(h)&&!/Fim do contrato/.test(h),'a legenda voltou');
 const src=fs.readFileSync(path.join(root,'js/modulos/dashboard.js'),'utf8');assert.ok(!/Real − projetado/.test(src),'a dica ainda calcula a diferença');
});
test('BD · Saída · Fornecedores abre em "Todas as contas" e a escolha volta ao sair da aba',()=>{
 const m=monta({data:BASE_BD});const sel=()=>{const s=m.view.innerHTML.match(/<select class="inp" title="Conta bancária[\s\S]*?<\/select>/);return s&&[...s[0].matchAll(/<option value="([^"]*)" selected/g)].map(x=>x[1])};
 m.dash.t('exe');assert.deepEqual(sel(),['123'],'a Visão executiva abre na conta principal');
 m.dash.t('for');assert.deepEqual(sel(),[''],'Fornecedores deve abrir em Todas as contas');
 m.dash.t('sal');assert.ok(/<span style="grid-area:1\/1">[^]*?Todas as contas[^]*?<\/span>/.test(m.view.innerHTML.slice(0,m.view.innerHTML.indexOf('aria-hidden'))),'Saldos segue em Todas as contas (o subtítulo visível, não as cópias escondidas)');m.dash.t('for');assert.deepEqual(sel(),['']);m.dash.t('ren');m.dash.t('for');assert.deepEqual(sel(),['']);
 m.dash.t('exe');assert.deepEqual(sel(),['123'],'ao sair, a conta volta');
});
test('BF · Rendimento: um gráfico por conta, colunas CDB e COMPROMISSADA = SALDO aplicado ao fim de cada mês, com centavos exatos; o total vai no título',()=>{
 const m=monta({data:BASE_BD});m.dash.t('ren');const gs=()=>['dcc0','dcc1','dcc2'].map(id=>m.charts.filter(c=>c.id==id).pop());
 assert.ok(!m.charts.some(c=>c.id=='dc9'),'o gráfico por produto do pedido BD saiu');assert.equal(m.charts.filter(c=>/^dcc/.test(c.id)).length,3,'uma conta com CDB/COMPROMISSADA = um gráfico (123, 456 e a não cadastrada)');
 const J=x=>JSON.stringify(x),dat=g=>g.cfg.data.datasets.map(d=>Array.from(d.data));
 assert.equal(J(gs().map(g=>Array.from(g.cfg.data.labels))),J([['set/2026','out/2026'],['set/2026','out/2026'],['set/2026','out/2026']]),'os meses do Ano');
 assert.equal(J(gs().map(g=>g.cfg.data.datasets.map(d=>d.label))),J([['CDB','COMPROMISSADA'],['CDB','COMPROMISSADA'],['CDB','COMPROMISSADA']]),'só CDB e COMPROMISSADA (o Contamax não entra)');
 assert.equal(J(dat(gs()[0])),J([[200.2,200.4],[0,300.2]]),'conta 123: CDB = 200,10 de aplicação + 0,10 (set) + 0,20 (out); COMPROMISSADA 300,20 só em out');assert.equal(J(dat(gs()[1])),J([[0,0.3],[0,0]]),'conta 456: CDB 0,30 em out (o Contamax dela não entra)');assert.equal(J(dat(gs()[2])),J([[0,7.77],[0,0]]),'conta não cadastrada: 7,77');
 assert.equal(J(gs()[0].cfg.data.datasets.map(d=>d.backgroundColor)),J(['#1565c0','#2e7d32']),'cor fixa por produto');
 const t=m.txt();assert.ok(t.includes('Conta Principal 123 · saldo aplicado por produto · 2026 · total em out/2026: R$ 500,60'),'título da conta 123 (CDB 200,40 + COMPROMISSADA 300,20): '+t.slice(t.indexOf('Conta Principal'),t.indexOf('Conta Principal')+160));
 assert.ok(t.includes('Conta Obras 456 · saldo aplicado por produto · 2026 · total em out/2026: R$ 0,30')&&t.includes('Conta 99991 · não cadastrada · saldo aplicado por produto · 2026 · total em out/2026: R$ 7,77'),'totais das outras contas');
 assert.equal(J([...m.view.innerHTML.matchAll(/data-rc="([^"]+)"/g)].map(x=>x[1])),J(['123','456','~99991']),'ordem do cadastro, não cadastrada por último');
 const d0=J(gs().map(dat));m.dash.f('CT','456');m.dash.t('ren');assert.equal(J(gs().map(dat)),d0,'trocar a Conta não muda os gráficos por conta (layout fixo)');
 const e=gs()[0].cfg.data.datasets[0].datalabels;assert.equal(J([0,1].map(i=>e.display({dataset:{data:[0,0.2]},dataIndex:i}))),J([false,true]),'zero não tem rótulo');assert.equal(e.rotation,-90);assert.equal(e.formatter(1234.56),'1.235');
 assert.equal(typeof gs()[0].cfg.options.onClick,'function');
 m.dash.f('Y','2025');
});
test('BD · Rendimento: cada produto expande por conta e a soma das contas fecha com o produto (inclui conta não cadastrada)',()=>{
 const m=monta({data:BASE_BD});m.dash.t('ren');assert.ok(!/data-rp-conta/.test(m.view.innerHTML),'começa recolhido');
 assert.equal([...m.view.innerHTML.matchAll(/data-rp="(\w+)"/g)].map(x=>x[1]).join(),'CDB,COMPROMISSADA,CONTAMAX');
 m.dash.x('rp_CDB');const h=m.view.innerHTML;
 const sub=[...h.matchAll(/data-rp-conta="CDB\|([^"]+)">([\s\S]*?)<\/tr>/g)].map(x=>({k:x[1],c:[...x[2].matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map(y=>y[1])}));
 assert.deepEqual(sub.map(x=>x.k),['123','456','~99991'],'ordem do cadastro, não cadastrada por último');
 const num=s=>Math.round(Number(s.replace(/\./g,'').replace(',','.'))*100);
 const col=c=>sub.reduce((a,x)=>a+num(x.c[c]),0),prod=h.match(/data-rp="CDB"[\s\S]*?<\/tr>/)[0],pv=[...prod.matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map(y=>num(y[1]));
 assert.deepEqual(pv,[10,827,837],'CDB: set 0,10 · out 0,20+0,30+7,77 · ano 8,37: '+JSON.stringify(pv));
 assert.deepEqual([col(1),col(2),col(3)],pv,'a soma das contas fecha com o produto, centavo a centavo (0,1+0,2 não vira 0,30000000000000004)');
 assert.deepEqual(sub.map(x=>x.c.slice(1).map(num)),[[10,20,30],[0,30,30],[0,777,777]]);
 assert.deepEqual(sub.map(x=>x.c[0]),['123 · Principal','456 · Obras','Conta 99991 · não cadastrada']);
 assert.ok(/aria-expanded="true"/.test(h)&&/Recolher CDB por conta/.test(h));assert.ok(/▾ CDB</.test(h)&&/▸ COMPROMISSADA</.test(h),'setas: ▾ aberto, ▸ fechado');
 m.dash.x('rp_CDB');assert.ok(!/data-rp-conta/.test(m.view.innerHTML),'recolhe');
});
test('BD · trocar o tema redesenha o painel aberto na hora, sem animação e no mesmo ponto da rolagem; fechado não redesenha',()=>{
 const m=monta({data:BASE_BD});m.dash.t('ren');const n0=m.charts.length,tick=()=>m.charts.filter(c=>c.id=='dcc0').pop().cfg.options.scales.x.ticks.color;
 assert.equal(tick(),'#334155');assert.equal(m.charts.filter(c=>c.id=='dcc0').pop().cfg.options.animation,undefined);
 m.st.dark=true;m.mudou();assert.ok(m.charts.length>n0,'não redesenhou');assert.equal(tick(),'#cbd5e1','tema escuro');
 assert.equal(m.charts.filter(c=>c.id=='dcc0').pop().cfg.options.animation,false,'sem animação');assert.deepEqual(m.scroll,[300],'rolagem preservada');
 m.dash.t('exe');assert.equal(m.charts.filter(c=>c.id=='dc1').pop().cfg.options.animation,undefined,'a flag de "sem animação" não pode ficar ligada');
 m.dash.x('ent');assert.equal(m.charts.filter(c=>c.id=='dc1').pop().cfg.options.animation,undefined,'expandir uma linha do fluxo de caixa não muda a animação dos gráficos');
 const n1=m.charts.length;m.mudou();assert.equal(m.charts.length,n1,'sem mudança de tema não se redesenha');
 m.st.oculto=true;m.st.dark=false;m.mudou();assert.equal(m.charts.length,n1,'com o painel fechado não se desenha nada');
 m.st.oculto=false;m.dash.t('exe');assert.equal(m.charts.filter(c=>c.id=='dc1').pop().cfg.options.plugins.legend.labels.color,'#334155','ao reabrir já vem no tema atual');
});

/* ---------- Pedido BG (Dashboard Financeiro) ---------- */
const ultimo=(m,id)=>m.charts.filter(c=>c.id==id).pop(),cents=v=>Math.round(v*100);
test('BG · Visão executiva: "Saldo Disponível" sai da linha de Entradas e Saídas e vira um gráfico de colunas ACIMA dele, com o saldo (caixa + aplicado) de cada mês em centavos exatos',()=>{
 const m=monta({data:BASE_BD});m.dash.t('exe');const h=m.view.innerHTML,c0=ultimo(m,'dc0'),c1=ultimo(m,'dc1');
 assert.ok(c0&&c1,'faltou um dos gráficos');assert.equal(m.charts.filter(c=>c.id=='dc0').length,1,'um gráfico só');
 assert.ok(h.indexOf('id="dc0"')>0&&h.indexOf('id="dc0"')<h.indexOf('id="dc1"'),'o Saldo Disponível fica ACIMA de Entradas e Saídas');
 assert.ok(m.charts.findIndex(c=>c.id=='dc0')<m.charts.findIndex(c=>c.id=='dc1'),'e é desenhado antes');
 assert.equal(c0.cfg.type,'bar','tipo coluna');assert.equal(c0.cfg.data.datasets.length,1,'uma série só');assert.equal(c0.cfg.data.datasets[0].label,'Saldo Disponível');assert.ok(!c0.cfg.data.datasets[0].type,'sem série de linha');
 assert.deepEqual(Array.from(c0.cfg.data.labels),['set/2026','out/2026']);
 const k=m.dash.calc.kpis(),d=Array.from(c0.cfg.data.datasets[0].data);
 assert.equal(cents(d[1]),cents(k.sf)+cents(k.inv),'out/2026 = Saldo em Caixa 949,85 + Aplicado 500,60 = 1.450,45 (não 1450.4499999…)');assert.equal(cents(d[0]),20020,'set/2026: só a aplicação em CDB (200,10) + rendimento (0,10) = 200,20');
 assert.ok(d.every(v=>cents(v)/100===v),'cada valor já vem arredondado ao centavo: '+d);
 assert.equal(c0.cfg.options.plugins.legend.display,false,'uma série só: sem legenda');assert.equal(c0.cfg.options.scales.y.display,false);assert.equal(c0.cfg.options.scales.y.grace,'20%','folga acima da maior coluna para o rótulo');
 assert.equal(c0.cfg.data.datasets[0].backgroundColor,'#1f65c0','cor do saldo (tema claro)');
 // Entradas e Saídas: SEM a linha Saldo Disponível
 const ls=Array.from(c1.cfg.data.datasets,x=>x.label);assert.ok(!ls.includes('Saldo Disponível'),'a linha saiu: '+ls);assert.deepEqual(ls,['Entradas','Saídas']);assert.ok(c1.cfg.data.datasets.every(x=>x.type!='line'&&x.type!=='line'),'nenhuma série de linha');
 assert.equal(c1.cfg.type,'bar');
 const t=m.txt();assert.ok(/Saldo Disponível · clique numa coluna/.test(t),'título do novo card');assert.ok(/Entradas e Saídas · clique numa barra/.test(t)&&!/ponto da linha/.test(t),'título de Entradas e Saídas sem "ponto da linha"');
});
test('BG · "Saldo Disponível": clicar numa coluna abre os lançamentos do mês; o valor no rótulo é o do mês; Entradas e Saídas segue abrindo Entradas/Saídas',()=>{
 const m=monta({data:BASE_BD});m.dash.t('exe');const c0=ultimo(m,'dc0'),c1=ultimo(m,'dc1');
 assert.equal(typeof c0.cfg.options.onClick,'function');c0.cfg.options.onClick({},[]);assert.ok(!((m.els['dash-md']||{}).innerHTML),'clique fora de qualquer coluna não abre janela nenhuma');
 c0.cfg.options.onClick({},[{index:1,datasetIndex:0}]);
 const md=(m.els['dash-md']||{}).innerHTML||'';assert.ok(/Saldo Disponível · out\/2026/.test(md),'o título da janela traz o mês: '+md.slice(0,300));
 const f=c0.cfg.data.datasets[0].datalabels.formatter;assert.equal(f(1450.45),'1.450');assert.equal(f(1234567.89),'1,23 Mi');
 c1.cfg.options.onClick({},[{index:1,datasetIndex:0}]);assert.ok(/Entradas · out\/2026/.test(m.els['dash-md'].innerHTML)&&!/Saldo Disponível · out\/2026/.test(m.els['dash-md'].innerHTML),'Entradas abre a própria janela (dataset 0 = Entradas, agora que a linha saiu)');
 c1.cfg.options.onClick({},[{index:1,datasetIndex:1}]);assert.ok(/Saídas · out\/2026/.test(m.els['dash-md'].innerHTML),'dataset 1 = Saídas');
});
test('BG · "Saldo Disponível": com muitos meses o rótulo aparece de N em N colunas (e na última se couber), nunca um por cima do outro',()=>{
 const serie=n=>{const ms=[];let a=2026,mm=10;for(let i=0;i<n;i++){ms.unshift(a+'-'+String(mm).padStart(2,'0'));if(--mm<1){mm=12;a--}}return ms};
 for(const [n,passo,ultimoMostrado] of [[26,3,false],[22,2,true],[13,2,true],[27,3,true],[25,3,true]]){ // 26: o último (25) fica a 1 do anterior mostrado (24) → some · 22: o último (21) é par de passo ≥ metade → aparece
  const meses=serie(n),r=meses.map(mm=>linha('R',mm+'-05','Receita',100,'123')),m=monta({data:{...BASE_BD,r,i:[]}});m.dash.t('exe');m.dash.pd('de',meses[0]);
  const c0=ultimo(m,'dc0'),dl=c0.cfg.data.datasets[0].datalabels.display;assert.equal(c0.cfg.data.labels.length,n);
  const esperado=i=>i%passo==0||(i==n-1&&(n-1)%passo>=passo/2),got=meses.map((_,i)=>!!dl({dataIndex:i}));
  assert.equal(Math.ceil(n/12),passo);assert.deepEqual(got,meses.map((_,i)=>esperado(i)),n+' meses · rótulos exibidos: '+got.map((x,i)=>x?i:'').filter(x=>x!=='').join());
  assert.equal(got[n-1],ultimoMostrado,n+' meses · o último mês '+(ultimoMostrado?'aparece':'some'));
  const mostrados=got.map((x,i)=>x?i:-1).filter(i=>i>=0);assert.ok(mostrados.every((x,k)=>k==0||x-mostrados[k-1]>=Math.ceil(passo/2)),'dois rótulos colados: '+mostrados);
 }
 const m2=monta({data:BASE_BD});m2.dash.t('exe');const d2=ultimo(m2,'dc0').cfg.data.datasets[0].datalabels.display;assert.deepEqual([0,1].map(i=>!!d2({dataIndex:i})),[true,true],'poucos meses: todos os rótulos');
});
test('BG · Rendimento: título da conta = "Conta {classe} {código}" (a classe do cadastro — Operacional, BEOP, Fundo —, senão o nome; sem nenhum só o código; "Conta " do próprio nome não duplica; nome escapado; não cadastrada mantém o aviso)',()=>{
 const data={...BASE_BD,c:[{c:'123',n:'Santander',k:'Operacional'},{c:'456',n:'Conta BEOP'},{c:'789',n:'Reserva',k:'<b>Fundo</b>'},{c:'555'}],i:[...BASE_BD.i,linha('R','2026-10-05','CDB',10.01,'7891','Aplicação','ap'),linha('R','2026-10-06','CDB',5.55,'5551','Aplicação','ap')]};
 const m=monta({data});m.dash.t('ren');const h=m.view.innerHTML,t=m.txt(),sufixo=' · saldo aplicado por produto · 2026 · total em out/2026';
 const tit=k=>(h.match(new RegExp('data-rc="'+k+'"[^>]*><h2[^>]*>([\\s\\S]*?)<span class="text-xs'))||[])[1];
 assert.equal(tit('123').trim(),'Conta Operacional 123','a classe (k) vale mais que o nome (n=Santander)');assert.equal(tit('456').trim(),'Conta BEOP 456','sem classe vale o nome; o "Conta " do cadastro não duplica');
 assert.equal(tit('789').trim(),'Conta &lt;b&gt;Fundo&lt;/b&gt; 789','nome vem escapado');assert.ok(!/<b>Fundo<\/b>/.test(h),'HTML do nome não pode virar marcação');
 assert.equal(tit('555').trim(),'Conta 555','sem nome no cadastro: só o código');assert.equal(tit('~99991').trim(),'Conta 99991 · não cadastrada','não cadastrada mantém o aviso');
 assert.ok(t.includes('Conta Operacional 123'+sufixo),'o resto do título (produtos, ano e total) segue igual');
 // o clique continua abrindo o lançamento da conta pelo CÓDIGO
 const g=ultimo(m,'dcc0');g.cfg.options.onClick({},[{datasetIndex:0,index:1}]);assert.ok(/Saldo aplicado · CDB · conta 123 · out\/2026/.test(m.els['dash-md'].innerHTML),'a janela de lançamentos usa o código: '+m.els['dash-md'].innerHTML.slice(0,200));
});
test('BG · Rendimento: valor da coluna em letra 13 e a escala dá folga (acima da maior coluna e abaixo da menor negativa) para o número em pé caber DENTRO do gráfico; negativo vai embaixo da coluna',()=>{
 const m=monta({data:BASE_BD});m.dash.t('ren');const g=ultimo(m,'dcc0'),dsl=g.cfg.data.datasets[0].datalabels,y=g.cfg.options.scales.y,PH=215,SZ=13;
 assert.equal(dsl.font.size,13,'letra do valor');assert.equal(dsl.font.weight,'bold');assert.equal(dsl.rotation,-90);
 assert.equal(y.min,0,'sem negativo o zero é a base');const dmax=Math.max(...g.cfg.data.datasets.flatMap(d=>Array.from(d.data)));assert.equal(dmax,300.2);
 const maior=Math.max(...g.cfg.data.datasets.flatMap(d=>Array.from(d.data).filter(v=>v).map(v=>dsl.formatter(v).length)));
 const gapPx=(y.max-dmax)/(y.max-y.min)*PH;assert.ok(gapPx>=maior*SZ*.62-1e-9,'folga de '+gapPx.toFixed(1)+' px não comporta o número em pé ('+maior*SZ*.62+' px)');assert.ok(gapPx<maior*SZ*.62+40,'e não sobra espaço demais: '+gapPx.toFixed(1));
 assert.equal(g.cfg.options.layout.padding.top,4,'a folga NÃO vem do padding (que ficaria por cima da legenda)');
 assert.equal(dsl.align({dataset:{data:[5]},dataIndex:0}),'end');assert.equal(dsl.align({dataset:{data:[-5]},dataIndex:0}),'bottom','negativo: rótulo embaixo da coluna');
 // com saldo negativo (resgate maior que a aplicação) e positivo na mesma conta: a escala abre para os dois lados
 const mista=monta({data:{...BASE_BD,i:[...BASE_BD.i,linha('P','2026-10-25','CDB',1000,'4561','Resgate','rg'),linha('R','2026-10-26','COMPROMISSADA',50,'4562','Aplicação','ap')]}});mista.dash.t('ren');
 const g2=ultimo(mista,'dcc1'),y2=g2.cfg.options.scales.y,v2=g2.cfg.data.datasets.flatMap(d=>Array.from(d.data)),f2=g2.cfg.data.datasets[0].datalabels.formatter;assert.ok(Math.min(...v2)<0&&Math.max(...v2)>0,'a conta 456 tem saldo positivo e negativo: '+v2);
 const L=Math.max(...v2.filter(v=>v).map(v=>f2(v).length))*SZ*.62,topo=(y2.max-Math.max(...v2))/(y2.max-y2.min)*PH,base=(Math.min(...v2)-y2.min)/(y2.max-y2.min)*PH;
 assert.ok(topo>=L-1e-9&&base>=L-1e-9,'folga acima ('+topo.toFixed(1)+') e abaixo ('+base.toFixed(1)+') comporta '+L.toFixed(1)+' px');
 // só negativo: o zero é o teto e a folga fica embaixo
 const neg=monta({data:{...BASE_BD,i:[...BASE_BD.i,linha('P','2026-10-25','CDB',1000,'4561','Resgate','rg')]}});neg.dash.t('ren');const g3=ultimo(neg,'dcc1'),y3=g3.cfg.options.scales.y,v3=g3.cfg.data.datasets.flatMap(d=>Array.from(d.data));
 assert.ok(Math.max(...v3)==0&&Math.min(...v3)<0);assert.equal(y3.max,0,'sem positivo o zero é o teto');assert.ok((Math.min(...v3)-y3.min)/(y3.max-y3.min)*PH>=g3.cfg.data.datasets[0].datalabels.formatter(Math.min(...v3)).length*SZ*.62-1e-9,'folga embaixo da coluna negativa');
 // todas as colunas zeradas: a escala não degenera
 const zero=monta({data:{...BASE_BD,i:[linha('R','2026-10-12','CDB',0,'1231','Aplicação','ap')]}});zero.dash.t('ren');const yz=ultimo(zero,'dcc0').cfg.options.scales.y;assert.ok(yz.max>yz.min,'escala degenerada: '+JSON.stringify([yz.min,yz.max]));
});
test('BG · "Saldo Disponível": a soma caixa + aplicado não carrega ruído de ponto flutuante (0,10 + 0,20 = 0,30, não 0,30000000000000004)',()=>{
 const data={...BASE_BD,r:[linha('R','2026-10-01','Receita',0.10,'123')],i:[linha('R','2026-10-02','CDB',0.20,'1231','Aplicação','ap')]};
 const m=monta({data});m.dash.t('exe');const c0=ultimo(m,'dc0'),d=Array.from(c0.cfg.data.datasets[0].data);
 assert.deepEqual(d,[0.3],'valor da coluna: '+d);assert.equal(0.1+0.2===0.3,false,'(o caso de teste de fato tem ruído)');assert.equal(c0.cfg.data.datasets[0].datalabels.formatter(d[0]),'0');
 assert.equal(c0.cfg.options.plugins.tooltip.callbacks.label({raw:d[0],dataset:{label:'Saldo Disponível'}}).replace(/ /g,' ').includes('R$ 0,30'),true,'a dica mostra R$ 0,30');
});

// ---------------------------------------------------------------- pedido BL
const chk=(h,c)=>new RegExp('data-cts="'+c+'" checked').test(h),todasChk=h=>/data-cts-todas checked/.test(h);
test('BL/BM · Visão executiva sem os gráficos e o botão do Projetado; a aba "Caixa Total x Projetado" (antes Saldo Total x Projetado) fica depois dela e tem os dois cards com os títulos novos',()=>{
 const m=monta({data:BASE_BD});m.dash.t('exe');let h=m.view.innerHTML;
 assert.ok(!/data-sim|data-pe[ =>]|id="dc5"|id="dc8"|dash-fpe/.test(h),'a Visão executiva não tem mais os cards, os canvas nem o botão do Projetado');
 const abas=Array.from(h.matchAll(/dash\.t\('(\w+)'\)/g),x=>x[1]);assert.deepEqual(abas.slice(0,5),['exe','pj','sal','for','ren'],'ordem das abas');
 m.dash.t('pj');h=m.view.innerHTML;assert.ok(/data-sim/.test(h)&&/data-pe/.test(h)&&/id="dash-fpe"/.test(h)&&/⬆ Projetado Engenharia/.test(h),'a aba nova tem os dois cards e o botão');
 assert.ok(h.indexOf('<section class="card" data-sim')>0&&h.indexOf('<section class="card" data-sim')<h.indexOf('<section class="card" data-pe'),'1º o da Distribuição Antecipada, depois o do Projetado');
 const tit=x=>(h.match(new RegExp('<section class="card" data-'+x+'><h2[^>]*>([\\s\\S]*?)</h2>'))||[])[1];
 assert.equal(tit('sim'),'Caixa total × Sem a Distribuição Antecipada');assert.equal(tit('pe'),'Caixa total × Projetado Engenharia');
 assert.ok(!/Saldo total ·|clique num ponto/.test(h),'sem os títulos antigos nem o "clique num ponto"');
 assert.ok(/Caixa Total x Projetado/.test(m.view.innerHTML)&&!/Saldo Total x Projetado/.test(m.view.innerHTML),'a aba se chama Caixa Total x Projetado');
});
test('BL · caixas de marcar: abre em Todas; marcar/desmarcar; a última não sai; as 4 viram Todas',()=>{
 const m=monta({data:BASE_BD});m.dash.t('pj');let h=m.view.innerHTML;
 assert.ok(todasChk(h)&&chk(h,'123')&&chk(h,'456'),'abre em Todas as contas, com todas marcadas');assert.ok(/data-cts-txt>Todas as contas</.test(h));
 m.dash.cts('123');h=m.view.innerHTML;assert.ok(!todasChk(h)&&!chk(h,'123')&&chk(h,'456'),'desmarcar a 123 deixa só a 456');assert.ok(/data-cts-txt>456 · Obras</.test(h),'o texto traz a conta e o apelido: '+h.match(/data-cts-txt>[^<]*/));
 m.dash.cts('456');h=m.view.innerHTML;assert.ok(chk(h,'456')&&!chk(h,'123'),'a última conta marcada não desmarca');
 m.dash.cts('123');h=m.view.innerHTML;assert.ok(todasChk(h)&&chk(h,'123')&&chk(h,'456'),'marcar as duas volta a "Todas as contas"');
 m.dash.cts('123');m.dash.cts('');h=m.view.innerHTML;assert.ok(todasChk(h)&&chk(h,'123')&&chk(h,'456'),'"Todas as contas" marca tudo');
});
test('BL · o real da aba nova é a SOMA das contas marcadas, em centavos; "todas" = soma de todas; a Visão executiva não é afetada',()=>{
 const m=monta({data:BASE_BD}),c=m.dash.calc;m.dash.t('exe');const k0=JSON.stringify(c.kpis()),n0=c.rows().length;
 const ser=sel=>{c.setCTS(sel);return Object.fromEntries(c.serieSel().map(x=>[x.m,Math.round(c.disponivel(x)*100)]))};
 const a=ser(['123']),b=ser(['456']),u=ser(['9999']),t=ser([]);   // 9999 = conta que não está cadastrada (rendimento de R$ 7,77 na base): "Todas as contas" a inclui, como nas outras abas
 const meses=Object.keys(t);assert.ok(meses.length>=2,'meses: '+meses);
 const ate=(o,mm)=>{const ks=Object.keys(o).filter(x=>x<=mm).sort();return ks.length?o[ks[ks.length-1]]:0};   // saldo herdado dos meses sem movimento
 meses.forEach(mm=>assert.equal(t[mm],ate(a,mm)+ate(b,mm)+ate(u,mm),'real de '+mm+' = soma das contas (centavos)'));assert.equal(ate(u,'2026-10'),777,'a conta não cadastrada só entra em "Todas"');
 assert.notDeepEqual(a,b,'contas diferentes dão séries diferentes');
 c.setCTS(['123']);m.dash.t('pj');m.dash.t('exe');assert.equal(JSON.stringify(c.kpis()),k0,'a Visão executiva voltou igual (comSel devolve R e IV)');assert.equal(c.rows().length,n0);
 c.setCTS(['456']);assert.equal(c.rows().length,n0,'escolher conta na aba nova não mexe nas linhas das outras abas');
});
test('BL/BN/BQ · Fornecedores: SAÍDA POR MÊS = saída do fornecedor/todos mês a mês (centavos), com QTDE PAG; FORNECEDORES é uma lista (não mais um gráfico) com QTDE PAG na coluna e o título é só FORNECEDORES',()=>{
 const m=monta({data:BASE_BD});m.dash.t('for');const g9=ultimo(m,'dc9');assert.ok(g9,'o gráfico por mês');assert.ok(!ultimo(m,'dc6'),'o gráfico de barras horizontal saiu: FORNECEDORES agora é uma lista');
 assert.equal(g9.cfg.type,'bar');assert.deepEqual(Array.from(g9.cfg.data.labels),['set/2026','out/2026'],'os meses do ano na base, sem buraco');
 assert.deepEqual(Array.from(g9.cfg.data.datasets[0].data,cents),[0,15035],'out/2026 = 100,30 + 50,05');
 const af=g9.cfg.options.plugins.tooltip.callbacks.afterLabel;assert.equal(af({dataIndex:0}),'QTDE PAG: 0');assert.equal(af({dataIndex:1}),'QTDE PAG: 2');
 const dlb=g9.cfg.options.plugins.datalabels.display;assert.equal(dlb({dataset:{data:[0,150.35]},dataIndex:0}),false,'mês zerado sem rótulo');assert.equal(dlb({dataset:{data:[0,150.35]},dataIndex:1}),true);
 const h=m.els.dres.innerHTML;assert.ok(/<div class="card flex flex-col" data-for-sup><h2 class="font-semibold mb-2">FORNECEDORES<\/h2>/.test(h),'o título é só FORNECEDORES');
 const rows=[...h.matchAll(/<tr data-sup-row="(\d+)"[\s\S]*?<\/tr>/g)].map(q=>[q[1],...[...q[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(z=>z[1].replace(/<[^>]+>/g,'').trim())]);
 assert.deepEqual(rows.map(r=>r[2]).sort(),['FORN X','FORN Y'],'um fornecedor por linha');
 const x=rows.find(r=>r[2]=='FORN X');assert.equal(x[7],'1','QTDE PAG de FORN X');assert.ok(/QTDE PAG/.test(h),'coluna QTDE PAG');
 assert.ok(!/nº de compras|[0-9] compras?\b|clique numa barra para filtrar/.test(h),'nada de "compras" na lista');
});

/* ---------- Pedido BO · Curva ABC dos fornecedores ---------- */
const abcK=r=>r.map(x=>x.k).join(''),sp=t=>t.replace(/ /g,' ');
test('BO · curva ABC: Pareto 80/15/5 — o fornecedor que atravessa o corte fica na classe de cima e acumulado exatamente igual a 80% / 95% fecha a classe',()=>{
 const {abc}=monta({data:BASE_BD}).dash,k=it=>abcK(abc(it).rows);
 assert.equal(k([['A',80,1],['B',15,1],['C',5,1]]),'ABC','80 fecha a A; 95 fecha a B (cortes exatos)');
 assert.equal(k([['A',90,1],['B',6,1],['C',4,1]]),'ABC','90 → A; antes 90 <95 → B; antes 96 → C');
 assert.equal(k([['A',100,1]]),'A','um fornecedor sozinho (acima de 80%) é A');
 assert.equal(k([['A',50,1],['B',40,1],['C',10,1]]),'AAB','50 → A; antes 50 <80 → A (atravessa o corte e fica em A); antes 90 → B');
 assert.equal(k([['A',50,1],['B',30,1],['C',15,1],['D',5,1]]),'AABC','50, 80 (fecha A), 95 (fecha B), 100');
 assert.equal(k([['A',79.99,1],['B',20.01,1]]),'AA','antes 79,99% ainda é menor que 80%: o 2º também é A');
 assert.equal(k([['A',80.01,1],['B',19.99,1]]),'AB','antes 80,01% já passou de 80%: o 2º é B');
 assert.equal(k([['A',94.99,1],['B',5.01,1]]),'AB');assert.equal(k([['A',95.01,1],['B',4.99,1]]),'AC','antes 95,01% passou de 95%: o 2º é C');
 assert.equal(k([['D',5,1],['B',30,1],['A',50,1],['C',15,1]]),'AABC','a entrada vem fora de ordem: a função ordena (maior valor primeiro)');
 const r=abc([['B',10,1],['A',10,1],['C',10,1]]).rows;assert.deepEqual(r.map(x=>x.n),['A','B','C'],'empate de valor: ordem alfabética (resultado sempre igual)');
});
test('BO · curva ABC: conta em CENTAVOS inteiros (0,10 + 0,20 + 0,30 = 0,60 exato), classes somam o total, fornecedor com saldo zero/negativo fica fora',()=>{
 const {abc}=monta({data:BASE_BD}).dash,a=abc([['X',0.1,1],['Y',0.2,2],['Z',0.3,3]]);
 assert.equal(a.T,60,'total em centavos inteiros (a soma em ponto flutuante daria 0,6000000000000001)');assert.deepEqual(a.rows.map(x=>x.c),[30,20,10]);
 assert.deepEqual(a.rows.map(x=>[x.i,x.antes,x.ac,x.k]),[[1,0,30,'A'],[2,30,50,'A'],[3,50,60,'B']],'acumulado antes e depois, em centavos');
 assert.equal(a.cl.A.c+a.cl.B.c+a.cl.C.c,a.T,'A + B + C = total, sem sobra');assert.deepEqual([a.cl.A.n,a.cl.B.n,a.cl.C.n],[2,1,0]);assert.deepEqual([a.cl.A.q,a.cl.B.q,a.cl.C.q],[5,1,0],'QTDE PAG soma por classe');
 assert.equal(a.rows[2].pac,100,'o último acumulado é exatamente 100%');
 const f=abc([['Z',-5,1],['W',0,2],['A',10,1]]);assert.equal(f.rows.length,1,'só entra quem tem saldo positivo');assert.deepEqual(f.fora.map(x=>[x.n,x.c]),[['Z',-500],['W',0]],'estorno maior que o pago e saldo zero ficam fora');assert.equal(f.T,1000);
 assert.deepEqual(abc([]).rows,[]);assert.equal(abc([]).T,0);
 assert.equal(abc([['A',1234567890123.45,1]]).T,123456789012345,'valores grandes continuam inteiros exatos');
});
test('BO · curva ABC: propriedades em 400 sorteios (soma, ordem, classes contínuas, cortes)',()=>{
 const {abc}=monta({data:BASE_BD}).dash;let x=12345;const rnd=n=>{x=(x*1103515245+12345)&0x7fffffff;return x%n};
 for(let t=0;t<400;t++){const N=1+rnd(60),it=Array.from({length:N},(_,i)=>['F'+i,(1+rnd(rnd(3)?100000:20))/100,1+rnd(5)]),a=abc(it),T=a.T,r=a.rows;
  assert.equal(r.length,N);assert.equal(T,it.reduce((s,q)=>s+Math.round(q[1]*100),0),'total = soma dos centavos (sorteio '+t+')');
  assert.equal(a.cl.A.c+a.cl.B.c+a.cl.C.c,T);assert.equal(a.cl.A.n+a.cl.B.n+a.cl.C.n,N);assert.equal(r[r.length-1].ac,T);assert.equal(r[0].k,'A','o maior fornecedor é sempre A');
  r.forEach((q,i)=>{if(i){assert.ok(r[i-1].c>=q.c,'ordem decrescente');assert.equal(q.antes,r[i-1].ac);assert.ok(r[i-1].k<=q.k,'as classes só avançam: A, B, C')}
   assert.equal(q.k,q.antes*100<80*T?'A':q.antes*100<95*T?'B':'C','regra do corte pelo acumulado antes (sorteio '+t+', linha '+i+')')});
  const u=r.filter(q=>q.k=='A').pop();if(r.some(q=>q.k!='A'))assert.ok(u.ac*100>=80*T,'a última A já chegou a 80%');const v=r.filter(q=>q.k!='C').pop();if(r.some(q=>q.k=='C'))assert.ok(v.ac*100>=95*T,'o último fora da C já chegou a 95% (a B pode nem existir: 96 + 4 = A e C)');
 }
});
const FORB=(n,v,cat,dt='2026-10-05',nat='2.0101')=>linha('P',dt,n,v,'123',cat,'',n,nat,'FORNECEDORES');
const BASE_ABC={...BASE_BD,r:[...BASE_BD.r.filter(r=>r[0]!='P'),FORB('S1',500.00,'Serviços'),FORB('S1',300.00,'Serviços','2026-10-06'),FORB('S2',100.10,'Materiais'),FORB('S3',60.00,'Materiais'),FORB('S4',20.05,'Materiais'),FORB('S5',15.00,'Materiais'),FORB('S6',4.85,'Materiais')]};
/* ---------- Pedido BQ · FORNECEDORES em lista (barra, VALOR, % DO TOTAL, CURVA ABC, QTDE PAG) ---------- */
const BASE_L={...BASE_BD,r:[...BASE_BD.r.filter(r=>r[0]!='P'),...Array.from({length:14},(_,i)=>FORB('F'+String(i+1).padStart(2,'0'),[5000.07,3000.00,1000.00,500.50,400.40,300.30,200.20,100.10,90.09,80.08,70.07,60.06,50.05,40.04][i],i%2?'Serviços':'Materiais')),FORB('F01',250.00,'Materiais','2026-10-06'),FORB('F01',250.00,'Materiais','2026-10-07'),FORB('EST',100.00,'Materiais'),FORB('EST',-150.00,'Materiais','2026-10-06')]};
const lista=m=>{const h=m.els.dres.innerHTML,c=h.match(/data-for-sup[\s\S]*?(?=\n   <div class="card" data-for-mes)/);if(!c)return null;
 return{h:c[0],btn:(c[0].match(/<button type="button" data-for-more[^>]*>([^<]*)<\/button>/)||[])[1],exp:(c[0].match(/data-for-more aria-expanded="(\w+)"/)||[])[1],
  rows:[...c[0].matchAll(/<tr data-sup-row="(\d+)"([^>]*)>([\s\S]*?)<\/tr>/g)].map(q=>{const t=[...q[3].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(z=>z[1]),w=q[3].match(/data-sup-bar class="[^"]*" style="width:([\d.]+)%;min-width:(\d+)px;background:([^;"]+)(;opacity:[\d.]+)?/g);
   return{i:+q[1],rk:sp(t[0].replace(/<[^>]+>/g,'').trim()),hidden:/ hidden/.test(q[2]),sel:/bg-indigo-500\/10"/.test(q[2])&&!/hover:bg-indigo-500\/10"/.test(q[2]),on:(q[2].match(/onclick="([^"]*)"/)||[])[1],n:sp(t[1].replace(/<div class="lg:hidden[\s\S]*$/,'').replace(/<[^>]+>/g,'').trim()),
    bar:(w||[]).map(x=>{const y=x.match(/width:([\d.]+)%;min-width:(\d+)px;background:([^;"]+)(;opacity:([\d.]+))?/);return{w:+y[1],min:+y[2],bg:y[3],op:y[5]?+y[5]:1}}),valor:sp(t[3].replace(/<[^>]+>/g,'').trim()),pct:sp(t[4].replace(/<[^>]+>/g,'').trim()),k:t[5].replace(/<[^>]+>/g,'').trim(),q:t[6].replace(/<[^>]+>/g,'').trim(),pill:/rounded-full[^"]*bg-amber-100/.test(t[6])}})}};
const clickRow=(m,i)=>{const r=lista(m).rows.find(x=>x.i==i),k=+r.on.match(/dash\.fk\('FS',(\d+)\)/)[1];m.dash.fk('FS',k)};
const brl=c=>'R$ '+(c/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}),p1=x=>x.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';
const supOr=d=>{const o={};d.r.filter(r=>r[0]=='P'&&r[12]=='FORNECEDORES').forEach(r=>{const b=o[r[2]]??={t:0,n:0};b.t+=r[5];b.n++});return Object.entries(o).map(([n,b])=>[n,b.t,b.n])};
/* pedido BR · lê o cartão novo (barra A/B/C + tabela de 3 classes) */
const abcNovo=m=>{const h=m.els.dres.innerHTML,c=h.match(/data-for-abc[\s\S]*?<\/section>/);if(!c)return null;
 return{h:c[0],txt:sp(c[0].replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()),
  segs:[...c[0].matchAll(/<button type="button" data-abc-seg="([ABC])" aria-pressed="(\w+)" title="([^"]*)" class="[^"]*" style="flex:(\d+) 1 0%;background:([^;]+);color:([^;"]+)(;opacity:([\d.]+))?" onclick="([^"]*)">([^<]*)<\/button>/g)].map(q=>({k:q[1],pressed:q[2]=='true',title:sp(q[3]),flex:+q[4],bg:q[5],fg:q[6],op:q[8]?+q[8]:1,on:q[9],txt:q[10]})),
  rows:[...c[0].matchAll(/<tr data-abc-row="([ABC])" title="([^"]*)" class="([^"]*)" onclick="([^"]*)">([\s\S]*?)<\/tr>/g)].map(q=>({k:q[1],title:sp(q[2]),on:q[4],sel:/(^| )bg-indigo-500\/10$/.test(q[3]),txt:sp(q[5].replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()),bg:(q[5].match(/background:([^;"]+)/)||[])[1]}))}};
test('BR · Fornecedores: cartão CURVA ABC DE FORNECEDORES (barra A/B/C + tabela de 3 classes) fica acima de FORNECEDORES; o cartão grande antigo e o gráfico da curva saíram',()=>{
 const m=monta({data:BASE_ABC});m.dash.t('for');const d=abcNovo(m),h=m.els.dres.innerHTML;assert.ok(d,'o cartão existe');
 const iCat=h.indexOf('>CATEGORIA TIPO'),iAbc=h.indexOf('data-for-abc'),iSup=h.indexOf('data-for-sup'),iMes=h.indexOf('data-for-mes'),iLan=h.indexOf('>LANÇAMENTOS');
 assert.ok(iCat>=0&&iCat<iAbc&&iAbc<iSup&&iSup<iMes&&iMes<iLan,'ordem: CATEGORIA TIPO · CURVA ABC · FORNECEDORES · SAÍDA POR MÊS · LANÇAMENTOS ('+[iCat,iAbc,iSup,iMes,iLan]+')');
 assert.ok(/<h2 class="font-semibold mb-3">CURVA ABC DE FORNECEDORES<\/h2>/.test(d.h),'título');
 assert.ok(!/CURVA ABC · FORNECEDORES/.test(h)&&!/A até 80% · B até 95%/.test(h),'o título e a legenda do cartão antigo saíram');
 assert.ok(!/data-abc-cls|data-abc-desc|id="dcabc"|% ACUMULADO/.test(h),'sem os 3 cartões, a curva de Pareto nem a tabela de 34 linhas');assert.equal(ultimo(m,'dcabc'),undefined,'o gráfico dcabc não é mais desenhado');assert.equal((h.match(/<canvas/g)||[]).length,1,'só o gráfico SAÍDA POR MÊS sobra na aba');
 assert.deepEqual(d.segs.map(q=>q.k),['A','B','C']);assert.deepEqual(d.segs.map(q=>q.txt),['A','B','C']);
 assert.deepEqual(d.segs.map(q=>q.flex),[80000,16010,3990],'largura de cada classe = o valor dela em centavos (soma 100000 = R$ 1.000,00)');
 assert.deepEqual(d.segs.map(q=>q.bg),['#c62828','#e45757','#f19a9a'],'vermelho da aba (o mesmo de SAÍDA POR MÊS) e dois tons mais claros');
 assert.deepEqual(d.segs.map(q=>q.fg),['#ffffff','#0b1220','#0b1220'],'a letra acompanha o contraste');assert.ok(d.segs.every(q=>!q.pressed&&q.op==1),'nenhuma classe escolhida: todas cheias');
 assert.deepEqual(d.segs.map(q=>q.on),["dash.fv('FK','A')","dash.fv('FK','B')","dash.fv('FK','C')"]);
 assert.ok(/Classe A · Até 80% do valor · 1 fornecedor · R\$ 800,00\. Clique para filtrar\./.test(d.segs[0].title)&&/Classe B · Até 15% do valor · 2 fornecedores · R\$ 160,10\./.test(d.segs[1].title)&&/Classe C · Até 5% do valor · 3 fornecedores · R\$ 39,90\./.test(d.segs[2].title),d.segs.map(q=>q.title).join(' | '));
 assert.deepEqual(d.rows.map(q=>q.txt),['A Até 80% 1 (16,7%) R$ 800,00 80,0%','B Até 15% 2 (33,3%) R$ 160,10 16,0%','C Até 5% 3 (50,0%) R$ 39,90 4,0%'],'CLASSE · FORNECEDORES (e % deles) · VALOR · % DO VALOR');
 assert.deepEqual(d.rows.map(q=>q.bg),['#c62828','#e45757','#f19a9a'],'o selo da classe tem a cor da barra');
 for(const k of['A','B','C'])assert.ok(d.rows.find(q=>q.k==k).title.startsWith({A:'Poucos fornecedores',B:'Peso intermediário',C:'Muitos fornecedores'}[k])&&d.rows.find(q=>q.k==k).title.endsWith('Clique para filtrar.'),'dica da linha '+k);
 assert.ok(['CLASSE','FORNECEDORES','VALOR','% DO VALOR'].every(t=>d.h.includes('>'+t+'<'))&&/<table id="dabc" data-no-report-sort/.test(d.h),'cabeçalhos e sem os botões ⇅');
 const ab=m.dash.abc(supOr(BASE_ABC));assert.equal(d.segs.reduce((t,q)=>t+q.flex,0),ab.T,'as larguras somam o total da curva, ao centavo');ab.rows.length;
 /* mesma conta do abcCalc (oráculo): nº e valor de cada classe */
 ['A','B','C'].forEach((k,i)=>{const o=ab.cl[k];assert.equal(d.segs[i].flex,o.c);assert.ok(d.rows[i].txt.includes(brl(o.c))&&d.rows[i].txt.includes(o.n+' ('+p1(o.n*100/ab.rows.length)+')')&&d.rows[i].txt.endsWith(p1(o.c*100/ab.T)),d.rows[i].txt)});
});
test('BR · CURVA ABC DE FORNECEDORES: mesma cor no tema claro e no escuro (vermelho da aba); classe vazia some da barra mas continua na tabela; sem fornecedor, só a mensagem',()=>{
 for(const dark of[false,true]){const m=monta({data:BASE_ABC,dark});m.dash.t('for');const d=abcNovo(m);assert.deepEqual(d.segs.map(q=>q.bg),['#c62828','#e45757','#f19a9a'],'tema '+(dark?'escuro':'claro'));
  const bc=ultimo(m,'dc9').cfg.data.datasets[0].backgroundColor,c=Array.isArray(bc)?bc[0]:bc;assert.equal(c,d.segs[0].bg,'a classe A usa o mesmo vermelho das colunas de SAÍDA POR MÊS');
  assert.ok(lista(m).rows.every(r=>r.bar.every(b=>b.bg=='#c62828')),'barras da lista FORNECEDORES em vermelho (tema '+(dark?'escuro':'claro')+')')}
 const um={...BASE_BD,r:[...BASE_BD.r.filter(r=>r[0]!='P'),FORB('U1',100.00,'Materiais')]},m1=monta({data:um});m1.dash.t('for');const d1=abcNovo(m1);
 assert.deepEqual(d1.segs.map(q=>q.k),['A'],'um fornecedor só: a barra tem só a classe A');assert.deepEqual(d1.rows.map(q=>q.txt),['A Até 80% 1 (100,0%) R$ 100,00 100,0%','B Até 15% 0 (0,0%) R$ 0,00 0,0%','C Até 5% 0 (0,0%) R$ 0,00 0,0%'],'as 3 linhas continuam, com zeros');
 const m2=monta({data:BASE_ABC});m2.dash.t('for');m2.dash.q('zzz');const e=abcNovo(m2);assert.ok(/Nenhum fornecedor com saída para os filtros\./.test(e.txt)&&e.segs.length==0&&e.rows.length==0,e.txt);
});
test('BR · CURVA ABC DE FORNECEDORES: as classes seguem Categoria e Busca, mas NÃO o fornecedor escolhido nem a própria classe escolhida',()=>{
 const m=monta({data:BASE_ABC});m.dash.t('for');const a0=abcNovo(m);
 m.dash.fv('FS','S3',1);const a1=abcNovo(m);assert.deepEqual(a1.rows.map(q=>q.txt),a0.rows.map(q=>q.txt),'escolher um fornecedor não muda a curva');assert.deepEqual(a1.segs.map(q=>q.flex),a0.segs.map(q=>q.flex));
 m.dash.fv('FS','',1);m.dash.fv('FK','B');const a2=abcNovo(m);assert.deepEqual(a2.rows.map(q=>q.txt),a0.rows.map(q=>q.txt),'escolher uma classe não muda a curva (ela compara todos)');assert.deepEqual(a2.segs.map(q=>q.flex),a0.segs.map(q=>q.flex));
 m.dash.fv('FK','B');m.dash.fv('FC','Materiais',1);const a3=abcNovo(m);assert.deepEqual(a3.rows.map(q=>q.txt),['A Até 80% 2 (40,0%) R$ 160,10 80,1%','B Até 15% 2 (40,0%) R$ 35,05 17,5%','C Até 5% 1 (20,0%) R$ 4,85 2,4%'],'só a Categoria Materiais: 100,10 + 60,00 = 80,05% já fecha a A');
 m.dash.fv('FC','',1);m.dash.q('S1');assert.deepEqual(abcNovo(m).segs.map(q=>q.k),['A'],'a Busca restringe a base');
});
test('BR · clicar numa classe filtra a aba: KPI, CATEGORIA TIPO, FORNECEDORES, SAÍDA POR MÊS, LANÇAMENTOS e a janela dos lançamentos mostram só os fornecedores dela; de novo, tira',()=>{
 const m=monta({data:BASE_ABC});m.dash.t('for');
 const kpi=()=>sp(m.els.dkp.innerHTML.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')),lan=()=>[...m.els.dres.innerHTML.match(/<table id="dlan"[\s\S]*?<\/tbody>/)[0].matchAll(/<tr class="border-t[^"]*cursor-pointer[^>]*onclick="dash\.det\(\d+\)">([\s\S]*?)<\/tr>/g)].map(q=>[...q[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(z=>sp(z[1].replace(/<[^>]+>/g,'').trim())));
 const k0=kpi();assert.equal(lan().length,7,'sem filtro: 7 lançamentos');assert.ok(!/Classe ABC/.test(m.els.dchips.innerHTML));
 m.dash.fv('FK','B');const d=abcNovo(m),L=lista(m);
 assert.deepEqual(d.segs.map(q=>[q.k,q.pressed,q.op]),[['A',false,.35],['B',true,1],['C',false,.35]],'a classe escolhida fica cheia e as outras esmaecem');assert.deepEqual(d.rows.map(q=>q.sel),[false,true,false],'a linha escolhida fica marcada');
 assert.deepEqual(L.rows.map(r=>[r.n,r.i]),[['S2',1],['S3',2]],'a lista mostra só a classe B (posição na lista 1 e 2)');assert.deepEqual(L.rows.map(r=>r.rk),['2','3'],'o # continua sendo a posição na curva (2º e 3º)');assert.equal(L.btn,undefined,'sem botão: nada escondido');
 assert.ok(L.rows.every(r=>r.k=='B'&&r.bar.every(b=>b.w>0&&b.op==1)));assert.ok(Math.abs(L.rows[0].bar[0].w-100.10*100/800)<1e-9,'a barra segue a escala da curva toda: S2 = 100,10 ÷ 800,00 (maior fornecedor, S1, que está fora da classe B)');
 assert.ok(/Classe ABC: B/.test(m.els.dchips.innerHTML)&&/dash\.rm\('FK'\)/.test(m.els.dchips.innerHTML),'etiqueta com ✕');
 assert.notEqual(kpi(),k0);assert.ok(/160,10/.test(kpi())&&!/1\.000,00/.test(kpi()),'KPI Total saídas só da classe B: '+kpi());
 assert.deepEqual(lan().map(x=>x[3]),['S2','S3'],'LANÇAMENTOS: só S2 e S3');
 const piv=m.els.dres.innerHTML.match(/<h2[^>]*>CATEGORIA TIPO[\s\S]*?<\/table>/)[0];assert.ok(/>Materiais</.test(piv)&&!/>Serviços</.test(piv),'CATEGORIA TIPO: só Materiais (S2 e S3); a S1, de Serviços, saiu');
 const dc=ultimo(m,'dc9').cfg.data.datasets[0].data;assert.equal(Array.from(dc).reduce((t,x)=>t+x,0).toFixed(2),'160.10','SAÍDA POR MÊS: soma só a classe B');assert.ok(/fornecedores da classe B/.test(m.els.dres.innerHTML.match(/data-for-mes[\s\S]*?<\/h2>/)[0]),'subtítulo do gráfico');
 m.dash.o3('Saídas filtradas');const md=m.els['dd-body'].innerHTML;assert.ok(/>S2</.test(md)&&/>S3</.test(md)&&!/>S1</.test(md)&&/^2 lançamento\(s\)/.test(m.els['dd-sub'].textContent),'a janela do KPI traz só a classe B: '+m.els['dd-sub'].textContent);m.dash.cl();
 const pv=m.els.dres.innerHTML.match(/<h2[^>]*>CATEGORIA TIPO[\s\S]*?<\/table>/)[0],cel=[...pv.matchAll(/dash\.dr\((\d+)\)/g)].map(q=>+q[1]);assert.ok(cel.length>=2,'células da CATEGORIA TIPO com janela: '+cel);
 for(const i of cel){m.dash.dr(i);const b=m.els['dd-body'].innerHTML;assert.ok(!/>S[1456]</.test(b)&&/>S[23]</.test(b),'a janela da célula '+i+' traz só S2 e S3 (a classe B), nunca os outros fornecedores de Materiais');m.dash.cl()}
 const g=ultimo(m,'dc9');const ix=Array.from(g.cfg.data.datasets[0].data).findIndex(x=>x>0);g.cfg.options.onClick({},[{index:ix,datasetIndex:0}]);assert.ok(/Classe B · out\/2026/.test(m.els['dash-md'].innerHTML)&&!/>S1</.test(m.els['dd-body'].innerHTML)&&/>S2</.test(m.els['dd-body'].innerHTML),'a janela da coluna: título com a classe e só os fornecedores dela');m.dash.cl();
 /* clicar de novo (na barra ou na linha) tira; outra classe troca; ✕ e Limpar filtros tiram */
 m.dash.fv('FK','B');assert.ok(!/Classe ABC/.test(m.els.dchips.innerHTML)&&lan().length==7&&kpi()==k0,'clicar na mesma classe tira o filtro');
 m.dash.fv('FK','C');assert.deepEqual(lista(m).rows.map(r=>r.n),['S4','S5','S6']);m.dash.fv('FK','A');assert.deepEqual(lista(m).rows.map(r=>r.n),['S1'],'clicar noutra classe troca');
 m.dash.rm('FK');assert.equal(lista(m).rows.length,6);m.dash.fv('FK','A');m.dash.clr();assert.equal(lista(m).rows.length,6,'Limpar filtros também tira a classe');assert.ok(!/Classe ABC/.test(m.els.dchips.innerHTML));
});
test('BR · classe + Categoria + fornecedor: a classe vale dentro da Categoria; escolher o fornecedor dentro da classe afunila; a classe sem fornecedor deixa a lista vazia, com a linha da tabela para desfazer',()=>{
 const m=monta({data:BASE_ABC});m.dash.t('for');m.dash.fv('FC','Materiais',1);m.dash.fv('FK','A');
 assert.deepEqual(lista(m).rows.map(r=>r.n),['S2','S3'],'dentro de Materiais, a classe A é S2 e S3 (100,10 + 60,00 = 80,05%)');
 m.dash.fv('FS','S3',1);assert.deepEqual(lista(m).rows.map(r=>[r.n,r.sel]),[['S2',false],['S3',true]]);const k=sp(m.els.dkp.innerHTML.replace(/<[^>]+>/g,' '));assert.ok(/60,00/.test(k)&&!/160,10/.test(k),'o KPI soma só o S3: '+k);
 m.dash.fv('FS','',1);m.dash.fv('FC','Serviços',1);assert.deepEqual(lista(m).rows.map(r=>r.n),['S1'],'dentro de Serviços só há a S1 (classe A)');
 m.dash.fv('FK','C');const e=lista(m);assert.equal(e.rows.length,0,'Serviços não tem classe C');assert.ok(/Nenhum fornecedor com saída para os filtros\./.test(m.els.dres.innerHTML.match(/data-for-sup[\s\S]*?(?=\n   <div class="card" data-for-mes)/)[0]));
 assert.ok(abcNovo(m).rows.some(q=>q.k=='C'&&q.sel)&&/dash\.fv\('FK','C'\)/.test(abcNovo(m).rows.find(q=>q.k=='C').on),'a linha C continua na tabela (selecionada), para desfazer');m.dash.fv('FK','C');assert.deepEqual(lista(m).rows.map(r=>r.n),['S1']);
});

test('BR · escolher uma classe tira o fornecedor escolhido (a classe é um nível acima); tirar a classe mantém o fornecedor; escolher o fornecedor dentro da classe afunila',()=>{
 const m=monta({data:BASE_ABC});m.dash.t('for');const kpi=()=>sp(m.els.dkp.innerHTML.replace(/<[^>]+>/g,' ').replace(/\s+/g,' '));
 m.dash.fv('FS','S3',1);assert.ok(/Fornecedor: S3/.test(m.els.dchips.innerHTML));
 m.dash.fv('FK','A');assert.ok(!/Fornecedor: S3/.test(m.els.dchips.innerHTML)&&/Classe ABC: A/.test(m.els.dchips.innerHTML),'classe A com o S3 (classe B) escolhido: o S3 sai, em vez de zerar tudo');assert.ok(/800,00/.test(kpi())&&lista(m).rows.map(r=>r.n).join()=='S1');
 m.dash.fv('FK','B');m.dash.fv('FS','S2',1);assert.deepEqual(lista(m).rows.map(r=>[r.n,r.sel]),[['S2',true],['S3',false]],'dentro da classe B, o S2 afunila');assert.ok(/Classe ABC: B/.test(m.els.dchips.innerHTML)&&/Fornecedor: S2/.test(m.els.dchips.innerHTML));
 m.dash.fv('FK','B');assert.ok(!/Classe ABC/.test(m.els.dchips.innerHTML)&&/Fornecedor: S2/.test(m.els.dchips.innerHTML),'clicar de novo na classe tira só a classe: o fornecedor continua');
 m.dash.fv('FK','B');assert.ok(!/Fornecedor: S2/.test(m.els.dchips.innerHTML),'escolher a classe B com o S2 (da própria classe) escolhido também tira o fornecedor');
});
test('BQ · FORNECEDORES em lista: mesma ordem, valores (centavos), % do total e classe da CURVA ABC; barra proporcional; QTDE PAG com pílula quando passa de 1',()=>{
 const m=monta({data:BASE_L});m.dash.t('for');const L=lista(m);assert.ok(L,'a lista existe');
 const ab=m.dash.abc(supOr(BASE_L)),rk=ab.rows;
 const vis=L.rows.filter(r=>r.i<=rk.length);assert.equal(vis.length,rk.length,'uma linha para cada fornecedor da curva');
 vis.forEach((r,j)=>{const a=rk[j];assert.equal(r.i,j+1,'posição na lista');assert.equal(r.rk,String(a.i),'mesma posição #');assert.equal(r.n,a.n,'mesmo fornecedor');assert.equal(r.k,a.k,'mesma classe');assert.equal(r.valor,brl(a.c),'valor exato '+a.n);assert.equal(r.pct,p1(a.pct),'% do total');assert.equal(r.q,String(a.q),'QTDE PAG')});
 vis.forEach((r,j)=>{const a=rk[j],w=a.c*100/rk[0].c;r.bar.forEach(b=>{assert.ok(Math.abs(b.w-w)<1e-9,'a barra de '+r.n+' tem '+w+'% (veio '+b.w+')');assert.equal(b.min,2)});assert.equal(r.bar.length,2,'a barra existe uma vez para telas largas e outra (mobile) sob o nome')});
 assert.equal(vis[0].bar[0].w,100,'o maior fornecedor ocupa a barra inteira');
 const q2=vis.filter(r=>+r.q>1);assert.ok(q2.length>=1&&q2.every(r=>r.pill),'pílula quando QTDE PAG > 1');assert.ok(vis.filter(r=>+r.q==1).every(r=>!r.pill),'sem pílula com 1 pagamento');
 assert.ok(/<table id="dfor" data-no-report-sort/.test(L.h),'tabela sem os botões ⇅ do ordenador geral');
 assert.ok(['#','FORNECEDOR','VALOR','% DO TOTAL','CURVA ABC','QTDE PAG'].every(t=>L.h.includes('>'+t+'<')),'cabeçalhos');
 assert.ok(vis.every(r=>r.bar.every(b=>b.bg=='#c62828')),'barras em vermelho (o mesmo de SAÍDA POR MÊS)');
});
test('BQ · FORNECEDORES: 10 maiores + "Ver os outros N fornecedores" (abre e fecha); quem tem saldo zero/negativo vem no fim, sem barra e sem classe',()=>{
 const m=monta({data:BASE_L});m.dash.t('for');let L=lista(m);const N=L.rows.length;assert.equal(N,15,'14 fornecedores com saldo positivo + 1 fora da curva (EST: 100,00 − 150,00)');
 assert.deepEqual(L.rows.filter(r=>!r.hidden).map(r=>r.i),[1,2,3,4,5,6,7,8,9,10],'só os 10 maiores aparecem');assert.equal(L.rows.filter(r=>r.hidden).length,5);
 assert.equal(L.btn,'Ver os outros 5 fornecedores ▾');assert.equal(L.exp,'false');
 const fim=L.rows[N-1];assert.equal(fim.n,'EST');assert.equal(fim.k,'—');assert.equal(fim.pct,'—');assert.equal(fim.valor,'-R$ 50,00');assert.equal(fim.bar[0].w,0);assert.equal(fim.bar[0].min,0);assert.equal(fim.i,15);
 m.dash.sm();L=lista(m);assert.equal(L.rows.filter(r=>r.hidden).length,0,'todos aparecem');assert.equal(L.btn,'Ver só os 10 maiores ▴');assert.equal(L.exp,'true');assert.ok(/max-height:640px;overflow:auto/.test(L.h)&&/sticky top-0/.test(L.h),'lista longa rola numa caixa, com o cabeçalho fixo');
 m.dash.sm();L=lista(m);assert.equal(L.rows.filter(r=>r.hidden).length,5);assert.equal(L.btn,'Ver os outros 5 fornecedores ▾');
 /* com até 10 fornecedores não há botão */
 const m2=monta({data:BASE_ABC});m2.dash.t('for');const L2=lista(m2);assert.ok(L2.rows.every(r=>!r.hidden)&&L2.btn===undefined,'6 fornecedores: sem botão');
});
test('BQ · FORNECEDORES: clicar na linha filtra pelo fornecedor (de novo, tira); o escolhido fora dos 10 maiores aparece mesmo com a lista fechada; os outros ficam esmaecidos',()=>{
 const m=monta({data:BASE_L});m.dash.t('for');const a0Txt=abcNovo(m).rows.map(q=>q.txt).join('|');clickRow(m,3);let L=lista(m);let s=L.rows.find(r=>r.sel);assert.ok(s&&s.i==3,'a linha clicada fica marcada');
 L.rows.forEach(r=>r.bar.forEach(b=>assert.equal(b.op,r.i==3?1:.35,'só a barra do escolhido fica cheia ('+r.n+')')));
 assert.equal(abcNovo(m).rows.map(q=>q.txt).join('|'),a0Txt,'a curva continua a de todos');
 clickRow(m,3);L=lista(m);assert.ok(!L.rows.some(r=>r.sel)&&L.rows.every(r=>r.bar.every(b=>b.op==1)),'clicar de novo tira o fornecedor');
 clickRow(m,13);L=lista(m);const r13=L.rows.find(r=>r.i==13);assert.ok(!r13.hidden&&r13.sel,'o fornecedor #13 escolhido aparece mesmo com a lista fechada');assert.equal(L.rows.filter(r=>!r.hidden).length,11);assert.equal(L.btn,'Ver os outros 4 fornecedores ▾','o botão não conta o que já aparece');
});
test('BQ · FORNECEDORES: sem fornecedor na busca, mensagem no lugar da lista; tema escuro mantém o vermelho da barra',()=>{
 const m=monta({data:BASE_L});m.dash.t('for');m.dash.q('zzz');const h=m.els.dres.innerHTML,c=h.match(/data-for-sup[\s\S]*?(?=\n   <div class="card" data-for-mes)/)[0];assert.ok(/Nenhum fornecedor com saída para os filtros\./.test(c)&&!/<table/.test(c)&&!/data-for-more/.test(c),'estado vazio');
 const md=monta({data:BASE_L,dark:true});md.dash.t('for');const escuro=lista(md);
 const c1=(()=>{const m1=monta({data:BASE_L});m1.dash.t('for');return lista(m1).rows[0].bar[0].bg})();assert.equal(c1,'#c62828');assert.equal(escuro.rows[0].bar[0].bg,'#c62828','a barra é vermelha também no tema escuro (a cor própria das colunas de SAÍDA POR MÊS)');
});
/* ---------- Pedido BY · rótulos Até 80% / Até 15% / Até 5%, CATEGORIA TIPO por TOTAL (maior → menor) e colunas de PESO % ---------- */
test('BY · peso percentual: centavos inteiros, meio para cima, sinais, total zero e valores minúsculos',()=>{
 const c=load(),p=c.peso;
 assert.equal(p(35,10000),'0,4%','35 ÷ 10.000 = 0,35% → 0,4% (em ponto flutuante daria 0,3)');assert.equal(p(0.5,1000),'0,1%','0,05% → 0,1% (meio para cima)');assert.equal(p(0.49,1000),'<0,1%','0,049% não vira 0,0%');
 assert.equal(p(1,3),'33,3%');assert.equal(p(2,3),'66,7%');assert.equal(p(5,5),'100,0%');assert.equal(p(800,1000),'80,0%');assert.equal(p(0.1+0.2,1),'30,0%','0,1 + 0,2 = 0,30000000000000004 em ponto flutuante: vale 30 centavos');
 assert.equal(p(0,5),'0,0%','valor zero');assert.equal(p(5,0),'—','total zero: não há peso');assert.equal(p(0,0),'—');assert.equal(p(0.01,1000),'<0,1%','1 centavo em 1.000 reais: existe, mas arredonda a 0,0');
 assert.equal(p(-250,1000),'-25,0%','estorno (sinal contrário ao total) dá peso negativo');assert.equal(p(-0.01,1000),'>-0,1%');assert.equal(p(-5,-10),'50,0%','os dois negativos: peso positivo');assert.equal(p(1234567.89,1234567.89),'100,0%');
 /* confere contra BigInt (arredondamento exato, meio para cima) em 400 pares ao centavo, de R$ 0,01 a R$ 99 bilhões */
 let sd=12345;const rnd=n=>{sd=(sd*1103515245+12345)%2147483648;return sd%n};
 for(let i=0;i<400;i++){const mag=[100,10000,1e6,1e9,1e12][rnd(5)],A=rnd(mag)*(rnd(4)==0?-1:1),B=(rnd(mag)+1)*(rnd(5)==0?-1:1);if(!A)continue;
  const n=BigInt(Math.abs(A))*1000n,d=BigInt(Math.abs(B)),esp=Number((2n*n+d)/(2n*d))*((A<0)==(B<0)?1:-1);
  assert.equal(c.pesoD(A/100,B/100),esp,'pesoD('+A+' centavos, '+B+' centavos)')}
 assert.equal(c.pesoD(5,0),null);assert.equal(c.pesoD(0,5),0);
});
test('BY · ordem em uso na CATEGORIA TIPO: sem escolha, TOTAL do maior para o menor; a escolhida só vale se a coluna ainda existe',()=>{
 const c=load();assert.deepEqual(JSON.parse(JSON.stringify(c.ordEf(['2026-01']))),{c:'TOTAL',d:1},'padrão');
 const o={Zeta:{t:900,m:{}},Alfa:{t:100,m:{}},Beta:{t:900,m:{}}};
 assert.deepEqual(Array.from(c.fsort(o,['2026-01'],c.ordEf(['2026-01']))),['Beta','Zeta','Alfa'],'TOTAL maior → menor; empate (Beta × Zeta) pelo nome');
});
const pivo=m=>{const h=m.els.dres.innerHTML.match(/<h2[^>]*>CATEGORIA TIPO[\s\S]*?<\/table>/)[0],lim=x=>sp(x.replace(/<button[\s\S]*?<\/button>/g,'').replace(/<[^>]+>/g,'').trim());
 return{h,head:[...h.matchAll(/<th([^>]*)>([\s\S]*?)<\/th>/g)].map(q=>({a:q[1],t:lim(q[2]),b:(q[2].match(/<button[^>]*>([^<]*)<\/button>/)||[])[1],oc:(q[2].match(/dash\.ford\('([^']*)'\)/)||[])[1],sort:(q[1].match(/aria-sort="(\w+)"/)||[])[1]})),
  rows:[...h.match(/<tbody>[\s\S]*<\/tbody>/)[0].matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/g)].map(q=>({a:q[1],c:[...q[2].matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)].map(z=>lim(z[2])),peso:[...q[2].matchAll(/<td[^>]*data-peso="([^"]*)"[^>]*>([^<]*)<\/td>/g)].map(z=>[z[1],z[2]]),ok:(q[2].match(/dash\.ok\((\d+)\)/)||[])[1]}))}};
test('BY · CATEGORIA TIPO abre ordenada por TOTAL (maior → menor) e cada mês e o TOTAL têm uma coluna de peso %',()=>{
 const m=monta({data:BASE_ABC});m.dash.t('for');const d=pivo(m);
 assert.deepEqual(d.head.map(x=>x.t),['CATEGORIA TIPO','SET/2026','% SET','OUT/2026','% OUT','TOTAL','% TOTAL'],'cada coluna de valor tem, ao lado, a sua coluna de peso');
 assert.deepEqual(d.rows.map(r=>r.c[0]),['Serviços','Materiais','Total'],'TOTAL do maior (800) para o menor (200); em ordem alfabética seria Materiais primeiro');
 assert.deepEqual(d.rows[0].c,['Serviços','0,00','—','-800,00','80,0%','-800,00','80,0%']);assert.deepEqual(d.rows[1].c,['Materiais','0,00','—','-200,00','20,0%','-200,00','20,0%']);
 assert.deepEqual(d.rows[2].c,['Total','0,00','—','-1.000,00','100,0%','-1.000,00','100,0%'],'a linha Total soma 100,0% (mês sem saída: “—”)');
 assert.deepEqual(d.rows[0].peso,[['2026-09','—'],['2026-10','80,0%'],['TOTAL','80,0%']],'células de peso identificadas pela coluna');
 const tot=d.head.find(x=>x.t=='TOTAL');assert.ok(tot.sort=='descending'&&tot.b=='▼','o TOTAL aparece como ordem em uso (▼)');
 assert.ok(d.head.filter(x=>/^(SET|OUT)\//.test(x.t)).every(x=>x.sort=='none'&&x.b=='⇅'),'os meses não');
 const pesos=d.head.filter(x=>x.t[0]=='%');assert.equal(pesos.length,3);assert.ok(pesos.every(x=>!x.b&&!x.oc&&/data-no-report-sort/.test(x.a)&&/title="Peso no total d/.test(x.a)),'o peso não tem ⇅ (ordena-se pelo valor ao lado; o ordenador geral também o ignora) e tem uma dica do que é');
});
test('BY · CATEGORIA TIPO: o ⇅ faz o ciclo maior → menor → menor → maior → padrão (TOTAL maior → menor)',()=>{
 const m=monta({data:BASE_ABC});m.dash.t('for');const nomes=()=>pivo(m).rows.map(r=>r.c[0]).join('|');
 assert.equal(nomes(),'Serviços|Materiais|Total');
 m.dash.ford('TOTAL');assert.equal(nomes(),'Materiais|Serviços|Total','TOTAL menor → maior');assert.ok(pivo(m).head.find(x=>x.t=='TOTAL').b=='▲');
 m.dash.ford('TOTAL');assert.equal(nomes(),'Serviços|Materiais|Total','de novo: volta ao padrão (não a “sem ordem”)');assert.ok(pivo(m).head.find(x=>x.t=='TOTAL').b=='▼');
 m.dash.ford('2026-10');assert.equal(nomes(),'Serviços|Materiais|Total','mês de OUT/2026: 800 × 200');let h=pivo(m).head;assert.ok(h.find(x=>x.t=='OUT/2026').b=='▼'&&h.find(x=>x.t=='TOTAL').b=='⇅','o mês passa a ser a ordem em uso; o TOTAL deixa de ser');
 m.dash.ford('2026-10');assert.equal(nomes(),'Materiais|Serviços|Total','mês menor → maior');m.dash.ford('2026-10');assert.equal(nomes(),'Serviços|Materiais|Total','e volta ao padrão');
 m.dash.ford('2026-09');assert.equal(nomes(),'Materiais|Serviços|Total','mês sem saída: todos zero → empate → nome');
 m.dash.clr();assert.equal(nomes(),'Serviços|Materiais|Total','Limpar filtros volta ao padrão');
});
test('BY · CATEGORIA TIPO aberta: os fornecedores também vêm do maior para o menor TOTAL, com o peso sobre o total da coluna',()=>{
 const m=monta({data:{...BASE_ABC,r:[...BASE_ABC.r,FORB('CRED',-50,'Materiais')]}});m.dash.t('for');
 const ki=+pivo(m).rows.find(r=>r.c[0]=='Materiais').ok;m.dash.ok(ki);const d=pivo(m),i=d.rows.findIndex(r=>r.c[0]=='Materiais'),sub=d.rows.slice(i+1,d.rows.length-1);
 assert.deepEqual(d.rows.map(r=>r.c[0]).slice(0,2),['Serviços','Materiais'],'categorias: 800 × 150');
 assert.deepEqual(sub.map(r=>r.c[0]),['S2','S3','CRED','S4','S5','S6'],'fornecedores por magnitude do TOTAL (maior → menor; o estorno entra pelo valor absoluto, como o ⇅ sempre fez)');
 assert.deepEqual(sub.map(r=>r.c[6]),['10,5%','6,3%','-5,3%','2,1%','1,6%','0,5%'],'peso = valor ÷ 950,00 (total do período), com sinal e 1 casa: 100,10 · 60,00 · −50,00 · 20,05 · 15,00 · 4,85');
 assert.equal(d.rows.find(r=>r.c[0]=='Materiais').c[6],'15,8%');assert.equal(d.rows.find(r=>r.c[0]=='Serviços').c[6],'84,2%');assert.equal(d.rows[d.rows.length-1].c[6],'100,0%');
 const soma=sub.map(r=>m.dash.calc.pesoD(+r.c[5].replace(/\./g,'').replace(',','.')*-1,950)).reduce((t,x)=>t+x,0);assert.ok(Math.abs(soma-158)<=3,'os pesos dos fornecedores somam o da categoria (15,8%), a menos do arredondamento de 1 casa: '+soma);
});
test('BY · CATEGORIA TIPO: com filtro, o peso é sobre o Total filtrado (a linha Total) e continua somando 100,0%',()=>{
 const m=monta({data:BASE_ABC});m.dash.t('for');m.dash.fv('FC','Materiais',1);let d=pivo(m);
 assert.deepEqual(d.rows.map(r=>r.c[0]+' '+r.c[6]),['Materiais 100,0%','Total 100,0%'],'só a categoria filtrada: 100% dela');
 m.dash.clr();m.dash.fv('FS','S2',1);d=pivo(m);assert.deepEqual(d.rows.map(r=>r.c[0]+' '+r.c[4]+' '+r.c[6]),['Materiais 100,0% 100,0%','Total 100,0% 100,0%'],'só o fornecedor S2: 100% do que sobrou');
});
test('BY · CURVA ABC: os rótulos viram Até 80% / Até 15% / Até 5% (peso de cada classe); os nomes antigos saíram',()=>{
 const m=monta({data:BASE_ABC});m.dash.t('for');const d=abcNovo(m);
 assert.ok(d.rows.length==3&&d.rows[0].txt.startsWith('A Até 80% ')&&d.rows[1].txt.startsWith('B Até 15% ')&&d.rows[2].txt.startsWith('C Até 5% '),'tabela: '+d.rows.map(r=>r.txt));
 assert.ok(!/até 80%|80% a 95%|acima de 95%/.test(d.h.replace(/title="[^"]*"/g,'')),'o texto visível não tem os nomes antigos');
 assert.ok(d.segs.every(s=>/ · Até (80|15|5)% do valor · /.test(s.title))&&/Classe B · Até 15% do valor/.test(d.segs[1].title),'dicas da barra');
 assert.ok(/\(até 80% do valor\)/.test(d.rows[0].title)&&/de 80% a 95% do valor/.test(d.rows[1].title)&&/últimos 5% do valor/.test(d.rows[2].title),'o comentário de cada classe (BP) continua dizendo o corte acumulado');
});

/* ---------- Pedido CY (V84) / CZ (V85): dash.rxp().saldos = o “= CAIXA TOTAL” da aba Saldos (conta corrente + Contamax + Aplicado), por conta e por mês ---------- */
/* Base FICTÍCIA: três contas cadastradas (123, 456 e 789 sem lançamento), Contamax na conta 123 (aplicação, resgate e rendimento), CDB (que sai da conta corrente), transferência, saldo negativo em 456
   e um mês sem nenhum lançamento (nov) entre out e dez. */
const BASE_CY={v:2,f:1,hc:true,p:{'9.0001':'Transferência entre contas'},x:{},c:[{c:'123',n:'Principal'},{c:'456',n:'Obras'},{c:'789',n:'Sem lançamento'}],
 r:[linha('R','2026-09-05','Receita',1000.10,'123'),linha('P','2026-09-20','FORN X',250.05,'123','','','FORN X','2.0101','FORNECEDORES'),linha('P','2026-09-12','FORN Y',80.20,'456','','','FORN Y','2.0101','FORNECEDORES'),
  linha('P','2026-10-03','Aplicação CDB',200,'123','CDB'),linha('R','2026-10-09','Transferência',300.30,'456','','','Transferência','9.0001'),linha('P','2026-10-09','Transferência',300.30,'123','','','Transferência','9.0001'),
  linha('P','2026-10-28','FORN Y',500.55,'456','','','FORN Y','2.0101','FORNECEDORES'),
  linha('R','2026-10-06','Receita',1.15,'123'),linha('R','2026-10-07','Receita',0.57,'123'),   /* 1,15 × 100 e 0,57 × 100 dão 114,99999… e 56,99999… em ponto flutuante: o saldo tem de sair em centavos exatos */
  linha('R','2026-12-02','Receita',700.07,'123'),linha('R','2026-12-10','Receita',0.01,'456'),linha('P','2026-12-11','FORN X',0.02,'456','','','FORN X','2.0101','FORNECEDORES')],
 i:[linha('R','2026-09-10','CONTAMAX',400.40,'1231','Aplicação','ap'),linha('P','2026-10-15','CONTAMAX',150.15,'1231','Resgate','rs'),linha('R','2026-12-05','CONTAMAX',12.34,'1231','Rendimento','rd','RENDIMENTO RECEBIDO CONTAMAX'),
  linha('R','2026-09-11','CDB',200,'1231','Aplicação','ap'),linha('R','2026-10-03','CDB',200,'1231','Aplicação','ap')]};
const cent_=v=>Math.round(v*100);
test('CY/CZ · dash.rxp().saldos: igual, mês a mês e conta a conta, ao “= CAIXA TOTAL” que a aba Saldos mostra na tela (conta corrente + Contamax + Aplicado em CDB), em centavos exatos',async()=>{
 const m=monta({data:BASE_CY}),D=await m.dash.rxp({cliente:'Receita',contas:['123','456','789']});
 assert.equal(D.ok,true);const S=D.saldos;assert.deepEqual(Object.keys(S),['2026-09','2026-10','2026-11','2026-12'],'do 1º ao último mês da base, sem buraco (nov não tem lançamento)');
 m.dash.t('sal');
 let cur='';const doTab=(mm,c)=>{if(cur!=mm){m.dash.f('M',mm.slice(5));cur=mm}const h=m.view.innerHTML,tr=h.match(new RegExp("<tr[^>]*dash\\.x\\('a_"+c+"'\\)[^>]*>([\\s\\S]*?)</tr>"));assert.ok(tr,'linha da conta '+c+' em '+mm+': '+h.slice(0,200));
  const td=[...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x=>x[1].replace(/<[^>]+>/g,'').trim()),n=td.slice(-5).map(x=>Math.round(Number(x.replace(/^\+/,'').replace(/\./g,'').replace(',','.'))*100));return{cc:n[0],cmx:n[1],cash:n[2],ap:n[3],tot:n[4]}};
 let achados=0;
 for(const mm of ['2026-09','2026-10','2026-12']){for(const c of ['123','456']){const t=doTab(mm,c);assert.equal(cent_(S[mm][c]),t.tot,'caixa total da conta '+c+' em '+mm);assert.equal(t.cc+t.cmx,t.cash,'a tela fecha: conta corrente + Contamax');assert.equal(t.cash+t.ap,t.tot,'a tela fecha: saldo em C/C + Aplicado');if(c=='123')assert.ok(t.ap>0,'a conta 123 tem CDB aplicado: o caixa total não é o saldo em C/C');if(c=='123'&&mm!='2026-09')assert.notEqual(cent_(S[mm][c]),t.cash,'o saldo NÃO é mais o “= SALDO EM C/C” (pedido CZ)');achados++}}
 assert.equal(achados,6);
 /* esperado calculado à parte, direto das linhas acima (centavos), com a regra escrita aqui */
 const esp=(c,mm)=>{let t=0;BASE_CY.r.filter(x=>x[9]==c&&x[1].slice(0,7)<=mm).forEach(x=>{t+=cent_(x[5])*(x[0]=='R'?1:-1)});BASE_CY.i.filter(x=>x[9].startsWith(c)&&x[1].slice(0,7)<=mm).forEach(x=>{t+=cent_(x[5])*(x[0]=='R'?1:-1)});return t};
 for(const mm of Object.keys(S))for(const c of ['123','456'])assert.equal(cent_(S[mm][c]),esp(c,mm),'esperado '+c+' '+mm);
 assert.equal(cent_(S['2026-09']['123']),cent_(1000.10-250.05+400.40+200),'set/123 = 1000,10 − 250,05 + Contamax 400,40 + CDB aplicado 200,00 (o que está investido também é caixa)');
 assert.equal(S['2026-10']['123'],901.72,'out/123 = conta corrente 251,47 + Contamax 250,25 + CDB 400,00');assert.equal(S['2026-12']['123'],1614.13,'dez/123 = 951,54 + 262,59 + 400,00');assert.equal(S['2026-09']['123'],1350.45);
 assert.equal(S['2026-11']['123'],S['2026-10']['123'],'mês sem lançamento repete o anterior');assert.equal(S['2026-11']['456'],S['2026-10']['456']);
 assert.equal(S['2026-10']['456'],-280.45,'saldo negativo fica negativo (−80,20 + 300,30 − 500,55)');
 assert.ok(!('789' in S['2026-09'])&&!('789' in S['2026-12']),'conta sem nenhum lançamento na base fica de fora (não tem saldo a mostrar)');
 for(const mm of Object.keys(S))for(const c of Object.keys(S[mm]))assert.equal(Math.round(S[mm][c]*100)/100,S[mm][c],'centavos exatos '+mm+' '+c);
});
test('CY · dash.rxp().saldos: não depende do filtro Conta/Ano/Mês da tela nem muda o que já era devolvido (meses, cats); só as contas pedidas; sem contas, sem saldos',async()=>{
 const m=monta({data:BASE_CY}),a=await m.dash.rxp({cliente:'Receita',contas:['123','456']}),J=x=>JSON.stringify(x);
 m.dash.t('sal');m.dash.f('M','10');m.dash.t('exe');m.dash.f('CT','456');m.dash.f('Y','2026');
 const b=await m.dash.rxp({cliente:'Receita',contas:['123','456']});assert.equal(J(b.saldos),J(a.saldos),'o saldo não segue o filtro da tela');
 assert.equal(J(b.meses),J(a.meses));assert.equal(J(b.cats),J(a.cats));assert.equal(b.ate,'2026-12-11','o último mês vai até a última data da base');
 const c=await m.dash.rxp({cliente:'Receita',contas:['456']});assert.deepEqual(Object.keys(c.saldos['2026-09']),['456'],'só as contas pedidas');
 assert.equal(J((await m.dash.rxp({cliente:'Receita'})).saldos),'{}','sem contas informadas: sem saldos');
});
test('CY · dash.rxp().saldos: código — só calcula (sem valor ou conta escritos, sem gravar nem ler de fora)',()=>{
 const src=fs.readFileSync(path.join(root,'js/modulos/dashboard.js'),'utf8'),i=src.indexOf('pedido CY · V84 / CZ · V85: o saldo de cada conta ao fim de cada mês'),bloco=src.slice(i,src.indexOf('return{ok:true,vazio:false,ate:maxD()',i));
 assert.ok(i>0&&bloco.length>200);assert.ok(!/localStorage|\.from\(|\.insert\(|\.upsert\(|fetch\(/.test(bloco),'só calcula');assert.ok(!/\b\d{3,}\b/.test(bloco.replace(/\b(100|1000)\b/g,'')),'nenhum saldo ou conta escritos no código');
});
test('CY · dash.rxp().saldos: meses de 1 dígito e virada do ano (jul → out; nov → fev), sem pular nem repetir mês',async()=>{
 const J=x=>JSON.stringify(x),base=(r)=>({v:2,f:1,hc:true,p:{},x:{},c:[{c:'123',n:'Principal'}],r,i:[]});
 const a=await monta({data:base([linha('R','2026-07-01','Receita',10.10,'123'),linha('R','2026-10-01','Receita',5.05,'123')])}).dash.rxp({cliente:'Receita',contas:['123']});
 assert.equal(J(Object.keys(a.saldos)),J(['2026-07','2026-08','2026-09','2026-10']),'os meses 08 e 09 existem (um dígito não quebra a lista)');assert.equal(J(Object.values(a.saldos).map(x=>x['123'])),J([10.10,10.10,10.10,15.15]));
 const b=await monta({data:base([linha('R','2026-11-10','Receita',100,'123'),linha('P','2027-02-03','FORN X',30,'123','','','FORN X','2.0101','FORNECEDORES')])}).dash.rxp({cliente:'Receita',contas:['123']});
 assert.equal(J(Object.keys(b.saldos)),J(['2026-11','2026-12','2027-01','2027-02']),'virada do ano: dez → jan');assert.equal(J(Object.values(b.saldos).map(x=>x['123'])),J([100,100,100,70]));
});
test('CZ · dash.rxp().saldos = CAIXA TOTAL: aplicar na CDB / Compromissada tira da conta corrente e põe no Aplicado (o total não muda); o rendimento e o resgate seguem a conta; sem aba INVESTIMENTO é a conta corrente',async()=>{
 const base=(r,i)=>({v:2,f:1,hc:true,p:{},x:{},c:[{c:'123',n:'Principal'}],r,i});
 const a=await monta({data:base([linha('R','2026-09-01','Receita',1000,'123'),linha('P','2026-10-05','Aplicação CDB',300,'123','CDB'),linha('P','2026-11-03','Aplicação Compromissada',200,'123','COMPROMISSADA'),linha('R','2026-12-04','Resgate CDB',100,'123','CDB')],
  [linha('R','2026-10-05','CDB',300,'1231','Aplicação','ap'),linha('R','2026-11-03','COMPROMISSADA',200,'1231','Aplicação','ap'),linha('R','2026-11-30','CDB',5.55,'1231','Rendimento','rd','RENDIMENTO'),linha('P','2026-12-04','CDB',100,'1231','Resgate','rs')])}).dash.rxp({cliente:'Receita',contas:['123']});
 assert.equal(JSON.stringify(Object.values(a.saldos).map(x=>x['123'])),JSON.stringify([1000,1000,1005.55,1005.55]),'set 1000 · out: aplicou 300 (cc 700 + CDB 300 = 1000) · nov: +200 Compromissada (cc 500, aplicado 500) e +5,55 de rendimento = 1005,55 · dez: o resgate de 100 volta para a conta e sai do aplicado (o total não muda)');
 const b=await monta({data:base([linha('R','2026-09-01','Receita',1000,'123'),linha('P','2026-10-05','FORN X',250.5,'123','','','FORN X','2.0101','FORNECEDORES')],[])}).dash.rxp({cliente:'Receita',contas:['123']});
 assert.equal(JSON.stringify(Object.values(b.saldos).map(x=>x['123'])),JSON.stringify([1000,749.5]),'sem a aba INVESTIMENTO o caixa total é a conta corrente');
 const c=await monta({data:base([linha('R','2026-09-01','Receita',1000,'123')],[linha('R','2026-09-02','CDB',50,'9991','Aplicação','ap')])}).dash.rxp({cliente:'Receita',contas:['123']});
 assert.equal(c.saldos['2026-09']['123'],1000,'aplicação de OUTRA conta (prefixo 999) não entra');
});
