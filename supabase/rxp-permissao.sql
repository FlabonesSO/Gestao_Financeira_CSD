-- =====================================================================
-- REALIZADO x PROJETADO · PERMISSÃO "VISUALIZAR" POR USUÁRIO (rxp.ver)  ·  rode UMA vez no SQL Editor do Supabase (é seguro rodar de novo)
-- Pré-requisito (já rodado): permissoes.sql.
--
-- O QUE FAZ
--   • Acrescenta ao catálogo de permissões a chave rxp.ver ("Realizado x Projetado · Visualizar o relatório"). Em Usuários, o administrador passa a ver o grupo
--     "Realizado x Projetado" e marca quem pode abrir o relatório (menu "Realizado x Projetado", logo abaixo do Dashboard Financeiro), com exportação em Excel e PDF.
--   • NÃO cria tabela, não muda regra de leitura (RLS) e não altera nenhum usuário. O relatório só LÊ o Dashboard (public.dashboard_dados) e a Programação Quadrimestral
--     (public.bases · fluxo_projetado): quem não pode ler essas bases (dash.ver e fluxo.ver) abre a tela, mas vê um aviso no lugar dos números — a segurança dos dados continua nas regras dessas bases.
--   • Nenhum perfil nasce com rxp.ver (perm_padrao não muda): o administrador marca em Usuários, junto com "Dashboard Financeiro" e "Programação Financeira Quadrimestral" (Visualizar o relatório).
--
-- DEPOIS DE RODAR: suba o site novo e, em Usuários › editar, marque "Realizado x Projetado · Visualizar o relatório" para quem deve ver. A pessoa precisa sair e entrar de novo.
-- =====================================================================

-- 0) Pré-requisito ----------------------------------------------------------------------------
do $$
begin
  if to_regprocedure('public.permissoes_validas()') is null or to_regprocedure('public.perm_fechamento(text[])') is null or to_regprocedure('public.tem_permissao(text)') is null then
    raise exception 'Rode antes o permissoes.sql (permissões por usuário): este script depende dele.' using errcode = '55000';
  end if;
end $$;

-- 1) Catálogo: rxp.ver (as demais chaves ficam como estão; mesma lista dos outros scripts, com a chave nova no fim) --------------------------------
create or replace function public.permissoes_validas()
returns text[] language sql immutable set search_path = public as $$
  select array['fundo.ver','fundo.publicar','fat.ver','fat.anexar','fat.excluir','receber.ver','receber.lancar','receber.excluir',
               'reidi.ver','reidi.parametros','lanc.lancar','fluxo.ver','fluxo.publicar','dash.ver','dash.fornecedores','dash.publicar',
               'seg.ver','seg.lancar','seg.excluir',
               'nd.ver','nd.mes','nd.acumulado','nd.lancar','nd.excluir','nd.importar',
               'docs.ver','rxp.ver',
               'prest.ver','prest.lancar','prest.excluir']::text[];
$$;

-- Conferência (rode separado — o editor mostra só o resultado da última consulta):
--   1) a chave está no catálogo (true):
--        select 'rxp.ver' = any (public.permissoes_validas()) as no_catalogo;
--   2) nenhum perfil nasce com ela (todas as linhas false):
--        select p as perfil, 'rxp.ver' = any (public.perm_padrao(p)) as nasce_com_rxp from unnest(array['viewer','lancador','faturamento']) as p;
--   3) quem tem a permissão marcada:
--        select login, papel, permissoes from public.perfis where 'rxp.ver' = any (permissoes) order by login;
