-- Conta fixa que repete a cada 15 dias (boleto de fornecedor quinzenal, patricia-l8-quinzenal).
-- Só acrescenta: a repetição existente é 'mensal' por padrão e o código antigo segue valendo.
alter table public.contas_pagar_recorrentes
  add column periodo text not null default 'mensal',
  add constraint contas_rec_periodo_valido check (periodo in ('mensal', 'quinzenal'));
