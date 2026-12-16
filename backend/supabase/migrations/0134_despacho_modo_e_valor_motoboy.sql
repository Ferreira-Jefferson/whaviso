-- Despacho: modo por conta e valor do motoboy definido no pedido (leva 7, frente F2).
--
-- 1) contas.despacho_modo: o dono escolhe se o despacho tem uma fila por loja ('por_loja', o
--    padrão de sempre) ou uma esteira única com os pedidos de todas as lojas que ele acessa
--    ('esteira_unica'). Só acrescenta coluna com default: o código antigo segue funcionando.
-- 2) pedidos.valor_motoboy_centavos: o que o motoboy ganha por esta entrega quando o dono define
--    na mão (pedido de bairro fora da área não tem zona, logo o repasse seria R$ 0,00). Nulo = vale
--    o valor da zona do pedido, como antes.

alter table public.contas
  add column despacho_modo text not null default 'por_loja',
  add constraint contas_despacho_modo_valido check (despacho_modo in ('por_loja', 'esteira_unica'));

alter table public.pedidos
  add column valor_motoboy_centavos integer,
  add constraint pedidos_valor_motoboy_nao_negativo
    check (valor_motoboy_centavos is null or valor_motoboy_centavos >= 0);
