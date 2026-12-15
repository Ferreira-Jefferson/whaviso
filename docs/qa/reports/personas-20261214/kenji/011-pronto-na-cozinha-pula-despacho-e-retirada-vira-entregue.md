---
id: kenji-011
severidade: P1
persona: kenji
fase: 6 Sexta à noite
rota: /cozinha, /despacho, /pedidos
lente: Persona
status: novo
---

## O que eu queria fazer

Trabalhar a fila do sushi: aceitar, cozinha faz, marcar Pronto, despachar o motoboy, entregar.

## O que aconteceu

1. Aceitar é "Mover" (Novo para Em preparo). Funciona, mas o nome não diz "aceitar".
2. Na Cozinha, ao clicar "Pronto", os pedidos de entrega vão direto para a coluna "Saiu para entrega" do painel, sem motoboy. O Despacho passa a mostrar "Nenhum pedido pronto para sair" e "Prontos 0". O pedido some da tela onde se escolhe o motoboy.
3. Os pedidos de retirada vão direto para "Entregue" quando a cozinha marca Pronto, sem o cliente ter pegado.
4. Nos pedidos que já estavam em "Saiu para entrega", o botão Mover só oferece "Entregue Avançar". O texto da janela diz "Dá para voltar uma etapa também", mas não existe botão de voltar.
5. O Despacho só lista o pedido antes do Pronto: ele aparece ainda como "Novo" na lista "Prontos para sair". O texto da tela diz que os pedidos aparecem "assim que entram em preparo".

## Passos

1. Sushi: 4 pedidos chegam. Em /pedidos, Mover cada um para Em preparo.
2. /cozinha: clicar Pronto nos 4.
3. /despacho: lista vazia. /pedidos: 3 entregas em "Saiu para entrega" e 1 retirada em "Entregue".
4. Mover pedido 261214-004: só "Entregue Avançar".

## Evidência

- Foto do painel após o Pronto: `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/7902264-fila-sushi.png`.
- Foto do Despacho vazio: `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/7818518-despacho-sushi.png`.
- O mesmo aconteceu na Vó Lurdes.

## Por que isso pesa para mim

Na sexta à noite, o painel diz que 3 pedidos "saíram" e nenhum motoboy saiu. O cliente da retirada recebe "entregue" antes de buscar. Eu só despacho o motoboy se lembrar de fazer isso antes de a cozinha apertar Pronto, o que não é a ordem natural.

## Sugestão

- Pronto na cozinha deve mover para "Pronto para sair" (entrega) ou "Pronto para retirar" (retirada).
- "Saiu para entrega" só depois de o Despacho atribuir o motoboy.
- O Despacho deve listar os pedidos Prontos.
- Dar botão de voltar etapa, como o texto promete, ou tirar a frase.

## Hipótese técnica

A transição "pronto" da cozinha parece mapear direto para o status exibido em "Saiu para entrega" (entrega) e "Entregue" (retirada). A lista do Despacho filtra por status anterior ao Pronto.
