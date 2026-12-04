-- =====================================================================
-- PROGRAMAÇÃO FINANCEIRA QUADRIMESTRAL · BASES EM EXCEL ANEXADAS (pedido BX)
-- Rode UMA vez no SQL Editor do Supabase (é seguro rodar de novo e não altera nada que já exista).
-- Pré-requisitos: schema-consorcio-santadulce.sql e permissoes.sql (permissões por usuário). Este script roda DEPOIS do permissoes.sql.
--
-- O QUE É
--   • public.fluxo_bases_anexadas → um registro por planilha anexada no relatório: nome do arquivo, tipo, tamanho, quem anexou e quando.
--   • Storage · bucket PRIVADO 'fluxo-bases' → os arquivos (.xlsx, .xlsm ou .xls, até 50 MB cada).
--   No relatório, o botão "📎 Bases anexadas" abre a lista das planilhas anexadas, da MAIS RECENTE para a mais antiga, com "⬇ Baixar" (e "🗑 Excluir"
--   para quem atualiza a base). É só um arquivo guardado para quem quiser baixar: anexar NÃO importa nem publica nada (isso continua no "⬆ Atualizar base").
--
-- QUEM PODE (as mesmas permissões do relatório — nada novo para marcar na tela Usuários)
--   fluxo.ver      → ver a lista e baixar as planilhas
--   fluxo.publicar → anexar e excluir ("Atualizar a base e os parâmetros")
--   Tudo é aplicado AQUI, no banco (RLS e regras do armazenamento): sem a permissão, a lista e os arquivos nem chegam ao navegador,
--   mesmo que alguém abra o endereço direto ou use a API.
--
-- GARANTIAS DO BANCO (ninguém pula pela tela)
--   • Só planilha do Excel (.xlsx, .xlsm ou .xls), com o tipo certo para a extensão · tamanho de 1 byte a 50 MB · nome de 1 a 200 caracteres
--     (sem quebra de linha nem outros caracteres de controle) · caminho do arquivo único e no formato do sistema.
--   • Quem anexou e quando são carimbados pelo banco (a tela não consegue informar outro autor).
--   • A planilha anexada NUNCA é alterada: não existe regra de alteração nem no registro nem no arquivo. Para trocar, exclua e anexe de novo.
--   • Cada anexo e cada exclusão vai para a Auditoria (gatilho no banco).
--
-- DEPOIS DE RODAR: suba o site novo. Sem este SQL o relatório funciona como sempre; o botão avisa, ao abrir, que falta rodar este arquivo.
-- =====================================================================

-- 0) Pré-requisitos ----------------------------------------------------------------------------
do $$
begin
  if to_regprocedure('public.tem_permissao(text)') is null then
    raise exception 'Rode antes o permissoes.sql (permissões por usuário): este script depende dele.' using errcode = '55000';
  end if;
  if to_regclass('public.auditoria') is null or to_regclass('public.perfis') is null then
    raise exception 'Rode antes o schema-consorcio-santadulce.sql: faltam as tabelas perfis/auditoria.' using errcode = '55000';
  end if;
  if to_regclass('storage.buckets') is null then
    raise exception 'O armazenamento (Storage) do Supabase não está disponível neste banco.' using errcode = '55000';
  end if;
end $$;

-- 1) Tabela -----------------------------------------------------------------------------------
create table if not exists public.fluxo_bases_anexadas (
  id              uuid        primary key default gen_random_uuid(),
  nome            text        not null,                       -- nome do arquivo como o usuário o conhece
  path            text        not null,                       -- caminho no bucket 'fluxo-bases'
  tipo            text        not null,                       -- tipo do arquivo (mime)
  bytes           bigint      not null,
  criado_por      uuid        default auth.uid(),
  criado_por_nome text,
  criado_em       timestamptz not null default now(),
  constraint fluxo_bases_anexadas_nome_check  check (char_length(btrim(nome)) between 1 and 200),
  constraint fluxo_bases_anexadas_path_check  check (path ~ '^[0-9a-f]{32}\.(xlsx|xlsm|xls)$'),
  constraint fluxo_bases_anexadas_tipo_check  check (
       (path like '%.xlsx' and tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    or (path like '%.xlsm' and tipo = 'application/vnd.ms-excel.sheet.macroEnabled.12')
    or (path like '%.xls'  and tipo = 'application/vnd.ms-excel')),
  constraint fluxo_bases_anexadas_bytes_check check (bytes > 0 and bytes <= 52428800),
  constraint fluxo_bases_anexadas_path_uq     unique (path)
);
comment on table public.fluxo_bases_anexadas is 'Programação Financeira Quadrimestral: planilhas (base em Excel) anexadas para download (arquivos no bucket fluxo-bases).';
create index if not exists fluxo_bases_anexadas_em_idx on public.fluxo_bases_anexadas (criado_em desc);

-- 2) ANTES de gravar: limpa o nome (sem caracteres de controle nem espaços nas pontas) e carimba autor e data ----
create or replace function public.fluxo_bases_anexadas_antes()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  select nome into v_nome from public.perfis where id = auth.uid();
  new.nome            := btrim(regexp_replace(coalesce(new.nome, ''), '[[:cntrl:]]+', ' ', 'g'));
  new.criado_por      := auth.uid();
  new.criado_por_nome := coalesce(v_nome, new.criado_por_nome);
  new.criado_em       := now();
  return new;
end;
$$;

drop trigger if exists trg_fluxo_bases_anexadas_antes on public.fluxo_bases_anexadas;
create trigger trg_fluxo_bases_anexadas_antes
  before insert on public.fluxo_bases_anexadas
  for each row execute function public.fluxo_bases_anexadas_antes();

-- 3) Auditoria gravada pelo banco (anexou / excluiu) ------------------------------------------------------
create or replace function public.fluxo_bases_anexadas_auditoria()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_login text; r public.fluxo_bases_anexadas;
begin
  select login into v_login from public.perfis where id = auth.uid();
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  insert into public.auditoria (usuario, evento)
  values (coalesce(v_login, 'sistema'),
          left(case tg_op when 'INSERT' then 'Programação Quadrimestral: anexou a base em Excel ' else 'Programação Quadrimestral: excluiu a base em Excel ' end || left(r.nome, 120), 200));
  return null;
end;
$$;

drop trigger if exists trg_fluxo_bases_anexadas_auditoria on public.fluxo_bases_anexadas;
create trigger trg_fluxo_bases_anexadas_auditoria
  after insert or delete on public.fluxo_bases_anexadas
  for each row execute function public.fluxo_bases_anexadas_auditoria();

-- 4) Armazenamento dos arquivos: bucket PRIVADO ---------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fluxo-bases', 'fluxo-bases', false, 52428800,
        array['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel.sheet.macroEnabled.12', 'application/vnd.ms-excel'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 5) Regras de acesso (RLS) e do armazenamento — POR PERMISSÃO ---------------------------------------------
-- Fica numa função para poder ser reaplicada (permissoes.sql chama esta função dentro de aplicar_politicas_permissoes()).
-- Não há regra de alteração (UPDATE) nem na tabela nem no armazenamento: a planilha anexada nunca é sobrescrita.
alter table public.fluxo_bases_anexadas enable row level security;
revoke all on table public.fluxo_bases_anexadas from anon, authenticated;
grant select, insert, delete on table public.fluxo_bases_anexadas to authenticated;

create or replace function public.fluxo_bases_politicas()
returns void language plpgsql set search_path = public as $$
begin
  drop policy if exists fluxo_bases_select on public.fluxo_bases_anexadas;
  create policy fluxo_bases_select on public.fluxo_bases_anexadas for select to authenticated using (public.tem_permissao('fluxo.ver'));
  drop policy if exists fluxo_bases_insert on public.fluxo_bases_anexadas;
  create policy fluxo_bases_insert on public.fluxo_bases_anexadas for insert to authenticated with check (public.tem_permissao('fluxo.publicar'));
  drop policy if exists fluxo_bases_delete on public.fluxo_bases_anexadas;
  create policy fluxo_bases_delete on public.fluxo_bases_anexadas for delete to authenticated using (public.tem_permissao('fluxo.publicar'));

  -- arquivos: ver/baixar = fluxo.ver · enviar e apagar = fluxo.publicar (sem UPDATE)
  drop policy if exists fluxo_bases_arq_select on storage.objects;
  create policy fluxo_bases_arq_select on storage.objects for select to authenticated
    using (bucket_id = 'fluxo-bases' and public.tem_permissao('fluxo.ver'));
  drop policy if exists fluxo_bases_arq_insert on storage.objects;
  create policy fluxo_bases_arq_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'fluxo-bases' and public.tem_permissao('fluxo.publicar'));
  drop policy if exists fluxo_bases_arq_delete on storage.objects;
  create policy fluxo_bases_arq_delete on storage.objects for delete to authenticated
    using (bucket_id = 'fluxo-bases' and public.tem_permissao('fluxo.publicar'));
end;
$$;
revoke execute on function public.fluxo_bases_politicas() from public, anon, authenticated;   -- só o administrador do banco (SQL Editor) reaplica as regras
select public.fluxo_bases_politicas();

-- (permissões por usuário) reaplica as regras por permissão de tudo, já incluindo esta
do $$ begin
  if to_regprocedure('public.aplicar_politicas_permissoes()') is not null then perform public.aplicar_politicas_permissoes(); end if;
end $$;

-- Conferência (rode separado, uma consulta por vez — o editor mostra só o resultado da última):
--   1) a tabela e o armazenamento existem (2 linhas: a tabela com rls = true e o bucket com privado = true):
--        select 'tabela' as tipo, relname as nome, relrowsecurity as ok from pg_class where relname = 'fluxo_bases_anexadas' and relnamespace = 'public'::regnamespace
--        union all select 'bucket', id, not public from storage.buckets where id = 'fluxo-bases';
--   2) regras de acesso (6 linhas; todas com por_permissao = true):
--        select tablename as tabela, policyname as regra, cmd as comando,
--               (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ 'tem_permissao' as por_permissao
--          from pg_policies
--         where (schemaname = 'public' and tablename = 'fluxo_bases_anexadas')
--            or (schemaname = 'storage' and tablename = 'objects' and policyname like 'fluxo_bases_arq_%')
--         order by 1, 3, 2;
--   3) depois de anexar pela tela (da mais recente para a mais antiga):
--        select nome, tipo, bytes, criado_por_nome, criado_em from public.fluxo_bases_anexadas order by criado_em desc;
