---
id: patricia-r6-002
severidade: P2
persona: patricia
fase: Atendente automático e canais
rota: /canais
lente: Persona
status: novo
---

# "Conectar com a Meta" fica em "Carregando" para sempre e o Cancelar fica desligado

## O que eu queria fazer

Conectar o WhatsApp da loja. No laboratório a Meta não existe, então eu esperava uma mensagem clara de que não deu e um jeito de fechar a janela.

## O que aconteceu

Cliquei em "Conectar com a Meta". O botão virou "Carregando Conectar com a Meta" e os três botões da janela ficaram desligados: "Prefiro o passo a passo manual", "Conectar com a Meta" e "Cancelar". Esperei mais de 10 segundos e nada mudou. Nenhuma mensagem apareceu na tela. Só a tecla Escape fechou a janela. O console registrou `FB.login can no longer be called from http pages`, mas a tela não mostra isso ao dono.

## Passos

1. Ir em Configuração, Canais, aba "Números de WhatsApp".
2. Clicar "Conectar número" e depois "Conectar com a Meta".
3. Esperar 10 segundos e rodar `ver`.
4. Tentar clicar em "Cancelar": o botão está `disabled`.

## Evidência

```
button "Prefiro o passo a passo manual" [disabled]
button "Carregando Conectar com a Meta" [disabled]:
button "Cancelar" [disabled]
```

Console: `The method FB.login can no longer be called from http pages`.

## Por que isso pesa para mim

Se a janela da Meta não abrir (bloqueador de pop-up, navegador sem suporte, internet ruim), eu fico presa numa janela que não avisa nada e não deixa cancelar nem escolher o passo a passo manual. Eu acharia que o sistema travou.

## Sugestão

Depois de uns 10 a 15 segundos sem resposta da Meta, voltar os botões ao normal e mostrar: "Não conseguimos abrir a janela da Meta. Tente de novo ou use o passo a passo manual." Deixar "Cancelar" sempre ativo.

## Hipótese técnica

O laboratório roda em http e o login do Facebook exige https, então o retorno da chamada nunca chega. O estado de carregando não tem tempo limite nem tratamento de erro. Vale conferir também o caso real de o dono fechar a janela da Meta sem escolher número.
