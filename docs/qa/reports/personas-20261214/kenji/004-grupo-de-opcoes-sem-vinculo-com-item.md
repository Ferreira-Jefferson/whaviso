---
id: kenji-004
severidade: P1
persona: kenji
fase: 3 Configurar as duas
rota: /cardapio
lente: Persona
status: novo
---

## O que eu queria fazer

Fazer o PF de bife pedir "fritas ou salada" (escolha obrigatória) e o Temaki do sushi pedir "arroz normal ou sem arroz +R$ 4,00".

## O que aconteceu

Criei o grupo "Acompanhamento" (mínimo 1, máximo 1, obrigatório) com as opções Fritas e Salada. Em nenhuma tela encontrei como ligar o grupo ao item "PF de bife". A janela Editar item só tem nome, descrição, preço, categoria e "Sugerir no atendimento". A janela Editar grupo só tem nome, tipo, mínimo, máximo e obrigatório. O cartão do item não mostra grupo nenhum.

## Passos

1. /cardapio, aba Grupos de opções, Novo grupo "Acompanhamento", obrigatório, mín. 1, máx. 1. Adicionar opção "Fritas" e "Salada".
2. Aba Cardápio, Editar PF de bife.
3. Procurar um campo de grupos: não existe. Repetir em Editar grupo: não existe.

## Evidência

- `ver` da janela "Editar item": campos Nome, Descrição, Preço, Categoria, Sugerir no atendimento.
- Foto do cardápio: `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/6316267-cardapio-cheio.png`.
- O código só liga grupo a item na importação por foto (`frontend/src/modules/cardapio/importacao/aplicarLote.ts`).

## Por que isso pesa para mim

O cliente do WhatsApp pede PF sem escolher o acompanhamento, e o Temaki sem a opção de arroz que muda o preço (+R$ 4,00). A cozinha erra o prato ou o valor sai errado. O grupo existe, mas não serve para nada.

## Sugestão

Na janela Editar item, uma seção "Grupos de opções" com caixas para marcar os grupos do item. O cartão do item deve mostrar um selo com os grupos ligados.

## Hipótese técnica

Falta no `ItemDialog.tsx` o campo de grupos. O vínculo só existe no fluxo de importação.
