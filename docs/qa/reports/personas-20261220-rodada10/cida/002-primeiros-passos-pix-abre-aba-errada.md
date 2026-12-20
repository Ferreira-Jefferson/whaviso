---
id: cida-r10-002
severidade: P2
persona: cida
fase: 1 (configuração, etapa primeiros_passos)
rota: /onboarding
lente: Persona
status: novo
---

# Primeiros passos: "Cadastrar chave Pix" abre Pagamentos na aba Cobranças, não na Chave Pix

## O que eu queria fazer
Na lista de primeiros passos, toquei em "Cadastrar chave Pix" para pôr a chave da marmitaria.

## O que aconteceu
A tela abriu em /pagamentos na aba "Cobranças", com "Nenhuma cobrança". O texto do passo diz "em Financeiro, Pagamentos, aba Chave Pix", mas o botão não leva até a aba. Tive de achar sozinha o botão "Chave Pix" entre três opções (Cobranças, Chave Pix, Recebimento). É o mesmo defeito que o cida-r9-006 tinha com Horários, já corrigido, mas agora no passo do Pix.

## Passos
1. Com a loja criada, abrir Mais, Configuração, Primeiros passos (/onboarding).
2. Tocar em "Cadastrar chave Pix".

## Evidência
Foto: `.claude/personas-qa/estado/personas/cida/fotos/6870905-p1.png` (URL /pagamentos, aba Cobranças marcada, "Nenhuma cobrança").

## Por que isso pesa para mim
Eu leio devagar e desisto quando não acho. Vejo "Nenhuma cobrança" e acho que errei de tela.

## Sugestão
Abrir a aba Chave Pix direto, como o passo Horários já faz com a aba Horários.

## Hipótese técnica
O link do passo aponta só para /pagamentos, sem parâmetro de aba. Ver a definição dos passos do onboarding e como /lojas recebe a aba.
