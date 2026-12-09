-- =====================================================================
-- REALIZADO x PROJETADO · SALDO BANCÁRIO REAL DIGITADO PELO ADMINISTRADOR  (rode UMA vez no SQL Editor do Supabase; é seguro rodar de novo)
-- Pré-requisitos: permissoes.sql, bases-dados.sql e rxp-permissao.sql já instalados.
--
-- PARA QUE SERVE
--   No relatório "Realizado x Projetado" o administrador passa a digitar o saldo REAL de banco no fechamento de cada mês, por conta
--   (Principal 13010565 e Beop 13010584), mais o fechamento do mês anterior ao período (que vira o saldo inicial do 1º mês).
--   Os valores digitados ficam guardados na tabela public.bases, chave 'rxp_saldos' (um único registro: { v: 1, s: { 'AAAA-MM': { '13010565': valor, '13010584': valor } } }).
--   Nenhum valor de saldo vai para o código nem para o GitHub: eles existem somente aqui, no banco.
--
-- O QUE O SCRIPT FAZ
--   1) libera a chave 'rxp_saldos' na tabela public.bases;
--   2) ensina public.pode_ler_base / public.pode_publicar_base a tratar essa chave:
--        ler    → quem tem rxp.ver (o mesmo que abre o relatório Realizado x Projetado);
--        gravar → SOMENTE o administrador (public.is_admin());
--   3) reaplica as regras de acesso por permissão.
--   Não altera nenhum usuário, nenhuma outra base e não cria tabela. Os trechos 1 e 2 são os mesmos do permissoes.sql (que já os traz atualizados).
-- =====================================================================

-- 0) Pré-requisitos
do $$
begin
  if to_regprocedure('public.tem_permissao(text)') is null then
    raise exception 'Rode antes o permissoes.sql (permissões por usuário): este script depende dele.' using errcode = '55000';
  end if;
  if to_regclass('public.bases') is null then
    raise exception 'Rode antes o bases-dados.sql: a tabela public.bases não existe.' using errcode = '55000';
  end if;
  if not ('rxp.ver' = any (public.permissoes_validas())) then
    raise exception 'Rode antes o rxp-permissao.sql (permissão do Realizado x Projetado): este script depende dele.' using errcode = '55000';
  end if;
end $$;

-- 1) Chave nova na tabela public.bases ------------------------------------------------------------------
do $$
declare r record;
begin
  for r in select conname from pg_constraint
            where conrelid = 'public.bases'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%chave%'
  loop
    execute format('alter table public.bases drop constraint %I', r.conname);
  end loop;
  alter table public.bases add constraint bases_chave_check
    check (chave in ('fundo_reserva', 'reidi', 'fluxo_projetado', 'reidi_config', 'dashboard_fornecedores', 'projetado_engenharia', 'rxp_saldos'));
end $$;

-- 2) Quem lê e quem publica cada base ---------------------------------------------------------------------
create or replace function public.pode_ler_base(p_chave text)
returns boolean language sql security definer stable set search_path = public as $$
  select case p_chave
    when 'fundo_reserva'   then public.tem_permissao('fundo.ver')
    when 'fluxo_projetado' then public.tem_permissao('fluxo.ver')
    when 'reidi_config'    then public.tem_permissao('reidi.ver') or public.tem_permissao('lanc.lancar')
    when 'reidi'           then public.tem_permissao('reidi.ver')
    when 'dashboard_fornecedores' then public.tem_permissao('dash.ver') or public.tem_permissao('dash.fornecedores')
    when 'projetado_engenharia' then public.tem_permissao('dash.ver')
    when 'rxp_saldos' then public.tem_permissao('rxp.ver')
    else false
  end;
$$;

create or replace function public.pode_publicar_base(p_chave text)
returns boolean language sql security definer stable set search_path = public as $$
  select case p_chave
    when 'fundo_reserva'   then public.tem_permissao('fundo.publicar')
    when 'fluxo_projetado' then public.tem_permissao('fluxo.publicar')
    when 'reidi_config'    then public.tem_permissao('reidi.parametros')
    when 'dashboard_fornecedores' then public.tem_permissao('dash.publicar')
    when 'projetado_engenharia' then public.tem_permissao('dash.publicar')
    when 'rxp_saldos' then public.is_admin()
    else public.is_admin()
  end;
$$;

-- 3) Reaplica as regras de acesso por permissão ---------------------------------------------------------------
do $$ begin
  if to_regprocedure('public.aplicar_politicas_permissoes()') is not null then perform public.aplicar_politicas_permissoes(); end if;
end $$;

-- Conferência (rode separado, uma consulta por vez):
--   1) a chave foi liberada na tabela de bases (a definição deve citar 'rxp_saldos'):
--        select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.bases'::regclass and conname = 'bases_chave_check';
--   2) depois que o administrador digitar e salvar os saldos no relatório, o registro existe (1 linha; "meses" = meses com saldo digitado):
--        select chave, arquivo, atualizado_em, (select count(*) from jsonb_object_keys(dados -> 's')) as meses from public.bases where chave = 'rxp_saldos';
