---
id: cida-r15-001
severidade: P1
persona: cida
fase: pedido_whatsapp
rota: /pedidos
lente: Persona
status: novo
---

## O que eu queria fazer
Minha loja nova atende por bairro e por distância. Se o cliente manda um endereço longe demais, quero que o atendente diga "não entregamos aí" e não deixe o pedido entrar.

## O que aconteceu
Na loja "Quentinhas da Cida" (sobra da rodada 13) criei a zona de bairro Limão (R$ 6,00) e a zona Raio 3 km (R$ 10,00), com o centro marcado no mapa. Em "Como cobrar a entrega" escolhi "Cobrar pela distância". Pelo simulador, o cliente mandou "Rua Maracatins, 100, Moema" e depois "São Paulo". O atendente aceitou, foi para o pagamento e fechou o pedido QC-261220-001 (R$ 20,00). Na tela o cartão diz "Entrega" e "Fora da área de entrega: bairro sem zona, a taxa não veio de uma zona". Sem taxa de entrega. Repeti com "Rua Voluntários da Pátria, 1500, Santana" e "Rua Augusta, 500" (CEP/cidade): o atendente também não barrou.

## Passos
1. Trocar para Quentinhas da Cida, Lojas, Editar, Entrega: Nova zona Bairro Limão R$ 6,00; Nova zona Raio 3 km, clicar no mapa, R$ 10,00; "Cobrar pela distância".
2. Cardápio: categoria Quentinhas e item Marmita simples R$ 20,00. Horários, Exceções: horário especial hoje 09:00 às 23:30.
3. Simulador, `conversa` com `--loja <id da Quentinhas>`: oi, 1, 1, botão `conf:ok`, "Rua Maracatins, 100, Moema", "São Paulo", botão `pag:dinheiro`, "sem troco".
4. Abrir /pedidos.

## Evidência
Cartão do pedido QC-261220-001: "Entrega ... Rua Maracatins, 100, Moema ... Dinheiro ... Fora da área de entrega: bairro sem zona, a taxa não veio de uma zona". Total R$ 20,00. Pelo mapa falso do laboratório, Moema fica a cerca de 5,7 km do centro marcado (Sé), fora dos 3 km.

## Por que isso pesa para mim
Eu aviso o cliente que entrego só perto. O pedido entra sem taxa, eu perco o frete e o Diego anda de graça. Ainda tenho de ligar para o cliente e cancelar.

## Sugestão
Com "Cobrar pela distância" e endereço fora de todo raio e de todo bairro, o atendente deve dizer que não entrega ali e oferecer retirada, como já faz na loja só de bairro.

## Hipótese técnica
Pode ser que o atendente só cheque a área no toque em "Último endereço" (`apps/atendente/src/modules/motor_fluxo/contexto.ts:68`, `enderecoForaDeTodaZona`), e não no endereço digitado ("Informe o endereço de entrega" seguido do CEP ou cidade). Dúvida: o geocodificador falso do laboratório (`packages/shared/src/clientes/laboratorio.ts`) acha o bairro pelo texto; não consegui ver a chamada porque o laboratório roda com `LOG_LEVEL=warn`.
