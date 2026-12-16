-- Sigla da loja: o código do pedido passa a levar a loja (KEN-261215-001), para não repetir entre
-- lojas da mesma conta (kenji-r1-015). A sigla é derivada do nome, editável e única na conta.
-- Só acrescenta: coluna nova e trigger. Pedidos antigos (AAMMDD-NNN) continuam como estão.
alter table public.lojas add column sigla text;

-- Sugere a sigla a partir do nome: várias palavras viram iniciais (até 4), uma palavra vira as 3
-- primeiras letras. Sem letras, usa "LJ". Em colisão na conta, acrescenta 2, 3, ...
create or replace function public.loja_sigla_sugerida(p_nome text, p_conta uuid, p_excluir uuid)
returns text
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  limpo text;
  palavras text[];
  base text := '';
  w text;
  candidata text;
  n int := 1;
begin
  limpo := upper(translate(coalesce(p_nome, ''),
    'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
    'AAAAAEEEEIIIIOOOOOUUUUCNAAAAAEEEEIIIIOOOOOUUUUCN'));
  limpo := regexp_replace(limpo, '[^A-Z0-9 ]', ' ', 'g');
  palavras := array(
    select x from unnest(regexp_split_to_array(trim(limpo), '\s+')) as x
     where x <> '' and x not in ('DE', 'DA', 'DO', 'DAS', 'DOS', 'E', 'A', 'O'));
  if coalesce(array_length(palavras, 1), 0) = 0 then
    base := 'LJ';
  elsif array_length(palavras, 1) = 1 then
    base := left(palavras[1], 3);
  else
    foreach w in array palavras loop
      base := base || left(w, 1);
      exit when length(base) >= 4;
    end loop;
  end if;
  candidata := base;
  while exists (
    select 1 from public.lojas
     where conta_id = p_conta and sigla = candidata and (p_excluir is null or id <> p_excluir)
  ) loop
    n := n + 1;
    candidata := base || n::text;
  end loop;
  return candidata;
end;
$$;

-- Loja nova sem sigla ganha a sugerida (cobre todo caminho de criação, inclusive seed e testes).
create or replace function public.loja_definir_sigla()
returns trigger
language plpgsql
as $$
begin
  if new.sigla is null or btrim(new.sigla) = '' then
    new.sigla := public.loja_sigla_sugerida(new.nome, new.conta_id, new.id);
  else
    new.sigla := upper(btrim(new.sigla));
  end if;
  return new;
end;
$$;

-- Lojas existentes: uma a uma (ordem de criação), para a sugestão enxergar as siglas já dadas.
do $$
declare
  r record;
begin
  for r in select id, nome, conta_id from public.lojas where sigla is null order by criado_em, id loop
    update public.lojas set sigla = public.loja_sigla_sugerida(r.nome, r.conta_id, r.id) where id = r.id;
  end loop;
end;
$$;

alter table public.lojas
  add constraint lojas_sigla_formato check (sigla ~ '^[A-Z0-9]{2,5}$'),
  alter column sigla set not null;
create unique index lojas_conta_sigla on public.lojas (conta_id, sigla);

create trigger trg_lojas_sigla before insert or update of sigla on public.lojas
  for each row execute function public.loja_definir_sigla();

-- Grants: whaviso_api já tem select/insert/update em lojas e whaviso_atendente lê (0002); a coluna
-- nova herda. A função de sugestão é de leitura e roda com o papel de quem chama.
grant execute on function public.loja_sigla_sugerida(text, uuid, uuid) to whaviso_api, whaviso_atendente;
