---
id: cida-r3-003
severidade: P2
persona: cida
fase: Deixar a loja pronta
rota: /cardapio
lente: Persona
status: novo
---

# Grupo "Mistura do dia" salva sem nenhum item marcado e sem avisar

## O que eu queria fazer
Criar a "Mistura do dia" obrigatória para as marmitas P e G.

## O que aconteceu
Em "Novo grupo de opções", todos os itens de "Vale para estes itens" vêm desmarcados. Preenchi o nome, marquei "Escolha obrigatória" (mínimo virou 1 sozinho, isso ficou bom) e salvei. O grupo foi criado "Escolha 1 · obrigatório", sem erro nem aviso, mas não valia para nenhuma marmita. Só ao abrir "Editar grupo" vi que nenhum item estava marcado.

## Passos
1. Cardápio > Grupos de opções > "Novo grupo".
2. Nome "Mistura do dia", marcar "Escolha obrigatória", Máximo 1.
3. Tocar em "Salvar" sem mexer nos itens.
4. Tocar em "Editar grupo Mistura do dia".

## Evidência
- `ver` da edição: `checkbox "Marmita P": "on"` e `checkbox "Marmita G": "on"` sem `[checked]`, depois de salvar.

## Por que isso pesa para mim
O cliente pediria marmita sem escolher a mistura e eu cozinharia sem saber qual. Eu só descobriria na hora do pedido.

## Sugestão
Avisar "Este grupo não vale para nenhum item" antes de salvar, ou deixar os itens marcados por padrão.

## Hipótese técnica
Formulário de grupo inicia `item_ids` vazio e não valida tamanho.
