---
id: cida-008
severidade: P1
persona: cida
fase: Almoço de terça
rota: /pedidos, /cozinha, /despacho
lente: Persona
status: novo
---

## O que eu queria fazer

Chegaram 2 pedidos de dinheiro: o do Seu Joaquim (troco para R$ 50,00) e o da Marcia (troco para R$ 100,00). Eu queria ver "troco para quanto" na hora de mandar o Diego, para ele levar o dinheiro certo.

## O que aconteceu

Nenhuma tela mostra o troco. O cartão do pedido em "Pedidos" só mostra número, nome, "Entrega", quantidade de itens ("3 itens"), origem e total. Não tem como tocar no pedido para abrir os detalhes: toquei no número, no nome e em "3 itens" e nada abriu. O botão "Mover" só pergunta o próximo passo. Também não vejo a forma de pagamento (Pix ou dinheiro), o endereço nem a observação. A Cozinha mostra os itens, mas sem a mistura escolhida. O Despacho mostra o endereço e a zona, mas nem ele mostra o troco nem o pagamento. O único "troco" que o sistema tem é o da gaveta, na tela Caixa.

## Passos

1. Chegar 2 pedidos em dinheiro com troco para R$ 50,00 e R$ 100,00 (simulador).
2. Em "Pedidos", tocar no cartão, no número, no nome, nos itens.
3. Abrir "Mais" > "Cozinha", "Despacho" e "Caixa" e procurar o troco.

## Evidência

- `.claude/personas-qa/estado/personas-rodada1/cida/fotos/5966960-p1.png` (cartão sem pagamento nem troco)
- `ver` do Despacho: `Pedido 261214-002 Em preparo Rua Dois, 20 · Limão R$ 39,00` e `Zona: Limão Motoboy recebe: R$ 5,00`.

## Por que isso pesa para mim

O meu problema de hoje é "esquecer quem pediu troco para quanto". O sistema não resolve. Eu voltaria ao caderno. Também não sei, só olhando, quem já pagou no Pix.

## Sugestão

Ao tocar no pedido, abrir uma ficha com cliente, endereço, itens com a mistura, forma de pagamento e "Levar troco para R$ 50,00 (troco R$ 11,00)". Mostrar "Dinheiro, troco p/ R$ 50" também no cartão e no Despacho.

## Hipótese técnica

`frontend/src/modules/pedidos/components/CardPedido.tsx` não tem ação de abrir detalhe. Nenhum componente de `frontend/src/modules/pedidos` ou `despacho` renderiza troco. Só `modules/caixa` usa a palavra.
