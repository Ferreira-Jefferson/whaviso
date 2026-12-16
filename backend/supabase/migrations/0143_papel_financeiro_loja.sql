-- Cargo `financeiro` da loja (relatório tania-l8-papel-financeiro). Antes, quem cuidava de contas a
-- pagar, caixa e relatórios recebia `gerente`, que também edita cardápio, equipe, Pix e canais.
-- O financeiro vê e gere: caixa, contas a pagar (inclui o acerto do motoboy), fiscal; vê relatórios e custos.
-- Não mexe em cardápio, equipe, chave Pix, canais nem atendente, e não revela telefone de cliente.
-- Só acrescenta: valor novo no enum, CHECK ampliado e linhas novas na grade (do nothing, sem
-- sobrescrever o que o admin editou). Paridade com apps/api/src/shared/tenant/catalogo.ts conferida por teste.

alter type public.papel_membro add value if not exists 'financeiro';

alter table public.papel_permissoes drop constraint papel_permissoes_papel;
alter table public.papel_permissoes add constraint papel_permissoes_papel check (
  (escopo = 'console' and papel in ('convidado', 'suporte', 'financeiro', 'operador', 'admin'))
  or (escopo = 'loja' and papel in ('convidado', 'atendente', 'financeiro', 'gerente', 'dono'))
);

insert into public.papel_permissoes (escopo, papel, permissao_chave, permitido)
select 'loja', 'financeiro', p.chave,
       p.chave in (
         'relatorios:ver', 'custos:ver',
         'caixa:ver', 'caixa:gerir',
         'contas_pagar:ver', 'contas_pagar:gerir',
         'fiscal:ver', 'fiscal:gerir'
       )
  from public.permissoes p
 where p.escopo = 'loja'
on conflict (escopo, papel, permissao_chave) do nothing;
