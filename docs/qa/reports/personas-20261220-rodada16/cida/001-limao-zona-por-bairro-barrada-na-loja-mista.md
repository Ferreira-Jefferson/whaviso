---
id: cida-r16-001
severidade: P1
persona: cida
fase: Fase 2 (operação do dia)
rota: /conversas (atendente WhatsApp, loja Quentinhas da Cida)
lente: Persona
status: novo
---

## O que eu queria fazer

Na Quentinhas eu cadastrei a zona "Limão" (R$ 6,00) e o "Raio 3 km" (R$ 10,00), cobrando pela distância. Quero que o cliente do Limão peça pelo WhatsApp e pague os R$ 6,00.

## O que aconteceu

O cliente que digita endereço no Limão recebe "Infelizmente ainda não entregamos nesse endereço. Vamos tentar outro endereço." e o pedido não sai. O endereço de Moema é barrado (correto). O endereço no Centro, dentro do raio, passa com taxa R$ 10,00 (correto). Casa Verde e Santana também foram barrados (sem zona, esperado).

## Passos

1. Loja Quentinhas da Cida (zona Limão por bairro, Raio 3 km, "Cobrar pela distância").
2. `clientes_simulados.mjs conversa --loja <Quentinhas> --telefone <novo> --texto oi`, depois "1", "1", botão `conf:ok`.
3. Texto "Rua Doutor Zuquim 100, Limão". O atendente pede o CEP ou a cidade.
4. Texto "São Paulo".
5. Resposta: "Infelizmente ainda não entregamos nesse endereço..." e volta a pedir a rua.
6. Repetindo com "Rua Pedroso 10, Centro": segue para o pagamento, pedido QC-261220-003 com taxa R$ 10,00 e total R$ 30,00.

## Evidência

Conversa no painel mostra as duas mensagens "Infelizmente ainda não entregamos nesse endereço" para o Limão. Zona Limão em Editar loja > Entrega: "Área Bairro Limão, Taxa do cliente R$ 6,00".

## Por que isso pesa para mim

O Limão é o meu bairro principal na Quentinhas. Perco o pedido do cliente que mais compra e ele nem sabe por quê.

## Sugestão

No modo "Cobrar pela distância", se nenhuma zona de raio cobrir, o atendente deve usar a zona do bairro do endereço digitado, como a tela diz: "Se nenhuma cobrir, vale a zona do bairro".

## Hipótese técnica

A checagem de área do endereço digitado (fix ada16b8b, `apps/atendente/src/modules/motor_fluxo/area.ts`) só confere raio e polígono pelo ponto geocodificado e não tenta o bairro como segunda chance. Limitação possível do geocodificador falso do laboratório (que devolve o bairro por palavra-chave): conferir em produção.
