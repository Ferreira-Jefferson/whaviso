-- Nome do membro: gravado no aceite do convite, a partir do perfil do login (Google ou
-- metadados do Supabase Auth). A lista da equipe mostra o nome e deixa o e-mail como apoio.
-- O role whaviso_api não lê o schema auth; a função estreita abaixo expõe só o nome do perfil.
-- Idempotente.

alter table public.membros add column if not exists nome text;

create or replace function public.plataforma_auth_nome(p_user_ids uuid[])
returns table (user_id uuid, nome text)
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select u.id,
         nullif(btrim(coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name')), '')
    from auth.users u
   where u.id = any(p_user_ids)
$$;

revoke all on function public.plataforma_auth_nome(uuid[]) from public;
grant execute on function public.plataforma_auth_nome(uuid[]) to whaviso_api;

-- Membros que já existem recebem o nome que o perfil já tem.
update public.membros m
   set nome = n.nome
  from public.plataforma_auth_nome(array(select distinct user_id from public.membros)) n
 where n.user_id = m.user_id and n.nome is not null and m.nome is null;
