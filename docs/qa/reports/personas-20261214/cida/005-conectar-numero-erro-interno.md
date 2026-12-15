---
id: cida-005
severidade: P2
persona: cida
fase: Ligar o WhatsApp
rota: /canais
lente: QA
status: novo
---

## O que eu queria fazer

Eu colei um código qualquer e toquei em "Conectar" para ver o que acontecia.

## O que aconteceu

A tela mostrou só "Erro interno" em vermelho. A api respondeu HTTP 500 em `POST /v1/numeros`. Não diz se o código está errado, se o número já existe ou se é problema do sistema.

## Passos

1. Canais > Números de WhatsApp > Conectar número.
2. Preencher os 3 campos com valores inventados.
3. Tocar em "Conectar".

## Evidência

- `HTTP 500 POST /v1/numeros {"error":{"code":"erro_interno","message":"Erro interno"}}`
- `.claude/personas-qa/estado/personas-rodada1/cida/fotos/5672237-conectar-erro.png`

## Por que isso pesa para mim

"Erro interno" não diz o que eu faço. Eu acharia que o sistema quebrou e não tentaria de novo.

## Sugestão

Para código inválido, dizer "O código da Meta não serviu. Gere outro e tente de novo." Para falha do sistema, dizer "Não deu para conectar agora. Tente em alguns minutos."

## Hipótese técnica

No laboratório não há Meta. A chamada à Meta falha e a api devolve 500 em vez de um erro de negócio (4xx/502 com mensagem). Vale conferir o módulo de números em `backend/apps/api`. Em produção o erro pode ser outro.
