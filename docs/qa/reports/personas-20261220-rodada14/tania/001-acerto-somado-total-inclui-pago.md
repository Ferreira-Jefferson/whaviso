---
id: tania-r14-001
severidade: P1
persona: tania
fase: 3
rota: /contas-a-pagar (Acerto de motoboys > Todas as lojas)
lente: Persona
status: novo
---

Reabre o tania-r8v-31 (o número ainda não bate depois de pagar uma loja).

## O que eu queria fazer
Pagar o Bruno na Kenji e, em "Todas as lojas", ver quanto ainda devo a ele.

## O que aconteceu
Bruno tinha 2 entregas: Kenji R$ 5,00 e Vó Lurdes R$ 4,00. Paguei a Kenji em "Esta loja". Em "Todas as lojas", a linha da Kenji ganha o selo "Pago", mas o cartão "Total a pagar nas lojas" e a linha do Bruno seguem em R$ 9,00. A tela "Acerto do motoboy" (Hoje) mostra o certo: "1 entrega a pagar (1 já paga) R$ 4,00". O valor não muda mesmo recarregando a página.

## Passos
1. Entrar como Tânia (financeiro), Kenji Sushi Bar. Contas a pagar > Acerto de motoboys > Todas as lojas: Bruno R$ 9,00.
2. Esta loja > Marcar como pago > Confirmar pagamento (R$ 5,00).
3. Todas as lojas: "Total a pagar nas lojas R$ 9,00"; expandir o Bruno: "Kenji Sushi Bar Pago 1 ent. R$ 5,00".
4. Menu Acerto do motoboy: Total a pagar R$ 4,00.

## Evidência
Fotos: `.claude/personas-qa/estado/personas/tania-t12/fotos/0006839-acerto-todas-r14.png` e `0051252-acerto-pos-pago.png`.

## Por que isso pesa para mim
Eu pagaria o Bruno duas vezes pelo valor da Kenji, ou deixaria de confiar no total. Duas telas dão dois números para a mesma dívida.

## Sugestão
O cartão e a linha do motoboy devem mostrar o que falta pagar (R$ 4,00), com o total do período à parte, ou o rótulo deve dizer "Total do período".

## Hipótese técnica
`frontend/src/modules/contas_pagar/components/AcertoSomado.tsx:34` usa `acerto.data.total_centavos` (total do período) sob o rótulo "Total a pagar nas lojas"; a linha por loja já tem `a_pagar_centavos`.
