---
id: kenji-001
severidade: P1
persona: kenji
fase: 3 Configurar as duas
rota: /lojas (Editar loja > Horários)
lente: Persona
status: novo
---

## O que eu queria fazer

Cadastrar o horário do Kenji Sushi Bar: 18h às 23h30. Sem horário, a loja não sabe quando atende.

## O que aconteceu

Na aba Horários, cada dia mostra "Fechado" e "Sem horário cadastrado.". Não existe botão para abrir o dia. Cliquei no dia, na linha e naveguei com o teclado: nada acontece. O aviso no topo diz "Fora do horário agora" e "Atendente em silêncio". Uma loja nova nunca consegue ter horário de atendimento pela tela.

## Passos

1. Entrar como Kenji, criar a loja, clicar em Editar.
2. Abrir a aba Horários.
3. Clicar em "Segunda-feira", "Sexta-feira" e em "Sem horário cadastrado.".
4. Rolar a janela até o fim: só os 7 dias com "Fechado".

## Evidência

- Foto: `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/4503352-hor4.png`.
- Árvore de acessibilidade: cada dia só tem texto, sem botão.
- Na página Agenda (`/agendamento`) também não há horário de loja: ela só trata pedido agendado.

## Por que isso pesa para mim

Tenho duas lojas com horários diferentes (a Vó Lurdes tem duas faixas por dia). Sem horário, a loja fica "fora do horário" para sempre. O atendente fica mudo e o pedido ao vivo pode ser recusado.

## Sugestão

Mostrar o botão "Abrir neste dia" também nos dias sem horário. Oferecer "copiar para os outros dias" e "Seg a Sex igual", pois cadastrar 7 dias com 2 faixas à mão é longo.

## Hipótese técnica

`frontend/src/modules/lojas/disponibilidade/EditorHorarioAtendimento.tsx:107`: o ramo "sem faixa" mostra só o texto. O botão `adicionar(dia)` (com o rótulo "Abrir neste dia") está no outro ramo, que só roda quando já existe uma faixa ativa ou inativa. O `className` do botão trata o caso `ativas.length === 0`, o que mostra que a intenção era exibi-lo.
