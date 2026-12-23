-- Traz os dados copiados para hoje. Só no banco local whaviso_enxame.
set session_replication_role = replica;
create temp table salto as
  select loja_id, now() - interval '5 minutes' - max(criado_em) as d,
         (now() at time zone 'America/Sao_Paulo')::date - (max(criado_em) at time zone 'America/Sao_Paulo')::date as dias
    from public.pedidos group by loja_id;
do $$
declare c record; gd interval; gn int; tem boolean;
begin
  select min(d), min(dias) into gd, gn from salto;
  for c in select col.table_name t, col.column_name n, col.data_type tipo
             from information_schema.columns col join information_schema.tables tb
               on tb.table_schema = col.table_schema and tb.table_name = col.table_name and tb.table_type = 'BASE TABLE'
            where col.table_schema = 'public' and col.is_generated = 'NEVER'
              and col.data_type in ('timestamp with time zone', 'date')
  loop
    select exists (select 1 from information_schema.columns where table_schema='public' and table_name=c.t and column_name='loja_id') into tem;
    begin
      if tem then
        execute format('update public.%I x set %I = x.%I + %s from salto s where s.loja_id = x.loja_id', c.t, c.n, c.n,
                       case when c.tipo = 'date' then 's.dias' else 's.d' end);
        execute format('update public.%I x set %I = x.%I + $1 where not exists (select 1 from salto s where s.loja_id = x.loja_id)', c.t, c.n, c.n)
          using case when c.tipo = 'date' then null else gd end;
      elsif c.tipo = 'date' then
        execute format('update public.%I set %I = %I + $1', c.t, c.n, c.n) using gn;
      else
        execute format('update public.%I set %I = %I + $1', c.t, c.n, c.n) using gd;
      end if;
    exception when others then
      raise notice 'data não deslocada: %.% (%)', c.t, c.n, sqlerrm;
    end;
  end loop;
end $$;
-- Os pedidos da loja principal de cada dono ficam todos dentro do dia de hoje.
-- A linha inteira anda junto, para as restrições de ordem entre as datas continuarem valendo.
create temp table alvo as
  select p.id, a.zero + (now() - a.zero) * (row_number() over (partition by p.loja_id order by p.criado_em)::float8
         / (count(*) over (partition by p.loja_id) + 1)) - p.criado_em as d
    from public.pedidos p join public.lojas l on l.id = p.loja_id join public.contas c on c.id = l.conta_id
    join auth.users u on u.id = c.dono_user_id,
         (select date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' as zero) a
   where u.email like '%-r12@%';
do $$
declare sets text;
begin
  select string_agg(format('%I = case when p.%I > now() then p.%I else p.%I + alvo.d end', column_name, column_name, column_name, column_name), ', ')
    into sets from information_schema.columns
   where table_schema = 'public' and table_name = 'pedidos' and data_type = 'timestamp with time zone' and is_generated = 'NEVER';
  execute 'update public.pedidos p set ' || sets || ' from alvo where alvo.id = p.id';
end $$;
