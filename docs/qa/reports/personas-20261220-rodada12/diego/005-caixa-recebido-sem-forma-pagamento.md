---
id: diego-r12-005
severidade: P3
persona: diego
fase: Acerto (fase 3)
rota: /caixa
lente: Persona
status: novo
---

# Pedido sem forma de pagamento entra no "Total recebido" como Outro

1. **O que eu queria fazer**: saber se devo levar dinheiro de volta de um pedido "Combine com a loja".
2. **O que aconteceu**: o pedido de R$ 30,00 sem forma de pagamento (no meu link: "Combine com a loja") entrou no caixa fechado como "Outro R$ 30,00" e no "Total recebido R$ 94,00", mas não no "Esperado em dinheiro". Ninguém sabe se o cliente pagou, e o caixa já conta como recebido.
3. **Passos**: pedido de entrega pelo simulador sem `--pagamento`, entregar, fechar o caixa.
4. **Evidência**: `ver` do caixa fechado: "Outro R$ 30,00", "3 pedidos pagos".
5. **Por que isso pesa para mim**: não sei se cobro o cliente na porta.
6. **Sugestão**: pedido sem forma de pagamento fica fora de "recebido" até alguém informar a forma, com aviso na tela.
