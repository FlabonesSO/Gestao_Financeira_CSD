-- =====================================================================
-- REIDI · RETENÇÃO CONTRATUAL NA COMPRA  (rode UMA vez no SQL Editor do Supabase; é seguro rodar de novo)   — pedido DA
-- Pré-requisito: reidi-desconto.sql (que exige o reidi-pagamentos.sql e o reidi-retencao.sql). Rode ESTE arquivo por último.
--
-- PARA QUE SERVE
--   Além de PAGAR o fornecedor, RETER IMPOSTOS e dar DESCONTO, parte da NF pode ficar em RETENÇÃO CONTRATUAL: o Consórcio retém uma parcela do valor da NF em garantia
--   do contrato. Essa parcela não é paga ao fornecedor naquele lançamento, então sobrava um "saldo a pagar" que não será pago agora. Agora cada lançamento da compra
--   pode ter um de QUATRO tipos:
--       'pagamento'           → valor pago ao fornecedor (como sempre foi)
--       'retencao'            → parte da NF retida em impostos
--       'desconto'            → parte da NF abatida por desconto
--       'retencao_contratual' → parte da NF retida em garantia do contrato
--   Os quatro QUITAM a compra: saldo = valor negociado − (pagamentos + retenções + descontos + retenções contratuais); status Pago quando a soma fecha o valor negociado;
--   o banco continua recusando que a soma passe do valor negociado. Os lançamentos que já existem continuam como estão (nada muda para eles).
--
-- O QUE O SCRIPT FAZ
--   1) a trava da coluna tipo passa a aceitar também 'retencao_contratual' (a regra antiga é trocada pela nova; nenhum lançamento é alterado)
--   2) atualiza as duas funções de gatilho (limite com a mensagem certa — "valor da retenção contratual" — e Auditoria "registrou retenção contratual …")
--   3) cria a função public.reidi_retencao_contratual_ativa(): é por ela que o site descobre que a retenção contratual já está ativa no banco (devolve true quando a trava aceita 'retencao_contratual')
--
-- Quem pode registrar/alterar/excluir é o mesmo de antes (administrador, ou quem tem "lançar compras" e lançou AQUELA compra): as regras de acesso não mudam.
-- Se o site novo for publicado ANTES deste SQL, ele funciona como antes: a opção "Retenção Contratual" só aparece na janela de lançamento depois que este arquivo é rodado.
-- Se um dia rodar de novo o reidi-desconto.sql, ele mantém a retenção contratual (não a desfaz).
-- =====================================================================

-- 0) Pré-requisito ----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.reidi_pagamentos') is null then
    raise exception 'Rode antes o reidi-pagamentos.sql, o reidi-retencao.sql e o reidi-desconto.sql: falta a tabela de pagamentos do REIDI.' using errcode = '55000';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'reidi_pagamentos' and column_name = 'tipo') then
    raise exception 'Rode antes o reidi-retencao.sql: falta a coluna tipo dos lançamentos.' using errcode = '55000';
  end if;
  if not exists (select 1 from pg_constraint c
                  where c.conrelid = 'public.reidi_pagamentos'::regclass and c.conname = 'reidi_pagamentos_tipo_check' and pg_get_constraintdef(c.oid) like '%desconto%') then
    raise exception 'Rode antes o reidi-desconto.sql: o desconto ainda não está ativo no banco.' using errcode = '55000';
  end if;
end $$;

-- utilitário usado pelas mensagens (o mesmo do reidi-pagamentos.sql)
create or replace function public.fmt_brl(v numeric)
returns text language sql immutable set search_path = public as $$
  select 'R$ ' || translate(to_char(coalesce(v, 0), 'FM999,999,999,999,990.00'), ',.', '.,');
$$;

-- 1) A trava do tipo ------------------------------------------------------------------------
-- troca a regra antiga (pagamento, retencao e desconto) pela nova; as outras travas da tabela (valor, observação…) não são tocadas
do $$
declare c record;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.reidi_pagamentos'::regclass and contype = 'c' and pg_get_constraintdef(oid) ~ '\mtipo\M'
  loop
    execute format('alter table public.reidi_pagamentos drop constraint %I', c.conname);
  end loop;
  alter table public.reidi_pagamentos add constraint reidi_pagamentos_tipo_check check (tipo in ('pagamento', 'retencao', 'desconto', 'retencao_contratual'));
end $$;
comment on column public.reidi_pagamentos.tipo is 'pagamento = pago ao fornecedor · retencao = parte da NF retida em impostos · desconto = parte da NF abatida por desconto · retencao_contratual = parte da NF retida em garantia do contrato (retenção, desconto e retenção contratual quitam o saldo da compra, mas não são pagamento ao fornecedor).';

-- 2) Gatilhos (as mesmas funções dos outros scripts do REIDI, agora cientes da retenção contratual) -----------------------
create or replace function public.reidi_pagamentos_antes()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text; v_vn numeric; v_outros numeric; v_rot text;
begin
  select nome into v_nome from public.perfis where id = auth.uid();
  if tg_op = 'INSERT' then
    new.criado_por      := auth.uid();
    new.criado_por_nome := coalesce(v_nome, new.criado_por_nome);
    new.criado_em       := now();
  else
    new.compra_id       := old.compra_id;          -- um pagamento nunca muda de compra
    new.criado_por      := old.criado_por;
    new.criado_por_nome := old.criado_por_nome;
    new.criado_em       := old.criado_em;
  end if;
  new.obs                 := btrim(coalesce(new.obs, ''));
  new.tipo                := coalesce(new.tipo, 'pagamento');      -- 'pagamento', 'retencao', 'desconto' ou 'retencao_contratual' (a tabela confere); vazio vale pagamento
  new.atualizado_por      := auth.uid();
  new.atualizado_por_nome := coalesce(v_nome, new.atualizado_por_nome);
  new.atualizado_em       := now();

  -- trava a linha da compra: dois pagamentos simultâneos da mesma compra esperam um pelo outro e o limite é conferido com o valor atualizado
  select c.valor_negociado into v_vn from public.reidi_compras c where c.id = new.compra_id for update;
  if v_vn is null then
    raise exception 'Compra não encontrada.' using errcode = '23503';
  end if;
  select coalesce(sum(p.valor), 0) into v_outros from public.reidi_pagamentos p
   where p.compra_id = new.compra_id and p.id is distinct from new.id;
  -- pagamento, retenção de impostos, desconto E retenção contratual quitam a compra: o limite vale para a SOMA dos quatro
  if v_outros + new.valor > v_vn then
    v_rot := case new.tipo when 'retencao' then 'valor retido' when 'desconto' then 'valor do desconto' when 'retencao_contratual' then 'valor da retenção contratual' else 'valor pago' end;
    raise exception 'O % (%) passa do saldo da compra (%). Total negociado %, já %.',
      v_rot, public.fmt_brl(new.valor), public.fmt_brl(v_vn - v_outros), public.fmt_brl(v_vn),
      case new.tipo when 'retencao' then 'quitado (pago + retido) ' when 'desconto' then 'quitado ' when 'retencao_contratual' then 'quitado ' else 'pago ' end || public.fmt_brl(v_outros)
      using errcode = '23514', hint = 'reidi_pagamento_acima_do_saldo';
  end if;
  return new;
end;
$$;

create or replace function public.reidi_pagamentos_depois()
returns trigger language plpgsql security definer set search_path = public as $$
declare r public.reidi_pagamentos; v_login text; v_forn text; v_item text; v_vn numeric; v_pago numeric; v_ev text;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;

  -- força o recálculo do status (e atualiza "última alteração" da compra). Se a compra acabou de ser excluída (cascata), não há o que atualizar.
  update public.reidi_compras set status = status where id = r.compra_id;

  select c.fornecedor, c.item, c.valor_negociado into v_forn, v_item, v_vn from public.reidi_compras c where c.id = r.compra_id;
  if not found then return null; end if;                       -- exclusão em cascata: a exclusão da compra tem a própria linha na Auditoria
  select login into v_login from public.perfis where id = auth.uid();
  select coalesce(sum(p.valor), 0) into v_pago from public.reidi_pagamentos p where p.compra_id = r.compra_id;

  v_ev := case tg_op when 'INSERT' then 'REIDI: registrou ' when 'UPDATE' then 'REIDI: alterou ' else 'REIDI: excluiu ' end
       || case r.tipo when 'retencao' then 'retenção de impostos ' when 'desconto' then 'desconto ' when 'retencao_contratual' then 'retenção contratual ' else 'pagamento ' end
       || public.fmt_brl(r.valor) || ' em ' || to_char(r.data_pagamento, 'DD/MM/YYYY');
  if tg_op = 'UPDATE' and (old.valor is distinct from new.valor or old.data_pagamento is distinct from new.data_pagamento) then
    v_ev := v_ev || ' (antes: ' || public.fmt_brl(old.valor) || ' em ' || to_char(old.data_pagamento, 'DD/MM/YYYY') || ')';
  end if;
  if tg_op = 'UPDATE' and old.tipo is distinct from new.tipo then
    v_ev := v_ev || ' (era ' || case old.tipo when 'retencao' then 'retenção de impostos' when 'desconto' then 'desconto' when 'retencao_contratual' then 'retenção contratual' else 'pagamento' end || ')';
  end if;
  v_ev := v_ev || ' · saldo ' || public.fmt_brl(v_vn - v_pago) || ' · ' || v_forn || coalesce(' · ' || nullif(btrim(v_item), ''), '');
  insert into public.auditoria (usuario, evento) values (coalesce(v_login, 'sistema'), left(v_ev, 200));
  return null;
end;
$$;

-- 3) Aviso para o site: a retenção contratual está ativa ---------------------------------------
create or replace function public.reidi_retencao_contratual_ativa()
returns boolean language sql stable set search_path = public, pg_catalog as $$
  select exists (
    select 1 from pg_constraint c
     where c.conrelid = 'public.reidi_pagamentos'::regclass and c.conname = 'reidi_pagamentos_tipo_check' and pg_get_constraintdef(c.oid) like '%retencao_contratual%');
$$;
revoke all on function public.reidi_retencao_contratual_ativa() from public, anon;
grant execute on function public.reidi_retencao_contratual_ativa() to authenticated;

-- Conferência (rode separado, uma consulta por vez — o editor mostra só o resultado da última):
--   1) a retenção contratual está ativa (deve devolver true):
--        select public.reidi_retencao_contratual_ativa();
--   2) lançamentos por tipo (os antigos continuam 'pagamento', 'retencao' ou 'desconto'):
--        select tipo, count(*), sum(valor) from public.reidi_pagamentos group by tipo order by tipo;
--   3) compras com retenção contratual: pago ao fornecedor × retido × desconto × retenção contratual × saldo (saldo 0 = compra quitada):
--        select c.fornecedor, c.valor_negociado,
--               coalesce(sum(p.valor) filter (where p.tipo = 'pagamento'), 0)           as pago_fornecedor,
--               coalesce(sum(p.valor) filter (where p.tipo = 'retencao'), 0)            as retido_impostos,
--               coalesce(sum(p.valor) filter (where p.tipo = 'desconto'), 0)            as desconto,
--               coalesce(sum(p.valor) filter (where p.tipo = 'retencao_contratual'), 0) as retencao_contratual,
--               c.valor_negociado - coalesce(sum(p.valor), 0) as saldo, c.status
--          from public.reidi_compras c join public.reidi_pagamentos p on p.compra_id = c.id
--         group by c.id having bool_or(p.tipo = 'retencao_contratual') order by c.data_prevista, c.fornecedor;
