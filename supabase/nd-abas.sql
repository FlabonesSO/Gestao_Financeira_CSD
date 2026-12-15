-- =====================================================================
-- CONTROLE N.D. E APORTES · ABAS "MÊS" E "ACUMULADO" POR USUÁRIO  ·  rode UMA vez no SQL Editor do Supabase (é seguro rodar de novo)
-- Pré-requisitos: permissoes.sql e nd-aportes.sql (já rodados).
--
-- O QUE FAZ
--   • Acrescenta ao catálogo de permissões as chaves nd.mes (aba Mês) e nd.acumulado (aba Acumulado); marcar uma delas já marca nd.ver, como as demais ações.
--   • Quem JÁ tinha nd.ver (ver o Controle N.D. e Aportes) recebe as duas abas: ninguém perde acesso. Dali em diante o administrador marca, em Usuários, quais abas cada pessoa vê.
--   • Não altera tabela, dado ou regra de acesso (RLS) de nenhum módulo. As abas só controlam o que a TELA mostra: quem tem nd.ver continua podendo ler os dados do Controle N.D. e Aportes no banco.
-- =====================================================================

do $$
begin
  if to_regprocedure('public.permissoes_validas()') is null or to_regprocedure('public.perm_fechamento(text[])') is null then
    raise exception 'Rode antes o permissoes.sql (permissões por usuário): este script depende dele.' using errcode = '55000';
  end if;
  if to_regclass('public.nd_notas') is null then
    raise exception 'Rode antes o nd-aportes.sql (Controle N.D. e Aportes): este script depende dele.' using errcode = '55000';
  end if;
end $$;

-- 1) Catálogo e fechamento (igual ao dos outros scripts, com as duas chaves novas) --------------------------------
create or replace function public.permissoes_validas()
returns text[] language sql immutable set search_path = public as $$
  select array['fundo.ver','fundo.publicar','fat.ver','fat.anexar','fat.excluir','receber.ver','receber.lancar','receber.excluir',
               'reidi.ver','reidi.parametros','lanc.lancar','fluxo.ver','fluxo.publicar','dash.ver','dash.fornecedores','dash.publicar',
               'seg.ver','seg.lancar','seg.excluir',
               'nd.ver','nd.mes','nd.acumulado','nd.lancar','nd.excluir','nd.importar',
               'docs.ver','rxp.ver',
               'prest.ver','prest.lancar','prest.excluir']::text[];
$$;
create or replace function public.perm_fechamento(p_perm text[])
returns text[] language sql immutable set search_path = public as $$
  select coalesce(array_agg(distinct k order by k), array[]::text[])
  from (
    select unnest(array_remove(p_perm, null)) as k
    union select 'fundo.ver'   where p_perm && array['fundo.publicar']
    union select 'fat.ver'     where p_perm && array['fat.anexar','fat.excluir']
    union select 'receber.ver' where p_perm && array['receber.lancar','receber.excluir']
    union select 'reidi.ver'   where p_perm && array['reidi.parametros']
    union select 'fluxo.ver'   where p_perm && array['fluxo.publicar']
    union select 'dash.ver'    where p_perm && array['dash.publicar']
    union select 'seg.ver'     where p_perm && array['seg.lancar','seg.excluir']
    union select 'nd.ver'      where p_perm && array['nd.mes','nd.acumulado','nd.lancar','nd.excluir','nd.importar']
    union select 'prest.ver'   where p_perm && array['prest.lancar','prest.excluir']
  ) s
  where not (k = 'dash.fornecedores' and p_perm && array['dash.ver','dash.publicar']);
$$;

-- 2) Quem já via o Controle N.D. e Aportes continua vendo as duas abas -----------------------------------------------
with m as (
  update public.perfis p
     set permissoes = (select array_agg(distinct k order by k) from unnest(p.permissoes || array['nd.mes','nd.acumulado']) k)
   where p.permissoes is not null
     and 'nd.ver' = any (p.permissoes)
     and not (p.permissoes && array['nd.mes','nd.acumulado'])
  returning p.id
)
insert into public.auditoria (usuario, evento)
select 'sistema', left('Controle N.D. e Aportes: abas Mês e Acumulado liberadas para ' || count(*) || ' usuário(s) que já viam o relatório', 200)
from m having count(*) > 0;

-- Conferência (opcional; é só leitura) -------------------------------------------------------------------------
--   select array['nd.ver','nd.mes','nd.acumulado'] <@ public.permissoes_validas() as no_catalogo;                    -- esperado: true
--   select public.perm_fechamento(array['nd.mes']) as fechamento;                                                    -- esperado: {nd.mes,nd.ver}
--   select login, permissoes from public.perfis where 'nd.ver' = any (permissoes) order by login;                    -- quem vê o Controle N.D. e Aportes e com quais abas
