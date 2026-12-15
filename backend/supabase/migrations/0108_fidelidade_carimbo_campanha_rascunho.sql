-- Fidelidade por contagem ("a cada N compras, 1 brinde") e campanha em rascunho sem numero.
--
--   fidelidade_programas: novo modo 'carimbo'. Cada pedido entregue vale 1 carimbo (valor = 1 no
--     livro). Ao juntar `carimbo_compras` carimbos o cliente resgata o brinde, que o pedido recebe
--     como desconto de `carimbo_brinde_centavos` (limitado ao subtotal). Colunas com padrao: as
--     linhas existentes seguem validas.
--   campanhas: o numero de origem passa a ser opcional no rascunho (a dona escolhe antes de
--     disparar). O disparo continua exigindo numero conectado (conferido no servico).
alter table public.fidelidade_programas
  add column carimbo_compras integer not null default 10,
  add column carimbo_brinde_centavos integer not null default 1500;

alter table public.fidelidade_programas drop constraint fidelidade_programas_modo;
alter table public.fidelidade_programas
  add constraint fidelidade_programas_modo check (modo in ('pontos', 'cashback', 'carimbo')),
  add constraint fidelidade_programas_carimbo_compras check (carimbo_compras between 2 and 100),
  add constraint fidelidade_programas_carimbo_brinde check (carimbo_brinde_centavos between 1 and 10000000);

alter table public.campanhas alter column numero_whatsapp_id drop not null;
