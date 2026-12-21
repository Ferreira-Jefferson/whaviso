-- Aviso da corrida ao motoboy: o gatilho só enfileira. O zap monta o texto na hora de enviar,
-- com a mesma regra do link do motoboy (fiado nunca diz "cobrar"). Uma regra só, em um lugar.
begin;

-- Dados dos pedidos da corrida de um envio, para o zap montar o texto. O zap não lê pedidos direto.
create or replace function public.corrida_para_aviso(p_envio uuid)
returns table (
  codigo text,
  ordem_parada integer,
  logradouro text,
  numero text,
  complemento text,
  bairro text,
  referencia text,
  valor_motoboy_centavos integer,
  forma_pagamento text,
  total_centavos integer,
  troco_para_centavos integer,
  situacao_pagamento text,
  falta_receber_centavos integer,
  troco_centavos integer,
  dinheiro_com_motoboy_centavos integer
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.codigo::text, p.ordem_parada::integer,
         e.logradouro::text, e.numero::text, e.complemento::text, e.bairro::text, e.referencia::text,
         coalesce(p.valor_motoboy_centavos, z.valor_motoboy_centavos)::integer,
         p.forma_pagamento::text, p.total_centavos::integer, p.troco_para_centavos::integer,
         dn.situacao_pagamento, dn.falta_receber_centavos, dn.troco_centavos, dn.dinheiro_com_motoboy_centavos
    from public.envios v
    join public.pedidos a on a.id = v.pedido_id and a.loja_id = v.loja_id
    join public.pedidos p on p.loja_id = a.loja_id
                         and (p.id = a.id
                              or (a.corrida_id is not null and p.corrida_id = a.corrida_id
                                  and p.motoboy_id = a.motoboy_id
                                  and p.status in ('pronto', 'saiu_entrega')))
    left join public.enderecos e on e.id = p.endereco_id and e.loja_id = p.loja_id
    left join public.zonas_entrega z on z.id = p.zona_id and z.loja_id = p.loja_id
   cross join lateral public.dinheiro_do_pedido(p) dn
   where v.id = p_envio and v.motoboy_id is not null
   order by p.ordem_parada nulls last, p.codigo
$$;
revoke all on function public.corrida_para_aviso(uuid) from public;
grant execute on function public.corrida_para_aviso(uuid) to whaviso_zap;

-- O gatilho só enfileira a corrida (sem montar texto). Resto da função: versão da 0166.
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
  v_envio uuid;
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

  -- 2) Motoboy: a corrida sai quando o pedido sai para entrega. Só enfileira: o zap lê os pedidos
  -- da corrida (corrida_para_aviso) e monta as variáveis na hora de enviar.
  if new.status = 'saiu_entrega' and new.motoboy_id is not null then
    select m.telefone_hash, public.telefone_cifrado_motoboy(m.id) is not null
      into v_motoboy_hash, v_tem_fone
      from public.motoboys m where m.id = new.motoboy_id and m.loja_id = new.loja_id;
    v_numero := coalesce(
      new.numero_whatsapp_id,
      (select n.id from public.numeros_whatsapp n
        where n.loja_id = new.loja_id and n.status = 'conectado' order by n.criado_em limit 1));

    if coalesce(v_tem_fone, false) and v_numero is not null then
      -- Um aviso por corrida (o despacho move todos os pedidos num UPDATE só).
      v_dedupe := case when new.corrida_id is not null
                       then 'corrida_motoboy:' || new.corrida_id || ':' || new.motoboy_id
                       else 'corrida_motoboy:' || new.id || ':' || new.motoboy_id end;
      v_payload := jsonb_build_object('tipo', 'template', 'template', 'corrida.motoboy',
                                      'variaveis', '{}'::jsonb);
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

-- Depois da saída: fiado marcado ou cancelamento/problema avisa o motoboy com um texto curto.
-- O texto só sai com a janela de 24h aberta; o motoboy não tem conversa, então o zap
-- guarda o envio como fora_da_janela quando não há janela (sem template novo, sem reenvio).
create or replace function public.pedido_avisa_motoboy_mudanca()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_motivo text;
  v_texto text;
  v_numero uuid;
  v_hash text;
  v_tem_fone boolean;
begin
  if new.motoboy_id is null then
    return new;
  end if;
  if old.fiado_em is null and new.fiado_em is not null and new.status = 'saiu_entrega' then
    v_motivo := 'fiado';
    v_texto := 'Pedido ' || new.codigo || ' virou fiado. Não cobre o cliente na porta.';
  elsif old.status = 'saiu_entrega' and new.status in ('cancelado', 'problema') then
    v_motivo := new.status;
    v_texto := 'Pedido ' || new.codigo || ' foi '
               || case new.status when 'cancelado' then 'cancelado' else 'marcado com problema' end
               || '. Não entregue e fale com a loja.';
  else
    return new;
  end if;

  select m.telefone_hash, public.telefone_cifrado_motoboy(m.id) is not null
    into v_hash, v_tem_fone
    from public.motoboys m where m.id = new.motoboy_id and m.loja_id = new.loja_id;
  v_numero := coalesce(
    new.numero_whatsapp_id,
    (select n.id from public.numeros_whatsapp n
      where n.loja_id = new.loja_id and n.status = 'conectado' order by n.criado_em limit 1));

  if coalesce(v_tem_fone, false) and v_numero is not null then
    insert into public.envios (loja_id, numero_whatsapp_id, motoboy_id, destinatario_hash, template_chave,
                               payload, pedido_id, dedupe_chave)
    values (new.loja_id, v_numero, new.motoboy_id, v_hash, null,
            jsonb_build_object('tipo', 'texto', 'texto', v_texto), new.id,
            'corrida_aviso:' || new.id || ':' || v_motivo)
    on conflict (numero_whatsapp_id, dedupe_chave) where dedupe_chave is not null do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_pedido_avisa_motoboy_mudanca on public.pedidos;
create trigger trg_pedido_avisa_motoboy_mudanca
  after update of status, fiado_em on public.pedidos
  for each row
  when (old.status is distinct from new.status or old.fiado_em is distinct from new.fiado_em)
  execute function public.pedido_avisa_motoboy_mudanca();

-- O corte do bairro repetido saiu do gatilho: ninguém mais usa a função.
drop function if exists public.endereco_ja_tem_bairro(text, text);

commit;
