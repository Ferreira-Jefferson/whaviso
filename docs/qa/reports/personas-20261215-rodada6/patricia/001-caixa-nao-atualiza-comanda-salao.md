---
id: patricia-r6-001
severidade: P2
persona: patricia
fase: Caixa e financeiro
rota: /caixa
lente: Persona
status: novo
---

# O caixa aberto não se atualiza quando a atendente fecha uma comanda no salão

## O que eu queria fazer

Deixar a tela do Caixa aberta no notebook e ver o "Esperado em dinheiro" subir sozinho enquanto a atendente fecha as contas das mesas. Assim eu confiro a gaveta no fim do turno sem ficar recarregando.

## O que aconteceu

Com o caixa aberto, fechei a comanda da Mesa 1 (R$ 40,00, pagamento em Dinheiro) numa segunda aba. A aba do Caixa ficou com "Esperado em dinheiro R$ 168,00" e "Total recebido R$ 540,00" por mais de 5 segundos. Só depois de recarregar a página o valor mudou para R$ 208,00 e o Salão passou a mostrar R$ 40,00. Quando um pedido muda (retirada em dinheiro de R$ 14,00), a mesma tela se atualiza sozinha (R$ 208,00 para R$ 222,00). A correção da rodada 5 vale para pedido, mas não para a comanda do salão.

## Passos

1. Abrir o caixa com R$ 100,00 e clicar "Incluir no caixa" (esperado R$ 168,00).
2. Abrir uma segunda aba em /salao, abrir a Mesa 1, lançar 2 Cappuccinos e 1 Brownie (total R$ 40,00).
3. Em "Fechar comanda", escolher Dinheiro e confirmar.
4. Voltar para a aba do Caixa e rodar `ver` depois de 5 segundos: o esperado continua R$ 168,00.
5. Recarregar: R$ 208,00 e "Salão R$ 40,00".

## Evidência

- Antes de recarregar: `Esperado em dinheiro R$ 168,00 ... Total recebido R$ 540,00`.
- Depois de recarregar: `Esperado em dinheiro R$ 208,00 ... Total recebido R$ 580,00` e `Salão R$ 40,00`.
- Contraste: depois de entregar o pedido 261215-008 (R$ 14,00, dinheiro), a mesma aba passou de R$ 208,00 para R$ 222,00 sem recarregar.

## Por que isso pesa para mim

A conta do salão é justamente o dinheiro que passa pela mão da atendente de balcão. Se eu confiro o caixa na tela sem recarregar, o valor esperado fica errado e eu posso achar que falta dinheiro na gaveta.

## Sugestão

Atualizar o Caixa também quando uma comanda fecha, do mesmo jeito que já atualiza quando um pedido muda.

## Hipótese técnica

O aviso em tempo real do Caixa provavelmente escuta só o evento de pedido e não o de comanda do salão. Conferir qual evento a tela do Caixa assina e se o fechamento de comanda publica um.
