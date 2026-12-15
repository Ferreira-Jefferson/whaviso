-- Entrega por aplicativo (entregador de app, Uber Flash): o dono não tem motoboy próprio e não
-- quer cadastrar uma pessoa de mentira só para marcar "Saiu para entrega". A coluna diz que o
-- pedido saiu por um terceiro: o pedido vai a `saiu_entrega` sem `motoboy_id` e sem repasse.
-- Só acrescenta uma coluna com default: compatível com o código antigo.
-- Sem novos grants: `pedidos` já concede select/insert/update a whaviso_api (migration 0005).

alter table public.pedidos add column entrega_por_aplicativo boolean not null default false;
