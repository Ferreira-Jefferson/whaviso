---
id: patricia-r2-002
severidade: P2
persona: patricia
fase: 3. Estoque e custo
rota: /estoque
lente: Persona
status: novo
---

## O que eu queria fazer
Saber o lucro real do bolo de 2 kg, que é o que mais vendo.

## O que aconteceu
A ficha técnica é por item do cardápio e não muda com a opção escolhida. Na ficha do Bolo de aniversário (1 kg: 0,4 kg de farinha, 0,3 kg de açúcar, 6 ovos, 0,2 kg de chocolate) a tela mostra custo R$ 17,35, preço R$ 120,00 e margem de 85,5%. O pedido 261214-001 foi de 2 kg com recheio de ninho (R$ 235,00 de item), e em nenhuma tela aparece custo ou margem desse pedido. Não achei como dizer que o 2 kg gasta o dobro de insumo. A conta de 17,35 está certa para 1 kg (2,00 + 1,35 + 6,00 + 8,00).

## Passos
1. Estoque, "Insumos": cadastrar Farinha, Açúcar, Ovos e Chocolate com custo.
2. "Fichas técnicas", escolher o Bolo, "Adicionar insumo" quatro vezes, "Salvar ficha".
3. Procurar a ficha do tamanho 2 kg ou o custo no detalhe do pedido de 2 kg.

## Evidência
- `ver`: `Custo dos insumos (1 unidade) R$ 17,35 Preço de venda R$ 120,00 Sobra por unidade (margem) R$ 102,65 (85,5%)`.
- Foto: `.claude/personas-qa/estado/personas-rodada2/patricia/fotos/9458098-ficha.png`.
- Os relatórios (Vendas) mostram faturamento, sem custo nem lucro.

## Por que isso pesa para mim
O achado antigo (custo e margem não aparecem) foi resolvido para o item base. Mas a margem de 85,5% engana: o bolo de 2 kg custa mais e o preço sobe R$ 100,00, então o lucro real do 2 kg continua desconhecido.

## Sugestão
Permitir quantidade de insumo por opção (1 kg, 2 kg) ou um multiplicador por tamanho. Mostrar custo e lucro no relatório de vendas por item e por opção.

## Hipótese técnica
Ficha técnica ligada só a item (`frontend/src/modules/estoque`), sem vínculo com `opcoes`.
