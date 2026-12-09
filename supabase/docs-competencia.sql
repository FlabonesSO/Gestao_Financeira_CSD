-- =====================================================================
-- DOC ASSINADOS · COMPETÊNCIA DO DOCUMENTO (pedido CL · V71)
-- Rode UMA vez no SQL Editor do Supabase (é seguro rodar de novo), DEPOIS de subir o site novo.
-- Pré-requisito: doc-assinados.sql (a tabela public.docs_assinados). Não depende de mais nada.
--
-- O QUE FAZ
--   • Cada documento assinado ganha uma COMPETÊNCIA (mês/ano). Na janela "✍️ Doc. Assinados" do Controle N.D. e Aportes o administrador escolhe a competência ao anexar
--     e a janela passa a filtrar os documentos por período de competência (De/Até), para não vir tudo de uma vez.
--   • Os documentos que já estavam anexados ficam SEM competência (aparecem em "Todas as competências" e no filtro "Sem competência");
--     o administrador define a competência de cada um na própria janela (botão "Competência").
--
-- GARANTIAS DO BANCO (ninguém pula pela tela)
--   • A competência é sempre o PRIMEIRO DIA do mês (o banco ajusta qualquer dia para o dia 1) e fica entre 01/2000 e 12/2099. Pode ficar vazia (documento sem competência).
--   • Só o ADMINISTRADOR altera a competência, e SÓ pela função docs_assinados_definir_competencia: não existe regra de alteração (UPDATE) na tabela,
--     então o arquivo, o nome, a categoria, a referência, o autor e a data de anexo continuam intocáveis. Cada mudança vai para a Auditoria.
--   • Quem só tem a permissão docs.ver LÊ a competência (a leitura da tabela não mudou), mas não altera.
--   • Quem ainda usa o site antigo (sem o campo Competência) continua anexando normalmente: o documento entra sem competência.
-- =====================================================================

-- 0) Pré-requisitos ----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.docs_assinados') is null then
    raise exception 'Rode antes o doc-assinados.sql (Doc Assinados): este script depende dele.' using errcode = '55000';
  end if;
  if to_regprocedure('public.is_admin()') is null or to_regclass('public.auditoria') is null or to_regclass('public.perfis') is null then
    raise exception 'Rode antes o schema-consorcio-santadulce.sql: faltam as tabelas perfis/auditoria e a função is_admin().' using errcode = '55000';
  end if;
end $$;

-- 1) Coluna e regra de validade -----------------------------------------------------------------
alter table public.docs_assinados add column if not exists competencia date;
alter table public.docs_assinados drop constraint if exists docs_assinados_competencia_check;
alter table public.docs_assinados add  constraint docs_assinados_competencia_check
  check (competencia is null or (extract(day from competencia) = 1 and competencia between date '2000-01-01' and date '2099-12-01'));
comment on column public.docs_assinados.competencia is 'Competência (mês/ano, sempre o dia 1) a que o documento se refere. Nulo = sem competência. Só se altera pela função docs_assinados_definir_competencia (administrador).';
create index if not exists docs_assinados_comp_idx on public.docs_assinados (categoria, competencia);

-- 2) ANTES de gravar: qualquer dia do mês vira o dia 1 --------------------------------------------
create or replace function public.docs_assinados_competencia_antes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.competencia is not null then new.competencia := date_trunc('month', new.competencia::timestamp)::date; end if;
  return new;
end;
$$;
revoke execute on function public.docs_assinados_competencia_antes() from public, anon, authenticated;
drop trigger if exists trg_docs_assinados_competencia on public.docs_assinados;
create trigger trg_docs_assinados_competencia
  before insert or update of competencia on public.docs_assinados
  for each row execute function public.docs_assinados_competencia_antes();

-- 3) Alterar a competência de um documento já anexado: SÓ o administrador, e SÓ este campo --------------
create or replace function public.docs_assinados_definir_competencia(p_id uuid, p_competencia date)
returns void language plpgsql security definer set search_path = public as $$
declare r public.docs_assinados; v_nova date; v_login text; v_cat text;
begin
  if not public.is_admin() then
    raise exception 'Sem permissão: só o administrador altera a competência de um documento.' using errcode = '42501';
  end if;
  select * into r from public.docs_assinados where id = p_id for update;
  if not found then raise exception 'Documento não encontrado. Atualize a lista.' using errcode = '23514'; end if;
  v_nova := case when p_competencia is null then null else date_trunc('month', p_competencia::timestamp)::date end;
  if v_nova is not null and v_nova not between date '2000-01-01' and date '2099-12-01' then
    raise exception 'A competência deve ficar entre 01/2000 e 12/2099.' using errcode = '23514';
  end if;
  if r.competencia is not distinct from v_nova then return; end if;
  update public.docs_assinados set competencia = v_nova where id = r.id;
  select login into v_login from public.perfis where id = auth.uid();
  v_cat := case r.categoria when 'reidi' then 'REIDI' when 'fundo_reserva' then 'Fundo de Reserva' when 'fluxo_caixa' then 'Programação Financeira Quadrimestral' when 'controle_aportes' then 'Controle N.D. e Aportes' else r.categoria end;
  insert into public.auditoria (usuario, evento)
  values (coalesce(v_login, 'sistema'),
          left('Doc Assinados: alterou a competência do documento (' || v_cat || ') ' || left(r.nome, 80) || ' · de ' || coalesce(to_char(r.competencia, 'MM/YYYY'), 'sem competência') || ' para ' || coalesce(to_char(v_nova, 'MM/YYYY'), 'sem competência'), 200));
end;
$$;
revoke execute on function public.docs_assinados_definir_competencia(uuid, date) from public, anon;
grant  execute on function public.docs_assinados_definir_competencia(uuid, date) to authenticated;

-- CONFERÊNCIA (opcional) --------------------------------------------------------------------------
--   select categoria, to_char(competencia, 'MM/YYYY') as competencia, count(*) as documentos
--     from public.docs_assinados group by 1, 2 order by 1, competencia nulls first;
