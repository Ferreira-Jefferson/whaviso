-- O zap preenche o nome do perfil do WhatsApp num cliente que já existe e ainda não tem nome.
-- O privilégio é só na coluna nome: o zap continua sem UPDATE no resto de clientes.
-- A regra "nunca sobrescrever nome digitado" fica no WHERE do UPDATE (apps/zap, webhook_whatsapp/repo.ts).
grant update (nome) on public.clientes to whaviso_zap;
