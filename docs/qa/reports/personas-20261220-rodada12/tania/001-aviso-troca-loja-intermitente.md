---
id: tania-r12-001
severidade: P3
persona: tania
fase: Entrar
rota: /caixa
lente: Persona
status: novo
---

# O aviso "Esta aba agora mostra ..." aparece só às vezes ao trocar de loja

## O que eu queria fazer
Trocar de loja e ter certeza, pelo aviso sob o seletor, de qual loja esta aba mostra agora.

## O que aconteceu
Como financeiro (tania-t12), troquei de loja pelo seletor nas duas direções, em Caixa, Contas a pagar, Relatórios, Acerto do motoboy, Notas fiscais e Custos. O aviso apareceu na maioria das trocas (cerca de 30 de 40), mas faltou em trocas reais em que o título e a loja do seletor mudaram. Faltou, por exemplo, na primeira troca depois de abrir o navegador e entrar por "/", e em sequências depois de recarregar a página. Nas mesmas telas e na mesma sessão, outras trocas mostraram o aviso. A correção da leva 15 melhorou (antes faltava em 4 de 4), mas não fechou.

## Passos
1. Entrar como tania-t12 e abrir /caixa.
2. Anotar a loja do seletor. Clicar em "Trocar de loja" e escolher a outra loja.
3. Rodar `ver` e procurar "Esta aba agora mostra". Repetir com recarregar a página antes.

## Evidência
- Sem aviso: `.claude/personas-qa/estado/personas/tania-t12/fotos/9041830-r12-falha-aviso.png` (Caixa · Tempero da Vó Lurdes, nada sob o seletor, logo após recarregar e trocar).
- Com aviso, mesma tela: `.../fotos/8580932-r12-aviso-ok2.png`.
- Resultados por tentativa (1 = aviso, 0 = sem): após `ir /caixa`: 1 1 1 1 1 e 0 1 1; após recarregar: 1 1 0 e 0 0 0 (duas vezes, com a primeira troca real faltando).

## Por que isso pesa para mim
Abro as duas lojas no mesmo dia e confiro números. O aviso é a confirmação de qual loja estou vendo; quando some, dependo só do título.

## Sugestão
O aviso deve aparecer em toda troca de loja, sem exceção.

## Hipótese técnica
`frontend/src/shared/tenant/SeletorLoja.tsx` (efeito de `idAnterior`): se `lojaAtiva` passa por null ou o componente remonta depois de carregar a página, `idAnterior` volta a null e a troca não avisa.
