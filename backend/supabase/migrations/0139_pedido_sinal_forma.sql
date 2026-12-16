-- Forma e data do sinal registrado à mão na encomenda.
--
-- O caixa precisa contar o sinal no dia e na forma em que entrou (dinheiro, Pix, cartão), e só o
-- restante na entrega. Antes, pedidos.sinal_centavos não guardava a forma: o total do pedido entrava
-- na gaveta no dia da entrega, na forma do pedido, mesmo com sinal em dinheiro recebido antes.
--
--  - sinal_forma: forma do sinal registrado à mão. NULL = sinal antigo, sem forma (o caixa segue
--    como antes: tudo na entrega) ou sinal que veio só de cobrança Pix (conta pela tabela pagamentos).
--  - sinal_em: instante em que o dono registrou o sinal. Vem junto com sinal_forma.
--
-- Aditivo: coluna nova, nulável. whaviso_api já tem select/insert/update em nível de tabela
-- em pedidos (0005), o que cobre as colunas novas.

alter table public.pedidos
  add column if not exists sinal_forma text
    check (sinal_forma is null or sinal_forma in ('dinheiro', 'credito', 'debito', 'pix', 'outro')),
  add column if not exists sinal_em timestamptz;

alter table public.pedidos
  add constraint pedidos_sinal_forma_com_data check ((sinal_forma is null) = (sinal_em is null));
