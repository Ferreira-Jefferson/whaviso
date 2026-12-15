---
id: cida-003
severidade: P1
persona: cida
fase: Deixar a loja pronta
rota: /cardapio
lente: Persona
status: novo
---

## O que eu queria fazer

Eu queria que toda marmita (P e G) obrigasse o cliente a escolher a "Mistura do dia": frango assado, bife acebolado ou linguiça.

## O que aconteceu

Criei o grupo "Mistura do dia" (escolha obrigatória, mínimo 1, máximo 1) com as 3 opções. Mas nenhuma tela me deixa ligar o grupo à Marmita P nem à Marmita G. "Editar item" só tem nome, descrição, preço, categoria e "Sugerir no atendimento". "Editar grupo" não tem lista de itens. O grupo ficou solto.

## Passos

1. Cardápio > "Grupos de opções" > "Novo grupo": nome "Mistura do dia", mínimo 1, máximo 1, escolha obrigatória.
2. "Adicionar opção" 3 vezes (frango assado, bife acebolado, linguiça).
3. Voltar para "Cardápio" e abrir "Editar Marmita P". Procurar onde escolher o grupo.
4. Abrir "Editar grupo Mistura do dia". Procurar onde escolher os itens.

## Evidência

- `.claude/personas-qa/estado/personas-rodada1/cida/fotos/4881544-editar-item.png` (Editar item sem campo de grupo)
- `ver` de "Editar grupo": só Nome, Tipo, Mínimo, Máximo e "Escolha obrigatória".

## Por que isso pesa para mim

Sem a ligação, o cliente pede marmita sem dizer a mistura, e eu volto ao caderno para perguntar. A regra que mais importa no meu cardápio não funciona.

## Sugestão

No "Editar item", uma seção "Escolhas do cliente" com os grupos marcáveis. Ou, no "Editar grupo", uma lista "Vale para quais itens".

## Hipótese técnica

A ligação grupo-item só existe no fluxo de Importar: `frontend/src/modules/cardapio/importacao/aplicarLote.ts:84-86` chama o vínculo com `excecoes`. `ItemDialog` e `GrupoDialog` em `frontend/src/modules/cardapio/components/` não chamam esse endpoint.
