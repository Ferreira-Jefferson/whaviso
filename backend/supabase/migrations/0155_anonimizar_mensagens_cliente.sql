-- LGPD: anonimizar o cliente também limpa o texto que ele digitou nas conversas.
-- A api não tem UPDATE em mensagens (registro imutável). Esta função faz só isto: troca o texto das
-- mensagens de ENTRADA do cliente por texto neutro (conteudo, transcricao, midia_ref). As linhas ficam.
-- security definer + execute só para whaviso_api = o menor grant possível, sem abrir UPDATE na tabela.
create or replace function public.anonimizar_mensagens_cliente(p_loja_id uuid, p_cliente_id uuid)
returns integer
language sql
security definer
set search_path = public, pg_temp
as $$
  with alvo as (
    update public.mensagens m
       set conteudo = case when m.conteudo is null then null else '[removido (LGPD)]' end,
           transcricao = null,
           midia_ref = null
      from public.conversas c
     where c.id = m.conversa_id
       and c.loja_id = p_loja_id
       and c.cliente_id = p_cliente_id
       and m.loja_id = p_loja_id
       and m.direcao = 'entrada'
    returning 1
  )
  select count(*)::int from alvo
$$;

revoke all on function public.anonimizar_mensagens_cliente(uuid, uuid) from public;
grant execute on function public.anonimizar_mensagens_cliente(uuid, uuid) to whaviso_api;
