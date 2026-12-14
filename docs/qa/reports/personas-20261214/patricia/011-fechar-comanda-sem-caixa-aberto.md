---
id: patricia-011
severidade: P2
persona: patricia
fase: 8. Café no salão
rota: /salao, /caixa
lente: Produto
status: novo
---

# Fechar a comanda sem caixa aberto não explica o que fazer

## O que eu queria fazer
Fechar a conta da mesa 1 (2 cappuccinos e 1 brownie, R$ 40,00).

## O que aconteceu
Cliquei em "Fechar comanda", escolhi a forma de pagamento e confirmei. A api respondeu 409 `caixa_fechado`: "Abra um caixa antes de fechar a comanda". A tela não mostrou alerta visível, e a mesa continuou ocupada. Só depois de abrir o caixa (Caixa, saldo R$ 100,00) o fechamento funcionou. O caixa fechou com R$ 140,00 esperado e "O valor bateu com o esperado".

## Evidência
`HTTP 409 POST /v1/salao/comandas/<id>/fechar {"error":{"code":"caixa_fechado",...}}`

## Por que isso pesa para mim
Com cliente esperando, eu acharia que o botão travou.

## Sugestão
Mostrar a mensagem no diálogo, com atalho "Abrir caixa". Ou avisar na tela do Salão que o caixa está fechado.
