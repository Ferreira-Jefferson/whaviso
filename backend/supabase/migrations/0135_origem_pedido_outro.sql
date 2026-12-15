-- Origem `outro` do pedido: pedido de uma plataforma que não é o iFood (canal "outro").
-- Antes ele entrava como `manual` e o relatório não separava "veio de outra plataforma" do balcão.
-- Só adiciona o valor ao enum. Nenhuma linha, índice ou política usa `outro` nesta migration,
-- porque o Postgres não deixa usar um valor de enum criado na mesma transação.
alter type public.origem_pedido add value if not exists 'outro';
