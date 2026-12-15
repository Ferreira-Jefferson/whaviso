---
id: patricia-r2-007
severidade: P2
persona: patricia
fase: 4. Encomendas
rota: /lojas
lente: Persona
status: novo
---

## O que eu queria fazer
Configurar a encomenda: 48 horas de antecedência e sinal de 50%.

## O que aconteceu
O recurso existe e funciona: o pedido manual com data de amanhã foi recusado com "Esta loja só aceita encomenda com 48 horas de antecedência. Escolha uma data mais distante." e o sinal aparece no card e no detalhe. Mas o caminho é escondido: Lojas, Editar, aba "Horários", sub-aba "Agendamento". Os campos "Antecedência mínima da encomenda (horas)" e "Sinal cobrado (% do total)" só aparecem depois de trocar "Desligado" para "24 horas" ou "Faixa própria". Quem deixa "Desligado" não vê os campos. Trocar para "24 horas" também liga agendamento a qualquer hora, algo que eu não pedi.

## Passos
1. Lojas, "Editar", aba "Horários", sub-aba "Agendamento".
2. Ver só "Desligado / Faixa própria / 24 horas".
3. Clicar "24 horas": aparecem antecedência e sinal. Preencher 48 e 50, "Salvar agendamento".

## Evidência
- `ver`: `Janela de agendamento ... Antecedência mínima da encomenda (horas) ... Sinal cobrado (% do total)` só com "24 horas" marcado.
- `HTTP 422 POST /v1/pedidos {"error":{"code":"antecedencia_minima","message":"Esta loja só aceita encomenda com 48 horas de antecedência. Escolha uma data mais distante."}}`

## Por que isso pesa para mim
Eu só achei porque procurei muito. Encomenda é o forte da loja e devia ter lugar próprio, com nome "Encomendas".

## Sugestão
Seção "Encomendas" na loja (ou no cardápio), separada do agendamento de pedido comum, sempre visível.

## Hipótese técnica
`frontend/src/modules/lojas/disponibilidade/EditorAgendamento.tsx` mostra os campos só quando o modo não é desligado.
