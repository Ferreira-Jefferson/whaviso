---
id: cida-007
severidade: P2
persona: cida
fase: Deixar a loja pronta
rota: /pagamentos (Recebimento)
lente: Persona
status: novo
---

## O que eu queria fazer

Eu queria só cadastrar a minha chave Pix. Eu tenho medo de o sistema cobrar coisa sozinho.

## O que aconteceu

A chave Pix salvou bem ("Chave ativa", mostra só os 4 últimos dígitos). Mas a aba "Recebimento" fala de "Taxa de intermediação", "Eu pago a taxa / Repasso ao cliente", "Pelo Whaviso" e "Cartão... sempre processado pelo Whaviso (com a taxa)". Eu não sei se vou pagar taxa. Não está dito qual é o modo atual: o padrão "Minha chave Pix" fica marcado, mas a tela continua mostrando as opções de taxa.

## Passos

1. Mais > Pagamentos > "Chave Pix": cadastrar a chave. Funciona.
2. Tocar em "Recebimento" e ler.

## Evidência

- `.claude/personas-qa/estado/personas-rodada1/cida/fotos/5227980-recebimento.png`
- `.claude/personas-qa/estado/personas-rodada1/cida/fotos/5366788-pix.png`

## Por que isso pesa para mim

Meu maior medo é o sistema me cobrar sem eu saber. A tela cita taxa e repasse e não diz com todas as letras "no modo Minha chave Pix você não paga nada ao Whaviso".

## Sugestão

Esconder "Taxa de intermediação" e "Cartão" quando o modo é "Minha chave Pix". Dizer em uma frase: "Você não paga taxa. O dinheiro cai na sua conta."

## Hipótese técnica

A seção de taxa aparece sempre, mesmo com o modo "Minha chave Pix" marcado.
