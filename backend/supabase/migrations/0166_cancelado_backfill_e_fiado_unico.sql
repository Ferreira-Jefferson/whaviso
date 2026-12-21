-- Pedido cancelado com status próprio (tema 1 da revisão de simplicidade; usa o valor da 0165).
-- Parte 1: backfill dos pedidos 'problema' com tipo cancelamento e ajuste dos gatilhos que liam o status.
-- Parte 2: regra única do fiado em aberto, lida pela ficha do cliente, pelo caixa e pela baixa.
--
-- O backfill desliga os gatilhos de usuário: sem isso o UPDATE de status avisaria o cliente de novo
-- e mexeria no estoque, e nada disso mudou (o estoque já foi devolvido quando o pedido virou problema).
begin;

alter table public.pedidos disable trigger user;

update public.pedidos
   set status = 'cancelado'
 where status = 'problema' and problema_tipo = 'cancelamento';

alter table public.pedidos enable trigger user;

-- Estoque: cancelado devolve como problema, e a volta para uma etapa da operação baixa de novo.
drop trigger if exists trg_pedido_devolve_estoque on public.pedidos;
create constraint trigger trg_pedido_devolve_estoque
  after update on public.pedidos
  deferrable initially deferred
  for each row
  when (new.status in ('problema', 'cancelado') and old.status not in ('problema', 'cancelado'))
  execute function public.pedido_devolver_estoque();

drop trigger if exists trg_pedido_rebaixa_estoque on public.pedidos;
create constraint trigger trg_pedido_rebaixa_estoque
  after update on public.pedidos
  deferrable initially deferred
  for each row
  when (old.status in ('problema', 'cancelado') and new.status in ('em_preparo', 'pronto', 'saiu_entrega', 'entregue'))
  execute function public.pedido_baixar_estoque();

-- Cliente: pedido cancelado não conta em pedidos_total nem em ultimo_pedido_em.
create or replace function public.cliente_recalc_pedidos(p_cliente uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_cliente is null then
    return;
  end if;
  update public.clientes c
     set pedidos_total = coalesce(sub.n, 0),
         ultimo_pedido_em = sub.ultimo
    from (
      select count(*)::int as n, max(criado_em) as ultimo
        from public.pedidos
       where cliente_id = p_cliente
         and status not in ('rascunho', 'cancelado')
    ) sub
   where c.id = p_cliente;
end;
$$;

drop trigger if exists trg_pedido_sync_cliente_upd on public.pedidos;
create trigger trg_pedido_sync_cliente_upd
  after update on public.pedidos
  for each row
  when (
    old.cliente_id is distinct from new.cliente_id
    or (old.status = 'rascunho') is distinct from (new.status = 'rascunho')
    or (old.status = 'cancelado') is distinct from (new.status = 'cancelado')
    or (new.status <> 'rascunho' and old.criado_em is distinct from new.criado_em)
  )
  execute function public.cliente_sincronizar_pedidos();

-- O tipo (o gatilho antigo do cliente dependia dele, por isso só agora) era a única forma de separar o cancelado. Agora o status diz isso e a coluna sai.
alter table public.pedidos drop constraint if exists pedidos_problema_tipo_valido;
alter table public.pedidos drop column if exists problema_tipo;

-- Avisos: o cancelado usa o mesmo template do problema. Resto da função: versão da 0164.
create or replace function public.pedido_enfileira_avisos()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_chave text;
  v_texto text;
  v_ativo boolean;
  v_hash text;
  v_ultima timestamptz;
  v_numero uuid;
  v_payload jsonb;
  v_tem_fone boolean;
  v_motoboy_hash text;
  v_end text;
  v_ref text;
  v_pag text;
  v_valor integer;
  v_qtd integer;
  v_dinheiro integer;
  v_envio uuid;
  v_codigos text;
  v_texto_enviado text;
  v_dedupe text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  -- 1) Cliente: aviso de status.
  v_chave := case new.status
    when 'em_preparo'   then 'pedido.em_preparo'
    when 'pronto'       then case when new.modalidade = 'retirada' then 'pedido.pronto' end
    when 'saiu_entrega' then 'pedido.saiu_entrega'
    when 'entregue'     then 'pedido.entregue'
    when 'problema'     then 'pedido.problema'
    when 'cancelado'    then 'pedido.problema'
  end;

  if v_chave is not null and new.cliente_id is not null and new.numero_whatsapp_id is not null then
    select c.telefone_hash into v_hash
      from public.clientes c where c.id = new.cliente_id and c.loja_id = new.loja_id;
    select t.conteudo ->> 'texto' into v_texto
      from public.templates t
     where t.chave = v_chave and (t.loja_id = new.loja_id or t.loja_id is null)
     order by t.loja_id nulls last, t.ativo desc
     limit 1;
    select exists (
      select 1 from public.templates t
       where t.chave = v_chave and t.ativo and (t.loja_id = new.loja_id or t.loja_id is null)
    ) into v_ativo;
    if new.conversa_id is not null then
      select cv.ultima_entrada_em into v_ultima
        from public.conversas cv where cv.id = new.conversa_id and cv.loja_id = new.loja_id;
    end if;

    v_envio := null;
    v_texto_enviado := case when v_texto is not null then replace(v_texto, '{{1}}', new.codigo) end;

    if v_texto is not null and v_ultima is not null and v_ultima > now() - interval '24 hours' then
      v_payload := jsonb_build_object('tipo', 'texto', 'texto', v_texto_enviado);
      insert into public.envios (loja_id, numero_whatsapp_id, cliente_id, destinatario_hash, template_chave,
                                 payload, pedido_id, conversa_id, dedupe_chave)
      values (new.loja_id, new.numero_whatsapp_id, new.cliente_id, v_hash, null, v_payload,
              new.id, new.conversa_id, 'pedido_status:' || new.id || ':' || new.status)
      on conflict (numero_whatsapp_id, dedupe_chave) where dedupe_chave is not null do nothing
      returning id into v_envio;
    elsif v_ativo then
      v_payload := jsonb_build_object('tipo', 'template', 'template', v_chave,
                                      'variaveis', jsonb_build_object('pedido_codigo', new.codigo));
      insert into public.envios (loja_id, numero_whatsapp_id, cliente_id, destinatario_hash, template_chave,
                                 payload, pedido_id, conversa_id, dedupe_chave)
      values (new.loja_id, new.numero_whatsapp_id, new.cliente_id, v_hash, v_chave, v_payload,
              new.id, new.conversa_id, 'pedido_status:' || new.id || ':' || new.status)
      on conflict (numero_whatsapp_id, dedupe_chave) where dedupe_chave is not null do nothing
      returning id into v_envio;
    end if;

    -- O aviso enfileirado aparece no histórico da conversa como mensagem da loja (autor ia: bolha à direita, rótulo Automação).
    if v_envio is not null and new.conversa_id is not null and v_texto_enviado is not null then
      insert into public.mensagens (loja_id, conversa_id, direcao, autor, tipo, conteudo)
      values (new.loja_id, new.conversa_id, 'saida', 'ia', 'texto', v_texto_enviado);
    end if;
  end if;

  -- 2) Motoboy: a corrida sai pelo WhatsApp quando o pedido sai para entrega.
  if new.status = 'saiu_entrega' and new.motoboy_id is not null then
    select m.telefone_hash, public.telefone_cifrado_motoboy(m.id) is not null
      into v_motoboy_hash, v_tem_fone
      from public.motoboys m where m.id = new.motoboy_id and m.loja_id = new.loja_id;
    v_numero := coalesce(
      new.numero_whatsapp_id,
      (select n.id from public.numeros_whatsapp n
        where n.loja_id = new.loja_id and n.status = 'conectado' order by n.criado_em limit 1));

    if coalesce(v_tem_fone, false) and v_numero is not null then
      -- Um aviso por corrida: junta os pedidos da mesma corrida e do mesmo motoboy que saem agora.
      -- O despacho move todos num UPDATE só, então a linha que dispara primeiro já vê os irmãos.
      select string_agg(x.codigo, ', ' order by x.ordem_parada nulls last, x.codigo),
             case when count(*) > 1
                  then string_agg(x.codigo || ': ' || coalesce(x.endereco, 'Sem endereço'), '; '
                                  order by x.ordem_parada nulls last, x.codigo)
                  else coalesce(max(x.endereco), 'Sem endereço') end,
             case when count(*) > 1
                  then string_agg(x.codigo || ': ' || coalesce(x.referencia, 'Sem referência'), '; '
                                  order by x.ordem_parada nulls last, x.codigo)
                  else coalesce(max(x.referencia), 'Sem referência') end,
             case when count(*) > 1
                  then string_agg(x.codigo || ': ' || x.pagamento, '; '
                                  order by x.ordem_parada nulls last, x.codigo)
                  else max(x.pagamento) end,
             sum(x.valor)::int,
             count(*)::int,
             coalesce(sum(x.dinheiro), 0)::int
        into v_codigos, v_end, v_ref, v_pag, v_valor, v_qtd, v_dinheiro
        from (
          select p.codigo, p.ordem_parada,
                 (select nullif(concat_ws(', ', t.rua, case when not (public.endereco_ja_tem_bairro(t.rua, e.bairro)
                                                               or public.endereco_ja_tem_bairro(e.logradouro, e.bairro))
                                                           then nullif(trim(e.bairro), '') end), '')
                    from public.enderecos e
                   cross join lateral (select concat_ws(', ',
                           nullif(trim(concat_ws(' ', e.logradouro, e.numero)), ''),
                           nullif(trim(e.complemento), '')) as rua) t
                   where e.id = p.endereco_id and e.loja_id = p.loja_id) as endereco,
                 (select nullif(trim(e.referencia), '')
                    from public.enderecos e where e.id = p.endereco_id and e.loja_id = p.loja_id) as referencia,
                 (select z.valor_motoboy_centavos
                    from public.zonas_entrega z where z.id = p.zona_id and z.loja_id = p.loja_id) as valor,
                 case when p.forma_pagamento = 'dinheiro' then p.total_centavos else 0 end as dinheiro,
                 case p.forma_pagamento
                   when 'dinheiro' then case
                     when p.troco_para_centavos is not null and p.troco_para_centavos > p.total_centavos
                       then 'Dinheiro, cobrar ' || public.formatar_reais(p.total_centavos)
                            || ', troco para ' || public.formatar_reais(p.troco_para_centavos)
                            || ' (devolver ' || public.formatar_reais(p.troco_para_centavos - p.total_centavos) || ')'
                     else 'Dinheiro, sem troco, cobrar ' || public.formatar_reais(p.total_centavos) end
                   when 'credito' then 'Cartão de crédito na entrega, cobrar ' || public.formatar_reais(p.total_centavos)
                   when 'debito'  then 'Cartão de débito na entrega, cobrar ' || public.formatar_reais(p.total_centavos)
                   when 'pix'     then 'Pix (total ' || public.formatar_reais(p.total_centavos) || ')'
                   else 'Combine com a loja' end as pagamento
            from public.pedidos p
           where p.id = new.id
              or (new.corrida_id is not null and p.corrida_id = new.corrida_id
                  and p.loja_id = new.loja_id and p.motoboy_id = new.motoboy_id
                  and p.status in ('pronto', 'saiu_entrega'))
        ) x;
      if v_qtd > 1 and v_dinheiro > 0 then
        v_pag := v_pag || '; Dinheiro a devolver à loja no fim: ' || public.formatar_reais(v_dinheiro);
      end if;
      v_dedupe := case when new.corrida_id is not null
                       then 'corrida_motoboy:' || new.corrida_id || ':' || new.motoboy_id
                       else 'corrida_motoboy:' || new.id || ':' || new.motoboy_id end;
      v_payload := jsonb_build_object('tipo', 'template', 'template', 'corrida.motoboy', 'variaveis',
        jsonb_build_object(
          'pedido_codigo', v_codigos,
          'endereco', v_end,
          'referencia', v_ref,
          'pagamento', v_pag,
          'valor_motoboy', coalesce(public.formatar_reais(v_valor), 'A combinar')));
      insert into public.envios (loja_id, numero_whatsapp_id, motoboy_id, destinatario_hash, template_chave,
                                 payload, pedido_id, dedupe_chave)
      values (new.loja_id, v_numero, new.motoboy_id, v_motoboy_hash, 'corrida.motoboy', v_payload,
              new.id, v_dedupe)
      on conflict (numero_whatsapp_id, dedupe_chave) where dedupe_chave is not null do nothing;
    end if;
  end if;

  return new;
end;
$$;

-- Backfill do read-model: recalcula todo cliente que tem pedido cancelado.
select public.cliente_recalc_pedidos(cliente_id)
  from (select distinct cliente_id from public.pedidos
         where status = 'cancelado' and cliente_id is not null) x;

-- Fiado: UMA regra para a dívida. Fiado marcado, de pedido que não está em rascunho, em problema
-- nem cancelado. Pedido em problema não é dívida: sai da conta e volta se for reaberto.
-- A ficha do cliente, o caixa (Quem deve e Fiado marcado neste turno) e a baixa leem estas funções.
create or replace function public.fiado_pedidos(p_loja uuid, p_cliente uuid default null)
returns table (
  pedido_id uuid,
  cliente_id uuid,
  codigo text,
  total_centavos integer,
  fiado_em timestamptz,
  fiado_baixa_em timestamptz
)
language sql
stable
set search_path = public, pg_temp
as $$
  select p.id, p.cliente_id, p.codigo, p.total_centavos, p.fiado_em, p.fiado_baixa_em
    from public.pedidos p
   where p.loja_id = p_loja
     and p.fiado_em is not null
     and p.status not in ('rascunho', 'problema', 'cancelado')
     and (p_cliente is null or p.cliente_id = p_cliente)
$$;

create or replace function public.fiado_em_aberto(p_loja uuid, p_cliente uuid default null)
returns table (
  pedido_id uuid,
  cliente_id uuid,
  codigo text,
  total_centavos integer,
  fiado_em timestamptz
)
language sql
stable
set search_path = public, pg_temp
as $$
  select f.pedido_id, f.cliente_id, f.codigo, f.total_centavos, f.fiado_em
    from public.fiado_pedidos(p_loja, p_cliente) f
   where f.fiado_baixa_em is null
$$;

revoke all on function public.fiado_pedidos(uuid, uuid) from public;
revoke all on function public.fiado_em_aberto(uuid, uuid) from public;
grant execute on function public.fiado_pedidos(uuid, uuid) to whaviso_api;
grant execute on function public.fiado_em_aberto(uuid, uuid) to whaviso_api;

commit;
