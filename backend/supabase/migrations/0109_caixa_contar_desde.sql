-- Caixa: o dono pode incluir no fechamento os pedidos entregues antes da abertura do caixa.
-- `contar_desde` marca o início da janela de contagem do turno. Nulo = só conta a partir de
-- `aberto_em` (comportamento antigo). Só acrescenta coluna: o código antigo segue valendo.
alter table public.caixas add column contar_desde timestamptz;
