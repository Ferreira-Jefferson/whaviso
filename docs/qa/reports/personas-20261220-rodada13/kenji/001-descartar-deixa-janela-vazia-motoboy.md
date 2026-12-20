---
id: kenji-r13-001
severidade: P2
persona: kenji
fase: configuração
rota: /motoboys
lente: Persona
status: novo
---

# Depois de "Descartar", sobra uma janela "Novo motoboy" vazia e o botão Novo motoboy não abre

## O que eu queria fazer
Digitei o nome de um motoboy, apertei Esc, a tela perguntou se eu queria descartar. Cliquei "Descartar" e queria voltar à lista, ou abrir um cadastro novo em branco.

## O que aconteceu
O "Continuar editando" agora funciona: a janela fica aberta com o nome digitado (kenji-r12-001 corrigido nesse caminho). Mas o "Descartar" deixa na tela uma janela "Novo motoboy" só com o título, sem campos nem botões, com o fundo escurecido. Clicar em "Novo motoboy" dá timeout (a página fica sob a janela vazia). Esc fecha a janela vazia e só então o botão volta a abrir. Acontece no "Novo motoboy" e também no "Editar" (depois de descartar a edição, aparece a janela vazia com o título "Novo motoboy"). Repeti 4 vezes na conta kenji-r12, mesmo resultado, com ou sem passar antes por "Continuar editando".

## Passos
1. Entrar como kenji-r12, ir em /motoboys, clicar "Novo motoboy".
2. Preencher "Nome" com qualquer texto, teclar Esc: aparece "Descartar o que você digitou?".
3. Clicar "Descartar".
4. `ver`: `dialog "Novo motoboy"` com só o `heading`, sem textbox. Clicar "Novo motoboy": falha por timeout de 4 s.
5. Teclar Esc: a janela some. Clicar "Novo motoboy" abre o formulário normal.
Mesmo resultado em "Editar" de um motoboy: alterar o nome, Esc, "Descartar".

## Evidência
- Foto: `.claude/personas-qa/estado/personas/kenji/fotos/5419080-fantasma.png` (janela pequena e vazia sobre a tela escurecida).
- `ver` logo depois do "Descartar": `dialog "Novo motoboy": heading "Novo motoboy" [level=2]`, sem campos.

## Por que isso pesa para mim
Eu cancelei de propósito e a tela travou com uma caixa vazia. Parece que o sistema quebrou. Quem não pensa em apertar Esc de novo fica preso até dar F5. É a mesma sensação do bug anterior, só que agora no caminho de descartar.

## Sugestão
Depois de "Descartar", fechar tudo e voltar para a lista de motoboys, com o botão "Novo motoboy" funcionando de primeira.

## Hipótese técnica
O fechamento pelo "Descartar" parece deixar o `<dialog>` do formulário em estado aberto sem conteúdo (o conteúdo é desmontado, o elemento fica). Ver o componente da janela de motoboy em `frontend/src/modules/motoboys` e a confirmação de descarte compartilhada.
