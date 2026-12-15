---
id: cida-004
severidade: P1
persona: cida
fase: Ligar o WhatsApp
rota: /canais (Números de WhatsApp > Conectar número)
lente: Persona
status: novo
---

## O que eu queria fazer

Eu queria ligar o WhatsApp da marmitaria ao sistema, como ligo o WhatsApp Web.

## O que aconteceu

A tela pede "Código da Meta", "ID do número (phone number ID)" e "ID da conta (WABA ID)", e manda eu "concluir o cadastro no painel da Meta". Não explica onde achar esses dados. Não tem botão "Entrar com o Facebook". O texto da tela diz "por credenciais e sem QR". Eu não sei o que é nada disso. Parei aqui.

## Passos

1. Menu "Mais" > "Canais".
2. Tocar em "Números de WhatsApp" (a primeira aba, "Canais", mostra só iFood e "Outro canal").
3. Tocar em "Conectar número". Ler os 3 campos.

## Evidência

- `.claude/personas-qa/estado/personas-rodada1/cida/fotos/5475986-conectar.png`
- `.claude/personas-qa/estado/personas-rodada1/cida/fotos/5452962-numeros.png`
- Texto: "A conexão é pela Meta (WhatsApp Cloud API), por credenciais e sem QR."

## Por que isso pesa para mim

O WhatsApp é o meu único canal. Sem ligar o número, o sistema não serve para nada. Eu chamaria o meu sobrinho ou desistiria.

## Sugestão

Um botão "Conectar com o Facebook" que faz o cadastro guiado, em palavras de dono: "Qual é o número do WhatsApp da loja?". Mostrar um passo a passo com fotos. Abrir a aba "Números de WhatsApp" primeiro quando a loja não tem iFood.

## Hipótese técnica

O formulário é o de conexão manual (credenciais). O fluxo guiado (Embedded Signup) não aparece nesta tela no laboratório.
