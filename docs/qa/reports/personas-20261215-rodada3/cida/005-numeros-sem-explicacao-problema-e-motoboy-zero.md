---
id: cida-r3-005
severidade: P2
persona: cida
fase: Fechar o dia
rota: /caixa e /motoboys
lente: Persona
status: novo
---

# Pedido com problema some do caixa e do acerto, e o Diego ganha R$ 0,00 na entrega fora da área

## O que eu queria fazer
Fechar o dia com os números batendo com o caderno: 6 pedidos, quanto entrou, quanto devo ao Diego.

## O que aconteceu
- Entreguei 6 pedidos, todos pagos (R$ 183,00). Depois marquei 1 como problema (R$ 22,00, Pix). O Caixa passou a mostrar "Total recebido R$ 161,00" e "5 pedidos pagos", sem dizer que tirou o pedido do problema. Não sei se o dinheiro desse pedido entrou ou volta.
- O Diego fez 5 entregas, mas "Quanto você deve aos motoboys" mostra "4 entregas R$ 15,00". Uma entrega foi a do pedido com problema; outra foi a fora da área, que paga R$ 0,00 ao motoboy ("Motoboy recebe: R$ 0,00"). Nada na tela explica.
- Em Movimentos do Caixa aparece "0" mesmo com 5 pedidos incluídos.

## Passos
1. Entregar 6 pedidos (um fora da área), marcar o último como problema.
2. Abrir Caixa e ver "Total recebido".
3. Abrir Motoboys e ver "Quanto você deve aos motoboys".

## Evidência
- Foto: `.claude/personas-qa/estado/personas-rodada3/cida/fotos/3314610-r3-caixa-fechado.png` (R$ 161,00, 5 pedidos pagos).
- Foto: `.claude/personas-qa/estado/personas-rodada3/cida/fotos/3259143-r3-acerto.png` (4 entregas R$ 15,00).

## Por que isso pesa para mim
Pago o Diego no fim do dia com esse número. Se eu pago R$ 15 e ele fez 5 entregas, ele reclama. E não sei se o Pix de R$ 22 caiu.

## Sugestão
Mostrar uma linha "Pedidos com problema fora da conta: 1 (R$ 22,00)" no Caixa e "1 entrega sem valor (fora da área)" no acerto do Diego. Avisar ao sair fora da área que o motoboy não recebe nada.

## Hipótese técnica
Caixa e acerto filtram `status = entregue` e excluem `problema`; a zona ausente dá `valor_motoboy = 0`.
