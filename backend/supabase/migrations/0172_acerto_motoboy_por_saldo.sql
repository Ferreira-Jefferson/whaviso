-- Acerto do motoboy por saldo (revisão de simplicidade, tema 7).
--
-- Antes: o acerto pago cobria um período de datas. A entrega concluída depois do pagamento caía
-- num dia já pago e o motoboy perdia o valor (cida-r7v-05). Agora cada lançamento sabe em qual
-- acerto foi pago (`acerto_id`). A pagar é a soma dos lançamentos sem acerto. O período fica só
-- para consulta.
--
-- O ledger continua append-only: o único UPDATE permitido liga um lançamento ainda sem acerto a um
-- acerto (acerto_id passa de nulo para um valor, nada mais muda).

alter table public.motoboy_lancamentos
  add column acerto_id uuid references public.acertos_motoboy (id);
create index lancamentos_acerto on public.motoboy_lancamentos (acerto_id) where acerto_id is not null;
create index lancamentos_abertos on public.motoboy_lancamentos (loja_id, motoboy_id) where acerto_id is null;

create or replace function public.rejeitar_update_lancamento()
returns trigger
language plpgsql
as $$
begin
  if old.acerto_id is null and new.acerto_id is not null
     and (to_jsonb(new) - 'acerto_id') = (to_jsonb(old) - 'acerto_id') then
    return new;
  end if;
  raise exception '% e imutavel (append-only); so o acerto_id pode ser ligado uma vez', tg_table_name
    using errcode = 'insufficient_privilege';
end;
$$;

drop trigger trg_lancamentos_imutavel on public.motoboy_lancamentos;
create trigger trg_lancamentos_imutavel before update on public.motoboy_lancamentos
  for each row execute function public.rejeitar_update_lancamento();

grant update (acerto_id) on public.motoboy_lancamentos to whaviso_api;

-- Backfill 1: entrega já concluída sem lançamento ganha um, com a data real da entrega.
insert into public.motoboy_lancamentos (loja_id, motoboy_id, data, tipo, pedido_id, valor_centavos)
select p.loja_id, p.motoboy_id, (p.entregue_em at time zone 'America/Sao_Paulo')::date, 'entrega', p.id,
       coalesce(p.valor_motoboy_centavos, z.valor_motoboy_centavos, 0)
  from public.pedidos p
  join public.motoboys m on m.id = p.motoboy_id and m.loja_id = p.loja_id
  left join public.zonas_entrega z on z.id = p.zona_id and z.loja_id = p.loja_id
 where p.status in ('entregue', 'problema', 'cancelado') and p.motoboy_id is not null
   and p.entregue_em is not null
   and not exists (select 1 from public.motoboy_lancamentos x where x.pedido_id = p.id and x.tipo = 'entrega')
on conflict (pedido_id) where tipo = 'entrega' do nothing;

-- Backfill 2: liga cada lançamento ao acerto pago que o cobriu (o período pago do mesmo motoboy).
update public.motoboy_lancamentos l
   set acerto_id = ac.id
  from public.acertos_motoboy ac
 where l.acerto_id is null
   and ac.loja_id = l.loja_id and ac.motoboy_id = l.motoboy_id and ac.status = 'pago'
   and l.data between ac.periodo_inicio and ac.periodo_fim;
