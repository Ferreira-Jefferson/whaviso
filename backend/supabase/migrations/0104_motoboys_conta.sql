-- Motoboy da conta: uma pessoa de entrega que atende varias lojas da MESMA conta.
--
-- Hoje cada loja cadastra o seu motoboy (pessoas + motoboys, ambos com loja_id). Quem tem duas lojas
-- e um entregador so cadastrava a mesma pessoa duas vezes, e o sistema as tratava como duas.
-- `motoboys_conta` e a identidade unica; cada linha de `motoboys` (uma por loja) aponta para ela por
-- `motoboy_conta_id`. As linhas por loja continuam existindo: pedidos, corridas, lancamentos e acertos
-- seguem ligados a elas, entao nenhum historico muda. O que une as lojas e o grupo.
--
-- Isolamento: a linha de motoboys so pode apontar para uma identidade da MESMA conta da loja dela
-- (trigger abaixo). Sem DELETE (tabela de negocio muda de estado, nao some).

create table public.motoboys_conta (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references public.contas (id) on delete cascade,
  nome text not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index motoboys_conta_conta on public.motoboys_conta (conta_id);
create trigger trg_motoboys_conta_atualizado_em before update on public.motoboys_conta
  for each row execute function public.tocar_atualizado_em();

alter table public.motoboys
  add column motoboy_conta_id uuid references public.motoboys_conta (id);

-- Migracao dos dados existentes. Dois cadastros da MESMA conta com a mesma chave Pix sao a mesma
-- pessoa: viram uma identidade. Sem Pix (ou Pix diferente), cada cadastro vira a sua identidade; o dono
-- une os que sobrarem pela tela (o telefone e cifrado de forma nao deterministica e nao serve de chave).
create temporary table tmp_motoboys_conta as
select m.id as motoboy_id, l.conta_id,
       case when m.pix_hash is null then m.id::text else l.conta_id::text || ':' || m.pix_hash end as chave,
       coalesce(p.nome, m.nome) as nome, m.criado_em
  from public.motoboys m
  join public.lojas l on l.id = m.loja_id
  left join public.pessoas p on p.id = m.pessoa_id;

create temporary table tmp_motoboys_identidade as
select gen_random_uuid() as id, t.chave, (array_agg(t.conta_id))[1] as conta_id,
       (array_agg(t.nome order by t.criado_em, t.motoboy_id))[1] as nome
  from tmp_motoboys_conta t
 group by t.chave;

insert into public.motoboys_conta (id, conta_id, nome)
select id, conta_id, nome from tmp_motoboys_identidade;

update public.motoboys m set motoboy_conta_id = i.id
  from tmp_motoboys_conta t
  join tmp_motoboys_identidade i on i.chave = t.chave
 where m.id = t.motoboy_id;

drop table tmp_motoboys_conta;
drop table tmp_motoboys_identidade;

alter table public.motoboys alter column motoboy_conta_id set not null;
create index motoboys_motoboy_conta on public.motoboys (motoboy_conta_id);
-- Uma identidade tem no maximo uma linha por loja.
create unique index motoboys_conta_loja_unica on public.motoboys (motoboy_conta_id, loja_id);

-- Garante a identidade em todo INSERT (qualquer caminho de cadastro) e barra cruzar contas.
create or replace function public.motoboys_garantir_conta()
returns trigger
language plpgsql
as $$
declare
  conta_da_loja uuid;
begin
  select l.conta_id into conta_da_loja from public.lojas l where l.id = new.loja_id;
  if new.motoboy_conta_id is null then
    insert into public.motoboys_conta (conta_id, nome)
    values (conta_da_loja, new.nome)
    returning id into new.motoboy_conta_id;
  elsif not exists (
    select 1 from public.motoboys_conta mc
     where mc.id = new.motoboy_conta_id and mc.conta_id = conta_da_loja
  ) then
    raise exception 'motoboy de outra conta nao pode ser ligado a esta loja';
  end if;
  return new;
end;
$$;

create trigger trg_motoboys_garantir_conta
  before insert or update of motoboy_conta_id, loja_id on public.motoboys
  for each row execute function public.motoboys_garantir_conta();

-- Cadastro unico: Pix, veiculo e placa sao da PESSOA, nao da loja. Mudou numa loja, vale nas outras
-- do mesmo grupo (o dono nao mantem o Pix em dois lugares). O regime de pagamento continua por loja.
create or replace function public.motoboys_propagar_cadastro()
returns trigger
language plpgsql
as $$
begin
  if pg_trigger_depth() > 1 then
    return null;
  end if;
  update public.motoboys o
     set pix_tipo = new.pix_tipo, pix_hash = new.pix_hash, pix_cifrado = new.pix_cifrado,
         veiculo = new.veiculo, placa = new.placa
   where o.motoboy_conta_id = new.motoboy_conta_id and o.id <> new.id
     and (o.pix_hash is distinct from new.pix_hash or o.pix_tipo is distinct from new.pix_tipo
          or o.veiculo is distinct from new.veiculo or o.placa is distinct from new.placa);
  return null;
end;
$$;

create trigger trg_motoboys_propagar_cadastro
  after update of pix_tipo, pix_hash, pix_cifrado, veiculo, placa on public.motoboys
  for each row execute function public.motoboys_propagar_cadastro();

alter table public.motoboys_conta enable row level security;
grant select, insert, update on public.motoboys_conta to whaviso_api;
create policy api_motoboys_conta on public.motoboys_conta
  for all to whaviso_api using (true) with check (true);
