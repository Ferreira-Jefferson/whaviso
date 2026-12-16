-- Remover a chave Pix da loja SEM DELETE (SEC-030: tabela de negócio muda de estado).
-- A linha de `loja_pix` continua; `removida_em` marca a chave como fora de uso e `removida_por`
-- guarda o user_id de quem removeu. Cadastrar outra chave limpa as duas colunas (a api faz no upsert).
-- Aditivo: o código antigo ignora as colunas. Os grants de select/insert/update da api em
-- `loja_pix` são no nível da tabela (0008) e já cobrem as colunas novas.
alter table public.loja_pix
  add column if not exists removida_em timestamptz,
  add column if not exists removida_por uuid;

alter table public.loja_pix
  drop constraint if exists loja_pix_removida_par;
alter table public.loja_pix
  add constraint loja_pix_removida_par
  check ((removida_em is null) = (removida_por is null));

comment on column public.loja_pix.removida_em is
  'Quando o dono removeu a chave. Não nulo = loja sem chave Pix ativa (cobrança e atendente não usam).';
comment on column public.loja_pix.removida_por is
  'user_id de quem removeu a chave Pix.';

-- O atendente decide se oferece Pix lendo só este estado (SELECT por coluna, como em 0058).
grant select (removida_em) on public.loja_pix to whaviso_atendente;
