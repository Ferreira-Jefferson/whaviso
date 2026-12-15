---
id: cida-010
severidade: P2
persona: cida
fase: Almoço de terça
rota: /pedidos
lente: Persona
status: novo
---

## O que eu queria fazer

A Cleide avisou que a marmita chegou errada. Eu queria marcar o pedido dela como "problema" e anotar o que houve.

## O que aconteceu

Só os cartões que ainda estão abertos (Novo, Em preparo, Saiu) têm o botão de alerta "Marcar como problema". No cartão em "Entregue" não existe o botão nem o "Mover". Reclamação de marmita errada só chega depois da entrega, então o caso mais comum não cabe. Usei o botão em outro pedido, ainda em preparo, para ver o fluxo. Ele funciona: pede o motivo, mostra "Motivo: ..." no cartão e o pedido vai para a coluna "Problema".

## Passos

1. Levar o pedido 261214-006 até "Entregue".
2. Abrir a coluna "Entregue" e procurar o botão de problema no cartão.

## Evidência

- `ver` da coluna Entregue: o cartão só tem `261214-006 há 10 min`, `Cleide`, `Diego 1 item WhatsApp R$ 28,00`. Nenhum botão.
- `.claude/personas-qa/estado/personas-rodada1/cida/fotos/7193937-entregues.png`

## Por que isso pesa para mim

Reclamação depois da entrega é a mais comum. Sem o botão, eu anoto no caderno de novo e o relatório do dia não mostra o problema.

## Sugestão

Mostrar "Marcar como problema" também nos pedidos entregues (por exemplo, até 24 horas depois).

## Hipótese técnica

`CardPedido.tsx` esconde as ações no estado final.
