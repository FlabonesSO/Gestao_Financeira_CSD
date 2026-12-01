-- =====================================================================
-- REIDI · QUEM LANÇA VÊ E EDITA SÓ OS LANÇAMENTOS DE QUE É O RESPONSÁVEL   (pedido BU)
-- Rode UMA vez no SQL Editor do Supabase (depois dos scripts do REIDI que você já rodou). É seguro rodar de novo.
--
--   administrador                              → vê, inclui, edita e exclui TODAS as compras (como sempre)
--   usuário com "Acessar e lançar compras"     → vê, edita e exclui SOMENTE as compras em que o RESPONSÁVEL é o nome dele
--     (perfil Lançador)                          (o mesmo vale para os pagamentos e as retenções de impostos dessas compras, e para o relatório REIDI,
--                                                que só enxerga o que a pessoa enxerga). Inclui compras: o responsável é sempre o nome do cadastro dele.
--   quem só tem "Visualizar o relatório REIDI" → continua vendo tudo (somente leitura)
--
--   O vínculo é pelo NOME: o Responsável gravado na compra (a lista “De quem é o lançamento?” do administrador) precisa ser o nome do cadastro do
--   usuário em Usuários, sem diferença de maiúsculas, acentos ou espaços (“Fernanda Sodré” = “fernanda sodre”). Antes valia quem LANÇOU a compra
--   (criado_por): compras que o administrador lançou/importou e atribuiu à Fernanda não eram dela para editar; agora são — e as dos outros somem para ela.
--
--   Como funciona (as regras antigas NÃO são trocadas; este script só ACRESCENTA regras, por isso reexecutar scripts antigos não desfaz nada):
--     • uma regra RESTRITIVA de leitura (reidi_compras e reidi_pagamentos) que vale por cima de todas as outras: quem lança só lê o que é dele;
--     • uma regra a mais de edição/exclusão para o responsável (as antigas, por criado_por, continuam; a leitura restritiva limita o conjunto).
--   O Responsável de uma compra só o administrador troca (reidi-responsavel-admin.sql): trocar tira a compra de quem lançava e a entrega a outra pessoa.
-- =====================================================================

-- 1) nome sem maiúsculas, acentos e espaços repetidos (o site faz a mesma conta em js/core/reidi_dados.js › RDB.nome)
create or replace function public.reidi_norm(p text)
returns text language sql immutable set search_path = public as $$
  select btrim(regexp_replace(lower(translate(coalesce(p, ''),
         'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ',
         'AAAAAEEEEIIIIOOOOOUUUUCNaaaaaeeeeiiiiooooouuuucn')), '\s+', ' ', 'g'));
$$;

-- 2) o responsável informado é o usuário logado? (nome do cadastro; sem nome, o login — igual ao que o site grava)
create or replace function public.reidi_resp_e_meu(p_resp text)
returns boolean language sql security definer stable set search_path = public as $$
  select public.reidi_norm(p_resp) <> '' and exists (
    select 1 from public.perfis f
    where f.id = auth.uid() and public.reidi_norm(coalesce(nullif(btrim(f.nome), ''), f.login)) = public.reidi_norm(p_resp));
$$;
revoke execute on function public.reidi_resp_e_meu(text) from public, anon;
grant  execute on function public.reidi_resp_e_meu(text) to authenticated;

-- 3) a compra tem como responsável o usuário logado? (usada nas regras dos pagamentos; security definer para não depender das regras da tabela de compras)
create or replace function public.reidi_compra_do_responsavel(p_compra uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.reidi_compras c where c.id = p_compra and public.reidi_resp_e_meu(c.responsavel));
$$;
revoke execute on function public.reidi_compra_do_responsavel(uuid) from public, anon;
grant  execute on function public.reidi_compra_do_responsavel(uuid) to authenticated;

-- 4) quem lança compras? Com o permissoes.sql instalado vale a permissão "lanc.lancar"; sem ele, o perfil Lançador
create or replace function public.reidi_lanca()
returns boolean language plpgsql security definer stable set search_path = public as $$
declare v boolean;
begin
  if to_regprocedure('public.tem_permissao(text)') is not null then
    execute $q$select public.tem_permissao('lanc.lancar')$q$ into v;
  else
    v := public.is_lancador();
  end if;
  return coalesce(v, false);
end;
$$;
revoke execute on function public.reidi_lanca() from public, anon;
grant  execute on function public.reidi_lanca() to authenticated;

-- 5) quem vê TODAS as compras: o administrador e quem NÃO lança (só lê o relatório REIDI)
create or replace function public.reidi_ve_tudo()
returns boolean language sql security definer stable set search_path = public as $$
  select public.is_admin() or not public.reidi_lanca();
$$;
revoke execute on function public.reidi_ve_tudo() from public, anon;
grant  execute on function public.reidi_ve_tudo() to authenticated;

-- 6) COMPRAS: leitura restritiva + edição/exclusão pelo responsável ---------------------------------------------------------
drop policy if exists reidi_resp_select on public.reidi_compras;
create policy reidi_resp_select on public.reidi_compras
  as restrictive for select to authenticated
  using ((select public.reidi_ve_tudo()) or public.reidi_resp_e_meu(responsavel));

drop policy if exists reidi_resp_update on public.reidi_compras;
create policy reidi_resp_update on public.reidi_compras
  for update to authenticated
  using      ((select public.reidi_lanca()) and public.reidi_resp_e_meu(responsavel))
  with check ((select public.reidi_lanca()) and public.reidi_resp_e_meu(responsavel));

drop policy if exists reidi_resp_delete on public.reidi_compras;
create policy reidi_resp_delete on public.reidi_compras
  for delete to authenticated
  using ((select public.reidi_lanca()) and public.reidi_resp_e_meu(responsavel));

-- 7) PAGAMENTOS E RETENÇÕES (reidi-pagamentos.sql / reidi-retencao.sql): mesma regra, pela compra ------------------------------
do $$ begin
  if to_regclass('public.reidi_pagamentos') is not null then
    drop policy if exists reidi_pag_resp_select on public.reidi_pagamentos;
    create policy reidi_pag_resp_select on public.reidi_pagamentos
      as restrictive for select to authenticated
      using ((select public.reidi_ve_tudo()) or public.reidi_compra_do_responsavel(compra_id));

    drop policy if exists reidi_pag_resp_insert on public.reidi_pagamentos;
    create policy reidi_pag_resp_insert on public.reidi_pagamentos
      for insert to authenticated
      with check ((select public.reidi_lanca()) and public.reidi_compra_do_responsavel(compra_id));

    drop policy if exists reidi_pag_resp_update on public.reidi_pagamentos;
    create policy reidi_pag_resp_update on public.reidi_pagamentos
      for update to authenticated
      using      ((select public.reidi_lanca()) and public.reidi_compra_do_responsavel(compra_id))
      with check ((select public.reidi_lanca()) and public.reidi_compra_do_responsavel(compra_id));

    drop policy if exists reidi_pag_resp_delete on public.reidi_pagamentos;
    create policy reidi_pag_resp_delete on public.reidi_pagamentos
      for delete to authenticated
      using ((select public.reidi_lanca()) and public.reidi_compra_do_responsavel(compra_id));
  end if;
end $$;

-- Conferência (rode separado, uma consulta por vez):
--   1) as regras novas (3 de compras + 4 de pagamentos; "restrictive" nas duas de leitura):
--        select tablename, policyname, permissive, cmd from pg_policies
--         where policyname like 'reidi\_resp\_%' or policyname like 'reidi\_pag\_resp\_%' order by tablename, cmd;
--   2) quem é o responsável de cada compra e quantas compras cada responsável tem (o nome precisa bater com o cadastro em Usuários):
--        select coalesce(nullif(btrim(c.responsavel), ''), '(sem responsável)') as responsavel, count(*) as compras,
--               bool_or(exists (select 1 from public.perfis f where public.reidi_norm(f.nome) = public.reidi_norm(c.responsavel))) as tem_cadastro
--          from public.reidi_compras c group by 1 order by 1;
--   3) responsáveis que NÃO batem com nenhum cadastro (ninguém que só lança vê essas compras; o administrador troca em Editar compra › “De quem é o lançamento?”):
--        select distinct c.responsavel from public.reidi_compras c
--         where not exists (select 1 from public.perfis f where public.reidi_norm(f.nome) = public.reidi_norm(c.responsavel));
