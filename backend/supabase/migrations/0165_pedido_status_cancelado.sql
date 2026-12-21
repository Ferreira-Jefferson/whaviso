-- Estado `cancelado` do pedido: o cancelamento deixa de ser um "problema" com tipo e vira status próprio.
-- A migration 0166 faz o backfill, ajusta gatilhos e cria a regra única do fiado.
--
-- Só adiciona o valor ao enum. Nenhuma linha, índice ou política usa `cancelado` nesta migration,
-- porque o Postgres não deixa usar um valor de enum criado na mesma transação.
alter type public.status_pedido add value if not exists 'cancelado' after 'problema';
