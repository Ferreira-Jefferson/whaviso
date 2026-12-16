-- Painel do console: sinais de saúde por loja (loja parada e falhas de envio).
-- O módulo plataforma_painel não lê pedidos nem envios (guarda SEC-003). Esta função devolve só
-- a data do último pedido e a contagem de falhas de envio dos últimos 7 dias, nunca conteúdo.
-- Roda como dono da função (a api não lê pedidos de outras lojas) e só a role da api executa.
create or replace function public.painel_saude_lojas()
returns table (
  loja_id uuid,
  conta_id uuid,
  loja_nome text,
  conta_nome text,
  criada_em timestamptz,
  ultimo_pedido_em timestamptz,
  falhas_envio_7d integer
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select l.id, l.conta_id, l.nome, c.nome, l.criado_em,
         (select max(p.criado_em) from public.pedidos p where p.loja_id = l.id),
         (select count(*)::int from public.envios e
           where e.loja_id = l.id and e.status = 'falhou'
             and e.criado_em >= now() - interval '7 days')
    from public.lojas l
    join public.contas c on c.id = l.conta_id
   where l.ativo and not l.suspensa
$$;

revoke all on function public.painel_saude_lojas() from public;
grant execute on function public.painel_saude_lojas() to whaviso_api;
