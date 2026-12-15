-- Semente do laboratório de personas (só no banco local do laboratório, nunca no cloud).
-- Cria a operadora da equipe Whaviso que aprova o acesso das personas pela tela
-- /plataforma/acessos-login, como a equipe faz em produção. As personas NÃO entram aqui:
-- elas passam pelo ciclo real (aprovação do e-mail, login, criar conta, criar loja).
insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-4000-8000-00000000f001', 'operadora@whaviso.lab',
        '{"full_name":"Operadora Whaviso","name":"Operadora Whaviso"}'::jsonb)
on conflict (id) do nothing;

insert into auth.identities (id, user_id, provider, identity_data)
values ('google-00000000-0000-4000-8000-00000000f001', '00000000-0000-4000-8000-00000000f001', 'google',
        '{"email":"operadora@whaviso.lab","name":"Operadora Whaviso"}'::jsonb)
on conflict do nothing;

insert into public.operadores (user_id, nome, papel, ativo)
values ('00000000-0000-4000-8000-00000000f001', 'Operadora Whaviso', 'admin', true)
on conflict (user_id) do update set papel = 'admin', ativo = true;
