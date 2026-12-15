-- Marketing: promoção por dia da semana, carimbo por item e rascunho de campanha sem template.
--
--   promocoes.dias_semana: dias em que a promoção vale (0 = domingo ... 6 = sábado, fuso
--     America/Sao_Paulo). NULL = todos os dias, então as linhas existentes seguem iguais.
--   fidelidade_programas.carimbo_item_id: item que conta carimbo. NULL = cada compra entregue vale
--     1 carimbo (modo atual). Com item, cada unidade desse item no pedido entregue vale 1 carimbo
--     ("a cada 10 cafés, 1 grátis").
--   campanhas.template_chave: opcional no rascunho. A dona escolhe o template antes de disparar;
--     o disparo continua exigindo template ativo e aprovado pela Meta (conferido no serviço).
-- Só acrescenta coluna ou afrouxa NOT NULL: compatível com o código antigo. As tabelas já têm
-- grants e RLS da api; nenhuma tabela nova.
alter table public.promocoes
  add column dias_semana smallint[],
  add constraint promocoes_dias_semana_validos check (
    dias_semana is null
    or (cardinality(dias_semana) between 1 and 7 and dias_semana <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[])
  );

alter table public.fidelidade_programas
  add column carimbo_item_id uuid references public.itens (id);

alter table public.campanhas alter column template_chave drop not null;
