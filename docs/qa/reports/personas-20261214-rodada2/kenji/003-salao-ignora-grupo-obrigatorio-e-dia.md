---
id: kenji-r2-003
severidade: P2
persona: kenji
fase: Sexta à noite
rota: /salao (Lançar item)
lente: Persona
status: novo
---

## O que eu queria fazer
Lançar na comanda da mesa um Temaki (arroz obrigatório) no sushi, e a Feijoada (só aos sábados) na Vó Lurdes.

## O que aconteceu
O diálogo "Lançar item" só tem item e quantidade. O Temaki entrou na comanda sem a escolha de Arroz, embora o grupo seja obrigatório (nos pedidos de delivery o Arroz aparece). A Feijoada entrou numa segunda-feira, sem aviso de que só vende no sábado. Depois de escolher o item, o aviso "Escolha um item do cardápio." continua na janela.

## Passos
1. No sushi: Salão > Abrir comanda (Mesa 1) > Lançar item > Temaki salmão > Lançar.
2. Na Vó Lurdes: Salão > Abrir comanda > Lançar item > Feijoada individual > Lançar.

## Evidência
`listitem: 1x Temaki salmão R$ 32,00 cada R$ 32,00` (sem "Arroz"). `listitem: 1x Feijoada individual R$ 49,00 cada R$ 49,00` com hoje segunda, 14/12/2026.

## Por que isso pesa para mim
O garçom lança e a cozinha não sabe se é com ou sem arroz (+R$ 4,00 que não foi cobrado). A cozinha faz feijoada num dia em que não tem.

## Sugestão
O "Lançar item" deve pedir os grupos obrigatórios do item, igual ao pedido de delivery, e esconder ou avisar item fora do dia da semana.

## Hipótese técnica
O formulário de lançamento do Salão não usa o montador de opções do pedido (`frontend/src/modules/salao`).
