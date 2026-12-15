---
id: kenji-008
severidade: P2
persona: kenji
fase: 4 Canais
rota: /canais (Números de WhatsApp)
lente: Persona
status: novo
---

## O que eu queria fazer

Ligar o WhatsApp do sushi e o da Vó Lurdes, um número por loja.

## O que aconteceu

A janela "Conectar número" pede "Código da Meta", "ID do número (phone number ID)" e "ID da conta (WABA ID)" e manda "concluir o cadastro no painel da Meta". Não há botão "Conectar com o Facebook" nem passo a passo. O botão Conectar fica desligado até eu preencher tudo. A janela não diz a qual loja o número vai: depende da loja ativa no canto, e o texto da janela não cita a loja.

## Passos

1. Trocar para a Vó Lurdes. /canais, Números de WhatsApp, Conectar número.

## Evidência

- Foto: `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/7363458-conectar-num.png`. No laboratório não existe Meta: não consegui completar, como previsto.

## Por que isso pesa para mim

Sou dono de restaurante, não programador. Não sei o que é WABA nem onde achar esses IDs. Com duas lojas, tenho medo de ligar o número do sushi na loja errada.

## Sugestão

Botão "Conectar com o Facebook" (login da Meta) e o nome da loja em destaque na janela: "Conectar número ao Tempero da Vó Lurdes". Deixar os IDs manuais numa seção "Avançado".

## Hipótese técnica

O fluxo Embedded Signup não está no caminho do dono; só o anexar por IDs (`plataforma_numeros` mencionada nos commits recentes).
