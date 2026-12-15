---
id: kenji-r2-001
severidade: P2
persona: kenji
fase: Configurar as duas
rota: /lojas (Editar > Horários)
lente: Persona
status: novo
---

## O que eu queria fazer
Abrir a sexta, o sábado e o domingo do sushi das 18:00 às 23:30. "Abrir neste dia" cria 09:00 às 18:00 e eu preciso mudar a hora.

## O que aconteceu
A aba Horários não tem botão Salvar e não mostra "Salvo". A hora só grava quando o campo perde o foco por um clique fora. Se eu digito e aperto Tab ou Esc, a janela mostra a hora nova, mas ao reabrir volta a anterior (09:00). Nenhum aviso de que perdeu.
O rótulo do botão de remover fica com a hora antiga ("Remover período 09:00 às 23:30") mesmo depois da mudança. Quando "abre" e "fecha" ficam iguais por um instante, a tela mostra "Abre e fecha não podem ser iguais".

## Passos
1. Lojas > Editar (Kenji Sushi Bar) > aba Horários > "Abrir neste dia" no sábado.
2. Preencha "Sábado: abre" com 18:00 e aperte Tab. Aguarde 2 s. Aperte Esc e abra Editar > Horários de novo: voltou 09:00.
3. Repita, mas clique no título "Disponibilidade" em vez de Tab: grava e sobrevive ao F5.

## Evidência
Passo 2: `textbox "Sábado: abre": 09:00`, `textbox "Sábado: fecha": 23:30`. Foto: .claude/personas-qa/estado/personas-rodada2/kenji/fotos/8984338-h4.png

## Por que isso pesa para mim
Eu acho que salvei o horário e a loja continua com o horário errado. Pedido entra fora do meu horário e o atendente responde sem eu saber.

## Sugestão
Botão "Salvar horários" visível, ou uma mensagem "Salvo" a cada mudança. Avisar se a janela fecha com mudança não gravada. Abrir o dia já com a faixa do dia anterior.

## Hipótese técnica
O salvamento depende do evento de blur do campo de hora; Tab/Esc não o disparam a tempo. Ver o componente de horários em `frontend/src/features/lojas`.
