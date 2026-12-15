---
id: cida-r3-004
severidade: P2
persona: cida
fase: Almoço de terça
rota: /pedidos
lente: Persona
status: novo
---

# Pedido novo chega e eu não vejo aviso nem o pedido

## O que eu queria fazer
Estar em Pedidos e ficar sabendo na hora que chegou uma marmita nova.

## O que aconteceu
Com a aba "Entregue" aberta, mandei 1 pedido pelo simulador e esperei 3 segundos três vezes. Os contadores do topo subiram (Pedidos 8, Abertos), mas não apareceu nenhum aviso de "pedido novo" no texto da tela nem na foto. A lista continuou na aba "Entregue", sem sinal de que a aba "Novo" ganhou um pedido. Também no Caixa não apareceu nenhum aviso.
Ressalva: o aviso pode ser rápido e a captura pode ter perdido. Peço que o time confirme.

## Passos
1. Abrir Pedidos, tocar na aba "Entregue".
2. Rodar o simulador: `pedido --loja "Marmitaria da Cida" --origem whatsapp ... --modalidade retirada`.
3. Olhar a tela por 3 s, 3 vezes (`ver`).

## Evidência
- Foto do Caixa na hora da chegada: `.claude/personas-qa/estado/personas-rodada3/cida/fotos/3230070-r3-toast.png` (sem aviso).
- `ver`: `status: Ao vivo` apenas; nenhum `alert` ou texto "novo pedido".

## Por que isso pesa para mim
Eu fico na cozinha olhando outra aba. Sem aviso visível, perco a mensagem, como no caderno.

## Sugestão
Aviso que fique na tela até eu tocar, com o nome do cliente, e um número na aba "Novo".

## Hipótese técnica
O toast pode ser transitório demais ou só aparecer na rota do quadro com a aba "Novo". Não confirmado.
