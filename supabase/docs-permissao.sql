-- =====================================================================
-- DOC ASSINADOS · PERMISSÃO "VISUALIZAR" POR USUÁRIO (docs.ver)  ·  rode UMA vez no SQL Editor do Supabase (é seguro rodar de novo)
-- Pré-requisitos (já rodados): permissoes.sql e doc-assinados.sql. (reidi-docs-assinados.sql é opcional: se existir, os documentos antigos do REIDI também são liberados.)
--
-- O QUE FAZ
--   • Acrescenta ao catálogo de permissões a chave docs.ver ("Doc Assinados · Visualizar o relatório"). Em Usuários, o administrador passa a ver o grupo
--     "Doc Assinados" e marca quem pode VER todos os documentos assinados (REIDI, Fundo de Reserva, Programação Financeira Quadrimestral e Controle N.D. e Aportes),
--     no relatório "Doc Assinados" do menu e no botão "✍️ Doc. Assinados" de cada relatório (nesses, em modo somente leitura).
--   • Troca a regra de LEITURA (RLS) da tabela public.docs_assinados e do armazenamento 'docs-assinados' (e, se existirem, da tabela public.reidi_docs_assinados
--     e do armazenamento 'reidi-docs-assinados') de "só administrador" para "administrador OU quem tem docs.ver", pela função public.pode_ver_docs_assinados().
--   • ANEXAR e EXCLUIR continuam SÓ do administrador (regras de inserção e exclusão não mudam). Nenhum documento, usuário ou outra permissão é alterado.
--   • Perfil Visualização: passa a nascer com o docs.ver (usuários novos desse perfil) e os usuários Visualização que JÁ existem e já abrem o REIDI, o Fundo de Reserva, a Programação
--     Financeira Quadrimestral ou o Controle N.D. e Aportes ganham o docs.ver agora (uma vez só), para ver as assinaturas de aprovação. Só acrescenta; ninguém perde nada.
--     Os demais perfis (lançador, faturamento) e os Visualização com acesso mais restrito (ex.: só Faturas) NÃO ganham sozinhos: o administrador marca em Usuários.
--   • Quem não tem docs.ver continua sem receber a lista nem os arquivos (nem pela API).
--
-- DEPOIS DE RODAR: suba o site novo e, em Usuários › editar, marque "Doc Assinados · Visualizar o relatório" para quem deve ver. A pessoa precisa sair e entrar de novo.
-- =====================================================================

-- 0) Pré-requisitos ----------------------------------------------------------------------------
do $$
begin
  if to_regprocedure('public.permissoes_validas()') is null or to_regprocedure('public.perm_fechamento(text[])') is null or to_regprocedure('public.tem_permissao(text)') is null then
    raise exception 'Rode antes o permissoes.sql (permissões por usuário): este script depende dele.' using errcode = '55000';
  end if;
  if to_regclass('public.docs_assinados') is null then
    raise exception 'Rode antes o doc-assinados.sql (Doc Assinados): este script depende dele.' using errcode = '55000';
  end if;
end $$;

-- 1) Catálogo: docs.ver (as demais chaves ficam como estão; mesmo texto dos outros scripts, com a chave nova no fim) ------------------------------
create or replace function public.permissoes_validas()
returns text[] language sql immutable set search_path = public as $$
  select array['fundo.ver','fundo.publicar','fat.ver','fat.anexar','fat.excluir','receber.ver','receber.lancar','receber.excluir',
               'reidi.ver','reidi.parametros','lanc.lancar','fluxo.ver','fluxo.publicar','dash.ver','dash.fornecedores','dash.publicar',
               'seg.ver','seg.lancar','seg.excluir',
               'nd.ver','nd.mes','nd.acumulado','nd.lancar','nd.excluir','nd.importar',
               'docs.ver','rxp.ver',
               'prest.ver','prest.lancar','prest.excluir']::text[];
$$;

-- 1b) Perfil Visualização (viewer) nasce com o docs.ver (mesma lista de antes + docs.ver; os demais perfis ficam como estão) ------------------------
create or replace function public.perm_padrao(p_papel text)
returns text[] language sql immutable set search_path = public as $$
  select case p_papel
    when 'admin'       then public.permissoes_validas()
    when 'viewer'      then array['dash.ver','fat.ver','fluxo.ver','fundo.ver','reidi.ver','docs.ver']::text[]
    when 'lancador'    then array['lanc.lancar','reidi.ver']::text[]
    when 'faturamento' then array['fat.anexar','fat.ver']::text[]
    else array[]::text[]
  end;
$$;

-- 2) Quem pode LER: administrador ativo OU docs.ver (docs.ver não depende de nenhuma outra permissão) ------------------------------------------
create or replace function public.pode_ver_docs_assinados()
returns boolean language plpgsql security definer stable set search_path = public as $$
begin
  if public.is_admin() then return true; end if;
  if to_regprocedure('public.tem_permissao(text)') is null then return false; end if;
  return coalesce(public.tem_permissao('docs.ver'), false);
end;
$$;
revoke execute on function public.pode_ver_docs_assinados() from public, anon;
grant  execute on function public.pode_ver_docs_assinados() to authenticated;

-- 3) Regras de leitura: documentos novos (tabela e arquivos) -------------------------------------------------------------------------------------
drop policy if exists docs_ass_select on public.docs_assinados;
create policy docs_ass_select on public.docs_assinados for select to authenticated using (public.pode_ver_docs_assinados());
drop policy if exists docs_ass_arq_select on storage.objects;
create policy docs_ass_arq_select on storage.objects for select to authenticated
  using (bucket_id = 'docs-assinados' and public.pode_ver_docs_assinados());

-- 4) Regras de leitura: documentos antigos do REIDI (só se o reidi-docs-assinados.sql já foi rodado) ----------------------------------------------
do $$
begin
  if to_regclass('public.reidi_docs_assinados') is not null then
    execute 'drop policy if exists reidi_docs_select on public.reidi_docs_assinados';
    execute 'create policy reidi_docs_select on public.reidi_docs_assinados for select to authenticated using (public.pode_ver_docs_assinados())';
    execute 'drop policy if exists reidi_docs_arq_select on storage.objects';
    execute 'create policy reidi_docs_arq_select on storage.objects for select to authenticated using (bucket_id = ''reidi-docs-assinados'' and public.pode_ver_docs_assinados())';
  end if;
end $$;

-- 5) Quem já é do perfil Visualização e já abre algum relatório que tem o botão (REIDI, Fundo de Reserva, Programação Financeira Quadrimestral ou Controle N.D. e Aportes)
--    ganha o docs.ver agora. Só ACRESCENTA a chave (nada é retirado); quem tem uma lista mais restrita (ex.: só Faturas) não é alterado: o administrador marca em Usuários.
--    Esta concessão em lote acontece UMA vez só (a Auditoria registra): se você rodar o script de novo depois de tirar o docs.ver de alguém em Usuários, a escolha do administrador é respeitada.
with m as (
  update public.perfis p
     set permissoes = array_append(p.permissoes, 'docs.ver')
   where p.papel = 'viewer'
     and p.permissoes is not null
     and not ('docs.ver' = any (p.permissoes))
     and p.permissoes && array['fundo.ver','reidi.ver','fluxo.ver','nd.ver']
     and not exists (select 1 from public.auditoria a where a.evento like 'Doc Assinados: permissão de visualizar liberada para %')
  returning p.id
)
insert into public.auditoria (usuario, evento)
select 'sistema', left('Doc Assinados: permissão de visualizar liberada para ' || count(*) || ' usuário(s) do perfil Visualização', 200)
from m having count(*) > 0;

-- Conferência (rode separado, uma consulta por vez — o editor mostra só o resultado da última):
--   1) a chave está no catálogo (true):
--        select 'docs.ver' = any (public.permissoes_validas()) as no_catalogo;
--   2) regras de LEITURA por permissão e de anexar/excluir só do administrador (cada linha com a coluna certa = true):
--        select tablename as tabela, policyname as regra, cmd as comando,
--               (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ 'pode_ver_docs_assinados' as leitura_por_permissao,
--               (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ 'is_admin' as so_admin
--          from pg_policies
--         where (schemaname = 'public' and tablename in ('docs_assinados', 'reidi_docs_assinados'))
--            or (schemaname = 'storage' and tablename = 'objects' and (policyname like 'docs_ass_arq_%' or policyname like 'reidi_docs_arq_%'))
--         order by 1, 3, 2;
--      (os comandos SELECT têm leitura_por_permissao = true; INSERT e DELETE têm so_admin = true)
--   3) quem tem a permissão marcada:
--        select login, papel, permissoes from public.perfis where 'docs.ver' = any (permissoes) order by login;
