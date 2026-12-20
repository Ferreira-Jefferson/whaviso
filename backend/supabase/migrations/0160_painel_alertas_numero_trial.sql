-- Painel do console: o cadastro incompleto passa a trazer o id da conta (a linha abre a conta),
-- e dois alertas novos: número de WhatsApp pausado e trial perto de vencer.
-- Só id, nome, status e data: nunca conteúdo de loja. Roda como dono, só a api executa.

drop function if exists public.painel_cadastro_lojas();
create function public.painel_cadastro_lojas()
returns table (
  loja_id uuid,
  loja_nome text,
  conta_id uuid,
  conta_nome text,
  criada_em timestamptz,
  faltando text[]
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select x.id, x.nome, x.conta_id, x.conta_nome, x.criado_em, x.faltando
    from (
      select l.id, l.nome, c.id as conta_id, c.nome as conta_nome, l.criado_em,
             array_remove(array[
               case when not exists (select 1 from public.horarios_funcionamento hf
                                      where hf.loja_id = l.id and hf.ativo) then 'horario' end,
               case when not exists (select 1 from public.itens i
                                      where i.loja_id = l.id and i.ativo) then 'cardapio' end,
               case when not exists (select 1 from public.zonas_entrega z
                                      where z.loja_id = l.id and z.ativo) then 'zona' end,
               case when not exists (select 1 from public.numeros_whatsapp w
                                      where w.loja_id = l.id and w.status = 'conectado') then 'numero' end
             ], null) as faltando
        from public.lojas l
        join public.contas c on c.id = l.conta_id
       where l.ativo and not l.suspensa
    ) x
   where cardinality(x.faltando) > 0
$$;

revoke all on function public.painel_cadastro_lojas() from public;
grant execute on function public.painel_cadastro_lojas() to whaviso_api;

-- Lojas ativas e não suspensas com número de WhatsApp pausado.
create function public.painel_numeros_problema()
returns table (
  loja_id uuid,
  loja_nome text,
  conta_id uuid,
  conta_nome text,
  status text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select distinct l.id, l.nome, c.id, c.nome, w.status::text
    from public.numeros_whatsapp w
    join public.lojas l on l.id = w.loja_id
    join public.contas c on c.id = l.conta_id
   where l.ativo and not l.suspensa and w.status = 'pausado'
$$;

-- Contas em trial que vencem em até 7 dias (ou já passaram do prazo e seguem em trial).
create function public.painel_trials_vencendo()
returns table (
  conta_id uuid,
  conta_nome text,
  trial_ate timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select c.id, c.nome, a.trial_ate
    from public.assinaturas a
    join public.contas c on c.id = a.conta_id
   where a.status = 'trial'
     and a.trial_ate is not null
     and a.trial_ate <= now() + interval '7 days'
$$;

revoke all on function public.painel_numeros_problema() from public;
revoke all on function public.painel_trials_vencendo() from public;
grant execute on function public.painel_numeros_problema() to whaviso_api;
grant execute on function public.painel_trials_vencendo() to whaviso_api;
