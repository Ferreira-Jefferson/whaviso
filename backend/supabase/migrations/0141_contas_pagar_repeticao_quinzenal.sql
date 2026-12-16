-- Conta fixa que repete a cada 15 dias (boleto de fornecedor quinzenal, patricia-l8-quinzenal).
-- Só acrescenta: a repetição existente é 'mensal' por padrão e o código antigo segue valendo.
alter table public.contas_pagar_recorrentes
  add column periodo text not null default 'mensal',
  add constraint contas_rec_periodo_valido check (periodo in ('mensal', 'quinzenal'));

-- Cancelar nota fiscal emitida (patricia-l8-cancelar-nota). A nota não some: o documento muda de
-- estado para 'cancelado' e guarda quando e por quê. Só acrescenta (coluna nula, status novo).
alter table public.documentos_fiscais drop constraint documentos_fiscais_status;
alter table public.documentos_fiscais add constraint documentos_fiscais_status
  check (status in ('pendente', 'emitido', 'erro', 'cancelado'));
alter table public.documentos_fiscais
  add column cancelado_em timestamptz,
  add column cancelamento_motivo text,
  add constraint documentos_fiscais_cancelamento_motivo_tam
    check (cancelamento_motivo is null or char_length(cancelamento_motivo) between 15 and 255);
grant update (cancelado_em, cancelamento_motivo) on public.documentos_fiscais to whaviso_api;
