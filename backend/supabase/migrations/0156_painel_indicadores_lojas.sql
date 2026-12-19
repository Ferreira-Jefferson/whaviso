-- Painel do console: cadastro incompleto por loja e volume de pedidos da plataforma.
-- O módulo plataforma_painel não lê tabelas de loja (guarda SEC-003). Estas funções devolvem só
-- nome, etapas que faltam e contagens, nunca conteúdo. Rodam como dono e só a role da api executa.

-- Lojas ativas e não suspensas com alguma etapa obrigatória do onboarding por fazer
-- (horário, cardápio, zona de entrega e número de WhatsApp conectado).
create or replace function public.painel_cadastro_lojas()
returns table (
  loja_id uuid,
  loja_nome text,
  conta_nome text,
  criada_em timestamptz,
  faltando text[]
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select x.id, x.nome, x.conta_nome, x.criado_em, x.faltando
    from (
      select l.id, l.nome, c.nome as conta_nome, l.criado_em,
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

-- Pedidos reais (fora de rascunho) recebidos hoje (America/Sao_Paulo) e nos últimos 7 dias.
create or replace function public.painel_pedidos()
returns table (
  hoje integer,
  ultimos_7_dias integer
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (count(*) filter (where p.criado_em >=
            (date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')))::int,
         count(*)::int
    from public.pedidos p
   where p.status <> 'rascunho' and p.criado_em >= now() - interval '7 days'
$$;

revoke all on function public.painel_cadastro_lojas() from public;
revoke all on function public.painel_pedidos() from public;
grant execute on function public.painel_cadastro_lojas() to whaviso_api;
grant execute on function public.painel_pedidos() to whaviso_api;
