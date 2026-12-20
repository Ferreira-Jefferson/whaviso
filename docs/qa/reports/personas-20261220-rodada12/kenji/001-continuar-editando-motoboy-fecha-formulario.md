---
id: kenji-r12-001
severidade: P1
persona: kenji
fase: motoboys
rota: /motoboys
lente: Persona
status: novo
---

## O que eu queria fazer

Estava cadastrando o motoboy da Vó Lurdes, apertei Esc sem querer, a tela perguntou "Descartar o que você digitou?" e eu quis "Continuar editando" para terminar o cadastro.

## O que aconteceu

Ao apertar Esc na janela "Novo motoboy" com o nome digitado, a pergunta aparece (o item kenji-r11-001 funciona nesse ponto). Mas a janela do formulário já sumiu da tela atrás da pergunta. Ao clicar "Continuar editando", a pergunta fecha e o formulário não volta: o nome digitado se perde. Depois disso, o botão "Novo motoboy" não abre mais a janela até eu recarregar a página (F5). Em "Nova loja" a mesma pergunta funciona e o formulário continua lá.

## Passos

1. Na Vó Lurdes, abra /motoboys e clique "Novo motoboy".
2. Preencha "Nome" com "Thiago".
3. Aperte Esc. Aparece "Descartar o que você digitou?" com a tela de fundo sem o formulário.
4. Clique "Continuar editando".
5. Rode `ver`: não há mais janela "Novo motoboy" nem campo "Nome".
6. Clique "Novo motoboy" de novo: nada abre (0 janelas na árvore). Recarregar a página resolve.
7. Contraste: Esc, "Descartar" e "Novo motoboy" abre normal; e em "Nova loja", Esc e "Continuar editando" mantém o formulário.

## Evidência

- Fotos (pasta do navegador kenji-r12): `descartar-motoboy` (pergunta sem formulário atrás) e `depois-continuar` (tela vazia, sem formulário).
- `ver` depois de "Continuar editando": nenhum `dialog`, nenhum `textbox "Nome"`.

## Por que isso pesa para mim

A pergunta promete que eu posso continuar, e o sistema joga fora o que digitei. Cadastro de motoboy tem nome, telefone e loja, e o botão ainda para de funcionar até eu dar F5. Eu perderia a confiança no aviso.

## Sugestão

"Continuar editando" deve voltar ao formulário com o que foi digitado. Se a janela fechar por Esc, não deve perder o conteúdo. O botão "Novo motoboy" deve abrir sempre.

## Hipótese técnica

`frontend/src/modules/motoboys_conta/components/MotoboyDialog.tsx:44-80`: o Esc fecha o `<dialog>` nativo antes de o `ConfirmDialog` abrir, e `aberto` continua verdadeiro. A janela não é reaberta ao cancelar (falta chamar `showModal` de novo ou cancelar o evento `cancel` do Esc). O estado preso também explica o botão que não reabre.
