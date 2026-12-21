-- Conta a pagar sem credor cadastrado (aluguel, luz, conta avulsa): o credor passa a ser opcional.
-- credor_tipo sem valor significa "sem credor cadastrado", e então nenhuma das duas FKs vem preenchida.
-- `para_quem` é o texto livre ("Para quem") que a tela mostra no lugar do nome do credor.
-- Vale para a conta e para a conta fixa que repete (a repetição copia o texto).

alter table public.contas_pagar alter column credor_tipo drop not null;
alter table public.contas_pagar add column para_quem text;
alter table public.contas_pagar add constraint contas_pagar_para_quem_tam
  check (para_quem is null or char_length(para_quem) between 1 and 120);
alter table public.contas_pagar drop constraint contas_pagar_credor_coerente;
alter table public.contas_pagar add constraint contas_pagar_credor_coerente check (
  (credor_tipo is null       and fornecedor_id is null     and pessoa_id is null) or
  (credor_tipo = 'fornecedor' and fornecedor_id is not null and pessoa_id is null and para_quem is null) or
  (credor_tipo = 'pessoa'     and pessoa_id    is not null and fornecedor_id is null and para_quem is null)
);

alter table public.contas_pagar_recorrentes alter column credor_tipo drop not null;
alter table public.contas_pagar_recorrentes add column para_quem text;
alter table public.contas_pagar_recorrentes add constraint contas_rec_para_quem_tam
  check (para_quem is null or char_length(para_quem) between 1 and 120);
alter table public.contas_pagar_recorrentes drop constraint contas_rec_credor_coerente;
alter table public.contas_pagar_recorrentes add constraint contas_rec_credor_coerente check (
  (credor_tipo is null       and fornecedor_id is null     and pessoa_id is null) or
  (credor_tipo = 'fornecedor' and fornecedor_id is not null and pessoa_id is null and para_quem is null) or
  (credor_tipo = 'pessoa'     and pessoa_id    is not null and fornecedor_id is null and para_quem is null)
);
