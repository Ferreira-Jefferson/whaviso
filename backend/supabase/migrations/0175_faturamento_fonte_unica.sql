-- Faturamento com fonte única (tema 4 da revisão de simplicidade).
-- Dashboard, Relatórios e Mais vendidos liam o faturamento por consultas diferentes e divergiam
-- (cida-r21-002). Estas funções são a regra única: pedidos ENTREGUES (pela data de criação) e comandas
-- FECHADAS do salão (pela data de fechamento), no dia civil de America/Sao_Paulo.
-- Produtos e taxa de entrega ficam em colunas separadas: a taxa nunca entra no faturamento de produtos.
begin;

-- Uma linha por venda (pedido entregue ou comanda fechada) no período [p_de, p_ate], datas de negócio de SP.
create or replace function public.faturamento_base(p_loja_ids uuid[], p_de date, p_ate date)
returns table (
  loja_id uuid,
  origem text,
  ref_id uuid,
  dia date,
  hora integer,
  produtos_centavos integer,
  taxa_entrega_centavos integer
)
language sql
stable
set search_path = public, pg_temp
as $$
  select p.loja_id, 'pedido'::text, p.id,
         (p.criado_em at time zone 'America/Sao_Paulo')::date,
         extract(hour from p.criado_em at time zone 'America/Sao_Paulo')::int,
         p.subtotal_centavos, p.taxa_entrega_centavos
    from public.pedidos p
   where p.loja_id = any(p_loja_ids) and p.status = 'entregue'
     and p.criado_em >= (p_de::timestamp at time zone 'America/Sao_Paulo')
     and p.criado_em < ((p_ate + 1)::timestamp at time zone 'America/Sao_Paulo')
  union all
  select c.loja_id, 'salao'::text, c.id,
         (c.fechada_em at time zone 'America/Sao_Paulo')::date,
         extract(hour from c.fechada_em at time zone 'America/Sao_Paulo')::int,
         c.total_centavos, 0
    from public.comandas c
   where c.loja_id = any(p_loja_ids) and c.status = 'fechada'
     and c.fechada_em >= (p_de::timestamp at time zone 'America/Sao_Paulo')
     and c.fechada_em < ((p_ate + 1)::timestamp at time zone 'America/Sao_Paulo')
$$;

-- O mesmo faturamento somado por loja, origem, dia e hora. Todo total e toda série leem esta função.
create or replace function public.faturamento_periodo(p_loja_ids uuid[], p_de date, p_ate date)
returns table (
  loja_id uuid,
  origem text,
  dia date,
  hora integer,
  vendas integer,
  produtos_centavos bigint,
  taxa_entrega_centavos bigint
)
language sql
stable
set search_path = public, pg_temp
as $$
  select b.loja_id, b.origem, b.dia, b.hora, count(*)::int,
         sum(b.produtos_centavos)::bigint, sum(b.taxa_entrega_centavos)::bigint
    from public.faturamento_base(p_loja_ids, p_de, p_ate) b
   group by b.loja_id, b.origem, b.dia, b.hora
$$;

revoke all on function public.faturamento_base(uuid[], date, date) from public;
revoke all on function public.faturamento_periodo(uuid[], date, date) from public;
grant execute on function public.faturamento_base(uuid[], date, date) to whaviso_api;
grant execute on function public.faturamento_periodo(uuid[], date, date) to whaviso_api;

commit;
