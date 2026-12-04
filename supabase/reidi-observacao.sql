-- =====================================================================
-- REIDI · HISTÓRICO DO QUE FOI ALTERADO EM CADA COMPRA  (rode UMA vez; é seguro rodar de novo)   — pedido CB
-- Pré-requisito: reidi-lancamentos.sql já rodado (tabela public.reidi_compras). Não depende dos demais scripts do REIDI.
--
-- PARA QUÊ
--   A planilha "Exportar planilha (modelo)" da Projeção de Compras REIDI ganhou, na última coluna à direita, a coluna OBSERVAÇÃO: para cada compra ela diz
--   o que foi feito no lançamento — "Novo lançamento", "Alteração de valor", "Alteração de data" ou "Alteração de valor e data" — com o dia, quem fez e,
--   nas alterações, o valor/data de antes e o de depois. Até aqui o banco só guardava QUEM alterou por último (atualizado_por_nome/atualizado_em), não O QUÊ:
--   o valor ou a data anteriores se perdiam ao editar. Este script passa a guardá-los.
--
-- O QUE ESTE SCRIPT FAZ
--   1) acrescenta a coluna public.reidi_compras.historico (jsonb, começa vazia: nenhuma compra existente é alterada nem ganha histórico "de mentirinha");
--   2) cria o gatilho trg_reidi_compras_historico (antes de inserir/atualizar):
--        • INSERT → grava o evento "novo lançamento" (dia, hora e nome de quem lançou, vindo do carimbo que já existe);
--        • UPDATE → se o VALOR ORIGINAL, o VALOR NEGOCIADO ou a DATA PREVISTA mudou, acrescenta UM evento com o antes e o depois de cada campo que mudou.
--          Editar só fornecedor, item, categoria, pedido, responsável ou status (e pagamentos) NÃO cria evento; salvar sem mudar nada também não.
--   O histórico só cresce por este gatilho: nem o site nem um cliente conseguem escrevê-lo ou apagá-lo (o gatilho refaz a coluna a partir da linha anterior).
--   Quem pode LER é quem já lê a compra (as regras de acesso da tabela não mudaram: o Lançador continua vendo só as compras dele).
--   Não cria nem apaga tabela, dado ou regra de acesso. Não depende de nenhuma função de permissão.
--
-- Se o site novo subir ANTES deste script, tudo funciona; só a coluna OBSERVAÇÃO sai vazia (o site avisa, ao baixar, que falta rodar este arquivo).
-- Depois de rodar, o histórico começa a valer dali em diante: o que foi editado ANTES não tem como ser recuperado.
-- =====================================================================

-- 0) Pré-requisito ----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.reidi_compras') is null then
    raise exception 'Rode antes o reidi-lancamentos.sql: falta a tabela de compras do REIDI.' using errcode = '55000';
  end if;
end $$;

-- 1) Coluna do histórico ------------------------------------------------------------------------
-- cada evento é um objeto: {"em": quando, "por": nome de quem fez, "tp": "novo" | "alt", "vo": [antes, depois], "vn": [antes, depois], "dt": [antes, depois]}
-- ("vo" = valor original, "vn" = valor negociado, "dt" = data prevista de pagamento; só aparecem os campos que mudaram)
alter table public.reidi_compras add column if not exists historico jsonb not null default '[]'::jsonb;

-- 2) Gatilho ----------------------------------------------------------------------------------
-- o nome começa depois de "trg_reidi_compras_carimbo" na ordem alfabética: o carimbo (atualizado_por_nome) já está preenchido quando este roda
create or replace function public.reidi_compras_historico()
returns trigger language plpgsql set search_path = public as $$
declare v_ev jsonb;
begin
  if tg_op = 'INSERT' then
    new.historico := jsonb_build_array(jsonb_build_object('em', now(), 'por', coalesce(new.atualizado_por_nome, new.criado_por_nome, ''), 'tp', 'novo'));
    return new;
  end if;
  new.historico := coalesce(old.historico, '[]'::jsonb);     -- o histórico não é editável por ninguém: parte sempre do que já estava gravado
  if new.valor_original  is distinct from old.valor_original
  or new.valor_negociado is distinct from old.valor_negociado
  or new.data_prevista   is distinct from old.data_prevista then
    v_ev := jsonb_build_object('em', now(), 'por', coalesce(new.atualizado_por_nome, ''), 'tp', 'alt');
    if new.valor_original  is distinct from old.valor_original  then v_ev := v_ev || jsonb_build_object('vo', jsonb_build_array(old.valor_original,  new.valor_original));  end if;
    if new.valor_negociado is distinct from old.valor_negociado then v_ev := v_ev || jsonb_build_object('vn', jsonb_build_array(old.valor_negociado, new.valor_negociado)); end if;
    if new.data_prevista   is distinct from old.data_prevista   then v_ev := v_ev || jsonb_build_object('dt', jsonb_build_array(old.data_prevista,   new.data_prevista));   end if;
    new.historico := new.historico || jsonb_build_array(v_ev);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_reidi_compras_historico on public.reidi_compras;
create trigger trg_reidi_compras_historico
  before insert or update on public.reidi_compras
  for each row execute function public.reidi_compras_historico();

-- Conferência (rode separado, uma consulta por vez — o editor mostra só o resultado da última):
--   1) a coluna e o gatilho existem (devem devolver 1 linha cada):
--        select column_name from information_schema.columns where table_schema = 'public' and table_name = 'reidi_compras' and column_name = 'historico';
--        select tgname from pg_trigger where tgrelid = 'public.reidi_compras'::regclass and tgname = 'trg_reidi_compras_historico' and not tgisinternal;
--   2) o que já foi registrado, compra a compra:
--        select fornecedor, data_prevista, jsonb_array_length(historico) as eventos, historico
--          from public.reidi_compras where jsonb_array_length(historico) > 0 order by data_prevista, fornecedor;
