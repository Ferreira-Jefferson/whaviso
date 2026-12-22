-- Duas mudanças de schema juntas (a numeração 0178 é uma só).
--
-- 1) lojas.valor_motoboy_padrao_centavos: o valor que a loja paga ao motoboy por entrega.
--    A zona nova já abre preenchida com ele. A api atualiza o valor quando a dona salva uma zona
--    com valor do motoboy maior que zero. Nulo significa "ainda sem padrão".
-- 2) pedidos_entregue_apos_criado: entregue_em nunca vem antes de criado_em.
--    Antes de criar a constraint, a migration conserta as linhas incoerentes: entregue_em passa a
--    valer criado_em (tempo de entrega zero, em vez de negativo). O aviso diz quantas linhas mudaram.

alter table public.lojas
  add column valor_motoboy_padrao_centavos integer,
  add constraint lojas_valor_motoboy_padrao_valido
    check (valor_motoboy_padrao_centavos is null or valor_motoboy_padrao_centavos >= 0);

-- Semeia o padrão das lojas que já têm zona: o valor mais usado entre as zonas ativas com repasse.
update public.lojas l
   set valor_motoboy_padrao_centavos = s.valor
  from (
    select distinct on (loja_id) loja_id, valor_motoboy_centavos as valor
      from public.zonas_entrega
     where ativo and valor_motoboy_centavos > 0
     group by loja_id, valor_motoboy_centavos
     order by loja_id, count(*) desc, valor_motoboy_centavos desc
  ) s
 where s.loja_id = l.id;

do $$
declare
  n integer;
begin
  select count(*) into n from public.pedidos where entregue_em is not null and entregue_em < criado_em;
  if n > 0 then
    update public.pedidos set entregue_em = criado_em where entregue_em is not null and entregue_em < criado_em;
    raise notice '0178: % pedido(s) com entregue_em antes de criado_em foram corrigidos (entregue_em = criado_em)', n;
  end if;
end $$;

alter table public.pedidos
  add constraint pedidos_entregue_apos_criado
    check (entregue_em is null or entregue_em >= criado_em);

-- 3) O atendente grava o ponto (lat/lng) do endereço do cliente na primeira geocodificação.
--    Depois disso, a checagem de área usa o ponto gravado e não chama o geocodificador de novo.
--    O gatilho trg_enderecos_zerar_geocode não zera o ponto: o texto do endereço não muda nessa gravação.
grant update (lat, lng, geocodificado_em) on public.enderecos to whaviso_atendente;
