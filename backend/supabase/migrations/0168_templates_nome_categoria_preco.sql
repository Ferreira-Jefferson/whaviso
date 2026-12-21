-- Template com nome legível, categoria da Meta e preço estimado por mensagem, como dado.
-- Antes o front derivava o nome da chave e filtrava pelo prefixo "camp.".
alter table public.templates
  add column nome_legivel text,
  add column categoria_meta text not null default 'UTILITY',
  add column preco_envio_centavos integer,
  add constraint templates_categoria_meta check (categoria_meta in ('MARKETING', 'UTILITY', 'AUTHENTICATION')),
  add constraint templates_preco_envio check (preco_envio_centavos is null or preco_envio_centavos >= 0);

-- Backfill: camp.* é divulgação (MARKETING); auth.* é AUTHENTICATION; o resto segue UTILITY.
update public.templates set categoria_meta = 'MARKETING' where chave like 'camp.%';
update public.templates set categoria_meta = 'AUTHENTICATION' where chave like 'auth.%';

-- Nome legível inicial (a coluna fica opcional: template de sistema sem nome usa o nome_meta): a chave sem prefixo, com espaços e primeira letra maiúscula.
update public.templates
   set nome_legivel = upper(left(replace(regexp_replace(chave, '^[a-z]+[.]', ''), '_', ' '), 1))
                      || substr(replace(regexp_replace(chave, '^[a-z]+[.]', ''), '_', ' '), 2)
 where nome_legivel is null;
