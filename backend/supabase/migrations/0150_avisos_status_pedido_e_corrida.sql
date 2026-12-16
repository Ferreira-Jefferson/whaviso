-- Avisos de status do pedido ao cliente e corrida ao motoboy pelo WhatsApp (cida-r8v-02, cida-r8v-05,
-- diego-r8v-36). O atendente promete "Avisamos por aqui quando começar o preparo", mas nenhum caminho
-- que muda o status (tela, lote, despacho, corrida) enfileirava o aviso. Um trigger em pedidos cobre
-- todos os caminhos de uma vez e enfileira na outbox `envios`, que o zap drena.
--
-- Cliente: dentro da janela de 24h da conversa o aviso sai como texto livre; fora dela, como template,
-- só se houver template ativo da chave (senão não enfileira: o envio falharia fora da janela).
-- Motoboy: ele não tem conversa aberta, então a corrida sempre sai como template `corrida.motoboy`.
-- `envios.motoboy_id` diz quem recebe; o zap resolve o telefone por função definer (sem ampliar grant).

-- Destinatário alternativo: o motoboy. Nunca os dois ao mesmo tempo.
alter table public.envios add column motoboy_id uuid references public.motoboys (id);
alter table public.envios add constraint envios_um_destinatario
  check (not (cliente_id is not null and motoboy_id is not null));
create index envios_motoboy on public.envios (motoboy_id) where motoboy_id is not null;

-- Telefone cifrado do motoboy: o da pessoa (cadastro atual) ou o legado da própria linha.
create or replace function public.telefone_cifrado_motoboy(p_motoboy_id uuid)
returns bytea
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(p.telefone_cifrado, m.telefone_cifrado)
    from public.motoboys m
    left join public.pessoas p on p.id = m.pessoa_id and p.loja_id = m.loja_id
   where m.id = p_motoboy_id
$$;
revoke all on function public.telefone_cifrado_motoboy(uuid) from public;
grant execute on function public.telefone_cifrado_motoboy(uuid) to whaviso_zap;

-- Coerência de tenant no claim do zap: o motoboy tem que ser da mesma loja do envio.
create or replace function public.motoboy_da_loja(p_motoboy_id uuid, p_loja_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.motoboys m where m.id = p_motoboy_id and m.loja_id = p_loja_id)
$$;
revoke all on function public.motoboy_da_loja(uuid, uuid) from public;
grant execute on function public.motoboy_da_loja(uuid, uuid) to whaviso_zap;

-- Templates novos (nascem pendentes e inativos; a aprovação na Meta ativa).
insert into public.templates (loja_id, chave, nome_meta, conteudo, variaveis, status_meta, ativo) values
  (null, 'pedido.pronto', 'pedido_pronto',
   '{"texto":"O pedido {{1}} está pronto para retirada. Pode vir buscar."}'::jsonb,
   '["pedido_codigo"]'::jsonb, 'pendente', false),
  (null, 'corrida.motoboy', 'corrida_motoboy',
   '{"texto":"Nova entrega, pedido {{1}}. Endereço: {{2}}. Referência: {{3}}. Pagamento: {{4}}. Valor da entrega para você: {{5}}."}'::jsonb,
   '["pedido_codigo","endereco","referencia","pagamento","valor_motoboy"]'::jsonb, 'pendente', false)
on conflict (nome_meta, versao) where loja_id is null
do update set chave = excluded.chave, conteudo = excluded.conteudo, variaveis = excluded.variaveis;

-- Valor em reais para o texto ("R$ 12,50").
create or replace function public.formatar_reais(p_centavos integer)
returns text
language sql
immutable
as $$
  select 'R$ ' || replace(to_char(p_centavos / 100.0, 'FM999999990.00'), '.', ',')
$$;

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

    if v_texto is not null and v_ultima is not null and v_ultima > now() - interval '24 hours' then
      v_payload := jsonb_build_object('tipo', 'texto', 'texto', replace(v_texto, '{{1}}', new.codigo));
      insert into public.envios (loja_id, numero_whatsapp_id, cliente_id, destinatario_hash, template_chave,
                                 payload, pedido_id, conversa_id, dedupe_chave)
      values (new.loja_id, new.numero_whatsapp_id, new.cliente_id, v_hash, null, v_payload,
              new.id, new.conversa_id, 'pedido_status:' || new.id || ':' || new.status)
      on conflict (numero_whatsapp_id, dedupe_chave) where dedupe_chave is not null do nothing;
    elsif v_ativo then
      v_payload := jsonb_build_object('tipo', 'template', 'template', v_chave,
                                      'variaveis', jsonb_build_object('pedido_codigo', new.codigo));
      insert into public.envios (loja_id, numero_whatsapp_id, cliente_id, destinatario_hash, template_chave,
                                 payload, pedido_id, conversa_id, dedupe_chave)
      values (new.loja_id, new.numero_whatsapp_id, new.cliente_id, v_hash, v_chave, v_payload,
              new.id, new.conversa_id, 'pedido_status:' || new.id || ':' || new.status)
      on conflict (numero_whatsapp_id, dedupe_chave) where dedupe_chave is not null do nothing;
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
      select nullif(concat_ws(', ',
               nullif(trim(concat_ws(' ', e.logradouro, e.numero)), ''),
               nullif(trim(e.complemento), ''), nullif(trim(e.bairro), '')), ''),
             nullif(trim(e.referencia), '')
        into v_end, v_ref
        from public.enderecos e where e.id = new.endereco_id and e.loja_id = new.loja_id;
      select z.valor_motoboy_centavos into v_valor
        from public.zonas_entrega z where z.id = new.zona_id and z.loja_id = new.loja_id;
      v_pag := case new.forma_pagamento
        when 'dinheiro' then case
          when new.troco_para_centavos is not null and new.troco_para_centavos > new.total_centavos
            then 'Dinheiro, troco para ' || public.formatar_reais(new.troco_para_centavos)
                 || ' (devolver ' || public.formatar_reais(new.troco_para_centavos - new.total_centavos) || ')'
          else 'Dinheiro, sem troco' end
        when 'credito' then 'Cartão de crédito na entrega'
        when 'debito'  then 'Cartão de débito na entrega'
        when 'pix'     then 'Pix'
        else 'Combine com a loja' end;
      v_payload := jsonb_build_object('tipo', 'template', 'template', 'corrida.motoboy', 'variaveis',
        jsonb_build_object(
          'pedido_codigo', new.codigo,
          'endereco', coalesce(v_end, 'Sem endereço'),
          'referencia', coalesce(v_ref, 'Sem referência'),
          'pagamento', v_pag,
          'valor_motoboy', coalesce(public.formatar_reais(v_valor), 'A combinar')));
      insert into public.envios (loja_id, numero_whatsapp_id, motoboy_id, destinatario_hash, template_chave,
                                 payload, pedido_id, dedupe_chave)
      values (new.loja_id, v_numero, new.motoboy_id, v_motoboy_hash, 'corrida.motoboy', v_payload,
              new.id, 'corrida_motoboy:' || new.id || ':' || new.motoboy_id)
      on conflict (numero_whatsapp_id, dedupe_chave) where dedupe_chave is not null do nothing;
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_pedido_enfileira_avisos
  after update of status on public.pedidos
  for each row
  when (old.status is distinct from new.status)
  execute function public.pedido_enfileira_avisos();
