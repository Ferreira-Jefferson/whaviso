-- Duas mudanças desta migration: (1) apagar grupo de opções nunca usado; (2) baixa do salão por tamanho.
-- Exceção deliberada à regra "sem DELETE em tabela de negócio", só para o catálogo de opções:
-- a api recusa apagar grupo ou opção que já apareceu em pedido, comanda ou ficha técnica
-- (nesse caso o dono desliga o grupo). Os vínculos com categoria e item saem em cascata.
-- Só concede privilégio: compatível com o código antigo.
grant delete on
  public.grupos_opcoes, public.opcoes, public.categoria_grupos, public.item_grupos
  to whaviso_api;

-- Baixa de estoque do salão por tamanho: igual a 0080 (comanda_baixar_estoque), mas o consumo de
-- insumo de cada linha da comanda vale quantidade x multiplicador das opções escolhidas
-- (ficha_multiplicadores, 0114), como a baixa do pedido de delivery. As opções da linha ficam em
-- comanda_itens.opcoes (0112, jsonb com opcao_id). Sem multiplicador cadastrado vale 1.
create or replace function public.comanda_baixar_estoque()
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
  if old.status <> 'aberta' or new.status <> 'fechada' then
    return null;
  end if;

  -- (A) Contagem por item dos comanda_itens (o tamanho não muda a contagem de unidades).
  for r in
    select ci.item_id, sum(ci.quantidade)::integer as qtd
      from public.comanda_itens ci
     where ci.comanda_id = new.id
       and ci.loja_id = new.loja_id
       and ci.item_id is not null
     group by ci.item_id
     order by ci.item_id
  loop
    if not exists (
      select 1 from public.movimentos_item_estoque
       where comanda_id = new.id and item_id = r.item_id and tipo = 'venda'
    ) then
      select i.quantidade_disponivel into saldo_atual
        from public.itens i
       where i.id = r.item_id
         and i.loja_id = new.loja_id
         and i.controla_estoque
         and i.quantidade_disponivel is not null
       for update;
      if found then
        if saldo_atual < r.qtd then
          raise exception 'estoque insuficiente para o item % (saldo %, comanda %)', r.item_id, saldo_atual, r.qtd
            using errcode = 'WHV01';
        end if;
        update public.itens i
           set quantidade_disponivel = i.quantidade_disponivel - r.qtd
         where i.id = r.item_id
           and i.loja_id = new.loja_id
        returning i.quantidade_disponivel into resultante_item;
        insert into public.movimentos_item_estoque
          (loja_id, item_id, tipo, quantidade, quantidade_resultante, comanda_id)
        values (new.loja_id, r.item_id, 'venda', r.qtd, resultante_item, new.id);
      end if;
    end if;
  end loop;

  -- (B) Insumos pela ficha técnica, com o multiplicador da opção. Clamp em zero (greatest).
  for f in
    select ft.insumo_id, sum(ft.quantidade * agg.qtd)::numeric as consumo
      from (
        select ci.item_id,
               sum(ci.quantidade::numeric * coalesce((
                 select exp(sum(ln(fm.multiplicador)))
                   from jsonb_array_elements(ci.opcoes) e
                   join public.ficha_multiplicadores fm
                     on fm.loja_id = ci.loja_id and fm.item_id = ci.item_id
                    and fm.opcao_id::text = e->>'opcao_id' and fm.ativo
               ), 1)) as qtd
          from public.comanda_itens ci
         where ci.comanda_id = new.id
           and ci.loja_id = new.loja_id
           and ci.item_id is not null
         group by ci.item_id
      ) agg
      join public.fichas_tecnicas ft
        on ft.loja_id = new.loja_id and ft.item_id = agg.item_id and ft.ativo
     group by ft.insumo_id
     order by ft.insumo_id
  loop
    if not exists (
      select 1 from public.movimentos_insumo
       where comanda_id = new.id and insumo_id = f.insumo_id and tipo = 'consumo'
    ) then
      update public.insumos s
         set quantidade_atual = greatest(s.quantidade_atual - f.consumo, 0)
       where s.id = f.insumo_id and s.loja_id = new.loja_id
      returning s.quantidade_atual into resultante_insumo;
      if found then
        insert into public.movimentos_insumo
          (loja_id, insumo_id, tipo, quantidade, quantidade_resultante, comanda_id)
        values (new.loja_id, f.insumo_id, 'consumo', f.consumo, resultante_insumo, new.id);
      end if;
    end if;
  end loop;

  return null;
end;
$$;
