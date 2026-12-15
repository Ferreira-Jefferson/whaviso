-- Apagar grupo de opções que nunca foi usado (grupo de teste que sobrou no cardápio).
-- Exceção deliberada à regra "sem DELETE em tabela de negócio", só para o catálogo de opções:
-- a api recusa apagar grupo ou opção que já apareceu em pedido, comanda ou ficha técnica
-- (nesse caso o dono desliga o grupo). Os vínculos com categoria e item saem em cascata.
-- Só concede privilégio: compatível com o código antigo.
grant delete on
  public.grupos_opcoes, public.opcoes, public.categoria_grupos, public.item_grupos
  to whaviso_api;
