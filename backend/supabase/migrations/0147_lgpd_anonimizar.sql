-- Fluxo de LGPD no console (relatório helena-r8v-44): a operadora anonimiza o cliente final
-- (titular) a pedido. A chave `lgpd:anonimizar` vale para o operador e o admin por padrão;
-- convidado, suporte e financeiro não anonimizam. O admin ajusta pela grade.
-- Só acrescenta: upsert idempotente, sem sobrescrever o que o admin editou.
-- Paridade com apps/api/src/shared/tenant/catalogo.ts conferida por teste.

insert into public.permissoes (chave, escopo, rotulo, ordem) values
  ('lgpd:anonimizar', 'console', 'Anonimizar cliente a pedido do titular (LGPD)', 200)
on conflict (chave) do nothing;

insert into public.papel_permissoes (escopo, papel, permissao_chave, permitido)
select 'console', p.papel, 'lgpd:anonimizar', (p.papel in ('operador', 'admin'))
  from (values ('convidado'), ('suporte'), ('financeiro'), ('operador'), ('admin')) as p(papel)
on conflict (escopo, papel, permissao_chave) do nothing;
