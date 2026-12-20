-- Rodada 10: duas chaves de loja novas.
-- `pagamentos:configurar`: ligar o cartão e mudar o modo do Pix geram taxa na conta do dono.
--   Antes, `pagamentos:gerir` deixava a gerente mudar isso (marcos-r10-p3-gerente-recebimento).
--   Padrão: só o dono. Ver a configuração continua em `pagamentos:ver`.
-- `avaliacoes:ver`: as avaliações liam com `relatorios:ver`, que o financeiro tem
--   (tania-r10-p3-avaliacoes). Padrão: convidado, gerente e dono, como era antes para esses cargos.
-- Só acrescenta: upsert idempotente, sem sobrescrever o que o admin editou na grade.
-- Paridade com apps/api/src/shared/tenant/catalogo.ts conferida por teste.

insert into public.permissoes (chave, escopo, rotulo, ordem) values
  ('pagamentos:configurar', 'loja', 'Mudar a configuração de recebimento (modo do Pix, taxa e cartão)', 610),
  ('avaliacoes:ver', 'loja', 'Ver avaliações dos clientes', 620)
on conflict (chave) do nothing;

insert into public.papel_permissoes (escopo, papel, permissao_chave, permitido)
select 'loja', p.papel, 'pagamentos:configurar', (p.papel = 'dono')
  from (values ('convidado'), ('atendente'), ('financeiro'), ('gerente'), ('dono')) as p(papel)
on conflict (escopo, papel, permissao_chave) do nothing;

insert into public.papel_permissoes (escopo, papel, permissao_chave, permitido)
select 'loja', p.papel, 'avaliacoes:ver', (p.papel in ('convidado', 'gerente', 'dono'))
  from (values ('convidado'), ('atendente'), ('financeiro'), ('gerente'), ('dono')) as p(papel)
on conflict (escopo, papel, permissao_chave) do nothing;
