---
id: cida-r11-001
severidade: P2
persona: cida
fase: Deixar a loja pronta (cardápio)
rota: /cardapio
lente: Persona
status: novo
---

## O que eu queria fazer
Colocar o "Ovo frito" de R$ 3,00 no grupo "Adicionais". Eu não sei o que é "grupo"; só toquei em "Adicionar opção".

## O que aconteceu
Na aba Grupos de opções, cada grupo tem o seu botão "Adicionar opção". Toquei no primeiro, que era o da "Mistura do dia" (obrigatória). A janela "Nova opção" não diz em que grupo a opção vai entrar. O "Ovo frito" foi parar na Mistura do dia. A janela "Editar opção" também não tem Apagar nem Mover. Só deu para "Desligar", e o Ovo frito desligado continua na lista da Mistura do dia.

## Passos
1. Cardápio, Grupos de opções (já com "Mistura do dia" e "Adicionais" vazio).
2. Tocar em "Adicionar opção" (o primeiro da tela), preencher Ovo frito e R$ 3,00, Salvar.
3. Tocar em "Editar Ovo frito": só Salvar e Cancelar. Na lista só existe o interruptor "Desligar".

## Evidência
- `ver` do diálogo: heading "Nova opção", campos Nome, Preço, "Vem marcada por padrão", Salvar, Cancelar. Nenhum texto com o nome do grupo.
- Depois do erro: "Ovo frito Desligada + R$ 3,00" dentro de "Mistura do dia".
- Foto: `.claude/personas-qa/estado/personas/cida/fotos/1862102-dicaopcao.png` (a janela sem nome de grupo).

## Por que isso pesa para mim
Erro de toque é comum no celular. Eu não consigo desfazer: sobra um "Ovo frito" na lista de misturas que eu vou ter de desligar para sempre. Se eu esquecer de desligar, o cliente pode escolher ovo frito como mistura, e o grupo é obrigatório.

## Sugestão
- Escrever o nome do grupo no título: "Nova opção em Mistura do dia".
- Deixar apagar a opção (com confirmação) ou mover para outro grupo.

## Hipótese técnica
`frontend/src/modules/cardapio/components/OpcaoDialog.tsx:57` monta o título só com "Nova opção" ou "Editar opção", sem o grupo.
