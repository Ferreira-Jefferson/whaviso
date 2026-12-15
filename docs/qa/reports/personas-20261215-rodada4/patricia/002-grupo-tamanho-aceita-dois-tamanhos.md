---
id: patricia-r4-002
severidade: P2
persona: patricia
fase: Cardápio, opções e motoboys
rota: /salao
lente: Persona
status: novo
---

## O que eu queria fazer
Criar o grupo "Tamanho" do bolo (1 kg, 2 kg), obrigatório, e lançar o bolo na comanda do salão escolhendo um tamanho só.

## O que aconteceu
Criei o grupo com o tipo "Tamanho" e "Escolha obrigatória", deixando Mínimo e Máximo em branco. A lista do grupo mostra "Escolha 1 ou mais". Em "Lançar item" do Salão, o tamanho aparece como caixinhas (checkbox), não como botões de escolher um. Marquei "1 kg" e "2 kg" ao mesmo tempo e a tela aceitou. Já o recheio, com Mínimo 1 e Máximo 1, aparece como botões de escolher um.

## Passos
1. Cardápio, Grupos de opções, "Novo grupo": nome "Tamanho", tipo "Tamanho", marcar "Escolha obrigatória", marcar "Bolo de aniversário", Salvar. Opções "1 kg" e "2 kg".
2. Salão, abrir comanda, "Lançar item", escolher "Bolo de aniversário".
3. Marcar "1 kg" e "2 kg".

## Evidência
- Lista do grupo: "Escolha 1 ou mais · obrigatório".
- Foto: `.claude/personas-qa/estado/personas-rodada4/patricia/fotos/5096993-salao-tam.png` (dois tamanhos marcados, "Total do item: R$ 220,00").
- Recheio com Máximo 1: "Escolha 1 · obrigatório" e `radio`.

## Por que isso pesa para mim
Um bolo não tem 1 kg e 2 kg ao mesmo tempo. A atendente pode marcar os dois sem querer, e a ficha técnica baixa o estoque por tamanho. Eu não sabia que precisava pôr Máximo 1 num grupo que se chama "Tamanho".

## Sugestão
Quando o tipo for "Tamanho", já preencher Máximo 1 (e Mínimo 1 se for obrigatório), ou avisar ao salvar: "Tamanho costuma ser uma escolha só. Quer limitar a 1?".

## Hipótese técnica
O tipo do grupo não define máximo padrão; o formulário só usa os campos Mínimo e Máximo que o dono preencher.
