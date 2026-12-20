-- Interruptor "Atende no salão": o menu só mostra o Salão para a loja que atende mesas.
-- Loja nova nasce sem salão (default false). Loja que já tem mesa cadastrada liga a flag,
-- para ninguém perder o acesso ao que já usa.
-- Sem grants novos: whaviso_api já tem select e update em public.lojas (0002).
begin;

alter table public.lojas
  add column if not exists atende_salao boolean not null default false;

update public.lojas l
   set atende_salao = true
 where not l.atende_salao
   and exists (select 1 from public.mesas m where m.loja_id = l.id);

commit;
