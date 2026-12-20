-- Cliente suspeito: a loja marca quem já tentou golpe (comprovante de outro dia, endereço alheio).
-- O painel mostra o alerta e o robô passa a conversa para uma pessoa na 1ª mensagem.
-- Os grants de tabela de 0006 (api e atendente) já cobrem as colunas novas.
begin;

alter table public.clientes
  add column suspeito boolean not null default false,
  add column suspeito_motivo text,
  add column suspeito_em timestamptz,
  add column suspeito_por uuid;

alter table public.clientes
  add constraint clientes_suspeito_motivo_tam
  check (suspeito_motivo is null or char_length(suspeito_motivo) <= 280);

commit;
