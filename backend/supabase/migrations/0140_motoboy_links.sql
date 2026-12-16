-- Link só de leitura do motoboy (diego-l8-motoboy-sem-acesso). O motoboy não tem login: o dono gera um
-- link com prazo na ficha dele, e o motoboy vê as entregas da semana e o acerto. O token claro nunca
-- vai ao banco: só o hash sha256. Revogar muda o estado (revogado_em); nada é apagado. Só acrescenta:
-- o código antigo segue funcionando.

create table public.motoboy_links (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  motoboy_id uuid not null references public.motoboys (id),
  token_hash text not null,
  expira_em timestamptz not null,
  revogado_em timestamptz,
  ultimo_acesso_em timestamptz,
  criado_por_user_id uuid references auth.users (id),
  criado_em timestamptz not null default now(),
  constraint motoboy_links_hash_unico unique (token_hash)
);
create index motoboy_links_motoboy on public.motoboy_links (loja_id, motoboy_id, criado_em desc);

alter table public.motoboy_links enable row level security;
grant select, insert, update on public.motoboy_links to whaviso_api;
create policy api_motoboy_links on public.motoboy_links for all to whaviso_api using (true) with check (true);
