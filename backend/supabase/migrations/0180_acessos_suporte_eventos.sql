-- Auditoria do acesso assistido: pedido, concessao e revogacao ficam num registro append-only.
-- O USO (cada leitura do operador) ja mora em `acessos_suporte_log`. Aqui entra o resto do ciclo:
-- a equipe pede o acesso no chamado, o dono concede (ou revoga) e a trilha mostra quem fez o que.
-- Fronteira: dono da tabela e o kernel `shared/acesso_suporte`. Sem UPDATE e sem DELETE (SEC-030).
create table public.acessos_suporte_eventos (
  id bigint generated always as identity primary key,
  loja_id uuid not null references public.lojas (id) on delete cascade,
  chamado_id uuid references public.chamados_suporte (id) on delete set null,
  acesso_id uuid references public.acessos_suporte (id) on delete set null,
  tipo text not null check (tipo in ('pedido', 'concessao', 'revogacao')),
  user_id uuid not null,                        -- operador (pedido) ou membro da loja (concessao, revogacao)
  criado_em timestamptz not null default now()
);
create index acessos_suporte_eventos_loja on public.acessos_suporte_eventos (loja_id, criado_em desc);
create index acessos_suporte_eventos_chamado on public.acessos_suporte_eventos (chamado_id, criado_em desc)
  where chamado_id is not null;

alter table public.acessos_suporte_eventos enable row level security;
grant select, insert on public.acessos_suporte_eventos to whaviso_api;
create policy api_acessos_suporte_eventos on public.acessos_suporte_eventos
  for all to whaviso_api using (true) with check (true);
