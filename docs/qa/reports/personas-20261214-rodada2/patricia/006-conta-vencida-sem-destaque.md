---
id: patricia-r2-006
severidade: P2
persona: patricia
fase: 7. Financeiro e fiscal
rota: /contas-a-pagar
lente: Persona
status: novo
---

## O que eu queria fazer
Ver de relance o que está atrasado e o que vence primeiro.

## O que aconteceu
Lancei Aluguel (vence 05/01/2027), Boleto chocolate (20/12/2026) e Gás (10/12/2026, já vencido). A lista saiu nessa ordem, a do vencimento mais distante para a mais próxima, e o Gás vencido tem a mesma etiqueta "A pagar" das outras, sem aviso de atraso. O resumo diz só "A pagar R$ 6.080,00, 3 contas".

## Passos
1. Contas a pagar, aba "Fornecedores": cadastrar 3 fornecedores.
2. "Novo lançamento" três vezes (data digitada dd/mm/aaaa, funciona).
3. Olhar a lista "A pagar".

## Evidência
- Foto: `.claude/personas-qa/estado/personas-rodada2/patricia/fotos/0497552-contas.png`.
- `ver`: ordem Imobiliária (05/01/2027), Chocolates (20/12/2026), Comgás (10/12/2026).

## Por que isso pesa para mim
Posso pagar o aluguel antes do gás atrasado e levar multa. O que vence primeiro devia estar no topo.

## Sugestão
Ordenar por vencimento, marcar "Atrasada" em vermelho e somar "Vencido" no resumo.

## Hipótese técnica
Lista ordenada por criação, sem estado "vencida" no card.
