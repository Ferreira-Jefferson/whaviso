-- Opções escolhidas no item lançado na comanda do Salão (ex.: Arroz do Temaki).
--
-- Snapshot em jsonb: [{ "opcao_id", "grupo", "nome", "preco_centavos" }]. O preço unitário da
-- linha (`preco_unitario_centavos`) passa a incluir o preço das opções, então o total da comanda
-- e a baixa de estoque seguem iguais. Coluna nova com default: compatível com o código antigo.
-- Os grants de `comanda_itens` são da tabela inteira, a coluna já fica coberta.
alter table public.comanda_itens add column if not exists opcoes jsonb not null default '[]'::jsonb;
