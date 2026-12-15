---
id: kenji-r4-001
severidade: P2
persona: kenji
fase: Dashboard e relatórios
rota: /relatorios
lente: Persona
status: novo
---

## O que eu queria fazer
Ver, em "Todas as lojas", quanto o salão faturou em cada casa e em qual mesa.

## O que aconteceu
No relatório "Agrupar por Motoboy", o bloco "Salão (mesas)" lista "Mesa 2", "Mesa 1", "Mesa 2", "Mesa 1" sem dizer a loja. Quatro linhas, duas lojas, nomes repetidos. A tabela dos motoboys logo acima já traz "Bruno (Kenji Sushi Bar)" e "Bruno (Tempero da Vó Lurdes)".

## Passos
1. Entrar como Kenji, abrir Relatórios.
2. Marcar "Todas as lojas" e "30 dias", agrupar por Motoboy, "Gerar relatório".
3. Descer até "Salão (mesas)".

## Evidência
Foto: `.claude/personas-qa/estado/personas-rodada4/kenji/fotos/5524256-rel-motoboy.png` (Mesa 2 R$ 79,00, Mesa 1 R$ 60,00, Mesa 2 R$ 38,00, Mesa 1 R$ 34,00; soma R$ 211,00).

## Por que isso pesa para mim
Não sei qual Mesa 2 vendeu R$ 79,00. Para conferir o caixa de cada casa eu teria de abrir a loja uma a uma.

## Sugestão
Pôr o nome da loja na linha, como já é feito com o motoboy: "Mesa 2 (Kenji Sushi Bar)".

## Hipótese técnica
O bloco do salão agrupa só por mesa e não repete o rótulo de loja que a tabela de motoboys usa.
