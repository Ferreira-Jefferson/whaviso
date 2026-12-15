-- Conta fixa que repete todo mês (aluguel, gás, boleto). O dono lança uma vez e o sistema cria a
-- conta de cada mês (patricia-r5-001). A regra de repetição é um cadastro próprio; cada mês vira uma
-- linha normal em contas_pagar, ligada por recorrencia_id. Só acrescenta: o código antigo segue
-- funcionando. Data de negócio em America/Sao_Paulo. Sem DELETE: parar de repetir é ativo = false.

create table public.contas_pagar_recorrentes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  credor_tipo credor_tipo not null,
  fornecedor_id uuid references public.fornecedores (id),
  pessoa_id uuid references public.pessoas (id),
  descricao text not null,
  valor_centavos integer not null,
  dia_do_mes smallint not null,                 -- 1..31; mês curto usa o último dia
  inicio date not null,                         -- vencimento da primeira conta (dia de negócio)
  ativo boolean not null default true,
  parou_em timestamptz,
  criado_por_user_id uuid references auth.users (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint contas_rec_valor_positivo check (valor_centavos > 0),
  constraint contas_rec_dia_valido check (dia_do_mes between 1 and 31),
  constraint contas_rec_credor_coerente check (
    (credor_tipo = 'fornecedor' and fornecedor_id is not null and pessoa_id is null) or
    (credor_tipo = 'pessoa'     and pessoa_id    is not null and fornecedor_id is null)
  )
);
create index contas_rec_loja_ativo on public.contas_pagar_recorrentes (loja_id) where ativo;

create trigger trg_contas_rec_atualizado_em before update on public.contas_pagar_recorrentes
  for each row execute function public.tocar_atualizado_em();

alter table public.contas_pagar add column recorrencia_id uuid references public.contas_pagar_recorrentes (id);
create index contas_pagar_recorrencia on public.contas_pagar (recorrencia_id) where recorrencia_id is not null;

alter table public.contas_pagar_recorrentes enable row level security;
grant select, insert, update on public.contas_pagar_recorrentes to whaviso_api;
create policy api_contas_rec on public.contas_pagar_recorrentes for all to whaviso_api using (true) with check (true);
