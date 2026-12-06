-- Tabela dedicada para armazenar arrecadação mensal de receitas orçamentárias (sem alterar transparencia.receitas)
-- Executar no SQL Editor do Supabase

create table if not exists transparencia.receitas_mensais (
  id uuid not null default gen_random_uuid(),
  ano integer not null,
  mes smallint not null check (mes between 1 and 12),
  empresa character varying not null,
  empresa_nome text null,
  codigo_contabil character varying not null,
  codigo_limpo character varying null,
  descricao text null,
  nivel smallint null,
  nome_nivel character varying null,
  codigo_pai character varying null,
  categoria character varying null,
  origem character varying null,
  especie character varying null,
  rubrica character varying null,
  alinea character varying null,
  subalinea character varying null,
  is_analitica boolean not null default false,
  has_children boolean not null default false,
  fonte_stn character varying null,
  fonte_recurso character varying null,
  cod_aplicacao character varying null,
  previsto_inicial numeric(16, 2) null,
  previsto_atualizado numeric(16, 2) null,
  arrecadado_periodo numeric(16, 2) null,
  arrecadado_total numeric(16, 2) null,
  created_at timestamp with time zone not null default now(),
  constraint receitas_mensais_pkey primary key (id),
  constraint receitas_mensais_unique unique (ano, mes, empresa, codigo_contabil)
) TABLESPACE pg_default;

create index if not exists idx_receitas_mensais_ano_mes_empresa
  on transparencia.receitas_mensais (ano, mes, empresa);

alter table transparencia.receitas_mensais enable row level security;

drop policy if exists "Leitura publica receitas_mensais" on transparencia.receitas_mensais;
create policy "Leitura publica receitas_mensais"
  on transparencia.receitas_mensais
  for select
  using (true);

grant select on transparencia.receitas_mensais to anon, authenticated;
grant all on transparencia.receitas_mensais to service_role;
