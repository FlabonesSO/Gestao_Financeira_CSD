-- =====================================================================
-- CONTROLE DE APORTES (NDs e aportes)  ·  rode UMA vez no SQL Editor do Supabase (é seguro rodar de novo, inclusive por cima da estrutura que já foi rodada)
-- Pré-requisitos: schema-consorcio-santadulce.sql e permissoes.sql. A ordem em relação aos outros módulos não importa (o catálogo de permissões é igual em todos os scripts).
-- Depois deste: nd-aportes-consorciadas.sql (cadastra as Consorciadas e as participações — contém nomes reais: NÃO vai para o GitHub).
--
-- O QUE FAZ
--   • Cria as tabelas do módulo Controle de Aportes (nd_*), todas com a coluna empresa_id, e as regras de acesso (RLS) por PERMISSÃO + EMPRESA.
--   • Isolamento por empresa: public.empresas e public.perfis_empresas; chaves estrangeiras COMPOSTAS (id, empresa_id); quem não está ligado à empresa não vê nem grava nada dela.
--   • Paridade do aporte: cada parte é a participação da Consorciada (Parâmetros) aplicada ao total, sem perder centavo; com 3 × 33,33% as três partes são IGUAIS. O BANCO recusa outra divisão.
--   • Auditoria gravada pelo banco, Realtime e as funções nd_definir_participacoes, nd_criar_aporte, nd_alterar_aporte e nd_importar (cada uma é uma transação: tudo ou nada).
--   • Não altera nenhuma tabela, dado ou regra dos módulos existentes (só acrescenta as permissões nd.* ao catálogo).
--
-- PERMISSÕES (chave → o que libera; o administrador tem todas; o módulo nasce visível só ao administrador)
--   nd.ver       Controle de Aportes: abrir o relatório e o PDF das NDs (as abas vêm de nd.mes e nd.acumulado: ver nd-abas.sql)     nd.lancar   lançar/editar NDs e pagamentos e anexar o PDF da ND
--   nd.excluir   excluir NDs, pagamentos e PDFs                                                    nd.importar importar a planilha-mestre
--   Aportes (chamado, depósito, compensação), Parâmetros (Consorciadas e participações), representantes, simulador e exportações: só o administrador.
-- =====================================================================

-- 0) Pré-requisitos -------------------------------------------------------------------------------
do $$
begin
  if to_regprocedure('public.tem_permissao(text)') is null then
    raise exception 'Rode antes o permissoes.sql (permissões por usuário): este script depende dele.' using errcode = '55000';
  end if;
  if to_regclass('storage.buckets') is null then
    raise exception 'O armazenamento (Storage) do Supabase não está disponível neste banco.' using errcode = '55000';
  end if;
end $$;

-- valor em reais no padrão brasileiro (para mensagens e Auditoria); igual ao dos outros scripts
create or replace function public.fmt_brl(v numeric)
returns text language sql immutable set search_path = public as $$
  select 'R$ ' || translate(to_char(coalesce(v, 0), 'FM999,999,999,999,990.00'), ',.', '.,');
$$;

-- 1) Permissões novas (o administrador sempre tem todas; o "ver" vem junto de qualquer ação) ---------------------
create or replace function public.permissoes_validas()
returns text[] language sql immutable set search_path = public as $$
  select array['fundo.ver','fundo.publicar','fat.ver','fat.anexar','fat.excluir','receber.ver','receber.lancar','receber.excluir',
               'reidi.ver','reidi.parametros','lanc.lancar','fluxo.ver','fluxo.publicar','dash.ver','dash.fornecedores','dash.publicar',
               'seg.ver','seg.lancar','seg.excluir',
               'nd.ver','nd.mes','nd.acumulado','nd.lancar','nd.excluir','nd.importar',
               'docs.ver','rxp.ver',
               'prest.ver','prest.lancar','prest.excluir']::text[];       -- nd.* = Controle de Aportes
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

-- 2) Empresas e quem acessa cada uma ------------------------------------------------------------------
create table if not exists public.empresas (
  id        uuid        primary key default gen_random_uuid(),
  codigo    text        not null check (codigo ~ '^[a-z0-9_-]{2,30}$'),
  nome      text        not null check (char_length(btrim(nome)) between 2 and 120),
  ativa     boolean     not null default true,
  criado_em timestamptz not null default now()
);
create unique index if not exists empresas_codigo_uq on public.empresas (codigo);
insert into public.empresas (codigo, nome) values ('csd', 'Consórcio Irmã Santa Dulce') on conflict (codigo) do nothing;

create table if not exists public.perfis_empresas (
  perfil_id  uuid        not null references public.perfis (id)   on delete cascade,
  empresa_id uuid        not null references public.empresas (id) on delete cascade,
  criado_em  timestamptz not null default now(),
  primary key (perfil_id, empresa_id)
);
-- quem já existe passa a acessar a CSD (nada muda para ninguém)
insert into public.perfis_empresas (perfil_id, empresa_id)
select p.id, e.id from public.perfis p cross join public.empresas e where e.codigo = 'csd' on conflict do nothing;

-- usuário novo (criado pela Edge Function de Usuários) entra sozinho na empresa enquanto houver UMA só empresa ativa; havendo mais de uma, o vínculo é escolhido pelo administrador
create or replace function public.perfis_empresa_inicial()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.empresas where ativa) = 1 then
    insert into public.perfis_empresas (perfil_id, empresa_id) select new.id, e.id from public.empresas e where e.ativa on conflict do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_perfis_empresa_inicial on public.perfis;
create trigger trg_perfis_empresa_inicial after insert on public.perfis for each row execute function public.perfis_empresa_inicial();

-- funções das regras de acesso (RLS)
create or replace function public.tem_empresa(p_empresa uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select p_empresa is not null and exists (
    select 1 from public.perfis_empresas pe
      join public.perfis  p on p.id = pe.perfil_id
      join public.empresas e on e.id = pe.empresa_id
     where pe.perfil_id = auth.uid() and pe.empresa_id = p_empresa and p.ativo and e.ativa);
$$;
create or replace function public.pode_empresa(p_chave text, p_empresa uuid)      -- permissão E acesso à empresa
returns boolean language sql security definer stable set search_path = public as $$
  select public.tem_permissao(p_chave) and public.tem_empresa(p_empresa);
$$;
create or replace function public.admin_empresa(p_empresa uuid)                   -- administrador E acesso à empresa
returns boolean language sql security definer stable set search_path = public as $$
  select public.is_admin() and public.tem_empresa(p_empresa);
$$;
revoke execute on function public.tem_empresa(uuid), public.pode_empresa(text, uuid), public.admin_empresa(uuid), public.perfis_empresa_inicial() from public, anon;
grant  execute on function public.tem_empresa(uuid), public.pode_empresa(text, uuid), public.admin_empresa(uuid) to authenticated;

-- 3) Consorciadas, participação e parâmetros (editáveis só pelo administrador, em Parâmetros) -----------------
create table if not exists public.nd_consorciadas (
  id           uuid         primary key default gen_random_uuid(),
  empresa_id   uuid         not null references public.empresas (id) on delete restrict,
  codigo       text         not null check (char_length(btrim(codigo)) between 2 and 30),   -- nome curto usado nas colunas (Belov, CTC, Carioca…)
  nome         text         not null default '',
  participacao numeric(5,2) not null check (participacao > 0 and participacao <= 100),      -- % de participação (nada fixo no código)
  ordem        smallint     not null default 1,
  ativa        boolean      not null default true,
  unique (id, empresa_id)
);
create unique index if not exists nd_consorciadas_codigo_uq on public.nd_consorciadas (empresa_id, upper(btrim(codigo)));

-- a soma das participações ativas da empresa tem que fechar 100,00% — conferida ao FIM da transação (dá para trocar as três de uma vez).
-- Tolerância só de ARREDONDAMENTO: 0,005 ponto por Consorciada (3 × 33,33% = 99,99% é aceito; o rateio usa a participação sobre a soma, então 33,33% + 33,33% + 33,33% = três partes iguais)
create or replace function public.nd_conferir_participacoes()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_emp uuid := coalesce(new.empresa_id, old.empresa_id); v_soma numeric; v_n int;
begin
  select coalesce(sum(participacao), 0), count(*) into v_soma, v_n from public.nd_consorciadas where empresa_id = v_emp and ativa;
  if v_n > 0 and abs(v_soma - 100) > v_n * 0.005 then
    raise exception 'A soma das participações das Consorciadas deve ser 100,00%% (soma atual: %).', to_char(v_soma, 'FM990.00') || '%' using errcode = '23514';
  end if;
  return null;
end;
$$;
drop trigger if exists trg_nd_consorciadas_soma on public.nd_consorciadas;
create constraint trigger trg_nd_consorciadas_soma after insert or update or delete on public.nd_consorciadas
  deferrable initially deferred for each row execute function public.nd_conferir_participacoes();

create table if not exists public.nd_parametros (
  empresa_id          uuid        primary key references public.empresas (id) on delete restrict,
  inicio_contrato     date        check (inicio_contrato is null or inicio_contrato >= date '2000-01-01'),   -- início padrão do filtro da aba Acumulado
  dias_uteis_atraso   smallint    not null default 2 check (dias_uteis_atraso between 0 and 10),             -- aporte em atraso = N dias úteis após a data prevista (NPO 17.1.1)
  atualizado_em       timestamptz not null default now(),
  atualizado_por_nome text
);

-- representantes que assinam o PDF: só o administrador lê (aparecem apenas no PDF, nunca nas telas do relatório)
create table if not exists public.nd_representantes (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null references public.empresas (id) on delete restrict,
  consorciada_id uuid not null,
  nome           text not null check (char_length(btrim(nome)) between 2 and 120),
  cargo          text not null default '' check (char_length(cargo) <= 80),
  foreign key (consorciada_id, empresa_id) references public.nd_consorciadas (id, empresa_id) on delete cascade,
  unique (consorciada_id)
);

-- 4) Notas de Débito e pagamentos ---------------------------------------------------------------------
create table if not exists public.nd_notas (
  id                  uuid          primary key default gen_random_uuid(),
  empresa_id          uuid          not null references public.empresas (id) on delete restrict,
  consorciada_id      uuid          not null,
  numero              text          not null check (char_length(btrim(numero)) between 1 and 40),         -- nº da ND
  data_emissao        date          not null check (data_emissao >= date '2000-01-01'),
  competencia         date          not null check (competencia >= date '2000-01-01' and competencia = date_trunc('month', competencia)::date),   -- mês da DESPESA (sempre dia 1) — NPO 4.1.1
  natureza            text          not null check (natureza in ('Pessoal', 'Material', 'Equipamento/Locação', 'Administrativa', 'Outras')),
  descricao           text          not null default '' check (char_length(descricao) <= 300),
  valor               numeric(16,2) not null check (valor > 0),
  data_prevista       date          check (data_prevista is null or data_prevista >= date '2000-01-01'), -- data prevista de pagamento
  arquivo_path        text          check (arquivo_path is null or char_length(btrim(arquivo_path)) > 0), -- PDF da ND no bucket 'nd-anexos'
  arquivo_nome        text, arquivo_tipo text,
  arquivo_bytes       bigint        check (arquivo_bytes is null or arquivo_bytes >= 0),
  arquivo_em          timestamptz,                                                         -- quando e por quem o PDF vigente foi anexado (gravado pelo banco)
  arquivo_por_nome    text,
  arquivos_anteriores jsonb         not null default '[]'::jsonb check (jsonb_typeof(arquivos_anteriores) = 'array'),   -- PDFs substituídos (nada é apagado)
  origem              text          not null default 'manual' check (origem in ('manual', 'importacao')),
  criado_por          uuid          default auth.uid(),                                                   -- "Lançado por": gravado pelo banco, não pelo navegador
  criado_por_nome     text,
  criado_em           timestamptz   not null default now(),
  atualizado_por      uuid, atualizado_por_nome text,
  atualizado_em       timestamptz   not null default now(),
  unique (id, empresa_id),
  foreign key (consorciada_id, empresa_id) references public.nd_consorciadas (id, empresa_id) on delete restrict
);
alter table public.nd_notas add column if not exists arquivo_em timestamptz;
alter table public.nd_notas add column if not exists arquivo_por_nome text;
create unique index if not exists nd_notas_numero_uq     on public.nd_notas (empresa_id, consorciada_id, upper(btrim(numero)));
create index        if not exists nd_notas_competencia_ix on public.nd_notas (empresa_id, competencia);

create table if not exists public.nd_pagamentos (
  id                  uuid          primary key default gen_random_uuid(),
  empresa_id          uuid          not null references public.empresas (id) on delete restrict,
  nd_id               uuid          not null,
  data_pagamento      date          not null check (data_pagamento >= date '2000-01-01'),   -- dia em que o dinheiro SAIU do caixa (nunca se mistura com a competência)
  valor               numeric(16,2) not null check (valor > 0),
  obs                 text          not null default '' check (char_length(obs) <= 300),
  origem              text          not null default 'manual' check (origem in ('manual', 'importacao')),
  criado_por          uuid          default auth.uid(), criado_por_nome text,
  criado_em           timestamptz   not null default now(),
  atualizado_por      uuid, atualizado_por_nome text,
  atualizado_em       timestamptz   not null default now(),
  foreign key (nd_id, empresa_id) references public.nd_notas (id, empresa_id) on delete restrict
);
create index if not exists nd_pagamentos_nd_ix   on public.nd_pagamentos (nd_id);
create index if not exists nd_pagamentos_data_ix on public.nd_pagamentos (empresa_id, data_pagamento);

-- 5) Aportes (chamados) e a parcela de cada Consorciada ------------------------------------------------------
create table if not exists public.nd_aportes (
  id              uuid          primary key default gen_random_uuid(),
  empresa_id      uuid          not null references public.empresas (id) on delete restrict,
  guia            text          not null check (char_length(btrim(guia)) between 1 and 40),        -- nº da guia de aporte (Anexo VII da NPO)
  data_chamado    date          not null check (data_chamado >= date '2000-01-01'),
  data_prevista   date          not null,                                                           -- data prevista do depósito
  valor_total     numeric(16,2) not null check (valor_total > 0),
  obs             text          not null default '' check (char_length(obs) <= 300),
  criado_por      uuid          default auth.uid(), criado_por_nome text,
  criado_em       timestamptz   not null default now(),
  check (data_prevista >= data_chamado),
  unique (id, empresa_id)
);
create unique index if not exists nd_aportes_guia_uq on public.nd_aportes (empresa_id, upper(btrim(guia)));

create table if not exists public.nd_aporte_parcelas (
  id               uuid          primary key default gen_random_uuid(),
  empresa_id       uuid          not null references public.empresas (id) on delete restrict,
  aporte_id        uuid          not null,
  consorciada_id   uuid          not null,
  participacao     numeric(5,2)  not null check (participacao > 0 and participacao <= 100),    -- % vigente no dia do chamado (congelada: mudar o parâmetro depois não altera o histórico)
  valor_previsto   numeric(16,2) not null check (valor_previsto >= 0),                          -- parte da Consorciada (rateio sem perder centavo — ver nd_dividir)
  nd_id            uuid,                                                                        -- ND compensada neste aporte (opcional) — NPO 4.1.3
  valor_compensado numeric(16,2) not null default 0 check (valor_compensado >= 0),
  valor_depositado numeric(16,2) not null default 0 check (valor_depositado >= 0),              -- dinheiro que ENTROU no caixa
  data_deposito    date          check (data_deposito is null or data_deposito >= date '2000-01-01'),
  check (valor_compensado <= valor_previsto),
  check ((nd_id is null) = (valor_compensado = 0)),
  check (valor_depositado = 0 or data_deposito is not null),
  unique (aporte_id, consorciada_id),
  foreign key (aporte_id, empresa_id)         references public.nd_aportes (id, empresa_id)       on delete cascade,
  foreign key (consorciada_id, empresa_id)    references public.nd_consorciadas (id, empresa_id) on delete restrict,
  foreign key (nd_id, empresa_id)             references public.nd_notas (id, empresa_id)         on delete restrict
);

-- 6) Regras de negócio no banco -------------------------------------------------------------------------
-- 6.1 rateio pela participação (participação ÷ soma das participações), SEM perder centavo: a soma das partes é sempre o total.
--     Participações iguais → partes iguais (600.000,00 ÷ 3 = 200.000,00 cada). Quando o total não divide em centavos, o(s) centavo(s) que sobra(m) vão para o maior resto,
--     depois para a maior participação e, por fim, para a ordem do cadastro. Conta exata em inteiros (div/mod), sem arredondamento de ponto flutuante.
--     nd_ratear é a ÚNICA regra: o chamado do aporte (nd_dividir) e a conferência do banco (nd_conferir_aporte) usam a mesma conta
create or replace function public.nd_ratear(p_total numeric, p_ids uuid[], p_part numeric[], p_ordem int[])
returns table (id uuid, valor numeric)
language sql immutable set search_path = public as $$
  with c as (
    select u.id, u.part as participacao, u.ordem, round(p_total * 100) as cent, sum(u.part) over () as soma from unnest(p_ids, p_part, p_ordem) as u(id, part, ordem)),
  b as (select c.*, div(cent * participacao, soma) as base, mod(cent * participacao, soma) as resto from c),
  d as (select b.*, cent - sum(base) over () as faltam from b),
  r as (select d.*, row_number() over (order by resto desc, participacao desc, ordem, id) as pos from d)
  select r.id, round((r.base + case when r.pos <= r.faltam then 1 else 0 end) / 100, 2) from r;
$$;

create or replace function public.nd_dividir(p_empresa uuid, p_total numeric)
returns table (consorciada_id uuid, participacao numeric, valor numeric)
language sql stable set search_path = public as $$
  with k as (select id, participacao, ordem::int as ordem from public.nd_consorciadas where empresa_id = p_empresa and ativa)
  select k.id, k.participacao, r.valor
    from k join public.nd_ratear(p_total, (select array_agg(id order by id) from k), (select array_agg(participacao order by id) from k), (select array_agg(ordem order by id) from k)) r on r.id = k.id
   order by k.ordem, k.id;
$$;

revoke execute on function public.nd_ratear(numeric, uuid[], numeric[], int[]), public.nd_dividir(uuid, numeric) from public, anon;
grant  execute on function public.nd_ratear(numeric, uuid[], numeric[], int[]), public.nd_dividir(uuid, numeric) to authenticated;

-- 6.2 N dias úteis depois de uma data (sábado e domingo não contam) — NPO 17.1.1
create or replace function public.nd_somar_dias_uteis(p_data date, p_dias int)
returns date language plpgsql immutable as $$
declare d date := p_data; n int := 0;
begin
  while n < p_dias loop d := d + 1; if extract(isodow from d) < 6 then n := n + 1; end if; end loop;
  return d;
end;
$$;

-- 6.3 limite: pagamentos + compensações nunca passam do valor da ND (como no REIDI); data do pagamento não pode ser futura; empresa e ND de um pagamento nunca mudam
create or replace function public.nd_pagamentos_antes()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text; v_val numeric; v_outros numeric; v_comp numeric;
begin
  select nome into v_nome from public.perfis where id = auth.uid();
  if tg_op = 'INSERT' then
    new.criado_por := auth.uid(); new.criado_por_nome := coalesce(v_nome, new.criado_por_nome); new.criado_em := now();
  else
    new.empresa_id := old.empresa_id; new.nd_id := old.nd_id;
    new.criado_por := old.criado_por; new.criado_por_nome := old.criado_por_nome; new.criado_em := old.criado_em;
  end if;
  new.obs := btrim(coalesce(new.obs, '')); new.atualizado_por := auth.uid(); new.atualizado_por_nome := coalesce(v_nome, new.atualizado_por_nome); new.atualizado_em := now();
  if new.data_pagamento > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'A data do pagamento não pode ser futura (é o dia em que o dinheiro saiu do caixa).' using errcode = '23514';
  end if;
  select valor into v_val from public.nd_notas where id = new.nd_id and empresa_id = new.empresa_id for update;     -- trava a ND: dois pagamentos simultâneos esperam um pelo outro
  if v_val is null then raise exception 'ND não encontrada.' using errcode = '23503'; end if;
  select coalesce(sum(valor), 0) into v_outros from public.nd_pagamentos where nd_id = new.nd_id and id is distinct from new.id;
  select coalesce(sum(valor_compensado), 0) into v_comp from public.nd_aporte_parcelas where nd_id = new.nd_id;
  if v_outros + v_comp + new.valor > v_val then
    raise exception 'O valor pago (%) passa do saldo da ND (%). Valor da ND %, já pago % e compensado %.',
      public.fmt_brl(new.valor), public.fmt_brl(v_val - v_outros - v_comp), public.fmt_brl(v_val), public.fmt_brl(v_outros), public.fmt_brl(v_comp)
      using errcode = '23514', hint = 'nd_pagamento_acima_do_saldo';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_nd_pagamentos_antes on public.nd_pagamentos;
create trigger trg_nd_pagamentos_antes before insert or update on public.nd_pagamentos for each row execute function public.nd_pagamentos_antes();

-- 6.4 ND: empresa e Consorciada não mudam depois que há pagamento/compensação; o valor não pode ficar abaixo do que já foi pago + compensado;
--      o PDF vigente que sai (trocado ou removido) vai para "arquivos_anteriores" — nada é apagado — e quem anexou e quando é carimbado pelo banco
create or replace function public.nd_notas_antes()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text; v_baixado numeric;
begin
  select nome into v_nome from public.perfis where id = auth.uid();
  if tg_op = 'INSERT' then
    new.criado_por := auth.uid(); new.criado_por_nome := coalesce(v_nome, new.criado_por_nome); new.criado_em := now();
    new.arquivos_anteriores := '[]'::jsonb;
    if new.arquivo_path is not null then
      new.arquivo_nome := coalesce(nullif(btrim(new.arquivo_nome), ''), 'nd.pdf'); new.arquivo_tipo := coalesce(new.arquivo_tipo, ''); new.arquivo_bytes := coalesce(new.arquivo_bytes, 0);
      new.arquivo_em := now(); new.arquivo_por_nome := v_nome;
    else
      new.arquivo_nome := null; new.arquivo_tipo := null; new.arquivo_bytes := null; new.arquivo_em := null; new.arquivo_por_nome := null;
    end if;
  else
    new.empresa_id := old.empresa_id;
    new.criado_por := old.criado_por; new.criado_por_nome := old.criado_por_nome; new.criado_em := old.criado_em;
    select coalesce((select sum(valor) from public.nd_pagamentos where nd_id = old.id), 0) + coalesce((select sum(valor_compensado) from public.nd_aporte_parcelas where nd_id = old.id), 0) into v_baixado;
    if new.consorciada_id is distinct from old.consorciada_id and v_baixado > 0 then
      raise exception 'A Consorciada desta ND não pode mudar: ela já tem pagamento ou compensação.' using errcode = '23514';
    end if;
    if new.valor < v_baixado then
      raise exception 'O valor da ND (%) não pode ficar abaixo do que já foi pago e compensado (%).', public.fmt_brl(new.valor), public.fmt_brl(v_baixado) using errcode = '23514';
    end if;
    if new.arquivo_path is not distinct from old.arquivo_path then
      new.arquivo_nome := old.arquivo_nome; new.arquivo_tipo := old.arquivo_tipo; new.arquivo_bytes := old.arquivo_bytes;
      new.arquivo_em := old.arquivo_em; new.arquivo_por_nome := old.arquivo_por_nome; new.arquivos_anteriores := old.arquivos_anteriores;
    else
      new.arquivos_anteriores := coalesce(old.arquivos_anteriores, '[]'::jsonb)
        || case when old.arquivo_path is null then '[]'::jsonb
                else jsonb_build_array(jsonb_build_object('path', old.arquivo_path, 'nome', old.arquivo_nome, 'tipo', old.arquivo_tipo, 'bytes', old.arquivo_bytes,
                       'anexado_em', old.arquivo_em, 'anexado_por', old.arquivo_por_nome, 'substituido_em', now(), 'substituido_por', v_nome)) end;
      if new.arquivo_path is null then
        new.arquivo_nome := null; new.arquivo_tipo := null; new.arquivo_bytes := null; new.arquivo_em := null; new.arquivo_por_nome := null;
      else
        new.arquivo_nome := coalesce(nullif(btrim(new.arquivo_nome), ''), 'nd.pdf'); new.arquivo_tipo := coalesce(new.arquivo_tipo, ''); new.arquivo_bytes := coalesce(new.arquivo_bytes, 0);
        new.arquivo_em := now(); new.arquivo_por_nome := v_nome;
      end if;
    end if;
  end if;
  new.numero := btrim(new.numero); new.descricao := btrim(coalesce(new.descricao, ''));
  new.atualizado_por := auth.uid(); new.atualizado_por_nome := coalesce(v_nome, new.atualizado_por_nome); new.atualizado_em := now();
  return new;
end;
$$;
drop trigger if exists trg_nd_notas_antes on public.nd_notas;
create trigger trg_nd_notas_antes before insert or update on public.nd_notas for each row execute function public.nd_notas_antes();

-- 6.5 parcela do aporte: usa a participação VIGENTE da Consorciada (e a congela); a ND compensada é da MESMA Consorciada e a compensação cabe no saldo;
--     no fim da transação: as partes somam o total, as participações somam 100,00% e cada parte é exatamente o rateio pela participação (paridade)
create or replace function public.nd_parcelas_antes()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_cons uuid; v_val numeric; v_pag numeric; v_outras numeric; v_part numeric;
begin
  if tg_op = 'UPDATE' then
    new.empresa_id := old.empresa_id; new.aporte_id := old.aporte_id; new.consorciada_id := old.consorciada_id; new.participacao := old.participacao;   -- % congelada no chamado
  else
    select participacao into v_part from public.nd_consorciadas where id = new.consorciada_id and empresa_id = new.empresa_id and ativa;
    if v_part is null or new.participacao <> v_part then
      raise exception 'A participação da parcela (%) tem que ser a vigente da Consorciada em Parâmetros (%).', to_char(new.participacao, 'FM990.00') || '%', coalesce(to_char(v_part, 'FM990.00') || '%', 'Consorciada inativa ou inexistente') using errcode = '23514';
    end if;
  end if;
  if new.nd_id is not null then
    select consorciada_id, valor into v_cons, v_val from public.nd_notas where id = new.nd_id and empresa_id = new.empresa_id for update;
    if v_cons is null or v_cons <> new.consorciada_id then
      raise exception 'A ND compensada precisa ser da mesma Consorciada da parcela.' using errcode = '23514';
    end if;
    select coalesce(sum(valor), 0) into v_pag    from public.nd_pagamentos where nd_id = new.nd_id;
    select coalesce(sum(valor_compensado), 0) into v_outras from public.nd_aporte_parcelas where nd_id = new.nd_id and id is distinct from new.id;
    if v_pag + v_outras + new.valor_compensado > v_val then
      raise exception 'A compensação (%) passa do saldo da ND (%).', public.fmt_brl(new.valor_compensado), public.fmt_brl(v_val - v_pag - v_outras) using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_nd_parcelas_antes on public.nd_aporte_parcelas;
create trigger trg_nd_parcelas_antes before insert or update on public.nd_aporte_parcelas for each row execute function public.nd_parcelas_antes();

create or replace function public.nd_conferir_aporte()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_total numeric; v_soma numeric; v_part numeric; v_n int; v_errado int; v_esperado text; v_ids uuid[]; v_parts numeric[]; v_ordens int[];
begin
  if tg_table_name = 'nd_aportes' then v_id := coalesce(new.id, old.id); else v_id := coalesce(new.aporte_id, old.aporte_id); end if;
  select valor_total into v_total from public.nd_aportes where id = v_id;
  if v_total is null then return null; end if;                                   -- aporte excluído em cascata
  select coalesce(sum(valor_previsto), 0), coalesce(sum(participacao), 0), count(*) into v_soma, v_part, v_n from public.nd_aporte_parcelas where aporte_id = v_id;
  if v_soma <> v_total then
    raise exception 'As partes das Consorciadas (%) precisam somar o valor total do aporte (%).', public.fmt_brl(v_soma), public.fmt_brl(v_total) using errcode = '23514';
  end if;
  if abs(v_part - 100) > v_n * 0.005 then
    raise exception 'As participações das parcelas do aporte precisam somar 100,00%% (soma atual: %).', to_char(v_part, 'FM990.00') || '%' using errcode = '23514';
  end if;
  -- PARIDADE: cada parte tem que ser exatamente a participação da Consorciada aplicada ao total (mesma conta do nd_dividir, centavo a centavo)
  select array_agg(pc.consorciada_id order by pc.consorciada_id), array_agg(pc.participacao order by pc.consorciada_id), array_agg(k.ordem::int order by pc.consorciada_id)
    into v_ids, v_parts, v_ordens
    from public.nd_aporte_parcelas pc join public.nd_consorciadas k on k.id = pc.consorciada_id and k.empresa_id = pc.empresa_id where pc.aporte_id = v_id;
  select count(*) filter (where pc.valor_previsto <> r.valor), string_agg(k.codigo || ' ' || public.fmt_brl(r.valor), ' · ' order by k.ordem, k.id)
    into v_errado, v_esperado
    from public.nd_ratear(v_total, v_ids, v_parts, v_ordens) r
    join public.nd_aporte_parcelas pc on pc.aporte_id = v_id and pc.consorciada_id = r.id
    join public.nd_consorciadas k on k.id = r.id;
  if v_errado > 0 then
    raise exception 'O aporte tem que ser dividido na mesma proporção da participação das Consorciadas. Esperado: %.', v_esperado using errcode = '23514', hint = 'nd_aporte_fora_da_proporcao';
  end if;
  return null;
end;
$$;
drop trigger if exists trg_nd_parcelas_soma on public.nd_aporte_parcelas;
create constraint trigger trg_nd_parcelas_soma after insert or update or delete on public.nd_aporte_parcelas
  deferrable initially deferred for each row execute function public.nd_conferir_aporte();
drop trigger if exists trg_nd_aportes_soma on public.nd_aportes;
create constraint trigger trg_nd_aportes_soma after insert or update of valor_total on public.nd_aportes
  deferrable initially deferred for each row execute function public.nd_conferir_aporte();

-- 7) Situação calculada pelo banco (a tela usa as mesmas regras) ------------------------------------------
create or replace view public.nd_posicao with (security_invoker = true) as
select n.id, n.empresa_id, n.consorciada_id, n.numero, n.data_emissao, n.competencia, n.natureza, n.valor,
       coalesce(p.pago, 0)::numeric(16,2)       as pago,                 -- saiu do caixa
       coalesce(c.compensado, 0)::numeric(16,2) as compensado,           -- baixado por aporte (vale a partir da data do depósito)
       (n.valor - coalesce(p.pago, 0) - coalesce(c.compensado, 0))::numeric(16,2) as saldo,
       p.ultimo_pagamento,
       case when n.valor - coalesce(p.pago, 0) - coalesce(c.compensado, 0) = 0 and coalesce(c.compensado, 0) > 0 then 'Compensada em aporte'
            when n.valor - coalesce(p.pago, 0) - coalesce(c.compensado, 0) = 0                                  then 'Paga'
            when coalesce(p.pago, 0) + coalesce(c.compensado, 0) > 0                                             then 'Paga parcialmente'
            else 'A pagar' end as status
  from public.nd_notas n
  left join lateral (select sum(x.valor) as pago, max(x.data_pagamento) as ultimo_pagamento from public.nd_pagamentos x where x.nd_id = n.id) p on true
  left join lateral (select sum(x.valor_compensado) as compensado from public.nd_aporte_parcelas x where x.nd_id = n.id and x.data_deposito is not null) c on true;

create or replace view public.nd_aportes_posicao with (security_invoker = true) as
select pc.id, pc.empresa_id, pc.aporte_id, a.guia, a.data_chamado, a.data_prevista, pc.consorciada_id, pc.participacao,
       pc.valor_previsto, pc.valor_compensado, pc.valor_depositado, pc.data_deposito,
       case when pc.data_deposito is not null and pc.valor_depositado >= pc.valor_previsto - pc.valor_compensado then 'Depositado'
            when (now() at time zone 'America/Sao_Paulo')::date > public.nd_somar_dias_uteis(a.data_prevista, coalesce(pr.dias_uteis_atraso, 2)) then 'Em atraso'
            else 'Previsto' end as status
  from public.nd_aporte_parcelas pc
  join public.nd_aportes a on a.id = pc.aporte_id and a.empresa_id = pc.empresa_id
  left join public.nd_parametros pr on pr.empresa_id = pc.empresa_id;

-- 8) Arquivo da ND: bucket PRIVADO, uma pasta por empresa ({empresa_id}/{nd_id}/arquivo.pdf) -------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nd-anexos', 'nd-anexos', false, 10485760, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.nd_empresa_do_arquivo(p_nome text)
returns uuid language sql immutable set search_path = public as $$
  select case when split_part(p_nome, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then split_part(p_nome, '/', 1)::uuid end;
$$;

-- 9) Regras de acesso (RLS) — permissão E empresa. Numa função, para poder ser reaplicada (como o seguros_politicas) ---------
alter table public.empresas           enable row level security;
alter table public.perfis_empresas    enable row level security;
alter table public.nd_consorciadas    enable row level security;
alter table public.nd_parametros      enable row level security;
alter table public.nd_representantes  enable row level security;
alter table public.nd_notas           enable row level security;
alter table public.nd_pagamentos      enable row level security;
alter table public.nd_aportes         enable row level security;
alter table public.nd_aporte_parcelas enable row level security;
revoke all on table public.empresas, public.perfis_empresas, public.nd_consorciadas, public.nd_parametros, public.nd_representantes,
                    public.nd_notas, public.nd_pagamentos, public.nd_aportes, public.nd_aporte_parcelas from anon, authenticated;
revoke all on public.nd_posicao, public.nd_aportes_posicao from anon, authenticated;
grant select                         on public.empresas, public.perfis_empresas, public.nd_posicao, public.nd_aportes_posicao to authenticated;
grant select, insert, update, delete on public.nd_consorciadas, public.nd_parametros, public.nd_representantes,
                                         public.nd_notas, public.nd_pagamentos, public.nd_aportes, public.nd_aporte_parcelas to authenticated;

create or replace function public.nd_politicas()
returns void language plpgsql set search_path = public as $$
declare t text;
begin
  -- empresas e vínculos: cada um vê só as suas; ninguém grava pela tela (o administrador do banco cria empresas e vínculos no SQL Editor)
  drop policy if exists empresas_select on public.empresas;
  create policy empresas_select on public.empresas for select to authenticated using (public.tem_empresa(id));
  drop policy if exists perfis_empresas_select on public.perfis_empresas;
  create policy perfis_empresas_select on public.perfis_empresas for select to authenticated using (public.is_ativo() and (perfil_id = auth.uid() or public.admin_empresa(empresa_id)));

  -- parâmetros e Consorciadas: ver = nd.ver · gravar = administrador da empresa
  foreach t in array array['nd_consorciadas', 'nd_parametros'] loop
    execute format('drop policy if exists %1$s_select on public.%1$s', t);
    execute format('create policy %1$s_select on public.%1$s for select to authenticated using (public.pode_empresa(''nd.ver'', empresa_id))', t);
    execute format('drop policy if exists %1$s_escrita on public.%1$s', t);
    execute format('create policy %1$s_escrita on public.%1$s for all to authenticated using (public.admin_empresa(empresa_id)) with check (public.admin_empresa(empresa_id))', t);
  end loop;
  -- aportes e parcelas: ver = nd.ver · gravar = administrador da empresa
  foreach t in array array['nd_aportes', 'nd_aporte_parcelas'] loop
    execute format('drop policy if exists %1$s_select on public.%1$s', t);
    execute format('create policy %1$s_select on public.%1$s for select to authenticated using (public.pode_empresa(''nd.ver'', empresa_id))', t);
    execute format('drop policy if exists %1$s_escrita on public.%1$s', t);
    execute format('create policy %1$s_escrita on public.%1$s for all to authenticated using (public.admin_empresa(empresa_id)) with check (public.admin_empresa(empresa_id))', t);
  end loop;
  -- representantes (nomes só no PDF): nem a leitura é liberada a quem não é administrador
  drop policy if exists nd_representantes_admin on public.nd_representantes;
  create policy nd_representantes_admin on public.nd_representantes for all to authenticated using (public.admin_empresa(empresa_id)) with check (public.admin_empresa(empresa_id));
  -- NDs e pagamentos: ver = nd.ver · incluir/editar = nd.lancar · excluir = nd.excluir
  foreach t in array array['nd_notas', 'nd_pagamentos'] loop
    execute format('drop policy if exists %1$s_select on public.%1$s', t);
    execute format('create policy %1$s_select on public.%1$s for select to authenticated using (public.pode_empresa(''nd.ver'', empresa_id))', t);
    execute format('drop policy if exists %1$s_insert on public.%1$s', t);
    execute format('create policy %1$s_insert on public.%1$s for insert to authenticated with check (public.pode_empresa(''nd.lancar'', empresa_id))', t);
    execute format('drop policy if exists %1$s_update on public.%1$s', t);
    execute format('create policy %1$s_update on public.%1$s for update to authenticated using (public.pode_empresa(''nd.lancar'', empresa_id)) with check (public.pode_empresa(''nd.lancar'', empresa_id))', t);
    execute format('drop policy if exists %1$s_delete on public.%1$s', t);
    execute format('create policy %1$s_delete on public.%1$s for delete to authenticated using (public.pode_empresa(''nd.excluir'', empresa_id))', t);
  end loop;
  -- PDFs das NDs: a pasta de cima é a empresa — ver = nd.ver · enviar = nd.lancar · apagar = nd.excluir (sem regra de UPDATE: arquivo enviado nunca é sobrescrito)
  drop policy if exists nd_anexos_select on storage.objects;
  create policy nd_anexos_select on storage.objects for select to authenticated using (bucket_id = 'nd-anexos' and public.pode_empresa('nd.ver', public.nd_empresa_do_arquivo(name)));
  drop policy if exists nd_anexos_insert on storage.objects;
  create policy nd_anexos_insert on storage.objects for insert to authenticated with check (bucket_id = 'nd-anexos' and public.pode_empresa('nd.lancar', public.nd_empresa_do_arquivo(name)));
  drop policy if exists nd_anexos_delete on storage.objects;
  create policy nd_anexos_delete on storage.objects for delete to authenticated using (bucket_id = 'nd-anexos' and public.pode_empresa('nd.excluir', public.nd_empresa_do_arquivo(name)));
end;
$$;
revoke execute on function public.nd_politicas() from public, anon, authenticated;
select public.nd_politicas();

-- 10) Auditoria (gravada pelo banco, como no Seguros: quem fez, o quê e quando; o navegador não consegue pular) ---------------------
-- nd_auditar: uma linha em public.auditoria. Dentro da importação (nd_importar) as linhas individuais não são gravadas: vale UMA linha-resumo no fim.
create or replace function public.nd_auditar(p_evento text)
returns void language plpgsql security definer set search_path = public as $$
declare v_login text;
begin
  if coalesce(current_setting('nd.importando', true), '') = '1' then return; end if;
  select login into v_login from public.perfis where id = auth.uid();
  insert into public.auditoria (usuario, evento) values (coalesce(v_login, 'sistema'), left(p_evento, 400));
end;
$$;
revoke execute on function public.nd_auditar(text) from public, anon, authenticated;

-- aporte: quem criou e quando é carimbado pelo banco (o navegador não define); empresa e autoria não mudam depois
create or replace function public.nd_aportes_antes()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  select nome into v_nome from public.perfis where id = auth.uid();
  if tg_op = 'INSERT' then
    new.criado_por := auth.uid(); new.criado_por_nome := coalesce(v_nome, new.criado_por_nome); new.criado_em := now();
  else
    new.empresa_id := old.empresa_id; new.criado_por := old.criado_por; new.criado_por_nome := old.criado_por_nome; new.criado_em := old.criado_em;
  end if;
  new.guia := btrim(new.guia); new.obs := btrim(coalesce(new.obs, ''));
  return new;
end;
$$;
drop trigger if exists trg_nd_aportes_antes on public.nd_aportes;
create trigger trg_nd_aportes_antes before insert or update on public.nd_aportes for each row execute function public.nd_aportes_antes();

create or replace function public.nd_notas_auditoria()
returns trigger language plpgsql security definer set search_path = public as $$
declare r public.nd_notas; v_cod text; v_ev text;
begin
  if tg_op = 'UPDATE' and (to_jsonb(old) - array['atualizado_em', 'atualizado_por', 'atualizado_por_nome'])
                        = (to_jsonb(new) - array['atualizado_em', 'atualizado_por', 'atualizado_por_nome']) then
    return null;   -- nada mudou
  end if;
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  select codigo into v_cod from public.nd_consorciadas where id = r.consorciada_id;
  v_ev := case tg_op when 'INSERT' then 'ND: lançou ND ' when 'UPDATE' then 'ND: alterou ND ' else 'ND: excluiu ND ' end
       || r.numero || ' · ' || coalesce(v_cod, '—') || ' · ' || public.fmt_brl(r.valor) || ' · emissão ' || to_char(r.data_emissao, 'DD/MM/YYYY')
       || ' · competência ' || to_char(r.competencia, 'MM/YYYY') || ' · ' || r.natureza;
  if tg_op = 'UPDATE' then
    if old.valor        is distinct from new.valor        then v_ev := v_ev || ' (valor antes: ' || public.fmt_brl(old.valor) || ')'; end if;
    if old.competencia  is distinct from new.competencia  then v_ev := v_ev || ' (competência antes: ' || to_char(old.competencia, 'MM/YYYY') || ')'; end if;
    if old.data_emissao is distinct from new.data_emissao then v_ev := v_ev || ' (emissão antes: ' || to_char(old.data_emissao, 'DD/MM/YYYY') || ')'; end if;
    if old.arquivo_path is distinct from new.arquivo_path then
      v_ev := v_ev || case when new.arquivo_path is null then ' · PDF removido' when old.arquivo_path is null then ' · PDF anexado: ' || coalesce(new.arquivo_nome, '—')
                           else ' · PDF substituído por ' || coalesce(new.arquivo_nome, '—') end;
    end if;
  elsif tg_op = 'INSERT' and r.arquivo_path is not null then
    v_ev := v_ev || ' · PDF anexado: ' || coalesce(r.arquivo_nome, '—');
  end if;
  perform public.nd_auditar(v_ev);
  return null;
end;
$$;
drop trigger if exists trg_nd_notas_auditoria on public.nd_notas;
create trigger trg_nd_notas_auditoria after insert or update or delete on public.nd_notas for each row execute function public.nd_notas_auditoria();

create or replace function public.nd_pagamentos_auditoria()
returns trigger language plpgsql security definer set search_path = public as $$
declare r public.nd_pagamentos; v_nd text; v_ev text;
begin
  if tg_op = 'UPDATE' and (to_jsonb(old) - array['atualizado_em', 'atualizado_por', 'atualizado_por_nome'])
                        = (to_jsonb(new) - array['atualizado_em', 'atualizado_por', 'atualizado_por_nome']) then
    return null;
  end if;
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  select n.numero || ' · ' || coalesce(k.codigo, '—') || ' · competência ' || to_char(n.competencia, 'MM/YYYY') into v_nd
    from public.nd_notas n left join public.nd_consorciadas k on k.id = n.consorciada_id where n.id = r.nd_id;
  v_ev := case tg_op when 'INSERT' then 'ND: registrou pagamento ' when 'UPDATE' then 'ND: alterou pagamento ' else 'ND: excluiu pagamento ' end
       || public.fmt_brl(r.valor) || ' · ND ' || coalesce(v_nd, '—') || ' · pago em ' || to_char(r.data_pagamento, 'DD/MM/YYYY');
  if tg_op = 'UPDATE' and (old.valor is distinct from new.valor or old.data_pagamento is distinct from new.data_pagamento) then
    v_ev := v_ev || ' (antes: ' || public.fmt_brl(old.valor) || ' em ' || to_char(old.data_pagamento, 'DD/MM/YYYY') || ')';
  end if;
  perform public.nd_auditar(v_ev);
  return null;
end;
$$;
drop trigger if exists trg_nd_pagamentos_auditoria on public.nd_pagamentos;
create trigger trg_nd_pagamentos_auditoria after insert or update or delete on public.nd_pagamentos for each row execute function public.nd_pagamentos_auditoria();

create or replace function public.nd_aportes_auditoria()
returns trigger language plpgsql security definer set search_path = public as $$
declare r public.nd_aportes; v_ev text;
begin
  if tg_op = 'UPDATE' and (to_jsonb(old)) = (to_jsonb(new)) then return null; end if;
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  v_ev := case tg_op when 'INSERT' then 'ND: criou chamado de aporte ' when 'UPDATE' then 'ND: alterou chamado de aporte ' else 'ND: excluiu chamado de aporte ' end
       || r.guia || ' · total ' || public.fmt_brl(r.valor_total) || ' · chamado em ' || to_char(r.data_chamado, 'DD/MM/YYYY') || ' · previsto para ' || to_char(r.data_prevista, 'DD/MM/YYYY');
  if tg_op = 'UPDATE' then
    if old.valor_total   is distinct from new.valor_total   then v_ev := v_ev || ' (total antes: ' || public.fmt_brl(old.valor_total) || ')'; end if;
    if old.data_prevista is distinct from new.data_prevista then v_ev := v_ev || ' (previsão antes: ' || to_char(old.data_prevista, 'DD/MM/YYYY') || ')'; end if;
    if old.guia          is distinct from new.guia          then v_ev := v_ev || ' (guia antes: ' || old.guia || ')'; end if;
  end if;
  perform public.nd_auditar(v_ev);
  return null;
end;
$$;
drop trigger if exists trg_nd_aportes_auditoria on public.nd_aportes;
create trigger trg_nd_aportes_auditoria after insert or update or delete on public.nd_aportes for each row execute function public.nd_aportes_auditoria();

-- parcela do aporte: só os registros do financeiro (depósito e ND compensada); a criação do chamado já consta na linha do aporte
create or replace function public.nd_parcelas_auditoria()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_guia text; v_cod text; v_ev text; v_nd text;
begin
  if tg_op <> 'UPDATE' then return null; end if;
  select guia into v_guia from public.nd_aportes where id = new.aporte_id;
  select codigo into v_cod from public.nd_consorciadas where id = new.consorciada_id;
  if old.valor_depositado is distinct from new.valor_depositado or old.data_deposito is distinct from new.data_deposito then
    v_ev := case when new.data_deposito is null and new.valor_depositado = 0 then 'ND: desfez o depósito do aporte ' || coalesce(v_guia, '—') || ' · ' || coalesce(v_cod, '—')
                 else 'ND: registrou depósito de ' || public.fmt_brl(new.valor_depositado) || ' no aporte ' || coalesce(v_guia, '—') || ' · ' || coalesce(v_cod, '—') || ' · em ' || to_char(new.data_deposito, 'DD/MM/YYYY') end;
    perform public.nd_auditar(v_ev);
  end if;
  if old.nd_id is distinct from new.nd_id or old.valor_compensado is distinct from new.valor_compensado then
    select numero into v_nd from public.nd_notas where id = new.nd_id;
    v_ev := case when new.nd_id is null then 'ND: retirou a compensação do aporte ' || coalesce(v_guia, '—') || ' · ' || coalesce(v_cod, '—')
                 else 'ND: compensou ' || public.fmt_brl(new.valor_compensado) || ' da ND ' || coalesce(v_nd, '—') || ' no aporte ' || coalesce(v_guia, '—') || ' · ' || coalesce(v_cod, '—') end;
    perform public.nd_auditar(v_ev);
  end if;
  return null;
end;
$$;
drop trigger if exists trg_nd_parcelas_auditoria on public.nd_aporte_parcelas;
create trigger trg_nd_parcelas_auditoria after update on public.nd_aporte_parcelas for each row execute function public.nd_parcelas_auditoria();

create or replace function public.nd_consorciadas_auditoria()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_ev text;
begin
  if tg_op = 'INSERT' then
    v_ev := 'ND: cadastrou a Consorciada ' || new.codigo || ' · participação ' || to_char(new.participacao, 'FM990.00') || '%';
  elsif tg_op = 'DELETE' then
    v_ev := 'ND: excluiu a Consorciada ' || old.codigo;
  else
    if (to_jsonb(old)) = (to_jsonb(new)) then return null; end if;
    v_ev := 'ND: alterou a Consorciada ' || new.codigo;
    if old.participacao is distinct from new.participacao then v_ev := v_ev || ' · participação ' || to_char(old.participacao, 'FM990.00') || '% → ' || to_char(new.participacao, 'FM990.00') || '%'; end if;
    if old.codigo       is distinct from new.codigo       then v_ev := v_ev || ' (nome antes: ' || old.codigo || ')'; end if;
    if old.ativa        is distinct from new.ativa        then v_ev := v_ev || case when new.ativa then ' · reativada' else ' · inativada' end; end if;
  end if;
  perform public.nd_auditar(v_ev);
  return null;
end;
$$;
drop trigger if exists trg_nd_consorciadas_auditoria on public.nd_consorciadas;
create trigger trg_nd_consorciadas_auditoria after insert or update or delete on public.nd_consorciadas for each row execute function public.nd_consorciadas_auditoria();

-- parâmetros: quem alterou e quando é carimbado pelo banco; a alteração vai para a Auditoria
create or replace function public.nd_parametros_antes()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  select nome into v_nome from public.perfis where id = auth.uid();
  new.atualizado_em := now(); new.atualizado_por_nome := coalesce(v_nome, new.atualizado_por_nome);
  return new;
end;
$$;
drop trigger if exists trg_nd_parametros_antes on public.nd_parametros;
create trigger trg_nd_parametros_antes before insert or update on public.nd_parametros for each row execute function public.nd_parametros_antes();

create or replace function public.nd_parametros_auditoria()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.nd_auditar('ND: alterou os parâmetros · início do contrato ' || coalesce(to_char(new.inicio_contrato, 'DD/MM/YYYY'), '—') || ' · aporte em atraso após ' || new.dias_uteis_atraso || ' dias úteis');
  return null;
end;
$$;
drop trigger if exists trg_nd_parametros_auditoria on public.nd_parametros;
create trigger trg_nd_parametros_auditoria after insert or update on public.nd_parametros for each row execute function public.nd_parametros_auditoria();

-- representantes: a Auditoria diz que mudou, mas não grava o nome da pessoa (nome só no PDF)
create or replace function public.nd_representantes_auditoria()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_cod text; v_cid uuid;
begin
  v_cid := case when tg_op = 'DELETE' then old.consorciada_id else new.consorciada_id end;
  select codigo into v_cod from public.nd_consorciadas where id = v_cid;
  perform public.nd_auditar('ND: ' || case tg_op when 'INSERT' then 'cadastrou' when 'UPDATE' then 'alterou' else 'removeu' end || ' o representante da Consorciada ' || coalesce(v_cod, '—'));
  return null;
end;
$$;
drop trigger if exists trg_nd_representantes_auditoria on public.nd_representantes;
create trigger trg_nd_representantes_auditoria after insert or update or delete on public.nd_representantes for each row execute function public.nd_representantes_auditoria();

-- 11) Funções que gravam várias linhas numa transação só (tudo ou nada). Rodam com os direitos do banco, MAS conferem a permissão e a empresa antes ---------------------
-- 11.1 Consorciadas e participações: o administrador troca tudo de uma vez (a soma tem que fechar 100,00%, conferida aqui e no banco). Só vale para APORTES NOVOS:
--      cada parcela de aporte já criada guarda a participação da época.
create or replace function public.nd_definir_participacoes(p_empresa uuid, p_dados jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare x jsonb; v_id uuid;
begin
  if not public.admin_empresa(p_empresa) then
    raise exception 'Sem permissão: só o administrador altera as Consorciadas e as participações.' using errcode = '42501';
  end if;
  if p_dados is null or jsonb_typeof(p_dados) <> 'array' or jsonb_array_length(p_dados) = 0 then
    raise exception 'Informe ao menos uma Consorciada.' using errcode = '22023';
  end if;
  for x in select value from jsonb_array_elements(p_dados) loop
    v_id := nullif(x ->> 'id', '')::uuid;
    if v_id is null then
      insert into public.nd_consorciadas (empresa_id, codigo, nome, participacao, ordem, ativa)
      values (p_empresa, btrim(x ->> 'codigo'), btrim(coalesce(x ->> 'nome', '')), (x ->> 'participacao')::numeric, coalesce((x ->> 'ordem')::smallint, 1), coalesce((x ->> 'ativa')::boolean, true));
    else
      update public.nd_consorciadas
         set codigo = btrim(coalesce(x ->> 'codigo', codigo)), nome = btrim(coalesce(x ->> 'nome', nome)),
             participacao = coalesce((x ->> 'participacao')::numeric, participacao), ordem = coalesce((x ->> 'ordem')::smallint, ordem), ativa = coalesce((x ->> 'ativa')::boolean, ativa)
       where id = v_id and empresa_id = p_empresa;
      if not found then raise exception 'Consorciada não encontrada.' using errcode = '23503'; end if;
    end if;
  end loop;
  set constraints trg_nd_consorciadas_soma immediate;   -- confere a soma agora (e não só ao fechar a transação)
end;
$$;

-- 11.2 Chamado de aporte: o banco divide o total (nd_dividir) entre as Consorciadas ativas e grava o chamado e as partes juntos.
--      p_comp = [{"consorciada_id": "...", "nd_id": "...", "valor": 90000.00}, ...] (ND que cada Consorciada compensa no aporte; opcional)
create or replace function public.nd_criar_aporte(p_empresa uuid, p_guia text, p_data_chamado date, p_data_prevista date, p_total numeric, p_obs text default '', p_comp jsonb default '[]'::jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_total numeric := round(p_total, 2);
begin
  if not public.admin_empresa(p_empresa) then
    raise exception 'Sem permissão: só o administrador cria o chamado de aporte.' using errcode = '42501';
  end if;
  if v_total is null or v_total <= 0 then raise exception 'Informe o valor total do aporte (maior que zero).' using errcode = '23514'; end if;
  if not exists (select 1 from public.nd_consorciadas where empresa_id = p_empresa and ativa) then
    raise exception 'Cadastre as Consorciadas e as participações em Parâmetros antes de criar o aporte.' using errcode = '23514';
  end if;
  p_comp := coalesce(p_comp, '[]'::jsonb);
  if jsonb_typeof(p_comp) <> 'array' then raise exception 'Compensações inválidas.' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_comp) e
              where not exists (select 1 from public.nd_consorciadas k where k.id = nullif(e ->> 'consorciada_id', '')::uuid and k.empresa_id = p_empresa and k.ativa)) then
    raise exception 'A compensação aponta para uma Consorciada que não participa do aporte.' using errcode = '23514';
  end if;
  insert into public.nd_aportes (empresa_id, guia, data_chamado, data_prevista, valor_total, obs)
  values (p_empresa, btrim(p_guia), p_data_chamado, p_data_prevista, v_total, btrim(coalesce(p_obs, ''))) returning id into v_id;
  insert into public.nd_aporte_parcelas (empresa_id, aporte_id, consorciada_id, participacao, valor_previsto, nd_id, valor_compensado)
  select p_empresa, v_id, d.consorciada_id, d.participacao, d.valor,
         case when coalesce(c.valor, 0) > 0 then c.nd_id end, case when coalesce(c.valor, 0) > 0 then c.valor else 0 end
    from public.nd_dividir(p_empresa, v_total) d
    left join (select nullif(e ->> 'consorciada_id', '')::uuid as consorciada_id, nullif(e ->> 'nd_id', '')::uuid as nd_id, (e ->> 'valor')::numeric as valor
                 from jsonb_array_elements(p_comp) e) c on c.consorciada_id = d.consorciada_id;
  set constraints trg_nd_parcelas_soma, trg_nd_aportes_soma immediate;
  return v_id;
end;
$$;

-- 11.3 Alterar o chamado: guia, datas e observação à vontade; mudar o VALOR TOTAL refaz as partes (mesmas participações da época) e só é aceito enquanto nenhuma Consorciada depositou
create or replace function public.nd_alterar_aporte(p_id uuid, p_guia text, p_data_chamado date, p_data_prevista date, p_total numeric, p_obs text default '')
returns void language plpgsql security definer set search_path = public as $$
declare a public.nd_aportes; v_total numeric := round(p_total, 2); v_ids uuid[]; v_parts numeric[]; v_ordens int[];
begin
  select * into a from public.nd_aportes where id = p_id;
  if not found or not public.admin_empresa(a.empresa_id) then
    raise exception 'Chamado de aporte não encontrado ou sem permissão.' using errcode = '42501';
  end if;
  if v_total is null or v_total <= 0 then raise exception 'Informe o valor total do aporte (maior que zero).' using errcode = '23514'; end if;
  if v_total <> a.valor_total then
    if exists (select 1 from public.nd_aporte_parcelas where aporte_id = p_id and (valor_depositado > 0 or data_deposito is not null)) then
      raise exception 'O valor total não pode mudar: já há depósito neste aporte. Altere o depósito antes ou crie outro chamado.' using errcode = '23514';
    end if;
    select array_agg(pc.consorciada_id order by pc.consorciada_id), array_agg(pc.participacao order by pc.consorciada_id), array_agg(k.ordem::int order by pc.consorciada_id)
      into v_ids, v_parts, v_ordens
      from public.nd_aporte_parcelas pc join public.nd_consorciadas k on k.id = pc.consorciada_id and k.empresa_id = pc.empresa_id where pc.aporte_id = p_id;
    update public.nd_aporte_parcelas pc set valor_previsto = r.valor from public.nd_ratear(v_total, v_ids, v_parts, v_ordens) r where pc.aporte_id = p_id and pc.consorciada_id = r.id;
  end if;
  update public.nd_aportes set guia = btrim(p_guia), data_chamado = p_data_chamado, data_prevista = p_data_prevista, valor_total = v_total, obs = btrim(coalesce(p_obs, '')) where id = p_id;
  set constraints trg_nd_parcelas_soma, trg_nd_aportes_soma immediate;
end;
$$;

-- 11.4 Importação da planilha-mestre (NDs e pagamentos), tudo ou nada: uma linha com erro desfaz a importação inteira e diz a linha.
--      NDs: chave = Consorciada + número (existe → atualiza o que mudou; não existe → cria). Pagamentos: chave = ND + data + valor — o que já existe não duplica (reimportar a mesma planilha não muda nada).
--      Nunca apaga nada. Valem as mesmas travas do lançamento manual (pagamento + compensação ≤ ND, data de pagamento não futura...). A Auditoria recebe UMA linha-resumo.
--      p_notas      = [{"linha":2,"consorciada":"Belov","numero":"B-0101","data_emissao":"2026-09-10","competencia":"2026-09-01","natureza":"Pessoal","descricao":"...","valor":1000.5,"data_prevista":"2026-10-10"}]
--      p_pagamentos = [{"linha":2,"consorciada":"Belov","numero":"B-0101","data_pagamento":"2026-12-01","valor":1000.5,"obs":""}]
create or replace function public.nd_importar(p_empresa uuid, p_notas jsonb, p_pagamentos jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  x jsonb; k uuid; n public.nd_notas; v_nd uuid; v_lin text; v_n int; v_q int; v_login text;
  n_novas int := 0; n_alt int := 0; n_ig int := 0; p_novos int := 0; p_ja int := 0;
  v_emissao date; v_comp date; v_prev date; v_val numeric; v_nat text; v_desc text;
begin
  if not public.pode_empresa('nd.importar', p_empresa) then
    raise exception 'Sem permissão para importar a planilha de NDs.' using errcode = '42501';
  end if;
  p_notas := coalesce(p_notas, '[]'::jsonb); p_pagamentos := coalesce(p_pagamentos, '[]'::jsonb);
  if jsonb_typeof(p_notas) <> 'array' or jsonb_typeof(p_pagamentos) <> 'array' then raise exception 'Dados da planilha inválidos.' using errcode = '22023'; end if;
  perform set_config('nd.importando', '1', true);
  for x in select value from jsonb_array_elements(p_notas) loop
    v_lin := coalesce(x ->> 'linha', '?');
    begin
      select id into k from public.nd_consorciadas where empresa_id = p_empresa and upper(btrim(codigo)) = upper(btrim(x ->> 'consorciada'));
      if k is null then raise exception 'a Consorciada "%" não está cadastrada em Parâmetros.', coalesce(x ->> 'consorciada', '') using errcode = '23503'; end if;
      v_emissao := (x ->> 'data_emissao')::date; v_comp := date_trunc('month', (x ->> 'competencia')::date)::date; v_prev := nullif(x ->> 'data_prevista', '')::date;
      v_val := (x ->> 'valor')::numeric; v_nat := btrim(coalesce(x ->> 'natureza', '')); v_desc := btrim(coalesce(x ->> 'descricao', ''));
      select * into n from public.nd_notas where empresa_id = p_empresa and consorciada_id = k and upper(btrim(numero)) = upper(btrim(x ->> 'numero'));
      if not found then
        insert into public.nd_notas (empresa_id, consorciada_id, numero, data_emissao, competencia, natureza, descricao, valor, data_prevista, origem)
        values (p_empresa, k, btrim(x ->> 'numero'), v_emissao, v_comp, v_nat, v_desc, v_val, v_prev, 'importacao');
        n_novas := n_novas + 1;
      elsif (n.data_emissao, n.competencia, n.natureza, n.descricao, n.valor, n.data_prevista) is not distinct from (v_emissao, v_comp, v_nat, v_desc, round(v_val, 2), v_prev) then
        n_ig := n_ig + 1;
      else
        update public.nd_notas set data_emissao = v_emissao, competencia = v_comp, natureza = v_nat, descricao = v_desc, valor = v_val, data_prevista = v_prev where id = n.id;
        n_alt := n_alt + 1;
      end if;
    exception when others then
      raise exception 'Aba NDs, linha %: %', v_lin, sqlerrm using errcode = sqlstate;
    end;
  end loop;
  -- pagamentos: iguais (ND + data + valor) contam por quantidade — N linhas iguais na planilha pedem N pagamentos no banco (os que já existem não se repetem)
  for x in
    select jsonb_build_object('linha', min((e.value ->> 'linha')::int), 'consorciada', e.value ->> 'consorciada', 'numero', e.value ->> 'numero', 'data_pagamento', e.value ->> 'data_pagamento',
                              'valor', (e.value ->> 'valor')::numeric, 'obs', min(coalesce(e.value ->> 'obs', '')), 'qtd', count(*))
      from jsonb_array_elements(p_pagamentos) e
     group by e.value ->> 'consorciada', e.value ->> 'numero', e.value ->> 'data_pagamento', (e.value ->> 'valor')::numeric
     order by e.value ->> 'data_pagamento', min((e.value ->> 'linha')::int)
  loop
    v_lin := coalesce(x ->> 'linha', '?');
    begin
      select nt.id into v_nd from public.nd_notas nt join public.nd_consorciadas c on c.id = nt.consorciada_id and c.empresa_id = nt.empresa_id
       where nt.empresa_id = p_empresa and upper(btrim(c.codigo)) = upper(btrim(x ->> 'consorciada')) and upper(btrim(nt.numero)) = upper(btrim(x ->> 'numero'));
      if v_nd is null then raise exception 'a ND "%" da Consorciada "%" não foi encontrada (ela precisa estar na aba NDs ou já lançada).', x ->> 'numero', x ->> 'consorciada' using errcode = '23503'; end if;
      v_q := (x ->> 'qtd')::int;
      select count(*) into v_n from public.nd_pagamentos where nd_id = v_nd and data_pagamento = (x ->> 'data_pagamento')::date and valor = round((x ->> 'valor')::numeric, 2);
      p_ja := p_ja + least(v_n, v_q);
      for i in 1 .. greatest(v_q - v_n, 0) loop
        insert into public.nd_pagamentos (empresa_id, nd_id, data_pagamento, valor, obs, origem)
        values (p_empresa, v_nd, (x ->> 'data_pagamento')::date, (x ->> 'valor')::numeric, btrim(coalesce(x ->> 'obs', '')), 'importacao');
        p_novos := p_novos + 1;
      end loop;
    exception when others then
      raise exception 'Aba Pagamentos, linha %: %', v_lin, sqlerrm using errcode = sqlstate;
    end;
  end loop;
  perform set_config('nd.importando', '', true);
  select login into v_login from public.perfis where id = auth.uid();
  insert into public.auditoria (usuario, evento)
  values (coalesce(v_login, 'sistema'), left('ND: importou a planilha · NDs: ' || n_novas || ' novas, ' || n_alt || ' alteradas, ' || n_ig || ' iguais · pagamentos: ' || p_novos || ' novos, ' || p_ja || ' já existentes', 400));
  return jsonb_build_object('nds_novas', n_novas, 'nds_alteradas', n_alt, 'nds_iguais', n_ig, 'pagamentos_novos', p_novos, 'pagamentos_existentes', p_ja);
end;
$$;

revoke execute on function public.nd_definir_participacoes(uuid, jsonb), public.nd_criar_aporte(uuid, text, date, date, numeric, text, jsonb),
                           public.nd_alterar_aporte(uuid, text, date, date, numeric, text), public.nd_importar(uuid, jsonb, jsonb) from public, anon;
grant  execute on function public.nd_definir_participacoes(uuid, jsonb), public.nd_criar_aporte(uuid, text, date, date, numeric, text, jsonb),
                           public.nd_alterar_aporte(uuid, text, date, date, numeric, text), public.nd_importar(uuid, jsonb, jsonb) to authenticated;

-- 12) Atualização em tempo real (Realtime): quem está com a tela aberta vê a mudança de outro usuário ------------------------------------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['nd_consorciadas', 'nd_parametros', 'nd_notas', 'nd_pagamentos', 'nd_aportes', 'nd_aporte_parcelas'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- Conferência (opcional; é só leitura) -----------------------------------------------------------------------------------------------------------
--   select array['nd.ver','nd.lancar','nd.excluir','nd.importar'] <@ public.permissoes_validas() as no_catalogo;
--   select relname, relrowsecurity as rls from pg_class where relnamespace = 'public'::regnamespace and relname like 'nd\_%' and relkind = 'r';
--   select polname from pg_policy where polrelid in (select oid from pg_class where relname like 'nd\_%' and relnamespace = 'public'::regnamespace);
