-- O atendente registra o que o próprio cliente pede pelo WhatsApp: parar ou voltar a receber
-- campanhas. É o mesmo campo que a ficha do cliente mostra no painel (0034). Sem DELETE.
grant select, insert, update on public.cliente_consentimento to whaviso_atendente;
create policy atendente_cliente_consentimento on public.cliente_consentimento
  for all to whaviso_atendente using (true) with check (true);
