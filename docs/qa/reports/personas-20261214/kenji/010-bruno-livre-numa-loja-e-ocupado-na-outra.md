---
id: kenji-010
severidade: P1
persona: kenji
fase: 6 Sexta à noite
rota: /despacho
lente: Persona
status: novo
---

## O que eu queria fazer

Despachar o Bruno com 1 pedido do sushi e 1 da Vó Lurdes na mesma saída, ou ao menos ver que ele já está ocupado na outra loja.

## O que aconteceu

Atribuí o Bruno ao pedido 261214-006 do sushi. O Despacho do sushi passou a mostrar "Bruno Moto 0 corridas 1 pedido". Troquei para a Vó Lurdes: lá o Bruno aparece como "Bruno Moto Livre". Atribuí o Bruno ao 261214-006 da Vó Lurdes e ele ficou com "1 pedido" também. Cada loja acha que ele está sozinho. Não existe tela que una as duas saídas nem aviso de que o motoboy já tem entrega na outra loja.

## Passos

1. Loja Kenji Sushi Bar, /despacho: escolher Bruno no pedido 261214-006, clicar Atribuir.
2. Trocar de loja para Tempero da Vó Lurdes, /despacho: ver o Bruno "Livre".
3. Atribuir o Bruno ao pedido 261214-006 da Vó.

## Evidência

- Foto do sushi após atribuir: `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/8072613-atribuido.png`. Foto da Vó com o Bruno "Livre": `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/8119696-bruno-livre-vo.png`.
- Bruno aparece nas duas lojas porque eu o cadastrei duas vezes (achado kenji-006).

## Por que isso pesa para mim

Bruno recebe por entrega das duas lojas. O sistema pode mandá-lo para duas pontas de São Paulo ao mesmo tempo, e eu não vejo o total que devo a ele. É o erro que já tive: motoboy errado indo para a loja errada.

## Sugestão

Motoboy único por conta, com o estado (livre, em rota) valendo para todas as lojas em que ele roda. No Despacho de cada loja, mostrar "Bruno está em rota pela outra loja".

## Hipótese técnica

Motoboy é uma pessoa com `loja_id` (kenji-006); o estado da corrida é por loja.
