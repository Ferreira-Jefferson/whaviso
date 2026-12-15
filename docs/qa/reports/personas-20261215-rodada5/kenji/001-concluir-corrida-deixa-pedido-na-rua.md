---
id: kenji-r5-001
severidade: P1
persona: kenji
fase: Pedidos, cozinha, entregas e caixa
rota: /despacho
lente: Persona
status: novo
---

## O que eu queria fazer
Mandar o Bruno com 2 pedidos numa corrida, ver ele voltar e fechar a corrida. Depois os 2 pedidos entregues, o caixa e o acerto dele certos.

## O que aconteceu
Cliquei "Despachar" e depois "Concluir corrida" ("Corrida concluída."). A corrida some de Entregas, mas os 2 pedidos continuam na coluna "Saiu para entrega" em Pedidos. Em Entregas, "Na rua" mostra "Nenhum pedido na rua" (esse bloco é só para saída sem corrida), então não há botão "Entregue" para eles. O único caminho é Pedidos > Mover > "Entregue Avançar", pedido por pedido. Enquanto isso, o Bruno aparece em Entregas da outra loja como "Ocupado em outra loja: Kenji Sushi Bar" mesmo com a corrida concluída. A mesma coisa aconteceu na Vó Lurdes.

## Passos
1. Em Entregas (Kenji Sushi Bar), marcar 2 pedidos prontos, escolher Bruno, "Nova corrida", "Despachar", "Concluir corrida".
2. Abrir Pedidos: 261215-001 e 261215-002 seguem em "Saiu para entrega".
3. Abrir Entregas da Vó Lurdes: "Bruno ... Ocupado em outra loja: Kenji Sushi Bar".

## Evidência
Foto: `.claude/personas-qa/estado/personas-rodada5/kenji/fotos/1062388-saiu-apos-concluir.png` e `.../1041442-bruno-ocupado.png`. Trecho do `ver` em Entregas: "Nenhum pedido na rua", motoboys "Bruno Moto 0 corridas 2 pedidos". O pedido 261215-004 (saída sem corrida) tem o botão "Entregue" e fechou normal.

## Por que isso pesa para mim
Pedido entregue que aparece como "na rua" bagunça o caixa, o relatório de entrega e o que devo ao motoboy. O botão de concluir parece que fecha tudo, mas deixa o pedido aberto. O aviso de "Ocupado em outra loja" para um motoboy que já voltou me faz achar que não posso usar o Bruno.

## Sugestão
"Concluir corrida" marcar os pedidos como entregues (ou perguntar "Todos foram entregues?"). Ou mostrar os pedidos da corrida com botão "Entregue" dentro do card da corrida em rota.

## Hipótese técnica
`frontend/src/modules/despacho/components/CorridaCard.tsx:216` chama só a ação `concluir` da corrida; o estado do pedido não muda. O "ocupado" parece contar pedido ainda em "Saiu para entrega".
