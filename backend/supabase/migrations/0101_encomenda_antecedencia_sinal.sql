-- Encomenda: antecedencia minima por loja e sinal no pedido.
--
-- Regra do dono: "so aceito encomenda com 48 h de antecedencia e cobro 50% de sinal no Pix".
--  - agendamento_config.antecedencia_min_horas: quanto antes (em horas) um pedido agendado precisa ser
--    feito. NULL = sem minimo (comportamento de sempre).
--  - agendamento_config.sinal_percentual: percentual do total cobrado como sinal em pedido agendado.
--    NULL ou 0 = sem sinal.
--  - pedidos.sinal_centavos: valor do sinal ja recebido (o saldo e total - sinal, calculado na tela).
--
-- Aditivo: nao muda a maquina de estados nem as constraints existentes. whaviso_api ja tem
-- select/insert/update em nivel de tabela nas duas (0005, 0060), o que cobre as colunas novas.

alter table public.agendamento_config
  add column if not exists antecedencia_min_horas integer,
  add column if not exists sinal_percentual integer;

alter table public.agendamento_config
  add constraint agendamento_antecedencia_valida
    check (antecedencia_min_horas is null or antecedencia_min_horas between 0 and 720),
  add constraint agendamento_sinal_valido
    check (sinal_percentual is null or sinal_percentual between 0 and 100);

alter table public.pedidos
  add column if not exists sinal_centavos integer not null default 0;

alter table public.pedidos
  add constraint pedidos_sinal_nao_negativo check (sinal_centavos >= 0);
