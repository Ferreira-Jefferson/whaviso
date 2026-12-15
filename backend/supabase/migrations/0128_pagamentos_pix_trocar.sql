-- Trocar a chave Pix da loja passa a ser coisa só do dono (relatório kenji-r4-002).
-- Antes, `pagamentos:gerir` deixava a gerente cadastrar uma chave nova e desviar o dinheiro da loja.
-- A nova chave `pagamentos:pix_trocar` vale só para o dono por padrão. Ver a chave mascarada,
-- cobrar, conciliar e cancelar continuam em `pagamentos:ver` e `pagamentos:gerir`.
-- Só acrescenta: upsert idempotente, sem sobrescrever o que o admin editou na grade.
-- Paridade com apps/api/src/shared/tenant/catalogo.ts conferida por teste.

insert into public.permissoes (chave, escopo, rotulo, ordem) values
  ('pagamentos:pix_trocar', 'loja', 'Cadastrar ou trocar a chave Pix da loja', 555)
on conflict (chave) do nothing;

insert into public.papel_permissoes (escopo, papel, permissao_chave, permitido)
select 'loja', p.papel, 'pagamentos:pix_trocar', (p.papel = 'dono')
  from (values ('convidado'), ('atendente'), ('gerente'), ('dono')) as p(papel)
on conflict (escopo, papel, permissao_chave) do nothing;
