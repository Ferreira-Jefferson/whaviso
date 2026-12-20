---
id: patricia-r14-002
severidade: P2
persona: patricia
fase: pedido_problema
rota: /pedidos
lente: Persona
status: novo
---

# Cancelar encomenda com sinal pago não avisa que o sinal precisa voltar

## O que eu queria fazer

O cliente desistiu do kit festa e já tinha pago R$ 75,00 de sinal. Eu queria cancelar o pedido sem esquecer de devolver o dinheiro.

## O que aconteceu

O botão "Cancelar" abre só "Conte por que o pedido foi cancelado" com o campo de motivo. Não há aviso de que o cliente pagou R$ 75,00 e de que esse valor precisa ser devolvido. O pedido foi para Cancelados sem nenhuma lembrança. O aviso "Já pago ... precisa ser devolvido" só existe no Caixa, para pedido com problema.

## Passos

1. Criar encomenda de R$ 150,00 com sinal de R$ 75,00 (Pix) pelo simulador.
2. Em `/pedidos`, clicar em "Cancelar FDC-261220-003".
3. Escrever "Cliente desistiu" e clicar em "Cancelar pedido".

## Evidência

Diálogo "Cancelar FDC-261220-003": texto "Conte por que o pedido foi cancelado. O motivo, quem cancelou e a hora ficam no pedido." Sem menção ao sinal.

## Por que isso pesa para mim

Eu cancelo com pressa no balcão. Devolver o Pix é manual. Sem o aviso, o cliente fica sem o dinheiro e eu perco a confiança dele.

## Sugestão

No diálogo de cancelar, quando houver sinal ou Pix pago, escrever "O cliente já pagou R$ 75,00. Esse valor precisa ser devolvido." antes do botão. O mesmo aviso deve aparecer no detalhe do pedido cancelado.

## Hipótese técnica

O aviso mora em `frontend/src/modules/caixa/components/ResumoSessao.tsx:205`. O diálogo de cancelar em Pedidos não o usa.
