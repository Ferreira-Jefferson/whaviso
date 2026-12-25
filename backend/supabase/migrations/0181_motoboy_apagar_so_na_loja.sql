-- Apagar vale só na loja onde foi feito. O gatilho da 0104 espelhava Pix, veículo e placa entre as lojas
-- do mesmo motoboy, inclusive quando o campo era LIMPO: tirar o Pix numa loja tirava o das outras sem
-- aviso. Agora só um valor NOVO vale para todas; limpar mexe apenas na linha daquela loja.
create or replace function public.motoboys_propagar_cadastro()
returns trigger
language plpgsql
as $$
begin
  if pg_trigger_depth() > 1 then
    return null;
  end if;
  update public.motoboys o
     set pix_tipo    = case when new.pix_hash is null then o.pix_tipo else new.pix_tipo end,
         pix_cifrado = case when new.pix_hash is null then o.pix_cifrado else new.pix_cifrado end,
         pix_hash    = coalesce(new.pix_hash, o.pix_hash),
         veiculo     = new.veiculo,
         placa       = coalesce(new.placa, o.placa)
   where o.motoboy_conta_id = new.motoboy_conta_id and o.id <> new.id
     and ((new.pix_hash is not null
           and (o.pix_hash is distinct from new.pix_hash or o.pix_tipo is distinct from new.pix_tipo))
          or o.veiculo is distinct from new.veiculo
          or (new.placa is not null and o.placa is distinct from new.placa));
  return null;
end;
$$;
