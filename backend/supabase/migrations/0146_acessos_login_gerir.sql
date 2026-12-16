-- Aprovar logins passa a ser coisa só do admin da plataforma (relatório helena-r8v-43).
-- Antes, a tela "Logins" usava `cobranca:gerir`, e financeiro e operador aprovavam e-mails sem constar
-- no mapa de papéis. Quem aprova decide quem cria conta, então a chave nova `acessos_login:gerir`
-- vale só para o admin por padrão. O admin pode delegar pela grade, se quiser.
-- Só acrescenta: upsert idempotente, sem sobrescrever o que o admin editou na grade.
-- Paridade com apps/api/src/shared/tenant/catalogo.ts conferida por teste.

insert into public.permissoes (chave, escopo, rotulo, ordem) values
  ('acessos_login:gerir', 'console', 'Aprovar e revogar logins (e-mails que podem criar conta)', 190)
on conflict (chave) do nothing;

insert into public.papel_permissoes (escopo, papel, permissao_chave, permitido)
select 'console', p.papel, 'acessos_login:gerir', (p.papel = 'admin')
  from (values ('convidado'), ('suporte'), ('financeiro'), ('operador'), ('admin')) as p(papel)
on conflict (escopo, papel, permissao_chave) do nothing;
