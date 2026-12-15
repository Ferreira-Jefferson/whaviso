---
id: patricia-r5-002
severidade: P2
persona: patricia
fase: Relatórios, equipe e isolamento
rota: /dashboard
lente: Persona
status: novo
---

## O que eu queria fazer

Saber o que mais vende na doceria no dia, somando o café do salão e as entregas, para decidir o que produzir amanhã.

## O que aconteceu

No Dashboard, "Faturamento realizado" e "Ticket médio" agora contam o salão (corrigido da rodada 4). Mas "Mais vendidos" não conta o salão, e conta pedidos que ainda não foram entregues.

Fiz no salão: 1 brownie + 2 cappuccinos (comanda 1) e 2 brownies (comanda 2). O ranking mostrou "Brownie 4 un. R$ 48,00" e "Cappuccino 3 un. R$ 42,00". Os números reais: brownie 3 (pedido 004) + 1 (pedido 005, ainda "novo") + 3 do salão = 7; o ranking mostra só os 4 dos pedidos, e entre eles um pedido que nem saiu. "Bolo de aniversário 1 un. R$ 235,00" e "Kit festa 1 un. R$ 150,00" são encomendas de dias futuros, ainda na fila, e entram no ranking de hoje.

## Passos

1. Lançar 3 brownies e 3 cappuccinos no salão e fechar as comandas com o caixa aberto.
2. Entregar 2 pedidos de balcão e deixar 3 encomendas na fila.
3. Abrir Dashboard, período "7 dias", e ler "Faturamento realizado" e "Mais vendidos".

## Evidência

Texto do `ver`: "Faturamento realizado R$ 214,00 Pedidos entregues + salão ... Ticket médio R$ 42,80" e a lista "1 Brownie 4 un. R$ 48,00", "3 Cappuccino 3 un. R$ 42,00", "6 Kit festa 100 docinhos 1 un. R$ 150,00". O faturamento de R$ 214,00 conta salão e só pedidos entregues; o ranking não segue a mesma regra.

## Por que isso pesa para mim

Dois blocos da mesma tela usam regras diferentes e eu não percebo. Eu poderia decidir que brownie vende menos do que vende e deixar de produzir. O café é metade do meu movimento.

## Sugestão

Contar no ranking o salão e só pedidos entregues (a mesma regra do faturamento), ou escrever embaixo do título "Mais vendidos" o que ele conta.

## Hipótese técnica

A consulta do ranking provavelmente lê só itens de pedido e não itens de comanda do salão, e não filtra por status entregue. Não confirmei no código.
