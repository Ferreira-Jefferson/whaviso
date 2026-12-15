---
id: kenji-r5-003
severidade: P2
persona: kenji
fase: Motoboys, rotas e cardápio
rota: /motoboys
lente: Persona
status: novo
---

## O que eu queria fazer
Cadastrar o Bruno na Vó Lurdes. Ele já existe nas duas lojas, mas eu esqueci e digitei de novo.

## O que aconteceu
O formulário "Novo motoboy" aceitou "Bruno" na Tempero da Vó Lurdes duas vezes, sem aviso. A lista passou a ter 3 cadastros "Bruno" (um com 2 lojas, dois com 1 loja cada). No seletor "Unir outro cadastro a Bruno" as opções aparecem como "Bruno", "Bruno", "Rafa", "Thiago": não dá para saber qual é qual. Na rodada 4 eu tinha visto "Já existe um motoboy chamado Bruno nesta loja... use Atende também em" (em Pessoas). Nesta tela não apareceu.

## Passos
1. Motoboys > "Novo motoboy" com a loja Tempero da Vó Lurdes.
2. Nome "Bruno", telefone qualquer, "Cadastrar". Repetir uma vez.
3. Ver a lista e abrir o seletor "Unir outro cadastro a Bruno".

## Evidência
Foto: `.claude/personas-qa/estado/personas-rodada5/kenji/fotos/2143400-bruno-dup.png`. `ver`: "Bruno 1 loja" (Vó), "Bruno 2 lojas", "Bruno 1 loja" (Vó); options "Bruno", "Bruno", "Rafa", "Thiago".

## Por que isso pesa para mim
O acerto do Bruno fica dividido em dois cadastros e eu pago a menos. A lista de despacho também mostra três "Bruno".

## Sugestão
Avisar "Já existe Bruno nesta loja" no próprio formulário. No "Unir", mostrar a loja e o telefone final de cada cadastro ("Bruno, Vó Lurdes, final 0000").

## Hipótese técnica
A checagem de nome repetido existe no fluxo de Pessoas e não no de `motoboys-conta`.
