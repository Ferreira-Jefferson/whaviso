-- A loja escolhe como a entrega é cobrada quando tem zona por bairro e zona por raio ou polígono
-- (kenji-l7-bairro-raio). Antes o bairro cadastrado vencia sempre. 'bairro' mantém esse comportamento
-- e é o padrão; 'distancia' faz o raio e o polígono vencerem o bairro.
-- Só acrescenta: coluna com default. whaviso_api já tem update em lojas e whaviso_atendente lê (0002).
alter table public.lojas
  add column zona_cobranca text not null default 'bairro'
  constraint lojas_zona_cobranca_valida check (zona_cobranca in ('bairro', 'distancia'));
