---
id: cida-r11-002
severidade: P3
persona: cida
fase: Deixar a loja pronta (horários)
rota: /lojas?editar=horarios
lente: Persona
status: novo
---

## O que eu queria fazer
Abrir a segunda-feira, pôr 10:30 às 14:30 e saber que ficou gravado.

## O que aconteceu
"Abrir neste dia" agora mostra 09:00 e 18:00 sem gravar e só grava em "Confirmar horário" (correto). Depois de "Confirmar horário" a linha vira um período normal, mas não aparece "Salvo: 10:30 às 14:30". Esse aviso só aparece quando eu mudo a hora de um período que já existe.

## Passos
1. Lojas, Editar, Horários, "Abrir neste dia" na segunda.
2. Preencher abre 10:30 e fecha 14:30, "Confirmar horário".
3. `ver` logo depois: nenhum texto "Salvo". Mudar depois o "fecha" de sábado para 14:00 mostra `status: "Salvo: 10:30 às 14:00"`.

## Evidência
`ver` após "Confirmar horário": apenas os campos `Segunda-feira: abre` e `fecha` e o botão "Remover período". Foto: `.claude/personas-qa/estado/personas/cida/fotos/2388733-remover.png`.

## Por que isso pesa para mim
Eu não sei se gravou até recarregar a tela. Depois de 7 dias abertos, é muita dúvida.

## Sugestão
Mostrar o mesmo "Salvo: ..." ou um aviso curto ao confirmar um período novo.

## Hipótese técnica
`frontend/src/modules/lojas/disponibilidade/EditorHorarioAtendimento.tsx:103`: o aviso "Salvo" vive em `salvarFaixa`, que só a edição de campo chama; o caminho de criar período não chama `marcarAviso`.
