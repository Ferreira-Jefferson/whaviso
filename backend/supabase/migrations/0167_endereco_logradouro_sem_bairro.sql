-- O logradouro grava só a rua: o bairro tem coluna própria (tema 9 da revisão de simplicidade).
-- Esta migration limpa os endereços antigos em que o cliente digitou o bairro junto da rua
-- ("Rua Doutor Zuquim 100, Limão"). O atendente passa a gravar a rua limpa (efetivarEndereco).
-- Mesma regra do código (semBairroNoLogradouro, @whaviso/shared/texto): o bairro sai só depois de
-- vírgula, ponto e vírgula ou traço, ou no fim depois do número. "Rua do Limão" fica como está.

create or replace function public.endereco_sem_bairro(p_rua text, p_bairro text)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  c_de   constant text := 'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ';
  c_para constant text := 'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn';
  v_b     text := lower(translate(regexp_replace(trim(coalesce(p_bairro, '')), '\s+', ' ', 'g'), c_de, c_para));
  v_pad   text := '';
  v_rua   text := coalesce(p_rua, '');
  v_limpa text;
  v_ch    text;
  i       int;
begin
  if v_b = '' or v_rua = '' then
    return p_rua;
  end if;

  -- Padrão do bairro que aceita a letra com ou sem acento ("limao" casa "Limão"); o flag i cobre a caixa.
  for i in 1 .. length(v_b) loop
    v_ch := substr(v_b, i, 1);
    v_pad := v_pad || case v_ch
      when 'a' then '[aàáâãä]'
      when 'e' then '[eèéêë]'
      when 'i' then '[iìíîï]'
      when 'o' then '[oòóôõö]'
      when 'u' then '[uùúûü]'
      when 'c' then '[cç]'
      when 'n' then '[nñ]'
      when ' ' then '\s+'
      else regexp_replace(v_ch, '([.*+?^${}()|\[\]\\])', '\\\1', 'g')
    end;
  end loop;

  v_limpa := regexp_replace(v_rua, '\s*[,;\-\u2013]\s*' || v_pad || '(?![[:alnum:]])', '', 'i');
  if v_limpa = v_rua then
    v_limpa := regexp_replace(v_rua, '(?<=\d)\s+' || v_pad || '\s*$', '', 'i');
  end if;
  if v_limpa = v_rua then
    return p_rua;
  end if;
  v_limpa := regexp_replace(regexp_replace(regexp_replace(v_limpa, '\s{2,}', ' ', 'g'), '\s+,', ',', 'g'),
                            '^[\s,;-]+|[\s,;-]+$', '', 'g');
  return case when length(v_limpa) >= 3 then v_limpa else p_rua end;
end;
$$;

-- A limpeza muda só o texto: as coordenadas continuam valendo. O gatilho que zera o geocode quando o
-- endereço muda fica desligado dentro desta migration (a transação religa no fim).
alter table public.enderecos disable trigger trg_enderecos_zerar_geocode;

update public.enderecos
   set logradouro = public.endereco_sem_bairro(logradouro, bairro)
 where bairro is not null
   and trim(bairro) <> ''
   and logradouro is distinct from public.endereco_sem_bairro(logradouro, bairro);

alter table public.enderecos enable trigger trg_enderecos_zerar_geocode;
