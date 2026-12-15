---
id: kenji-r3-005
severidade: P1
persona: kenji
fase: Fechamento (relatórios consolidados)
rota: /dashboard
lente: Persona
status: novo
---

# Dashboard "Todas as lojas": a tabela "Por loja" não fecha com o total (falta o salão)

1. **O que eu queria fazer**: ver as duas lojas lado a lado e conferir que a soma bate com o total.
2. **O que aconteceu**: em "Todas as lojas", 7 dias, o cartão grande diz "Faturamento realizado R$ 806,00". A tabela "Por loja", cujo texto diz "O total acima soma as lojas abaixo.", mostra Kenji Sushi Bar R$ 400,00 e Tempero da Vó Lurdes R$ 243,00, soma R$ 643,00. A diferença de R$ 163,00 é o salão (R$ 115,00 no sushi e R$ 48,00 na Vó). Em "Esta loja" (Vó) o cartão mostra R$ 291,00 (com salão), mas na tabela a mesma loja aparece com R$ 243,00. O ticket médio da tabela e do cartão (R$ 64,30) também deixa o salão de fora, enquanto o faturamento do cartão o inclui.
3. **Passos**
   1. Simulador: 5 pedidos entregues em cada loja e uma comanda de salão fechada em cada uma (sushi R$ 115,00, Vó R$ 48,00).
   2. Dashboard > "Todas as lojas" > 7 dias.
   3. Somar a coluna Faturamento da tabela "Por loja" e comparar com o cartão.
4. **Evidência**: foto `.claude/personas-qa/estado/personas-rodada3/kenji/fotos/4097260-dashboard-todas.png`. Conta: sushi 92+80+48+164+36 = 420 menos taxas 20 = 400; mais salão 115 = 515. Vó 48+81+34+38+42 = 243; mais salão 48 = 291. Total 806.
5. **Por que pesa**: o sócio da Vó Lurdes vai ver R$ 243,00 na tabela e R$ 291,00 no dashboard da loja dele. Não sei qual número é o certo para o fechamento do mês.
6. **Sugestão**: usar a mesma regra nos dois lugares (com salão) e dizer o que entra na coluna, ou mostrar uma coluna "Salão" na tabela.
7. **Hipótese técnica**: a consulta "por loja" soma só pedidos entregues, e o cartão soma pedidos mais comandas.
