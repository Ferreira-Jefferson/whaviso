-- Pedido com problema ou cancelado: quem marcou, quando e de que tipo.
-- Cancelar é uma forma de pedido em 'problema' (mesmo efeito no estoque e no caixa), com tipo
-- 'cancelamento'. O motivo continua em problema_motivo e é obrigatório nos dois tipos.
alter table public.pedidos
  add column problema_tipo text,
  add column problema_em timestamptz,
  add column problema_por_user_id uuid;

alter table public.pedidos
  add constraint pedidos_problema_tipo_valido
  check (problema_tipo is null or problema_tipo in ('problema', 'cancelamento'));
