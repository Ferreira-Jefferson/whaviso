-- Conectar e reconectar o número de WhatsApp passam a ser coisa do dono (relatório kenji-r3-007).
-- Antes, `numeros_whatsapp:gerir` deixava a gerente abrir o Embedded Signup e trocar o número da
-- loja. A nova chave `numeros_whatsapp:conectar` vale só para o dono por padrão (como
-- `canais:configurar`). Pausar e reativar continuam em `numeros_whatsapp:gerir`.
-- Só acrescenta: upsert idempotente, sem sobrescrever o que o admin editou na grade.
-- Paridade com apps/api/src/shared/tenant/catalogo.ts conferida por teste.

insert into public.permissoes (chave, escopo, rotulo, ordem) values
  ('numeros_whatsapp:conectar', 'loja', 'Conectar e reconectar o número de WhatsApp da loja', 590)
on conflict (chave) do nothing;

insert into public.papel_permissoes (escopo, papel, permissao_chave, permitido)
select 'loja', p.papel, 'numeros_whatsapp:conectar', (p.papel = 'dono')
  from (values ('convidado'), ('atendente'), ('gerente'), ('dono')) as p(papel)
on conflict (escopo, papel, permissao_chave) do nothing;
