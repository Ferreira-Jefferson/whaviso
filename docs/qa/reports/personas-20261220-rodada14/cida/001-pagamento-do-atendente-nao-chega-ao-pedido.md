---
id: cida-r14-001
severidade: P1
persona: cida
fase: Operação do dia (fase 2)
rota: /pedidos
lente: Persona
status: novo
---

## O que eu queria fazer
O cliente escolhe "dinheiro" no WhatsApp. Eu quero ver no pedido que ele paga em dinheiro, para mandar o Diego com troco.

## O que aconteceu
Dois pedidos fechados pelo atendente (MC-261220-002 e MC-261220-004), ambos com o botão de dinheiro. No quadro e no detalhe, os dois mostram "Pagamento não informado". O atendente também não perguntou "troco para quanto?". O pedido criado pelo simulador de pedido (MC-261220-001) mostra "Dinheiro, troco para R$ 50,00 (levar R$ 28,00 de troco)".

## Passos
1. `clientes_simulados.mjs conversa` com "oi", depois 1, 1, 1, 0 (categoria, Marmita P, Frango, pular adicional).
2. `botao --id conf:ok`, `botao --id end:ultimo`, `botao --id pag:dinheiro`. O atendente responde "Pedido MC-261220-002 recebido!".
3. Na tela, Pedidos, coluna Em preparo, cartão MC-261220-002 e "Ver detalhes".

## Evidência
Cartão: "Pagamento não informado". Detalhe, seção Pagamento: "Pagamento não informado". Total R$ 22,00 (R$ 18,00 mais taxa R$ 4,00) certo.

## Por que isso pesa para mim
O troco é a minha maior dor. Se o pedido do WhatsApp não diz como o cliente paga, o Diego sai sem saber se cobra, e eu volto ao caderno.

## Sugestão
O pedido do atendente deve trazer a forma de pagamento que o cliente escolheu. Se for dinheiro, o atendente pergunta o troco e o cartão mostra "levar R$ X".

## Hipótese técnica
`backend/apps/atendente/src/modules/motor_fluxo/nodes/pagamento.ts:27` guarda o método só no estado da conversa. Verificar se o efeito de criar o pedido o repassa à api. Pode ser limite do laboratório (LLM falso); confirmar com o orquestrador.
