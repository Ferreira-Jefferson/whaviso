---
id: cida-r11-003
severidade: P3
persona: cida
fase: Deixar a loja pronta (zonas)
rota: /lojas (Entrega, Nova zona)
lente: Persona
status: novo
---

## O que eu queria fazer
Cadastrar o bairro Limão com taxa R$ 6,00 sem escrever "Limão" duas vezes.

## O que aconteceu
Na zona por bairro o Nome pode ficar vazio e a zona usa o bairro (correto). Mas o campo "Nome da zona" não diz "opcional" na tela. A frase "Opcional. Vazio usa o nome do bairro." só aparece dentro da dica do (?), que abre em foco ou passar o mouse.

## Passos
1. Lojas, Editar, Entrega, "Nova zona" (tipo Bairro).
2. Deixar o Nome vazio, preencher Bairro, taxa e motoboy, "Criar zona": a zona entra com o nome do bairro.
3. Tecla Tab até o (?) do Nome: o tooltip diz "Opcional. Vazio usa o nome do bairro."

## Evidência
`ver` do formulário: `text: Nome da zona`, `button "Sobre: Nome da zona"`, `textbox "Nome da zona"`. O placeholder é "Ex.: Centro". Foto: `.claude/personas-qa/estado/personas/cida/fotos/1495507-zonaNome.png`.

## Por que isso pesa para mim
Quem não toca no (?) preenche duas vezes, como antes. Pequeno, mas o campo parece obrigatório.

## Sugestão
Pôr "(opcional)" no rótulo ou "Se vazio, usa o bairro" no placeholder.

## Hipótese técnica
O texto fica só na prop `dica` do campo (`frontend/src/shared/ui/Field.tsx:41`).
