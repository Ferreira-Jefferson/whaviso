---
id: joana-r14-001
severidade: P1
persona: joana
fase: Caixa e fim do expediente (fase 3)
rota: /caixa
lente: Persona
status: novo
---

# "Fica para o próximo turno" conta os cancelados como pedido com problema (dobra o número)

**O que eu queria fazer**
Fechar o caixa e ler o que fica para a Dona Cida no turno seguinte, sem precisar abrir a lista de pedidos para conferir.

**O que aconteceu**
A linha nova de problema existe (correção da joana-r13-001), mas o número está errado. O fechamento diz "4 pedidos com problema (R$ 76,00)". Em /pedidos, a aba Problema tem 2 pedidos (MC-004 R$ 24,00 e MC-014 R$ 14,00, total R$ 38,00). Os outros 2 (MC-005 R$ 8,00 e MC-010 R$ 30,00, total R$ 38,00) são cancelados e ficam no grupo recolhido "Cancelados (2)" da mesma aba. O fechamento somou os dois grupos. Ainda no mesmo fechamento, a linha "Pedidos com problema fora da conta: 1 (R$ 14,00)" não bate com a linha de baixo (4 e R$ 76,00).

**Passos**
1. Logar como Joana (joana-t13), abrir /caixa e abrir com saldo 50.
2. Fechar o caixa informando 50.
3. Ler "Fica para o próximo turno": "4 pedidos com problema (R$ 76,00)".
4. Ir a /pedidos, aba Problema: 2 pedidos (R$ 24,00 e R$ 14,00) e, em "Cancelados (2)", R$ 8,00 e R$ 30,00.

**Evidência**
- Fotos em `.claude/personas-qa/estado/personas/joana-t13/fotos/` (`7554602-fecha2.png` fechamento, `7680291-probl.png` aba Problema com cancelados).
- Trecho do `ver`: `listitem: 4 pedidos com problema (R$ 76,00)`. Pedidos abertos (4, R$ 102,00) e fiado (2, R$ 34,00) batem com /pedidos.

**Por que isso pesa para mim**
Passo o turno dizendo que há 4 pedidos com problema para resolver. A Dona Cida vai procurar 4 e acha 2. Número errado no fechamento tira a confiança no resumo.

**Sugestão**
Contar na linha só o que está na coluna Problema. Cancelado entra em linha separada ou fica fora.

**Hipótese técnica**
`backend/apps/api/src/modules/caixa/repo.ts:421-431` (`pedidosProblemaAbertos`) filtra só `status = 'problema'`. O comentário diz que cancelados ficam fora, mas cancelado também tem `status = 'problema'` com `problema_tipo = 'cancelamento'` (ver `problemasNoTurno`, linha 315-320). Falta `and problema_tipo is distinct from 'cancelamento'`.
