-- =====================================================================
-- PRESTAÇÃO DE CONTAS · adiantamentos (PA) vinculados a comprovantes, devoluções e anexos (pedido DB · V87)
-- Rode UMA vez no SQL Editor do Supabase (é seguro rodar de novo e não altera nada que já exista).
-- Pré-requisitos: schema-consorcio-santadulce.sql e permissoes.sql (permissões por usuário). Este script roda DEPOIS do permissoes.sql.
--
-- O QUE É
--   O Dashboard Financeiro tem, nos LANÇAMENTOS, os pagamentos do tipo PA (adiantamento, "pagamento antecipado") feitos a um fornecedor — por exemplo, a pessoa
--   que recebe o adiantamento e depois precisa PRESTAR CONTAS com os títulos (comprovantes) e os anexos. Este módulo guarda o que o Dashboard não tem:
--   • public.prestacao_adiantamentos → o VÍNCULO: cada PA do Dashboard que passa a ser acompanhado (título, parcela, conta, responsável = o fornecedor do PA,
--                                      data, valor e histórico, copiados do Dashboard no momento do vínculo). Um PA só pode ser vinculado uma vez.
--   • public.prestacao_lancamentos   → o que o responsável apresenta contra aquele PA: COMPROVANTES (título/documento, favorecido, descrição, categoria, valor,
--                                      data e o anexo em PDF ou imagem) e DEVOLUÇÕES (dinheiro que voltou à conta). Cada linha tem o anexo próprio.
--   • Storage · bucket PRIVADO 'prestacao-comprovantes' → os arquivos (PDF, PNG, JPG ou WEBP, até 10 MB cada).
--   Saldo a prestar = valor do PA − comprovantes − devoluções (a tela calcula; nada disso é gravado). Se os comprovantes passam do valor do PA, o excesso
--   aparece como "a reembolsar" (saldo negativo): o lançamento NUNCA é barrado por isso.
--
-- QUEM PODE (permissões por usuário, marcadas pelo administrador na tela Usuários — o módulo nasce liberado só para administradores)
--   prest.ver      → ver os adiantamentos, os comprovantes e as devoluções; visualizar e baixar os anexos; exportar Excel/PDF
--   prest.lancar   → vincular PA do Dashboard · lançar e editar comprovantes e devoluções · anexar ou substituir o anexo
--   prest.excluir  → excluir comprovantes e devoluções (com os anexos) e desvincular um PA que não tem lançamentos
--   Quem recebe uma ação recebe junto o "ver". Tudo é aplicado AQUI, no banco (RLS e regras do armazenamento): sem a permissão, os dados e os arquivos
--   nem chegam ao navegador, mesmo que alguém abra o endereço direto ou use a API. Para VINCULAR um PA a pessoa também precisa poder ver o Dashboard
--   Financeiro (dash.ver), de onde vem a lista de PA; para consultar, lançar e anexar o que já está vinculado, não precisa.
--
-- GARANTIAS DO BANCO (ninguém pula pela tela)
--   • Um PA só é vinculado uma vez (a chave é título + parcela + conta). Título, parcela e conta não mudam depois do vínculo.
--   • Valor do PA, do comprovante e da devolução maior que zero, com no máximo 2 casas · a data do lançamento não pode ser futura.
--   • Comprovante exige título/documento e favorecido; devolução exige o título/documento (ex.: "Depósito"). O tipo e o PA de um lançamento não mudam.
--   • Autor e data são carimbados pelo banco. Cada vínculo, lançamento, alteração e exclusão vai para a Auditoria (gatilho).
--   • Anexo: o arquivo enviado NUNCA é sobrescrito nem apagado ao substituir — o anterior fica guardado em "anexos_anteriores".
--   • Um PA com comprovantes ou devoluções não pode ser desvinculado: exclua primeiro os lançamentos dele.
--
-- DEPOIS DE RODAR: suba o site novo e, em Usuários, marque "Prestação de Contas" para quem deve usar o módulo.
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

-- 1) Catálogo de permissões e regra de fechamento (iguais às do permissoes.sql) -----------------------------
create or replace function public.permissoes_validas()
returns text[] language sql immutable set search_path = public as $$
  select array['fundo.ver','fundo.publicar','fat.ver','fat.anexar','fat.excluir','receber.ver','receber.lancar','receber.excluir',
               'reidi.ver','reidi.parametros','lanc.lancar','fluxo.ver','fluxo.publicar','dash.ver','dash.fornecedores','dash.publicar',
               'seg.ver','seg.lancar','seg.excluir',
               'nd.ver','nd.mes','nd.acumulado','nd.lancar','nd.excluir','nd.importar',
               'docs.ver','rxp.ver',
               'prest.ver','prest.lancar','prest.excluir']::text[];
$$;

-- quem recebe uma ação recebe junto o "ver" do mesmo relatório; remove repetidos e ordena.
-- "dash.fornecedores" (só a aba Saída · Fornecedores) é a versão restrita do "dash.ver": quem tem o completo (ou a ação que o exige) não guarda a restrita.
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

-- 2) Utilitários -----------------------------------------------------------------------------------
-- valor em reais no padrão brasileiro (para a Auditoria), independente do idioma do servidor
create or replace function public.fmt_brl(v numeric)
returns text language sql immutable set search_path = public as $$
  select 'R$ ' || translate(to_char(coalesce(v, 0), 'FM999,999,999,999,990.00'), ',.', '.,');
$$;

-- 3) PA vinculados (copiados do Dashboard) ------------------------------------------------------------------
create table if not exists public.prestacao_adiantamentos (
  id                  uuid          primary key default gen_random_uuid(),
  chave               text          not null,                                                                    -- título|parcela|conta (o banco calcula; identifica o PA no Dashboard)
  titulo              text          not null check (char_length(btrim(titulo)) between 1 and 40),                -- TÍTULO da linha do Dashboard
  parcela             text          not null default '' check (char_length(parcela) <= 20),                      -- PARCELA
  conta               text          not null default '' check (char_length(conta) <= 40),                        -- conta bancária de onde saiu o PA
  responsavel         text          not null check (char_length(btrim(responsavel)) between 1 and 120),          -- FORNECEDOR do PA = quem presta contas
  historico           text          not null default '' check (char_length(historico) <= 200),                   -- HISTÓRICO
  data_pa             date          not null check (data_pa >= date '2000-01-01'),                               -- data do pagamento do PA
  valor               numeric(16,2) not null check (valor > 0),                                                  -- valor adiantado, em R$
  criado_por          uuid          default auth.uid(),
  criado_por_nome     text,
  criado_em           timestamptz   not null default now(),
  atualizado_por      uuid,
  atualizado_por_nome text,
  atualizado_em       timestamptz   not null default now()
);
comment on table public.prestacao_adiantamentos is 'Prestação de Contas: PA (adiantamentos) do Dashboard vinculados ao acompanhamento; título, parcela, conta, responsável, data e valor copiados do Dashboard.';
create unique index if not exists prestacao_adiantamentos_chave_uq on public.prestacao_adiantamentos (chave);
create index if not exists prestacao_adiantamentos_resp_idx on public.prestacao_adiantamentos (lower(responsavel));
create index if not exists prestacao_adiantamentos_data_idx on public.prestacao_adiantamentos (data_pa);

-- ANTES de gravar: limpa os textos, calcula a chave, trava título/parcela/conta no vínculo e carimba autor e data
create or replace function public.prestacao_adiantamentos_antes()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  select nome into v_nome from public.perfis where id = auth.uid();
  new.titulo      := btrim(regexp_replace(coalesce(new.titulo, ''), '[[:cntrl:]]+', ' ', 'g'));
  new.parcela     := btrim(regexp_replace(coalesce(new.parcela, ''), '[[:cntrl:]]+', ' ', 'g'));
  new.conta       := btrim(regexp_replace(coalesce(new.conta, ''), '[[:cntrl:]]+', ' ', 'g'));
  new.responsavel := btrim(regexp_replace(coalesce(new.responsavel, ''), '\s+', ' ', 'g'));
  new.historico   := btrim(regexp_replace(coalesce(new.historico, ''), '[[:cntrl:]]+', ' ', 'g'));

  if tg_op = 'INSERT' then
    new.criado_por      := auth.uid();
    new.criado_por_nome := coalesce(v_nome, new.criado_por_nome);
    new.criado_em       := now();
  else
    new.id              := old.id;
    new.titulo          := old.titulo;
    new.parcela         := old.parcela;
    new.conta           := old.conta;
    new.criado_por      := old.criado_por;
    new.criado_por_nome := old.criado_por_nome;
    new.criado_em       := old.criado_em;
  end if;
  -- a chave é sempre calculada aqui: título e parcela em minúsculas e a conta só com os dígitos, sem zeros à esquerda (quem chama não escolhe)
  new.chave := lower(new.titulo) || '|' || lower(new.parcela) || '|' || ltrim(regexp_replace(new.conta, '\D', '', 'g'), '0');
  new.atualizado_por      := auth.uid();
  new.atualizado_por_nome := coalesce(v_nome, new.atualizado_por_nome);
  new.atualizado_em       := now();
  return new;
end;
$$;

drop trigger if exists trg_prestacao_adiantamentos_antes on public.prestacao_adiantamentos;
create trigger trg_prestacao_adiantamentos_antes
  before insert or update on public.prestacao_adiantamentos
  for each row execute function public.prestacao_adiantamentos_antes();

-- Auditoria gravada pelo banco (vinculou / alterou / desvinculou)
create or replace function public.prestacao_adiantamentos_auditoria()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_login text; v_ev text; r public.prestacao_adiantamentos;
begin
  if tg_op = 'UPDATE' and (to_jsonb(old) - array['atualizado_em', 'atualizado_por', 'atualizado_por_nome'])
                        = (to_jsonb(new) - array['atualizado_em', 'atualizado_por', 'atualizado_por_nome']) then
    return null;   -- nada mudou
  end if;
  select login into v_login from public.perfis where id = auth.uid();
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  v_ev := case tg_op when 'INSERT' then 'Prestação de Contas: vinculou o PA ' when 'UPDATE' then 'Prestação de Contas: alterou o PA ' else 'Prestação de Contas: desvinculou o PA ' end
       || r.titulo || case when r.parcela <> '' then '/' || r.parcela else '' end || ' · ' || left(r.responsavel, 40) || ' · ' || public.fmt_brl(r.valor)
       || ' · pago em ' || to_char(r.data_pa, 'DD/MM/YYYY');
  if tg_op = 'UPDATE' and (old.valor is distinct from new.valor or old.data_pa is distinct from new.data_pa or old.responsavel is distinct from new.responsavel) then
    v_ev := v_ev || ' (antes: ' || public.fmt_brl(old.valor) || ', ' || to_char(old.data_pa, 'DD/MM/YYYY') || ', ' || left(old.responsavel, 30) || ')';
  end if;
  insert into public.auditoria (usuario, evento) values (coalesce(v_login, 'sistema'), left(v_ev, 200));
  return null;
end;
$$;

drop trigger if exists trg_prestacao_adiantamentos_auditoria on public.prestacao_adiantamentos;
create trigger trg_prestacao_adiantamentos_auditoria
  after insert or update or delete on public.prestacao_adiantamentos
  for each row execute function public.prestacao_adiantamentos_auditoria();

-- 4) Comprovantes e devoluções (cada um com o anexo próprio) ---------------------------------------------------
create table if not exists public.prestacao_lancamentos (
  id                  uuid          primary key default gen_random_uuid(),
  adiantamento_id     uuid          not null references public.prestacao_adiantamentos (id) on delete restrict,
  tipo                text          not null check (tipo in ('comprovante', 'devolucao')),
  data_lanc           date          not null check (data_lanc >= date '2000-01-01'),                            -- data do comprovante / da devolução (não pode ser futura)
  documento           text          not null check (char_length(btrim(documento)) between 1 and 60),           -- título / documento (NF 004512, Recibo, Depósito...)
  favorecido          text          not null default '' check (char_length(favorecido) <= 120),                 -- quem recebeu o dinheiro (comprovante)
  descricao           text          not null default '' check (char_length(descricao) <= 200),
  categoria           text          not null default '' check (char_length(categoria) <= 40),
  valor               numeric(16,2) not null check (valor > 0),                                                  -- em R$
  anexo_path          text          check (anexo_path is null or anexo_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{32}\.(pdf|png|jpg|jpeg|webp)$'),   -- caminho no bucket 'prestacao-comprovantes' (arquivo vigente)
  anexo_nome          text,
  anexo_tipo          text,
  anexo_bytes         bigint        check (anexo_bytes is null or anexo_bytes >= 0),
  anexo_em            timestamptz,
  anexo_por_nome      text,
  anexos_anteriores   jsonb         not null default '[]'::jsonb check (jsonb_typeof(anexos_anteriores) = 'array'),   -- arquivos substituídos (nada é apagado)
  criado_por          uuid          default auth.uid(),
  criado_por_nome     text,
  criado_em           timestamptz   not null default now(),
  atualizado_por      uuid,
  atualizado_por_nome text,
  atualizado_em       timestamptz   not null default now(),
  constraint prestacao_lancamentos_comprovante_check check (tipo <> 'comprovante' or btrim(favorecido) <> '')
);
comment on table public.prestacao_lancamentos is 'Prestação de Contas: comprovantes (gastos) e devoluções de cada PA, com o anexo no bucket prestacao-comprovantes.';
create index if not exists prestacao_lancamentos_pa_idx   on public.prestacao_lancamentos (adiantamento_id);
create index if not exists prestacao_lancamentos_data_idx on public.prestacao_lancamentos (data_lanc);

-- ANTES de gravar: limpa os textos, trava PA e tipo, bloqueia data futura, cuida do anexo e carimba autor/data
create or replace function public.prestacao_lancamentos_antes()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  select nome into v_nome from public.perfis where id = auth.uid();
  new.documento  := btrim(regexp_replace(coalesce(new.documento, ''), '[[:cntrl:]]+', ' ', 'g'));
  new.favorecido := btrim(regexp_replace(coalesce(new.favorecido, ''), '[[:cntrl:]]+', ' ', 'g'));
  new.descricao  := btrim(regexp_replace(coalesce(new.descricao, ''), '[[:cntrl:]]+', ' ', 'g'));
  new.categoria  := btrim(regexp_replace(coalesce(new.categoria, ''), '\s+', ' ', 'g'));
  new.anexo_path := nullif(btrim(coalesce(new.anexo_path, '')), '');

  if tg_op = 'INSERT' then
    if not exists (select 1 from public.prestacao_adiantamentos where id = new.adiantamento_id) then
      raise exception 'Adiantamento (PA) não encontrado: atualize a tela.' using errcode = '23503';
    end if;
    new.criado_por      := auth.uid();
    new.criado_por_nome := coalesce(v_nome, new.criado_por_nome);
    new.criado_em       := now();
  else
    new.id              := old.id;
    new.adiantamento_id := old.adiantamento_id;   -- o lançamento não muda de PA
    new.tipo            := old.tipo;              -- nem de tipo (comprovante x devolução): exclua e lance de novo
    new.criado_por      := old.criado_por;
    new.criado_por_nome := old.criado_por_nome;
    new.criado_em       := old.criado_em;
  end if;
  new.atualizado_por      := auth.uid();
  new.atualizado_por_nome := coalesce(v_nome, new.atualizado_por_nome);
  new.atualizado_em       := now();

  -- o arquivo precisa estar na pasta do próprio PA
  if new.anexo_path is not null and split_part(new.anexo_path, '/', 1) <> new.adiantamento_id::text then
    raise exception 'O anexo deve ficar na pasta do adiantamento (PA) do lançamento.' using errcode = '23514';
  end if;

  -- a data do lançamento não pode ser futura (dia de hoje no horário de Brasília)
  if (tg_op = 'INSERT' or new.data_lanc is distinct from old.data_lanc)
     and new.data_lanc > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'A data do lançamento não pode ser futura.' using errcode = '23514';
  end if;

  -- anexo: quem chama não define a autoria nem o histórico; o arquivo vigente que sai vai para "anexos_anteriores" (nada é apagado)
  if tg_op = 'INSERT' then
    new.anexos_anteriores := '[]'::jsonb;
    if new.anexo_path is not null then
      new.anexo_nome     := coalesce(nullif(btrim(new.anexo_nome), ''), 'anexo');
      new.anexo_tipo     := coalesce(new.anexo_tipo, '');
      new.anexo_bytes    := coalesce(new.anexo_bytes, 0);
      new.anexo_em       := now();
      new.anexo_por_nome := v_nome;
    else
      new.anexo_nome := null; new.anexo_tipo := null; new.anexo_bytes := null; new.anexo_em := null; new.anexo_por_nome := null;
    end if;
  elsif new.anexo_path is not distinct from old.anexo_path then
    new.anexo_nome        := old.anexo_nome;
    new.anexo_tipo        := old.anexo_tipo;
    new.anexo_bytes       := old.anexo_bytes;
    new.anexo_em          := old.anexo_em;
    new.anexo_por_nome    := old.anexo_por_nome;
    new.anexos_anteriores := old.anexos_anteriores;
  else
    new.anexos_anteriores := coalesce(old.anexos_anteriores, '[]'::jsonb)
      || case when old.anexo_path is null then '[]'::jsonb
              else jsonb_build_array(jsonb_build_object(
                     'path', old.anexo_path, 'nome', old.anexo_nome, 'tipo', old.anexo_tipo, 'bytes', old.anexo_bytes,
                     'anexado_em', old.anexo_em, 'anexado_por', old.anexo_por_nome,
                     'substituido_em', now(), 'substituido_por', v_nome)) end;
    if new.anexo_path is null then
      new.anexo_nome := null; new.anexo_tipo := null; new.anexo_bytes := null; new.anexo_em := null; new.anexo_por_nome := null;
    else
      new.anexo_nome     := coalesce(nullif(btrim(new.anexo_nome), ''), 'anexo');
      new.anexo_tipo     := coalesce(new.anexo_tipo, '');
      new.anexo_bytes    := coalesce(new.anexo_bytes, 0);
      new.anexo_em       := now();
      new.anexo_por_nome := v_nome;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prestacao_lancamentos_antes on public.prestacao_lancamentos;
create trigger trg_prestacao_lancamentos_antes
  before insert or update on public.prestacao_lancamentos
  for each row execute function public.prestacao_lancamentos_antes();

-- Auditoria gravada pelo banco (lançou / alterou / excluiu)
create or replace function public.prestacao_lancamentos_auditoria()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_login text; v_ev text; v_pa text; r public.prestacao_lancamentos;
begin
  if tg_op = 'UPDATE' and (to_jsonb(old) - array['atualizado_em', 'atualizado_por', 'atualizado_por_nome'])
                        = (to_jsonb(new) - array['atualizado_em', 'atualizado_por', 'atualizado_por_nome']) then
    return null;   -- nada mudou
  end if;
  select login into v_login from public.perfis where id = auth.uid();
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  select a.titulo || ' · ' || left(a.responsavel, 30) into v_pa from public.prestacao_adiantamentos a where a.id = r.adiantamento_id;
  v_ev := 'Prestação de Contas: '
       || case tg_op when 'INSERT' then 'lançou ' when 'UPDATE' then 'alterou ' else 'excluiu ' end
       || case r.tipo when 'devolucao' then 'devolução ' else 'comprovante ' end
       || public.fmt_brl(r.valor) || ' · ' || left(r.documento, 30) || ' · PA ' || coalesce(v_pa, '—')
       || ' · ' || to_char(r.data_lanc, 'DD/MM/YYYY');
  if tg_op = 'UPDATE' and (old.valor is distinct from new.valor or old.data_lanc is distinct from new.data_lanc) then
    v_ev := v_ev || ' (antes: ' || public.fmt_brl(old.valor) || ', ' || to_char(old.data_lanc, 'DD/MM/YYYY') || ')';
  end if;
  if tg_op = 'INSERT' and r.anexo_nome is not null then
    v_ev := v_ev || ' · anexo ' || left(r.anexo_nome, 30);
  elsif tg_op = 'UPDATE' and new.anexo_path is distinct from old.anexo_path then
    v_ev := v_ev || case when new.anexo_path is null then ' · anexo removido'
                         when old.anexo_path is null then ' · anexo: ' || left(coalesce(new.anexo_nome, '—'), 30)
                         else ' · anexo substituído' end;
  end if;
  insert into public.auditoria (usuario, evento) values (coalesce(v_login, 'sistema'), left(v_ev, 200));
  return null;
end;
$$;

drop trigger if exists trg_prestacao_lancamentos_auditoria on public.prestacao_lancamentos;
create trigger trg_prestacao_lancamentos_auditoria
  after insert or update or delete on public.prestacao_lancamentos
  for each row execute function public.prestacao_lancamentos_auditoria();

-- 5) Armazenamento dos anexos: bucket PRIVADO ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('prestacao-comprovantes', 'prestacao-comprovantes', false, 10485760,
        array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 6) Regras de acesso (RLS) e do armazenamento — POR PERMISSÃO ---------------------------------------------
-- Fica numa função para poder ser reaplicada (permissoes.sql chama esta função dentro de aplicar_politicas_permissoes()).
-- Não há regra de UPDATE no armazenamento: o anexo enviado nunca é sobrescrito (trocar o anexo grava um arquivo novo).
alter table public.prestacao_adiantamentos enable row level security;
alter table public.prestacao_lancamentos   enable row level security;
revoke all on table public.prestacao_adiantamentos from anon, authenticated;
revoke all on table public.prestacao_lancamentos   from anon, authenticated;
grant select, insert, update, delete on table public.prestacao_adiantamentos to authenticated;
grant select, insert, update, delete on table public.prestacao_lancamentos   to authenticated;

create or replace function public.prestacao_politicas()
returns void language plpgsql set search_path = public as $$
begin
  drop policy if exists prest_pa_select on public.prestacao_adiantamentos;
  create policy prest_pa_select on public.prestacao_adiantamentos for select to authenticated using (public.tem_permissao('prest.ver'));
  drop policy if exists prest_pa_insert on public.prestacao_adiantamentos;
  create policy prest_pa_insert on public.prestacao_adiantamentos for insert to authenticated with check (public.tem_permissao('prest.lancar'));
  drop policy if exists prest_pa_update on public.prestacao_adiantamentos;
  create policy prest_pa_update on public.prestacao_adiantamentos for update to authenticated
    using (public.tem_permissao('prest.lancar')) with check (public.tem_permissao('prest.lancar'));
  drop policy if exists prest_pa_delete on public.prestacao_adiantamentos;
  create policy prest_pa_delete on public.prestacao_adiantamentos for delete to authenticated using (public.tem_permissao('prest.excluir'));

  drop policy if exists prest_lanc_select on public.prestacao_lancamentos;
  create policy prest_lanc_select on public.prestacao_lancamentos for select to authenticated using (public.tem_permissao('prest.ver'));
  drop policy if exists prest_lanc_insert on public.prestacao_lancamentos;
  create policy prest_lanc_insert on public.prestacao_lancamentos for insert to authenticated with check (public.tem_permissao('prest.lancar'));
  drop policy if exists prest_lanc_update on public.prestacao_lancamentos;
  create policy prest_lanc_update on public.prestacao_lancamentos for update to authenticated
    using (public.tem_permissao('prest.lancar')) with check (public.tem_permissao('prest.lancar'));
  drop policy if exists prest_lanc_delete on public.prestacao_lancamentos;
  create policy prest_lanc_delete on public.prestacao_lancamentos for delete to authenticated using (public.tem_permissao('prest.excluir'));

  -- anexos (arquivos): ver/baixar = prest.ver · enviar = prest.lancar · apagar = prest.excluir
  drop policy if exists prest_arq_select on storage.objects;
  create policy prest_arq_select on storage.objects for select to authenticated
    using (bucket_id = 'prestacao-comprovantes' and public.tem_permissao('prest.ver'));
  drop policy if exists prest_arq_insert on storage.objects;
  create policy prest_arq_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'prestacao-comprovantes' and public.tem_permissao('prest.lancar'));
  drop policy if exists prest_arq_delete on storage.objects;
  create policy prest_arq_delete on storage.objects for delete to authenticated
    using (bucket_id = 'prestacao-comprovantes' and public.tem_permissao('prest.excluir'));
end;
$$;
revoke execute on function public.prestacao_politicas() from public, anon, authenticated;   -- só o administrador do banco (SQL Editor) reaplica as regras
select public.prestacao_politicas();

-- 7) Atualização em tempo real (Realtime) ----------------------------------------------------------------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['prestacao_adiantamentos', 'prestacao_lancamentos'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- 8) (permissões por usuário) reaplica as regras por permissão de tudo, já incluindo estas ------------------------
do $$ begin
  if to_regprocedure('public.aplicar_politicas_permissoes()') is not null then perform public.aplicar_politicas_permissoes(); end if;
end $$;

-- Conferência (rode separado, uma consulta por vez — o editor mostra só o resultado da última):
--   1) as tabelas e o armazenamento existem (3 linhas, todas com ok = true):
--        select 'tabela' as tipo, relname as nome, relrowsecurity as ok from pg_class
--         where relname in ('prestacao_adiantamentos', 'prestacao_lancamentos') and relnamespace = 'public'::regnamespace
--        union all select 'bucket', id, not public from storage.buckets where id = 'prestacao-comprovantes';
--   2) regras de acesso (11 linhas; todas com por_permissao = true):
--        select tablename as tabela, policyname as regra, cmd as comando,
--               (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ 'tem_permissao' as por_permissao
--          from pg_policies
--         where (schemaname = 'public' and tablename in ('prestacao_adiantamentos', 'prestacao_lancamentos'))
--            or (schemaname = 'storage' and tablename = 'objects' and policyname like 'prest_arq_%')
--         order by 1, 3, 2;
--   3) as permissões novas estão no catálogo do banco (3 linhas):
--        select k from unnest(public.permissoes_validas()) k where k like 'prest.%' order by 1;
--   4) depois de usar a tela: os PA vinculados, com o que foi prestado e o saldo (nada disso é gravado, é calculado aqui):
--        select a.titulo, a.responsavel, a.valor as adiantado,
--               coalesce(sum(l.valor) filter (where l.tipo = 'comprovante'), 0) as prestado,
--               coalesce(sum(l.valor) filter (where l.tipo = 'devolucao'), 0)   as devolvido,
--               a.valor - coalesce(sum(l.valor), 0) as saldo_a_prestar
--          from public.prestacao_adiantamentos a left join public.prestacao_lancamentos l on l.adiantamento_id = a.id
--         group by a.id order by a.data_pa desc;
