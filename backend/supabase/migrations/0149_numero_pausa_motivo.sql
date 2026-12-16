-- Pausa de número com rastro: motivo, autor e data. Quem lê a tela sabe por que o número parou.
-- As colunas ficam nulas enquanto o número não está pausado: reativar ou remover limpa tudo.
-- A api já tem update na tabela (0003); o zap não escreve nestas colunas.
alter table public.numeros_whatsapp
  add column pausado_motivo text,
  add column pausado_por_user_id uuid,
  add column pausado_por_nome text,
  add column pausado_em timestamptz,
  add constraint numeros_pausa_motivo_tam check (pausado_motivo is null or char_length(pausado_motivo) between 3 and 200);
