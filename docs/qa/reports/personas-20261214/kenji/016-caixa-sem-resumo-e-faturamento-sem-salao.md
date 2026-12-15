---
id: kenji-016
severidade: P2
persona: kenji
fase: 8 Fechamento
rota: /caixa, /dashboard
lente: Persona
status: novo
---

## O que eu queria fazer

Fechar o caixa do sushi e ver o resumo do turno.

## O que aconteceu

1. Abri o caixa digitando 100 no saldo inicial. A tela entendeu R$ 1,00 (a máscara trata o número como centavos). Fechei contando 100 e deu certo, mas eu esperava R$ 100,00.
2. Fechei uma comanda de R$ 44,00 no Pix no Salão. Ela entrou no caixa como venda Pix. Bom.
3. Ao fechar o caixa, a tela voltou direto para "Nenhum caixa aberto". Não mostra resumo do turno, diferença nem histórico.
4. Os pedidos de entrega e retirada não entram no caixa. O caixa só conta o Salão e as vendas manuais.
5. O Dashboard mostra faturamento de R$ 72,00 (só pedidos entregues) e ignora os R$ 44,00 do salão. O Relatórios mostra o salão em bloco separado.

## Passos

1. /caixa, Abrir caixa, saldo 100. Fechar comanda no Salão. Fechar caixa conferindo 100.

## Evidência

Fotos: .claude/personas-qa/estado/personas-rodada1/kenji/fotos/3640206-caixa-pos-comanda.png e 3677901-caixa-fechado.png.

## Por que isso pesa para mim

Não sei o quanto o turno rendeu nem se a gaveta bateu.

## Sugestão

Mostrar um resumo ao fechar (esperado, conferido, diferença) e manter o histórico. Dizer na tela que pedidos de delivery não entram no caixa.

