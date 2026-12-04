-- =====================================================================
-- ATUALIZAÇÃO DO SITE (botão "Publicar atualização" do administrador)  ·  rode UMA vez no SQL Editor do Supabase (é seguro rodar de novo)
-- Pré-requisito: schema-consorcio-santadulce.sql (is_admin, perfis, auditoria). Independe dos demais módulos.
--
-- O QUE FAZ
--   • Cria public.app_atualizacoes: uma linha por "atualização publicada" (quem, quando, mensagem opcional, se é para atualizar sozinho e a versão do site que os computadores devem receber).
--   • Todo usuário ATIVO lê a tabela (é assim que cada navegador descobre que há versão nova); NINGUÉM grava direto: só a função app_publicar_atualizacao, que exige ADMINISTRADOR ativo.
--   • A função recusa publicar duas vezes em menos de 20 segundos, limpa a mensagem (até 140 caracteres), grava na Auditoria e mantém só as 50 publicações mais recentes.
--   • Liga a tabela ao Realtime: quem está com o site aberto recebe o aviso na hora (e, se o Realtime falhar, o site confere sozinho a cada poucos minutos).
--   • Não altera nenhuma tabela, dado ou regra dos outros módulos. Não guarda nenhum dado do negócio.
-- =====================================================================

-- 0) Pré-requisitos -------------------------------------------------------------------------------
do $$
begin
  if to_regprocedure('public.is_admin()') is null or to_regclass('public.perfis') is null or to_regclass('public.auditoria') is null then
    raise exception 'Rode antes o schema-consorcio-santadulce.sql: este script depende dele.' using errcode = '55000';
  end if;
end $$;

-- 1) Tabela ---------------------------------------------------------------------------------------
create table if not exists public.app_atualizacoes (
  id                  bigint       generated always as identity primary key,
  publicada_em        timestamptz  not null default now(),
  publicada_por       uuid,                                                  -- quem publicou (sem chave estrangeira: o histórico sobrevive à exclusão do usuário)
  publicada_por_nome  text         not null default '' check (char_length(publicada_por_nome) <= 120),
  mensagem            text         not null default '' check (char_length(mensagem) <= 140),
  forcar              boolean      not null default false,                   -- true: os computadores atualizam sozinhos depois de um aviso com contagem regressiva
  versao              text         not null default '' check (char_length(versao) <= 40 and versao ~ '^[A-Za-z0-9._-]*$')   -- versão do site (meta csd-build do index.html) que deve ser entregue
);

-- 2) Acesso: leitura para usuário ativo; nenhuma gravação direta ---------------------------------------------
alter table public.app_atualizacoes enable row level security;
revoke all on table public.app_atualizacoes from public, anon, authenticated;
grant select on table public.app_atualizacoes to authenticated;

drop policy if exists app_atualizacoes_select on public.app_atualizacoes;
create policy app_atualizacoes_select on public.app_atualizacoes for select to authenticated
  using (exists (select 1 from public.perfis p where p.id = auth.uid() and p.ativo));

-- 3) Publicar (só administrador ativo) -------------------------------------------------------------------
create or replace function public.app_publicar_atualizacao(p_mensagem text default '', p_forcar boolean default false, p_versao text default '')
returns public.app_atualizacoes
language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_login text; v_nome text;
  v_msg   text := btrim(regexp_replace(coalesce(p_mensagem, ''), '[[:cntrl:]]+', ' ', 'g'));
  v_ver   text := btrim(coalesce(p_versao, ''));
  r       public.app_atualizacoes;
begin
  if v_uid is null or not public.is_admin() then
    raise exception 'Sem permissão: só o administrador publica a atualização do site.' using errcode = '42501';
  end if;
  if char_length(v_msg) > 140 then
    raise exception 'A mensagem passa de 140 caracteres.' using errcode = '22001';
  end if;
  if char_length(v_ver) > 40 or v_ver !~ '^[A-Za-z0-9._-]*$' then
    raise exception 'Versão inválida (use letras, números, ponto, hífen e sublinhado, até 40 caracteres).' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('app_atualizacoes'));
  if exists (select 1 from public.app_atualizacoes where publicada_em > now() - interval '20 seconds') then
    raise exception 'Já foi publicada uma atualização há poucos segundos. Aguarde um pouco para publicar outra.' using errcode = '55000';
  end if;
  select login, nome into v_login, v_nome from public.perfis where id = v_uid;
  insert into public.app_atualizacoes (publicada_por, publicada_por_nome, mensagem, forcar, versao)
  values (v_uid, left(coalesce(v_nome, v_login, ''), 120), v_msg, coalesce(p_forcar, false), v_ver)
  returning * into r;
  delete from public.app_atualizacoes where id <= r.id - 50;          -- guarda só o histórico recente (ids são crescentes)
  insert into public.auditoria (usuario, evento)
  values (coalesce(v_login, 'sistema'), left('Site: publicou atualização' || case when v_ver <> '' then ' (versão ' || v_ver || ')' else '' end
                                             || case when coalesce(p_forcar, false) then ' · atualização automática' else '' end
                                             || case when v_msg <> '' then ' · ' || v_msg else '' end, 200));
  return r;
end;
$$;
revoke execute on function public.app_publicar_atualizacao(text, boolean, text) from public, anon;
grant  execute on function public.app_publicar_atualizacao(text, boolean, text) to authenticated;

-- 4) Atualização em tempo real (Realtime) -------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'app_atualizacoes') then
    alter publication supabase_realtime add table public.app_atualizacoes;
  end if;
end $$;

-- Conferência (opcional; é só leitura) ---------------------------------------------------------------------------
--   select id, publicada_em, publicada_por_nome, versao, forcar, mensagem from public.app_atualizacoes order by id desc limit 5;
