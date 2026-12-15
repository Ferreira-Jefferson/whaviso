---
id: kenji-r6-001
severidade: P2
persona: kenji
fase: Cardápio e pedidos
rota: /cardapio
lente: Persona
status: novo
---

## O que eu queria fazer
Criar o grupo "Molho" (escolha obrigatória) para o Escondidinho da Vó Lurdes e cadastrar as opções depois. O Escondidinho some na hora de vender e eu não sei por quê.

## O que aconteceu
Criei o grupo "Molho" com mínimo 1 e marquei o Escondidinho, sem nenhuma opção dentro. A tela salvou sem aviso. Depois:
- No "Novo pedido" (Pedidos) o Escondidinho nem aparece na lista de itens.
- No Salão ele aparece como "Escondidinho (R$ 38,00) - indisponível agora (fora do dia ou horário)". Ao escolher, a tela diz "Escondidinho não é vendido neste dia ou horário" (são 13h20, a loja está aberta e o item não tem dia restrito).
- No simulador de WhatsApp o pedido falha com `grupo_obrigatorio`: "Escolha as opções de "Molho" em Escondidinho.".
- Na lista de Grupos, "Molho" mostra "Nenhuma opção neste grupo ainda.", sem dizer que isso trava a venda do item.

## Passos
1. Vó Lurdes, Cardápio, Grupos de opções, "Novo grupo": nome "Molho", Mínimo 1, marcar Escondidinho, "Salvar" (e "Salvar mesmo assim" não era necessário, o item estava marcado).
2. Salão, abrir comanda, "Lançar item", abrir a lista de itens.
3. `clientes_simulados.mjs pedido --loja "Tempero da Vó Lurdes" ... --itens "Escondidinho"`.

## Evidência
Fotos: `.claude/personas-qa/estado/personas/kenji/fotos/1647195-salao-escondidinho.png` e `.../0728691-cardapio-vo-molho.png`.
Erro: `HTTP 422 grupo_obrigatorio`, "Escolha as opções de "Molho" em Escondidinho.".

## Por que isso pesa para mim
Eu paro de vender o prato mais pedido da Vó sem perceber. A tela do Salão me manda olhar o horário, que está certo, e eu perco tempo no lugar errado.

## Sugestão
- Ao salvar um grupo obrigatório sem opção, avisar: "Este grupo é obrigatório e não tem opções: o item fica sem poder ser vendido. Cadastre ao menos uma opção."
- No Salão e no Novo pedido, dizer o motivo real: "Escondidinho: o grupo obrigatório Molho não tem opções".
- Na lista de Grupos, marcar o grupo vazio e obrigatório com um selo de atenção.

## Hipótese técnica
A regra de disponibilidade do item trata "grupo obrigatório sem opção ativa" como indisponível e a tela só conhece a mensagem de dia/horário (motivo único em Salão e no seletor do Novo pedido).
