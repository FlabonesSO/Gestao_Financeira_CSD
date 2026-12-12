/* Lançamentos da Programação Financeira com ORIGEM (pedido CW · V82) — definição ÚNICA, usada pelas duas telas que abrem a lista de lançamentos:
     · Programação Financeira Quadrimestral (js/modulos/fluxo_caixa.js — clicar num valor da tabela ou numa barra dos gráficos) e
     · Realizado x Projetado (js/modulos/realizado_projetado.js — clicar num valor do PROJETADO).
   Antes eram duas tabelas separadas (“Lançamentos TOTVS” e “Lançamentos (Outras Fontes)”, cada uma com colunas diferentes). Agora é UMA tabela só, com todos os lançamentos juntos e uma última coluna ORIGEM:
     TOTVS         = lançamento da aba “Prog. Financeira (Protheus)” da planilha (item s:'P')
     Outras Fontes = lançamento da aba “Prog. Fin. (Outras Fontes)” da planilha (item s:'O')
   A origem NÃO é gravada: vem de s, que a importação (fluxo.parse) já define pela aba de onde a linha saiu — por isso as bases publicadas antes desta versão não precisam de nenhum ajuste.
   Este arquivo só DESENHA e ORDENA: não soma nem classifica nada (Realizado/Projetado, categoria, mês e saldo continuam sendo decididos pelos módulos de origem). A origem NUNCA decide se um valor é realizado ou projetado.
   Os itens têm a mesma forma nas duas telas: { s, d (data ISO), f (fornecedor), t/tp (título), se (setor), rs (responsável), h (histórico), c (categoria), v (valor) }.
   Coluna “Histórico”: Protheus = coluna HISTÓRICO da aba Protheus; Outras Fontes = coluna I da aba Outras Fontes (antes chamada STATUS, agora HISTÓRICO — é texto livre, nunca um status operacional).
   Não tem dados nem segredo nenhum. */
(function () {
  'use strict';
  const ORIGEM = { P: 'TOTVS', O: 'Outras Fontes' },
    FONTE = { P: 'Aba “Prog. Financeira (Protheus)” da planilha', O: 'Aba “Prog. Fin. (Outras Fontes)” da planilha' },
    TOM = { P: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300', O: 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300' },
    r2 = v => Math.round((+v || 0) * 100) / 100;
  /* nome da origem de um lançamento ('' se o item não tem origem conhecida) */
  const origem = x => ORIGEM[x && x.s] || '';
  /* ordem cronológica (a de sempre nas duas telas): data crescente e, na mesma data, o maior valor (em módulo) primeiro */
  const ordem = (a, b) => { const x = a.d || a.a || '', y = b.d || b.a || ''; return x < y ? -1 : x > y ? 1 : Math.abs(b.v) - Math.abs(a.v) };
  /* quantidade e soma por origem. T = todos (é a soma que a tela mostra no alto: nunca depende do filtro de origem) */
  function resumo(L) {
    const r = { T: { n: 0, s: 0 }, P: { n: 0, s: 0 }, O: { n: 0, s: 0 } };
    (L || []).forEach(x => { r.T.n++; r.T.s += x.v; if (r[x.s]) { r[x.s].n++; r[x.s].s += x.v } });
    ['T', 'P', 'O'].forEach(k => { r[k].s = r2(r[k].s) }); return r;
  }
  /* filtro de origem: 'P' = só TOTVS, 'O' = só Outras Fontes, qualquer outra coisa ('T') = todos */
  const filtra = (L, o) => o == 'P' || o == 'O' ? L.filter(x => x.s == o) : L.slice();
  /* colunas da tabela única. t = título, g = valor (para ordenar e filtrar), h = célula em HTML, r = alinhada à direita, tip = explicação ao passar o mouse.
     p = { esc, brd (data ISO → dd/mm/aaaa), fn (valor → texto), neg (valor → classe, opcional: valor negativo em vermelho), cat (mostra a coluna Categoria) } — a ORIGEM é sempre a ÚLTIMA. */
  function colunas(p) {
    const esc = p.esc, txt = (t, g, w, tip) => ({ t, g, tip, h: x => { const v = g(x); return `<td class="px-2 py-1 ${w} truncate" title="${esc(v)}">${esc(v) || '—'}</td>` } }),
      dta = { t: 'Data prevista', tip: 'Data em que o lançamento entra no fluxo: vencimento real (TOTVS) ou data prevista de pagamento (Outras Fontes)', g: x => x.d, h: x => `<td class="px-2 py-1 whitespace-nowrap">${p.brd(x.d)}</td>` },
      val = { t: 'Valor (R$)', r: 1, g: x => x.v, h: x => `<td class="px-2 py-1 text-right tabular-nums whitespace-nowrap${p.neg ? p.neg(x.v) : ''}">${p.fn(x.v)}</td>` },
      ori = { t: 'Origem', tip: 'De qual aba da planilha o lançamento veio: TOTVS (Protheus) ou Outras Fontes', g: origem, h: x => `<td class="px-2 py-1 whitespace-nowrap"><span class="inline-block rounded-full px-2 py-0.5 text-[11px] font-medium leading-4 ${TOM[x.s] || ''}" title="${esc(FONTE[x.s] || '')}">${esc(origem(x)) || '—'}</span></td>` };
    return [dta, txt('Fornecedor', x => x.f, 'max-w-[220px]'), txt('Título', x => x.s == 'P' ? ((x.tp || '') + ' ' + (x.t || '')).trim() : '', 'max-w-[140px]', 'Só existe nos lançamentos TOTVS (tipo e número do título)'),
      txt('Setor', x => x.s == 'O' ? x.se || '' : '', 'max-w-[140px]', 'Só existe nos lançamentos de Outras Fontes'), txt('Responsável', x => x.s == 'O' ? x.rs || '' : '', 'max-w-[140px]', 'Só existe nos lançamentos de Outras Fontes'),
      txt('Histórico', x => x.h || '', 'max-w-[220px]', 'TOTVS: histórico do título · Outras Fontes: coluna HISTÓRICO da aba'), ...(p.cat ? [txt('Categoria', x => x.c || '', 'max-w-[200px]')] : []), val, ori];
  }
  const th = c => `<th class="px-2 py-1 ${c.r ? 'text-right' : 'text-left'}"${c.tip ? ` title="${String(c.tip).replace(/"/g, '&quot;')}"` : ''}>${c.t}</th>`;
  /* filtro de origem (Todas · TOTVS · Outras Fontes), com a quantidade e a soma de cada uma. NÃO separa a tabela: ela é uma só, o filtro só esconde linhas.
     o = { pre: prefixo dos ids, on: função chamada ao clicar (ex.: 'fluxo.dra'), atual: 'T' | 'P' | 'O', res: resumo(), fmt: valor → texto } */
  function barra(o) {
    const B = (k, nome, tip) => { const r = o.res[k], on = o.atual == k;
      return `<button type="button" id="${o.pre}-${k}" data-origem="${k}" aria-pressed="${on}" title="${tip}" class="px-3 py-1.5 rounded-lg text-sm font-medium text-left border ${on ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'}" onclick="${o.on}('${k}')">${nome}<span class="block text-[11px] font-normal ${on ? 'text-white/85' : 'text-slate-500'}">${r.n} ${r.n == 1 ? 'lançamento' : 'lançamentos'} · ${o.fmt(r.s)}</span></button>` };
    return `<div role="group" aria-label="Filtrar pela origem do lançamento" class="flex flex-wrap gap-2 mb-3">${B('T', 'Todas as origens', 'TOTVS e Outras Fontes juntas')}${B('P', ORIGEM.P, FONTE.P)}${B('O', ORIGEM.O, FONTE.O)}</div>`;
  }
  window.LANC = { ORIGEM, FONTE, origem, ordem, resumo, filtra, colunas, th, barra };
})();
