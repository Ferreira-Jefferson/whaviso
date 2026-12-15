-- Estado `pronto` do pedido: a cozinha terminou e o pedido espera a saída.
-- Entrega: pronto -> saiu_entrega, só com motoboy atribuído (o despacho decide).
-- Retirada: pronto -> entregue ("Cliente retirou").
--
-- Só adiciona o valor ao enum. Nenhuma linha, índice ou política usa `pronto` nesta migration,
-- porque o Postgres não deixa usar um valor de enum criado na mesma transação.
-- Os grants e a RLS de `pedidos` não mudam: o enum é o tipo da coluna `status`.
alter type public.status_pedido add value if not exists 'pronto' after 'em_preparo';
