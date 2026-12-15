---
id: patricia-r3-003
severidade: P2
persona: patricia
fase: Pedidos, cozinha, entregas e caixa
rota: /despacho
lente: Persona
status: novo
---

## O que eu queria fazer
Mandar o bolo da Mariana por um entregador de aplicativo (eu não tenho motoboy próprio) e marcar "Saiu para entrega".

## O que aconteceu
Na tela Entregas, o pedido pronto mostra "Atribua um motoboy para o pedido sair." e os botões "Atribuir" e "Saiu para entrega" ficam desligados até eu escolher um motoboy. Só consegui porque eu já tinha cadastrado "Rafael Entregas (app)" como motoboy de mentira. A zona também pede "Valor pago ao motoboy", que para mim é R$ 0,00.

## Passos
1. Cozinha, marcar o pedido de entrega como "Pronto".
2. Entregas: abrir "Prontos para sair" e tentar "Saiu para entrega" sem motoboy.
3. Cadastrar um motoboy fictício e atribuir.

## Evidência
- `ver` (Entregas): `button "Saiu para entrega" [disabled]`, `paragraph: Atribua um motoboy para o pedido sair.`
- O motoboy fictício apareceu na lista de Pessoas (cargo Motoboy) e na tela Entregas.

## Por que isso pesa para mim
A equipe e o despacho passam a mostrar uma pessoa que não existe. Pedido de balcão e de app ficam misturados com o que eu pago de verdade a motoboy.

## Sugestão
Opção "Entrega por aplicativo/terceiro" (sem pessoa, sem repasse) ou "Saiu para entrega" sem motoboy, com a taxa continuando a valer.

## Hipótese técnica
Regra de despacho exige `motoboy_id` para `saiu_para_entrega`; a zona também obriga o campo de repasse.
