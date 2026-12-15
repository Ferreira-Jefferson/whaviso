-- Fiado: pedido que o cliente paga depois (cliente antigo, "marca no caderno").
--
-- Decisão de desenho: o fiado é um carimbo no próprio pedido, sem tabela nova.
--   fiado_em           quando o dono marcou o pedido como fiado (null = pedido normal)
--   fiado_baixa_em     quando o cliente pagou (null = ainda deve)
--   fiado_baixa_forma  como pagou (mesmo vocabulário de movimentos_caixa)
-- Quem deve = pedidos com fiado_em e sem fiado_baixa_em. O fechamento do caixa conta o
-- recebimento do fiado pela data da baixa, na forma escolhida. Pedido nunca some nem é apagado.

alter table public.pedidos
  add column fiado_em timestamptz,
  add column fiado_baixa_em timestamptz,
  add column fiado_baixa_forma text;

alter table public.pedidos
  add constraint pedidos_fiado_baixa_valida
    check (fiado_baixa_em is null or fiado_em is not null),
  add constraint pedidos_fiado_baixa_forma_valida
    check ((fiado_baixa_em is null and fiado_baixa_forma is null)
           or (fiado_baixa_em is not null
               and fiado_baixa_forma in ('dinheiro', 'credito', 'debito', 'pix', 'outro')));

-- Lista de quem deve (por loja): só os pedidos fiado ainda sem baixa.
create index pedidos_fiado_aberto on public.pedidos (loja_id, fiado_em) where fiado_em is not null and fiado_baixa_em is null;
-- Recebimento do fiado no fechamento do caixa (por data da baixa).
create index pedidos_fiado_baixa on public.pedidos (loja_id, fiado_baixa_em) where fiado_baixa_em is not null;

-- Sem novos grants: pedidos já concede select/insert/update a whaviso_api (migration 0005);
-- as colunas novas entram nesses grants. RLS deny-all segue valendo.
