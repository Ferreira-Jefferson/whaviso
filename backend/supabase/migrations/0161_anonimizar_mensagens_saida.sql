-- LGPD: anonimizar o cliente também limpa o texto das mensagens de SAÍDA da conversa dele (loja ou IA),
-- que podem citar o nome ou o endereço (helena-l12-lgpd-saida). Mesma função da migration 0155, sem
-- grant novo: a api segue sem UPDATE em mensagens. As linhas ficam; só o texto vira neutro.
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
       and m.direcao in ('entrada', 'saida')
    returning 1
  )
  select count(*)::int from alvo
$$;
