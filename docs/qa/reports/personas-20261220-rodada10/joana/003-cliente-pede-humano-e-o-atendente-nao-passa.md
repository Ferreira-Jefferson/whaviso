---
id: joana-r10-003
severidade: P2
persona: joana
fase: 2 (atendente)
rota: /conversas
lente: Persona
status: novo
---

## O que eu queria fazer
Um cliente escreveu três vezes que queria falar com uma pessoa. Eu esperava ver a conversa chegar para mim logo na primeira.

## O que aconteceu
O atendente automático estava no modo de menu numerado. Ele respondeu "Não reconheci a categoria" duas vezes, para "quero falar com um humano por favor" e "falar com atendente". A conversa só passou para mim depois de uma mensagem sem sentido ("blablabla"), com o aviso "Vou te transferir para uma pessoa da loja". Aí aparece "Em atendimento" na minha lista, com o botão Assumir atendimento. Assumir, responder e Devolver funcionaram.

## Passos
1. Com a loja aberta, no simulador: `conversa --texto "oi, quero falar com uma atendente humana"`.
2. Mais duas vezes: "quero falar com um humano por favor" e "falar com atendente".
3. Em Conversas, a conversa continua "Com a automação". Ela só vem para mim depois de "blablabla".

## Evidência
Conversa aberta em /conversas: "Não reconheci a categoria. Escolha uma: 1. Marmitas 2. Bebidas" duas vezes, depois "Não consegui entender. Vou te transferir para uma pessoa da loja". Foto: `.claude/personas-qa/estado/personas/joana-t11/fotos/7244266-conversa.png`.

## Por que isso pesa para mim
No almoço o cliente que pede gente quer gente. Ele insiste, se irrita e eu não sei que ele existe, porque a conversa nem aparece como "precisa de pessoa".

## Sugestão
Frase como "quero falar com atendente" ou "humano" deve passar a conversa para mim na hora, também no modo de menu. Ou o menu deve oferecer "0. Falar com uma pessoa".

## Hipótese técnica
O motor de fluxo só escala por falhas seguidas (`apps/atendente/src/modules/motor_fluxo/comum.ts:8`). O reconhecimento de "falar com humano" existe só no caminho do LLM (`packages/shared/src/clientes/laboratorio.ts:158`, no laboratório).
