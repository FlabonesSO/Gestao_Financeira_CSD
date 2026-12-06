-- =====================================================================
-- CONTROLE N.D. E APORTES · APROVAÇÃO DA DIRETORIA (status "Aguardando Aprovação")  ·  rode UMA vez no SQL Editor do Supabase (é seguro rodar de novo)
-- Pré-requisitos: nd-aportes.sql e doc-assinados.sql (já rodados). Suba o site novo ANTES de rodar: o site antigo não conhece estas colunas.
--
-- O QUE FAZ
--   • Cada ND passa a ter a aprovação da diretoria: aprovada em, por quem e o DOCUMENTO ASSINADO que comprova (escolhido na lista do Doc Assinados, categoria "Controle N.D. e Aportes").
--     Não existe aprovação sem documento: o banco recusa. O vínculo é pelo documento de verdade (não por texto digitado), então o sistema sabe qual anexo comprova qual ND.
--   • Toda ND que já existe começa "Aguardando Aprovação" (sem aprovação gravada). Quem tem pagamento ou compensação continua mostrando "Paga parcialmente", "Paga" ou "Compensada em aporte".
--   • Aprovar e desfazer a aprovação: SÓ o administrador (funções nd_aprovar e nd_desaprovar). Aprovar vale para várias NDs de uma vez, com o mesmo documento (tudo ou nada).
--   • Mudar o VALOR de uma ND aprovada desfaz a aprovação (a assinatura era de outro valor) e vai para a Auditoria.
--   • O documento que comprova a aprovação de alguma ND NÃO pode ser excluído do Doc Assinados enquanto houver ND aprovada com ele (a mensagem diz quais). Desfaça a aprovação antes.
--   • Cada aprovação e cada desfazer vai para a Auditoria, com a ND e o documento.
--
-- GARANTIAS DO BANCO (ninguém pula pela tela)
--   • As colunas de aprovação só mudam pelas funções acima: um UPDATE direto na tabela (inclusive do administrador) não aprova nem desaprova; uma ND nova nasce sempre sem aprovação.
--   • O documento precisa existir e ser da categoria "Controle N.D. e Aportes"; a ND precisa ser da empresa informada; ND já aprovada não é aprovada de novo.
--   • Não altera as regras de acesso (RLS) das NDs, nem as permissões. Quem já via as NDs continua vendo; só o administrador aprova.
-- =====================================================================

do $$
begin
  if to_regclass('public.nd_notas') is null then
    raise exception 'Rode antes o nd-aportes.sql (Controle N.D. e Aportes): este script depende dele.' using errcode = '55000';
  end if;
  if to_regclass('public.docs_assinados') is null then
    raise exception 'Rode antes o doc-assinados.sql (Doc Assinados): a aprovação da ND é comprovada por um documento de lá.' using errcode = '55000';
  end if;
  if to_regprocedure('public.admin_empresa(uuid)') is null or to_regprocedure('public.nd_auditar(text)') is null then
    raise exception 'Rode antes o nd-aportes.sql (Controle N.D. e Aportes): faltam funções dele.' using errcode = '55000';
  end if;
end $$;

-- 1) Colunas, regra de consistência e vínculo com o documento ------------------------------------------------------
alter table public.nd_notas add column if not exists aprovada_em        timestamptz;
alter table public.nd_notas add column if not exists aprovada_por_nome  text;
alter table public.nd_notas add column if not exists aprovacao_doc_id   uuid;
alter table public.nd_notas add column if not exists aprovacao_doc_nome text;

alter table public.nd_notas drop constraint if exists nd_notas_aprovacao_check;
alter table public.nd_notas add  constraint nd_notas_aprovacao_check
  check ((aprovada_em is null) = (aprovacao_doc_id is null) and (aprovada_em is null) = (aprovada_por_nome is null) and (aprovada_em is null) = (aprovacao_doc_nome is null));
alter table public.nd_notas drop constraint if exists nd_notas_aprovacao_doc_fk;
alter table public.nd_notas add  constraint nd_notas_aprovacao_doc_fk
  foreign key (aprovacao_doc_id) references public.docs_assinados (id) on delete restrict;
create index if not exists nd_notas_aprovacao_doc_ix on public.nd_notas (aprovacao_doc_id) where aprovacao_doc_id is not null;
comment on column public.nd_notas.aprovada_em        is 'Quando a diretoria aprovou a ND (documento assinado escolhido no Doc Assinados). Nulo = Aguardando Aprovação.';
comment on column public.nd_notas.aprovacao_doc_id   is 'Documento assinado (public.docs_assinados, categoria controle_aportes) que comprova a aprovação.';
comment on column public.nd_notas.aprovacao_doc_nome is 'Nome (e referência) do documento no momento da aprovação, para mostrar sem precisar ler o Doc Assinados.';

-- 2) Só as funções mexem na aprovação; mudar o valor desfaz a aprovação --------------------------------------------
create or replace function public.nd_notas_aprovacao_antes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('nd.aprovando', true), '') = '1' then return new; end if;
  if tg_op = 'INSERT' then
    new.aprovada_em := null; new.aprovada_por_nome := null; new.aprovacao_doc_id := null; new.aprovacao_doc_nome := null;
  elsif old.aprovada_em is not null and new.valor is distinct from old.valor then
    new.aprovada_em := null; new.aprovada_por_nome := null; new.aprovacao_doc_id := null; new.aprovacao_doc_nome := null;
    perform public.nd_auditar('ND: aprovação da ND ' || old.numero || ' desfeita porque o valor foi alterado (' || public.fmt_brl(old.valor) || ' → ' || public.fmt_brl(new.valor) || ')');
  else
    new.aprovada_em := old.aprovada_em; new.aprovada_por_nome := old.aprovada_por_nome; new.aprovacao_doc_id := old.aprovacao_doc_id; new.aprovacao_doc_nome := old.aprovacao_doc_nome;
  end if;
  return new;
end;
$$;
revoke execute on function public.nd_notas_aprovacao_antes() from public, anon, authenticated;
drop trigger if exists trg_nd_notas_aprovacao on public.nd_notas;
create trigger trg_nd_notas_aprovacao before insert or update on public.nd_notas for each row execute function public.nd_notas_aprovacao_antes();

-- 3) O documento que comprova uma aprovação não pode ser excluído do Doc Assinados -----------------------------------
create or replace function public.docs_assinados_em_uso()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_l text;
begin
  select left(string_agg(n.numero || ' (' || coalesce(c.codigo, '—') || ')', ', ' order by n.numero), 200) into v_l
    from public.nd_notas n left join public.nd_consorciadas c on c.id = n.consorciada_id where n.aprovacao_doc_id = old.id;
  if v_l is not null then
    raise exception 'Este documento comprova a aprovação de ND: %. Desfaça a aprovação dessas NDs (Controle N.D. e Aportes) antes de excluí-lo.', v_l using errcode = '23503';
  end if;
  return old;
end;
$$;
revoke execute on function public.docs_assinados_em_uso() from public, anon, authenticated;
drop trigger if exists trg_docs_assinados_em_uso on public.docs_assinados;
create trigger trg_docs_assinados_em_uso before delete on public.docs_assinados for each row execute function public.docs_assinados_em_uso();

-- 4) Aprovar (uma ou várias NDs, com o mesmo documento) e desfazer ------------------------------------------------
create or replace function public.nd_aprovar(p_empresa uuid, p_doc uuid, p_nds uuid[])
returns integer language plpgsql security definer set search_path = public as $$
declare d public.docs_assinados; r public.nd_notas; v_nome text; v_login text; v_ref text; v_n int := 0; v_ids uuid[];
begin
  if not public.admin_empresa(p_empresa) then
    raise exception 'Sem permissão: só o administrador aprova NDs.' using errcode = '42501';
  end if;
  select coalesce(array_agg(distinct x), '{}'::uuid[]) into v_ids from unnest(coalesce(p_nds, '{}'::uuid[])) x where x is not null;
  if cardinality(v_ids) = 0 then raise exception 'Escolha pelo menos uma ND para aprovar.' using errcode = '23514'; end if;
  if cardinality(v_ids) > 200 then raise exception 'Escolha no máximo 200 NDs por vez.' using errcode = '23514'; end if;
  if p_doc is null then raise exception 'Escolha o documento assinado que comprova a aprovação.' using errcode = '23514'; end if;
  select * into d from public.docs_assinados where id = p_doc;
  if not found then raise exception 'O documento assinado escolhido não existe mais. Atualize a lista e escolha de novo.' using errcode = '23514'; end if;
  if d.categoria <> 'controle_aportes' then
    raise exception 'O documento precisa ser da categoria Controle N.D. e Aportes (Doc Assinados).' using errcode = '23514';
  end if;
  select nome, login into v_nome, v_login from public.perfis where id = auth.uid();
  v_ref := left(d.nome || coalesce(' · Ref.: ' || d.referencia, ''), 300);
  perform set_config('nd.aprovando', '1', true);
  perform set_config('nd.importando', '1', true);
  for r in select * from public.nd_notas where empresa_id = p_empresa and id = any (v_ids) order by competencia, numero for update loop
    if r.aprovada_em is not null then
      raise exception 'A ND % já está aprovada.', r.numero using errcode = '23514';
    end if;
    update public.nd_notas set aprovada_em = now(), aprovada_por_nome = coalesce(v_nome, '—'), aprovacao_doc_id = p_doc, aprovacao_doc_nome = v_ref where id = r.id;
    v_n := v_n + 1;
  end loop;
  if v_n <> cardinality(v_ids) then
    raise exception 'Alguma das NDs escolhidas não foi encontrada nesta empresa. Atualize a tela.' using errcode = '23514';
  end if;
  perform set_config('nd.importando', '', true);
  perform set_config('nd.aprovando', '', true);
  insert into public.auditoria (usuario, evento)
  select coalesce(v_login, 'sistema'), left('ND: aprovou a ND ' || n.numero || ' · ' || coalesce(c.codigo, '—') || ' · ' || public.fmt_brl(n.valor) || ' · documento: ' || v_ref, 400)
    from public.nd_notas n left join public.nd_consorciadas c on c.id = n.consorciada_id
   where n.empresa_id = p_empresa and n.id = any (v_ids) order by n.competencia, n.numero;
  return v_n;
end;
$$;

create or replace function public.nd_desaprovar(p_empresa uuid, p_nd uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r public.nd_notas; v_login text; v_cod text;
begin
  if not public.admin_empresa(p_empresa) then
    raise exception 'Sem permissão: só o administrador desfaz a aprovação de uma ND.' using errcode = '42501';
  end if;
  select * into r from public.nd_notas where id = p_nd and empresa_id = p_empresa for update;
  if not found then raise exception 'ND não encontrada. Atualize a tela.' using errcode = '23514'; end if;
  if r.aprovada_em is null then raise exception 'A ND % já está aguardando aprovação.', r.numero using errcode = '23514'; end if;
  perform set_config('nd.aprovando', '1', true);
  perform set_config('nd.importando', '1', true);
  update public.nd_notas set aprovada_em = null, aprovada_por_nome = null, aprovacao_doc_id = null, aprovacao_doc_nome = null where id = r.id;
  perform set_config('nd.importando', '', true);
  perform set_config('nd.aprovando', '', true);
  select login into v_login from public.perfis where id = auth.uid();
  select codigo into v_cod from public.nd_consorciadas where id = r.consorciada_id;
  insert into public.auditoria (usuario, evento)
  values (coalesce(v_login, 'sistema'), left('ND: desfez a aprovação da ND ' || r.numero || ' · ' || coalesce(v_cod, '—') || ' · ' || public.fmt_brl(r.valor) || ' · documento era: ' || coalesce(r.aprovacao_doc_nome, '—'), 400));
end;
$$;

revoke execute on function public.nd_aprovar(uuid, uuid, uuid[]), public.nd_desaprovar(uuid, uuid) from public, anon;
grant  execute on function public.nd_aprovar(uuid, uuid, uuid[]), public.nd_desaprovar(uuid, uuid) to authenticated;

-- Conferência (rode separado, uma consulta por vez — o editor mostra só o resultado da última):
--   1) as 4 colunas novas existem (4 linhas):
--        select column_name from information_schema.columns where table_schema = 'public' and table_name = 'nd_notas' and column_name like 'aprova%' order by 1;
--   2) quantas NDs estão aguardando e quantas aprovadas:
--        select count(*) filter (where aprovada_em is null) as aguardando, count(*) filter (where aprovada_em is not null) as aprovadas from public.nd_notas;
--   3) quem aprovou o quê, com qual documento:
--        select numero, aprovada_em, aprovada_por_nome, aprovacao_doc_nome from public.nd_notas where aprovada_em is not null order by aprovada_em desc;
