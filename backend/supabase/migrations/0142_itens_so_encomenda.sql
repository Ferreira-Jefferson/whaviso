-- Item que só sai por encomenda (ex.: bolo): o dono marca no cardápio e nenhum canal aceita o item
-- num pedido "para agora". Aditivo: o código antigo ignora a coluna. Os grants de `itens` para
-- whaviso_api (all) e whaviso_atendente (select) são de tabela e já cobrem a coluna nova.
alter table public.itens
  add column if not exists so_encomenda boolean not null default false;

comment on column public.itens.so_encomenda is
  'true = o item só pode ser pedido como encomenda com data (agendado_para). Pedido imediato com ele é recusado.';
