-- Parte da cobrança que quita o pedido. Com a taxa repassada ao cliente (encargo_modo 'repassa'),
-- `valor_centavos` é o total cobrado do cliente (pedido + taxa do whaviso). O sinal e o caixa
-- precisam contar só a parte do pedido, senão o sinal passa do valor real da encomenda.
-- Só acrescenta: coluna nullable. Cobrança antiga (null) segue valendo `valor_centavos`.
alter table public.pagamentos
  add column valor_pedido_centavos integer
    constraint pagamentos_valor_pedido_positivo check (valor_pedido_centavos is null or valor_pedido_centavos > 0);
