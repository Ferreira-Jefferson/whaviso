---
id: cida-r22-001
severidade: P3
persona: cida
fase: 3
rota: /conversas
lente: Persona
status: novo
---
# Atendente não entende "sim" na confirmação do pedido

## O que eu queria fazer
Como cliente, responder "sim" quando o atendente pergunta "Posso confirmar o pedido?".

## O que aconteceu
O atendente repetiu o resumo e a pergunta. Só o botão (conf:ok) confirmou.

## Passos
1. `clientes_simulados.mjs conversa` com "Oi, quero fazer um pedido", categoria 1, item 1, mistura 1, adicional 0.
2. Responder o texto "sim".
3. O atendente repete "Posso confirmar o pedido?".

## Evidência
Saída do simulador: segunda resposta idêntica ao resumo. Com `botao --id conf:ok` seguiu para o bairro.

## Por que isso pesa para mim
Cliente real escreve "sim". Se travar, ele desiste do pedido.

## Sugestão
Aceitar "sim", "pode", "confirmo" como confirmação.

## Hipótese técnica
No laboratório não há LLM, então pode ser só limite do laboratório. Em produção o atendente com LLM entenderia.
