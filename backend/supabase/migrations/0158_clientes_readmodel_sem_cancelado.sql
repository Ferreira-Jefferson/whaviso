-- Cliente: pedido cancelado não conta em pedidos_total nem em ultimo_pedido_em (joana-r10-002).
-- Cancelar é um pedido em 'problema' com problema_tipo = 'cancelamento' (0152). O recálculo
-- ignora esse caso e o trigger de UPDATE passa a disparar na aresta que cruza cancelado<->ativo.
begin;

create or replace function public.cliente_recalc_pedidos(p_cliente uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_cliente is null then
    return;
  end if;
  update public.clientes c
     set pedidos_total = coalesce(sub.n, 0),
         ultimo_pedido_em = sub.ultimo
    from (
      select count(*)::int as n, max(criado_em) as ultimo
        from public.pedidos
       where cliente_id = p_cliente
         and status <> 'rascunho'
         and not (status = 'problema' and problema_tipo is not distinct from 'cancelamento')
    ) sub
   where c.id = p_cliente;
end;
$$;

drop trigger if exists trg_pedido_sync_cliente_upd on public.pedidos;
create trigger trg_pedido_sync_cliente_upd
  after update on public.pedidos
  for each row
  when (
    old.cliente_id is distinct from new.cliente_id
    or (old.status = 'rascunho') is distinct from (new.status = 'rascunho')
    or (old.status = 'problema' and old.problema_tipo is not distinct from 'cancelamento')
       is distinct from (new.status = 'problema' and new.problema_tipo is not distinct from 'cancelamento')
    or (new.status <> 'rascunho' and old.criado_em is distinct from new.criado_em)
  )
  execute function public.cliente_sincronizar_pedidos();

-- Backfill: recalcula todo cliente que tem pedido cancelado.
select public.cliente_recalc_pedidos(cliente_id)
  from (select distinct cliente_id from public.pedidos
         where status = 'problema' and problema_tipo = 'cancelamento' and cliente_id is not null) x;

commit;
