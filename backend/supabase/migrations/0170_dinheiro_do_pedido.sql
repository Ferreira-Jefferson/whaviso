-- Dinheiro do pedido calculado uma vez (tema 6 da revisão de simplicidade).
-- A situação do pagamento, o que falta receber, o troco e o dinheiro com o motoboy saíam de 5 contas
-- espalhadas (2 no front, 2 na api, 1 no gatilho do aviso). Esta função é a regra única: a api devolve
-- os valores no pedido e na corrida, o link do motoboy e o zap leem dela, e o front só formata.
begin;

create or replace function public.dinheiro_do_pedido(p public.pedidos)
returns table (
  situacao_pagamento text,
  falta_receber_centavos integer,
  troco_centavos integer,
  dinheiro_com_motoboy_centavos integer,
  troco_insuficiente boolean
)
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  v_online boolean;
  v_resto integer := greatest(0, p.total_centavos - p.sinal_centavos);
  v_fiado boolean := p.fiado_em is not null;
  v_sit text;
  v_falta integer;
begin
  -- Pix confirmado pelo banco (pagamento online pago).
  select exists (select 1 from public.pagamentos g
                  where g.pedido_id = p.id and g.loja_id = p.loja_id and g.status = 'pago')
    into v_online;

  -- Situação: fiado, Pix (pago, parcial ou a confirmar), quitado (nada a receber) ou a receber.
  v_sit := case
    when v_fiado then 'fiado'
    when v_online then case when p.sinal_centavos > 0 and p.sinal_centavos < p.total_centavos
                            then 'pix_parcial' else 'pix_pago' end
    when p.forma_pagamento = 'pix' then case
      when p.sinal_centavos <= 0 then 'pix_a_confirmar'
      when p.sinal_centavos >= p.total_centavos then 'quitado'
      else 'pix_saldo_a_confirmar' end
    when p.status = 'entregue' or v_resto = 0 then 'quitado'
    else 'a_receber'
  end;

  -- Falta receber: entregue já foi pago por inteiro; Pix confirmado cobre o total (salvo o parcial).
  v_falta := case
    when p.status = 'entregue' then 0
    when v_online and not (p.sinal_centavos > 0 and p.sinal_centavos < p.total_centavos) then 0
    else v_resto
  end;

  return query select
    v_sit,
    v_falta,
    -- Troco a devolver: só em dinheiro, fora do fiado, quando a nota passa do total.
    case when p.forma_pagamento = 'dinheiro' and not v_fiado and p.troco_para_centavos > p.total_centavos
         then p.troco_para_centavos - p.total_centavos end,
    -- Dinheiro que o motoboy recebe na porta e devolve à loja (o troco já fica de fora).
    case when p.forma_pagamento = 'dinheiro' and not v_fiado then p.total_centavos else 0 end,
    -- Nota menor que o total: não paga o pedido e o dono confere com o cliente.
    coalesce(p.forma_pagamento = 'dinheiro' and not v_fiado and p.troco_para_centavos < p.total_centavos, false);
end;
$$;

revoke all on function public.dinheiro_do_pedido(public.pedidos) from public;
grant execute on function public.dinheiro_do_pedido(public.pedidos) to whaviso_api;

commit;
