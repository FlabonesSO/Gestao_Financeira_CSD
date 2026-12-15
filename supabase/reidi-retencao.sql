-- =====================================================================
-- REIDI · RETENÇÃO DE IMPOSTOS NA COMPRA  (rode UMA vez no SQL Editor do Supabase; é seguro rodar de novo)
-- Pré-requisito: reidi-pagamentos.sql (a tabela public.reidi_pagamentos).
--
-- PARA QUE SERVE
--   A NF com o desconto do REIDI nem sempre é paga inteira ao fornecedor: o Consórcio RETÉM impostos (ISS, INSS, IRRF…) e recolhe por conta do fornecedor.
--   Sobrava então um "saldo a pagar" que nunca seria pago ao fornecedor. Agora cada lançamento da compra tem um TIPO:
--       'pagamento' → valor pago ao fornecedor (como sempre foi)
--       'retencao'  → parte da NF retida em impostos
--   Os dois QUITAM a compra: saldo = valor negociado − (pagamentos + retenções); status Pago quando a soma fecha o valor negociado;
--   o banco continua recusando que a soma passe do valor negociado. Os lançamentos que já existem viram 'pagamento' (nada muda para eles).
--
-- O QUE O SCRIPT FAZ
--   1) cria a coluna public.reidi_pagamentos.tipo (padrão 'pagamento') com a trava dos dois valores
--   2) atualiza as duas funções de gatilho (limite com a mensagem certa e Auditoria "registrou retenção de impostos …")
--
-- Quem pode registrar/alterar/excluir é o mesmo de antes (administrador, ou quem tem "lançar compras" e lançou AQUELA compra): as regras de acesso não mudam.
-- Se o site novo for publicado ANTES deste SQL, ele funciona como antes e, na janela do pagamento, avisa que a retenção ainda não foi ativada no banco.
-- =====================================================================

-- utilitário usado pelas mensagens (o mesmo do reidi-pagamentos.sql)
create or replace function public.fmt_brl(v numeric)
returns text language sql immutable set search_path = public as $$
  select 'R$ ' || translate(to_char(coalesce(v, 0), 'FM999,999,999,999,990.00'), ',.', '.,');
$$;

-- 1) A coluna ------------------------------------------------------------
alter table public.reidi_pagamentos add column if not exists tipo text not null default 'pagamento';
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.reidi_pagamentos'::regclass and conname = 'reidi_pagamentos_tipo_check') then
    alter table public.reidi_pagamentos add constraint reidi_pagamentos_tipo_check check (tipo in ('pagamento', 'retencao'));
  end if;
end $$;
comment on column public.reidi_pagamentos.tipo is 'pagamento = pago ao fornecedor · retencao = parte da NF retida em impostos (quita o saldo da compra, mas não é pagamento ao fornecedor).';

-- 2) Gatilhos (as mesmas funções do reidi-pagamentos.sql, agora cientes do tipo) -----------------------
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

-- Conferência (rode separado, uma consulta por vez):
--   1) a coluna existe e todos os lançamentos antigos viraram 'pagamento':
--        select tipo, count(*), sum(valor) from public.reidi_pagamentos group by tipo order by tipo;
--   2) compras com retenção: pago ao fornecedor × retido × saldo (saldo 0 = compra quitada):
--        select c.fornecedor, c.valor_negociado,
--               coalesce(sum(p.valor) filter (where p.tipo = 'pagamento'), 0) as pago_fornecedor,
--               coalesce(sum(p.valor) filter (where p.tipo = 'retencao'), 0)  as retido,
--               c.valor_negociado - coalesce(sum(p.valor), 0) as saldo, c.status
--          from public.reidi_compras c join public.reidi_pagamentos p on p.compra_id = c.id
--         group by c.id having bool_or(p.tipo = 'retencao') order by c.data_prevista, c.fornecedor;
