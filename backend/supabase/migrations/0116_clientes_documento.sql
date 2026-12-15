-- CPF ou CNPJ do cliente, para a nota fiscal. Antes o documento era digitado a cada emissão e
-- não ficava em lugar nenhum; quem compra como empresa (kit festa, encomenda do escritório)
-- precisava repetir o CNPJ toda vez.
--   documento_cifrado: o número (só dígitos), cifrado com a MASTER_KEY como o telefone. Nunca sai em claro.
--   documento_resumo: texto para a tela ("CPF final 4725"), sem expor o número inteiro.
-- Colunas nullable: cliente sem documento segue valendo (nota para consumidor não identificado).

alter table public.clientes add column documento_cifrado bytea;
alter table public.clientes add column documento_resumo text;
alter table public.clientes
  add constraint clientes_documento_coerente
  check ((documento_cifrado is null) = (documento_resumo is null));
