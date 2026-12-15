-- Grupo do tipo "tamanho" é escolha única. Grupos antigos foram salvos com máximo vazio
-- (sem limite): passam a valer 1. Idempotente, sem DELETE. A api já trata tamanho como máximo 1.
update public.grupos_opcoes
   set max_escolhas = 1
 where tipo = 'tamanho'
   and (max_escolhas is null or max_escolhas > 1)
   and min_escolhas <= 1;
