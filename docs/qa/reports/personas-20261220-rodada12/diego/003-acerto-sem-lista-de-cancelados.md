---
id: diego-r12-003
severidade: P3
persona: diego
fase: Acerto (fase 3)
rota: /contas-a-pagar
lente: Persona
status: novo
---

# O acerto do motoboy não tem lista separada dos pedidos cancelados

1. **O que eu queria fazer**: saber por qual pedido da minha corrida eu não fui pago, e por quê.
2. **O que aconteceu**: o contador com problema agora não soma cancelado (reverificado: dois cancelados e um com problema, o contador disse "1 pedido com problema"). Mas em Motoboys e em Contas a pagar, aba Acerto de motoboys, nenhum lugar lista os pedidos cancelados que estavam na minha corrida. A lista "Ver lançamentos (11)" traz só os 11 entregues. Só o fechamento do caixa lista "Pedidos cancelados fora da conta: 2 (R$ 64,00)", e sem dizer de qual motoboy.
3. **Passos**: ver passos de diego-r12-001, depois Motoboys, Contas a pagar, aba Acerto de motoboys, Ver lançamentos.
4. **Evidência**: `ver` das duas telas, sem nenhuma linha de cancelado; foto `.claude/personas-qa/estado/personas/cida-t12/fotos/8706864-motoboys-acerto.png`.
5. **Por que isso pesa para mim**: se eu fui até o cliente e o pedido foi cancelado na porta, a dona não tem onde ver isso para decidir um ajuste.
6. **Sugestão**: dentro do acerto de cada motoboy, um grupo "Cancelados e com problema" com código, motivo e botão "Lançar ajuste".
