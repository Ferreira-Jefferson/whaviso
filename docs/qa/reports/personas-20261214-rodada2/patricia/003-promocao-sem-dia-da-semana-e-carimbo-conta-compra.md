---
id: patricia-r2-003
severidade: P2
persona: patricia
fase: 6. Trazer o cliente de volta
rota: /promocoes
lente: Persona
status: novo
---

## O que eu queria fazer
Uma promoção só de terça (fatia + cappuccino por R$ 26,00) e um cartão de 10 cafés, o 11º grátis.

## O que aconteceu
- O combo "Terça doce" (fatia + cappuccino, R$ 26,00) foi criado e ficou "Vigente", sem prazo. O formulário só tem "Começa em" e "Termina em". Não existe dia da semana, então o combo vale todos os dias. O item do cardápio já tem dias da semana, a promoção não.
- A fidelidade por carimbo ficou boa ("A cada 10 compras, 1 grátis: brinde de R$ 14,00"), mas conta compras, não cafés. Cliente que compra 10 brownies ganha o brinde.

## Passos
1. Promoções, "Nova promoção", "Combo", nome "Terça doce", preço 26, adicionar Fatia de bolo e Cappuccino, "Criar promoção".
2. Procurar onde limitar à terça: não há.
3. Fidelidade, "Carimbo", ligar, salvar.

## Evidência
- `ver`: `row "Terça doce Combo R$ 26,00 (preço do combo) Sem prazo 0 Vigente"`.
- Fidelidade: `A cada 10 compras, 1 grátis: brinde de R$ 14,00.`

## Por que isso pesa para mim
Eu precisaria ligar e desligar o combo à mão toda terça, ou perco margem nos outros dias.

## Sugestão
Dias da semana (e horário) em promoção, igual ao item. No carimbo, permitir escolher qual item conta ("cappuccino").

## Hipótese técnica
Formulário de promoção sem os campos de dia usados em `EditorItem` do cardápio.
