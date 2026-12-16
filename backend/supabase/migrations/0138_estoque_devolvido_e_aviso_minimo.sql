-- L9A: (1) o pedido que vai para 'problema' devolve ao estoque o que baixou, e baixa de novo se
-- voltar para a operacao; (2) aviso ao dono quando um insumo cruza o minimo (parte 2, abaixo).
--
-- PARTE 1: devolucao de estoque no problema.
--
-- A baixa (0055/0114) so reagia a entrada em 'novo' e nunca desfazia. Pedido com problema (cliente
-- desistiu, comida nao saiu) seguia consumindo estoque. Agora:
--   - ir para 'problema' (de qualquer etapa) devolve item e insumo, uma vez;
--   - sair de 'problema' para qualquer etapa da operacao baixa de novo (retomar ou "Mover" livre).
--
-- COMO FICA IDEMPOTENTE SEM UPDATE (o ledger e append-only): cada baixa tem um CICLO. A venda e o
-- consumo ja gravados valem ciclo 1. A devolucao e um movimento 'entrada' com pedido_id e o MESMO
-- ciclo da baixa que ela desfaz. Uma nova baixa so acontece quando o ciclo mais recente ja foi
-- devolvido, e ganha ciclo + 1. Devolver duas vezes e impossivel: a segunda ve a entrada do ciclo.
-- A entrada do painel nunca tem pedido_id, entao nao se confunde com a devolucao.
--
-- A re-baixa NAO recusa por falta de saldo (diferente da primeira venda): o dono ja decidiu mover o
-- pedido de volta, e bloquear a tela por um saldo que mudou nesse meio tempo seria pior. O saldo
-- vai ate zero e o movimento grava o que saiu de fato, para a devolucao seguinte devolver o certo.

alter table public.movimentos_item_estoque add column ciclo smallint not null default 1;
alter table public.movimentos_insumo add column ciclo smallint not null default 1;

drop index public.movimentos_item_venda_idempotente;
create unique index movimentos_item_venda_idempotente
  on public.movimentos_item_estoque (pedido_id, item_id, ciclo)
  where tipo = 'venda' and pedido_id is not null;

drop index public.movimentos_insumo_consumo_idempotente;
create unique index movimentos_insumo_consumo_idempotente
  on public.movimentos_insumo (pedido_id, insumo_id, ciclo)
  where tipo = 'consumo' and pedido_id is not null;

-- Devolucao no maximo uma por ciclo: segunda rede de seguranca contra devolver em dobro.
create unique index movimentos_item_devolucao_idempotente
  on public.movimentos_item_estoque (pedido_id, item_id, ciclo)
  where tipo = 'entrada' and pedido_id is not null;
create unique index movimentos_insumo_devolucao_idempotente
  on public.movimentos_insumo (pedido_id, insumo_id, ciclo)
  where tipo = 'entrada' and pedido_id is not null;

-- Baixa do pedido: igual a 0114, com ciclo (re-baixa depois de devolver).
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
  saldo_insumo numeric;
  resultante_item integer;
  resultante_insumo numeric;
  ultimo smallint;
  ciclo_novo smallint;
  qtd_baixada numeric;
begin
  -- So a aresta de ENTRADA em 'novo' (ou a volta de 'problema', ver o trigger de re-baixa) baixa.
  -- Um UPDATE que mantem 'novo' (ex.: recalculo de totais) nao reprocessa.
  if tg_op = 'UPDATE' and old.status = 'novo' then
    return null;
  end if;

  -- (A) Baixa da contagem por item.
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
    select max(m.ciclo) into ultimo
      from public.movimentos_item_estoque m
     where m.pedido_id = new.id and m.item_id = r.item_id and m.tipo = 'venda';
    ciclo_novo := null;
    if ultimo is null then
      ciclo_novo := 1;
    elsif exists (
      select 1 from public.movimentos_item_estoque m
       where m.pedido_id = new.id and m.item_id = r.item_id and m.tipo = 'entrada' and m.ciclo = ultimo
    ) then
      ciclo_novo := ultimo + 1;
    end if;

    if ciclo_novo is not null then
      select i.quantidade_disponivel into saldo_atual
        from public.itens i
       where i.id = r.item_id
         and i.loja_id = new.loja_id
         and i.controla_estoque
         and i.quantidade_disponivel is not null
       for update;
      if found then
        if ciclo_novo = 1 then
          -- Primeira venda: backstop contra oversell (a api ja recusa antes, amigavelmente).
          if saldo_atual < r.qtd then
            raise exception 'estoque insuficiente para o item % (saldo %, pedido %)', r.item_id, saldo_atual, r.qtd
              using errcode = 'WHV01';
          end if;
          qtd_baixada := r.qtd;
        else
          qtd_baixada := least(saldo_atual, r.qtd);
        end if;
        update public.itens i
           set quantidade_disponivel = i.quantidade_disponivel - qtd_baixada::integer
         where i.id = r.item_id
           and i.loja_id = new.loja_id
        returning i.quantidade_disponivel into resultante_item;
        insert into public.movimentos_item_estoque
          (loja_id, item_id, tipo, quantidade, quantidade_resultante, pedido_id, ciclo)
        values (new.loja_id, r.item_id, 'venda', qtd_baixada::integer, resultante_item, new.id, ciclo_novo);
      end if;
    end if;
  end loop;

  -- (B) Baixa de insumos pela ficha tecnica (com multiplicador da opcao, igual a 0114).
  for f in
    select ft.insumo_id, sum(ft.quantidade * agg.qtd)::numeric as consumo
      from (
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
    select max(m.ciclo) into ultimo
      from public.movimentos_insumo m
     where m.pedido_id = new.id and m.insumo_id = f.insumo_id and m.tipo = 'consumo';
    ciclo_novo := null;
    if ultimo is null then
      ciclo_novo := 1;
    elsif exists (
      select 1 from public.movimentos_insumo m
       where m.pedido_id = new.id and m.insumo_id = f.insumo_id and m.tipo = 'entrada' and m.ciclo = ultimo
    ) then
      ciclo_novo := ultimo + 1;
    end if;

    if ciclo_novo is not null then
      select s.quantidade_atual into saldo_insumo
        from public.insumos s
       where s.id = f.insumo_id and s.loja_id = new.loja_id
       for update;
      if found then
        -- O insumo nunca vai a negativo (clamp em zero). O movimento grava o que saiu DE FATO, para
        -- a devolucao devolver so isso.
        qtd_baixada := least(saldo_insumo, f.consumo);
        update public.insumos s
           set quantidade_atual = s.quantidade_atual - qtd_baixada
         where s.id = f.insumo_id and s.loja_id = new.loja_id
        returning s.quantidade_atual into resultante_insumo;
        insert into public.movimentos_insumo
          (loja_id, insumo_id, tipo, quantidade, quantidade_resultante, pedido_id, ciclo)
        values (new.loja_id, f.insumo_id, 'consumo', qtd_baixada, resultante_insumo, new.id, ciclo_novo);
      end if;
    end if;
  end loop;

  return null;
end;
$$;

-- Devolucao: o pedido entrou em 'problema'. Devolve o que o ciclo mais recente baixou, se ainda nao
-- foi devolvido. Roda como o dono da funcao (o ledger e append-only para as roles de app).
create or replace function public.pedido_devolver_estoque()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r record;
  resultante_item integer;
  resultante_insumo numeric;
begin
  -- Itens: ultimo ciclo de venda de cada (pedido, item) que ainda nao tem entrada no mesmo ciclo.
  for r in
    select v.item_id, v.quantidade, v.ciclo
      from public.movimentos_item_estoque v
     where v.pedido_id = new.id and v.loja_id = new.loja_id and v.tipo = 'venda'
       and v.ciclo = (select max(x.ciclo) from public.movimentos_item_estoque x
                       where x.pedido_id = v.pedido_id and x.item_id = v.item_id and x.tipo = 'venda')
       and not exists (select 1 from public.movimentos_item_estoque d
                        where d.pedido_id = v.pedido_id and d.item_id = v.item_id
                          and d.tipo = 'entrada' and d.ciclo = v.ciclo)
     order by v.item_id
  loop
    perform 1 from public.itens where id = r.item_id and loja_id = new.loja_id for update;
    -- Item que deixou de ter contagem finita nao tem o que devolver: o movimento fecha o ciclo com 0.
    update public.itens i
       set quantidade_disponivel = i.quantidade_disponivel + r.quantidade
     where i.id = r.item_id and i.loja_id = new.loja_id
       and i.controla_estoque and i.quantidade_disponivel is not null
    returning i.quantidade_disponivel into resultante_item;
    insert into public.movimentos_item_estoque
      (loja_id, item_id, tipo, quantidade, quantidade_resultante, motivo, pedido_id, ciclo)
    values (new.loja_id, r.item_id, 'entrada',
            case when resultante_item is null then 0 else r.quantidade end,
            coalesce(resultante_item, 0),
            'Pedido com problema: estoque devolvido', new.id, r.ciclo);
  end loop;

  -- Insumos: mesma regra, pelo ultimo consumo de cada (pedido, insumo).
  for r in
    select v.insumo_id, v.quantidade, v.ciclo
      from public.movimentos_insumo v
     where v.pedido_id = new.id and v.loja_id = new.loja_id and v.tipo = 'consumo'
       and v.ciclo = (select max(x.ciclo) from public.movimentos_insumo x
                       where x.pedido_id = v.pedido_id and x.insumo_id = v.insumo_id and x.tipo = 'consumo')
       and not exists (select 1 from public.movimentos_insumo d
                        where d.pedido_id = v.pedido_id and d.insumo_id = v.insumo_id
                          and d.tipo = 'entrada' and d.ciclo = v.ciclo)
     order by v.insumo_id
  loop
    perform 1 from public.insumos where id = r.insumo_id and loja_id = new.loja_id for update;
    update public.insumos s
       set quantidade_atual = s.quantidade_atual + r.quantidade
     where s.id = r.insumo_id and s.loja_id = new.loja_id
    returning s.quantidade_atual into resultante_insumo;
    insert into public.movimentos_insumo
      (loja_id, insumo_id, tipo, quantidade, quantidade_resultante, motivo, pedido_id, ciclo)
    values (new.loja_id, r.insumo_id, 'entrada', r.quantidade, coalesce(resultante_insumo, 0),
            'Pedido com problema: estoque devolvido', new.id, r.ciclo);
  end loop;

  return null;
end;
$$;

-- Deferido como o da baixa: no COMMIT as linhas do pedido e os movimentos da transacao existem.
create constraint trigger trg_pedido_devolve_estoque
  after update on public.pedidos
  deferrable initially deferred
  for each row
  when (new.status = 'problema' and old.status is distinct from 'problema')
  execute function public.pedido_devolver_estoque();

-- Volta de 'problema' para uma etapa da operacao que NAO e 'novo' (o trigger de 'novo' ja cobre):
-- baixa de novo. A funcao de baixa decide pelo ciclo, entao repetir o evento nao baixa em dobro.
create constraint trigger trg_pedido_rebaixa_estoque
  after update on public.pedidos
  deferrable initially deferred
  for each row
  when (old.status = 'problema' and new.status in ('em_preparo', 'pronto', 'saiu_entrega', 'entregue'))
  execute function public.pedido_baixar_estoque();

-- PARTE 2: aviso ativo ao dono quando um insumo cruza o minimo.
--
-- Antes o minimo so aparecia na tela (abaixo_minimo). Agora, no instante em que o saldo passa de
-- "acima do minimo" para "no minimo ou abaixo", enfileira um e-mail para o dono da conta em
-- emails_outbox (o zap drena e envia; o template 'estoque_minimo' e renderizado no zap). Um aviso
-- por cruzamento: o gatilho so dispara na aresta. Repor e cruzar de novo gera outro aviso. Pega
-- todos os caminhos que mexem no saldo (venda, devolucao, ajuste do painel, salao), pois vive no
-- banco. O aviso nunca derruba a baixa: falha ao avisar vira WARNING e segue. Sem WhatsApp, sem
-- dado de cliente: o payload leva so insumo e saldos.
create or replace function public.insumo_avisar_minimo()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  email_dono text;
  nome_loja text;
begin
  begin
    select ai.email, l.nome into email_dono, nome_loja
      from public.lojas l
      join public.contas c on c.id = l.conta_id
      cross join lateral public.plataforma_auth_info(array[c.dono_user_id]::uuid[]) ai
     where l.id = new.loja_id;
    if email_dono is null or email_dono !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      return null;
    end if;
    insert into public.emails_outbox (para, template, payload, dedupe_chave)
    values (
      email_dono, 'estoque_minimo',
      jsonb_build_object('insumo', new.nome, 'unidade', new.unidade, 'loja', nome_loja,
                         'quantidade_atual', new.quantidade_atual, 'quantidade_minima', new.quantidade_minima),
      'estoque_minimo:' || new.id::text || ':' || txid_current()::text
    )
    on conflict (dedupe_chave) where dedupe_chave is not null do nothing;
  exception when others then
    raise warning 'aviso de estoque minimo falhou (insumo %): %', new.id, sqlerrm;
  end;
  return null;
end;
$$;

create trigger trg_insumo_avisa_minimo
  after update of quantidade_atual, quantidade_minima on public.insumos
  for each row
  when (new.ativo
        and new.quantidade_atual <= new.quantidade_minima
        and not (old.quantidade_atual <= old.quantidade_minima))
  execute function public.insumo_avisar_minimo();
