---
id: patricia-003
severidade: P1
persona: patricia
fase: 2. Cardápio rápido
rota: /cardapio
lente: Produto
status: novo
---

# Não há como ligar "Tamanho" e "Recheio" ao bolo de aniversário

## O que eu queria fazer
Fazer o bolo exigir tamanho (1 kg ou 2 kg) e recheio na hora do pedido.

## O que aconteceu
Criei os grupos "Tamanho do bolo" (obrigatório, 1 kg / 2 kg +R$ 100,00) e "Recheio" (brigadeiro, ninho com morango +R$ 15,00, doce de leite). Mas a tela de editar item só tem Nome, Descrição, Preço, Categoria e "Sugerir no atendimento". Em nenhum lugar do Cardápio liga o grupo ao item. Os grupos ficam soltos.

## Passos
1. Cardápio, aba "Grupos de opções": criar os dois grupos e as opções.
2. Aba "Cardápio": clicar em "Editar Bolo de aniversário (encomenda)".
3. Procurar onde escolher os grupos: não existe. Também não há nada na categoria.

## Evidência
Árvore do `ver` do diálogo "Editar item" sem campo de grupo. O `MODULE.md` do módulo admite: "Vínculos de grupo por categoria/item (herança/exceção) ainda não têm UI aqui."

## Por que isso pesa para mim
O bolo de aniversário é o meu carro-chefe. Sem tamanho e recheio obrigatórios, o cliente pede "um bolo" e eu perco a informação (e o preço certo de 2 kg).

## Sugestão
Na edição do item (e da categoria), mostrar a lista de grupos com caixinha "usar neste item".

## Hipótese técnica
`frontend/src/modules/cardapio/components/ItemDialog.tsx` não tem seção de grupos; `frontend/src/modules/cardapio/MODULE.md:31`.
