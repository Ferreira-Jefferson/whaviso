-- Convite de equipe por e-mail (tela "Equipe"): o convite passa a guardar o e-mail de quem foi
-- convidado. Motivos:
--   1. o aceite confere que o e-mail logado e o do convite (o link sozinho nao serve a outra pessoa);
--   2. o convite libera o e-mail na allowlist de login (acessos_permitidos, 0082), senao a gerente
--      e barrada em /entrar antes de chegar a tela de aceite;
--   3. um convite de varias lojas vira um convite por loja com o mesmo e-mail, aceitos juntos.
-- Coluna nullable: convites antigos (so link) seguem validos.

alter table public.convites add column email text;
alter table public.convites
  add constraint convites_email_fmt
  check (email is null or email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');

-- Busca dos irmaos de um convite (mesmo e-mail, mesma conta) e da lista de pendentes.
create index convites_conta_email on public.convites (conta_id, lower(email))
  where email is not null and aceito_em is null and revogado_em is null;
