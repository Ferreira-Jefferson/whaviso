-- Ficha tecnica por tamanho: quanto o item gasta de insumo muda com a opcao escolhida.
-- O dono diz, para cada opcao (ex.: 2 kg), um multiplicador sobre a ficha do item (2 = o dobro).
-- Sem linha = multiplicador 1, entao o comportamento antigo continua igual. Aditiva: so cria
-- tabela e troca a funcao de baixa do pedido (a baixa do salao nao tem opcoes na comanda).
-- Sem DELETE (padrao de negocio): a linha sai da regra virando ativo = false.

create table public.ficha_multiplicadores (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  item_id uuid not null references public.itens (id),
  opcao_id uuid not null references public.opcoes (id),
  multiplicador numeric(8,3) not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  constraint ficha_multiplicadores_positivo check (multiplicador > 0 and multiplicador <= 1000),
  constraint ficha_multiplicadores_unico unique (item_id, opcao_id)
);
create index ficha_multiplicadores_loja on public.ficha_multiplicadores (loja_id);

alter table public.ficha_multiplicadores enable row level security;
grant select, insert, update on public.ficha_multiplicadores to whaviso_api;
grant select on public.ficha_multiplicadores to whaviso_atendente;
create policy api_ficha_multiplicadores on public.ficha_multiplicadores
  for all to whaviso_api using (true) with check (true);
create policy atendente_ficha_multiplicadores on public.ficha_multiplicadores
  for select to whaviso_atendente using (true);

-- Baixa do pedido: igual a 0080, com o consumo de insumo multiplicado pela opcao da linha.
create or replace function public.pedido_baixar_estoque()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r record;
  f record;
  saldo_atual integer;
  resultante_item integer;
  resultante_insumo numeric;
begin
  -- So a aresta de ENTRADA em 'novo' efetiva o pedido. Um UPDATE que mantem 'novo' (ex.: recalculo
  -- de totais ao cancelar uma linha) nao reprocessa a baixa.
  if tg_op = 'UPDATE' and old.status = 'novo' then
    return null;
  end if;

  -- (A) Baixa da contagem por item: agrega a quantidade do item entre as linhas ativas do pedido.
  -- ORDER BY item_id: ordem de lock deterministica entre pedidos concorrentes (evita deadlock 40P01).
  for r in
    select ip.item_id, sum(ip.quantidade)::integer as qtd
      from public.itens_pedido ip
     where ip.pedido_id = new.id
       and ip.loja_id = new.loja_id
       and not ip.cancelado
       and ip.item_id is not null
     group by ip.item_id
     order by ip.item_id
  loop
    if not exists (
      select 1 from public.movimentos_item_estoque
       where pedido_id = new.id and item_id = r.item_id and tipo = 'venda'
    ) then
      -- Trava e le a contagem do item (so quando controla contagem finita) antes de decrementar.
      select i.quantidade_disponivel into saldo_atual
        from public.itens i
       where i.id = r.item_id
         and i.loja_id = new.loja_id
         and i.controla_estoque
         and i.quantidade_disponivel is not null
       for update;
      -- found so e verdadeiro quando o item tem contagem finita (controle ligado, nao ilimitado).
      if found then
        -- Item com contador NAO vai a negativo: a venda que excederia o saldo recusa a baixa (e,
        -- com ela, a transacao inteira). A api ja recusa antes, amigavelmente; isto e o backstop
        -- (inclusive para o caminho do atendente, que escreve direto no banco).
        if saldo_atual < r.qtd then
          raise exception 'estoque insuficiente para o item % (saldo %, pedido %)', r.item_id, saldo_atual, r.qtd
            using errcode = 'WHV01';
        end if;
        update public.itens i
           set quantidade_disponivel = i.quantidade_disponivel - r.qtd
         where i.id = r.item_id
           and i.loja_id = new.loja_id
        returning i.quantidade_disponivel into resultante_item;
        insert into public.movimentos_item_estoque
          (loja_id, item_id, tipo, quantidade, quantidade_resultante, pedido_id)
        values (new.loja_id, r.item_id, 'venda', r.qtd, resultante_item, new.id);
      end if;
    end if;
  end loop;

  -- (B) Baixa de insumos pela ficha tecnica: consumo total por insumo somando todos os itens do
  -- pedido que o usam (quantidade_na_ficha * quantidade_vendida_do_item).
  -- INSUMO MANTEM CLAMP EM ZERO (greatest): nao barra, nao vai a negativo. Igual ao 0075.
  -- ORDER BY insumo_id: mesma ordem de lock deterministica no loop de insumo.
  for f in
    select ft.insumo_id, sum(ft.quantidade * agg.qtd)::numeric as consumo
      from (
        -- Cada linha vale quantidade x multiplicador da opcao escolhida (ex.: tamanho 2 kg = 2x a
        -- ficha do item). Sem multiplicador cadastrado para a opcao, vale 1 (comportamento antigo).
        select ip.item_id,
               sum(ip.quantidade::numeric * coalesce((
                 select exp(sum(ln(fm.multiplicador)))
                   from public.itens_pedido_opcoes io
                   join public.ficha_multiplicadores fm
                     on fm.loja_id = ip.loja_id and fm.item_id = ip.item_id
                    and fm.opcao_id = io.opcao_id and fm.ativo
                  where io.item_pedido_id = ip.id
               ), 1)) as qtd
          from public.itens_pedido ip
         where ip.pedido_id = new.id
           and ip.loja_id = new.loja_id
           and not ip.cancelado
           and ip.item_id is not null
         group by ip.item_id
      ) agg
      join public.fichas_tecnicas ft
        on ft.loja_id = new.loja_id and ft.item_id = agg.item_id and ft.ativo
     group by ft.insumo_id
     order by ft.insumo_id
  loop
    if not exists (
      select 1 from public.movimentos_insumo
       where pedido_id = new.id and insumo_id = f.insumo_id and tipo = 'consumo'
    ) then
      update public.insumos s
         set quantidade_atual = greatest(s.quantidade_atual - f.consumo, 0)
       where s.id = f.insumo_id and s.loja_id = new.loja_id
      returning s.quantidade_atual into resultante_insumo;
      if found then
        insert into public.movimentos_insumo
          (loja_id, insumo_id, tipo, quantidade, quantidade_resultante, pedido_id)
        values (new.loja_id, f.insumo_id, 'consumo', f.consumo, resultante_insumo, new.id);
      end if;
    end if;
  end loop;

  return null;
end;
$$;
