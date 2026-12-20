---
id: cida-r15-002
severidade: P2
persona: cida
fase: pedido_whatsapp
rota: /conversas
lente: Persona
status: novo
---

## O que eu queria fazer
A Rita recebeu a marmita e quer pedir outra. Ela manda "oi" ou "quero fazer outro pedido".

## O que aconteceu
O atendente responde sempre "Seu pedido consta como entregue. Bom apetite! (MC-261220-007)", em loop, para "oi", "quero fazer outro pedido" e "menu". Só depois que eu abri a conversa no painel e apertei "Encerrar" o "oi" da Rita voltou ao cardápio.

## Passos
1. Simulador: pedido completo da Rita até a entrega; tratar na tela (cozinha, despacho, Entregue).
2. Simulador: conversa com o mesmo telefone, "oi", "quero fazer outro pedido", "menu".
3. Painel: Conversas, Rita Ferraz, Encerrar, confirmar. Simulador: "oi".

## Evidência
Respostas repetidas "Seu pedido consta como entregue. Bom apetite!" em 4 mensagens seguidas. Depois de Encerrar: "Olá! Bem-vindo à Marmitaria da Cida. Escolha uma categoria do cardápio".

## Por que isso pesa para mim
Cliente de marmita pede todo dia. Eu não sei que preciso encerrar a conversa à mão, e o cliente acha que o sistema travou.

## Sugestão
Depois de entregue, a próxima mensagem do cliente deve abrir um pedido novo. Ou a conversa encerra sozinha na entrega.

## Hipótese técnica
`apps/atendente/src/modules/motor_fluxo/grafo.ts:20`: `acompanhar` só tem `proximos: ['acompanhar']`, e o nó (`nodes/acompanhar.ts`) responde com o status mesmo com o pedido `entregue`.
