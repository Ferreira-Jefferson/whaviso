-- Item por dia da semana (ex.: feijoada só no sábado).
--
-- Mesmo formato da `categorias.programacao`: janelas semanais em America/Sao_Paulo
-- ({ "janelas": [{ "dias": [6], "inicio": "00:00", "fim": "23:59" }] }). NULL = sempre.
-- O servidor avalia a programação do item junto com a da categoria: o item só é pedível
-- quando as duas estão dentro da janela. Os grants de `itens` são da tabela inteira,
-- então a coluna nova já fica coberta para api (escrita) e atendente (leitura).
alter table public.itens add column if not exists programacao jsonb;
