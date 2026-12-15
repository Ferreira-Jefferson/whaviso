---
id: cida-r3-002
severidade: P2
persona: cida
fase: Almoço de terça
rota: /despacho
lente: Persona
status: novo
---

# Entregas esconde os pedidos que já saíram com o Diego

## O que eu queria fazer
Depois de mandar o Diego sair, ver na tela Entregas o que está na rua com ele, para saber o que falta chegar.

## O que aconteceu
O subtítulo diz "Pedidos prontos na cozinha, corridas em montagem e em rota". Mas, depois de tocar em "Saiu para entrega", os 5 pedidos sumiram da tela. Ela mostra "Nenhum pedido pronto para sair" e "Nenhuma corrida aberta". Só a linha do Diego diz "0 corridas 5 pedidos". Não há lista, endereço, troco nem pagamento dos pedidos em rota.

## Passos
1. Atribuir o Diego a 5 pedidos prontos em Entregas.
2. Tocar em "Saiu para entrega" em cada um.
3. Olhar a tela Entregas.

## Evidência
- Foto: `.claude/personas-qa/estado/personas-rodada3/cida/fotos/2835666-r3-entregas-saiu.png`
- `ver`: `Diego Moto 0 corridas 5 pedidos` e `Nenhuma corrida aberta`.

## Por que isso pesa para mim
O Diego liga perguntando "para quem é o troco de R$ 100?". Eu teria de caçar o pedido na aba "Saiu" de Pedidos. A tela de Entregas some com a informação justo na hora em que eu mais preciso.

## Sugestão
Mostrar em Entregas um bloco "Na rua" com cada pedido que saiu: cliente, endereço, pagamento, troco e o motoboy.

## Hipótese técnica
Pedido avulso (sem corrida) em `saiu_entrega` não entra na lista de Corridas nem em "Prontos para sair".
