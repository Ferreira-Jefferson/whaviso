---
id: patricia-012
severidade: P2
persona: patricia
fase: 7. Financeiro e fiscal
rota: /contas-a-pagar
lente: QA
status: novo
---

# Não consegui informar o vencimento das contas

## O que eu queria fazer
Lançar o aluguel de R$ 4.500,00 com vencimento no dia 5.

## O que aconteceu
O campo "Vencimento" só abre um calendário, sem digitação. Os cliques no calendário deram timeout e o popover aparece cortado atrás do modal na foto. Pelo teclado também não consegui escolher a data. Lancei as 3 contas (aluguel R$ 4.500,00, gás R$ 380,00, chocolate R$ 900,00) todas "Sem vencimento", total R$ 5.780,00. Pode ser limitação do navegador de teste, mas não há campo digitável como alternativa.

## Por que isso pesa para mim
Conta sem vencimento não avisa, e eu perco o prazo do aluguel.

## Sugestão
Aceitar data digitada e conferir o posicionamento do calendário dentro do modal. Mostrar o vencimento de forma opcional clara.
