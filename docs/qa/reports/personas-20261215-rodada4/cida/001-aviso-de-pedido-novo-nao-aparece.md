---
id: cida-r4-001
severidade: P2
persona: cida
fase: Almoço de terça
rota: /pedidos
lente: Persona
status: novo
---

# Chega pedido novo e eu não vejo nenhum aviso na tela

## O que eu queria fazer
Ficar em Pedidos, olhando a cozinha, e saber na hora que chegou uma marmita nova.

## O que aconteceu
Rodei o simulador (pedidos 003 e 007) e tirei a foto na hora, com a tela aberta em Pedidos. Os contadores subiram (Pedidos 3, Abertos 3), mas não aparece nenhum aviso de "pedido novo", nem no texto da tela nem na foto. Isso é o mesmo que a rodada 3 (cida-r3-004). A mudança de "12 s" e de "comparar pedidos" não ficou visível para mim.
Ao lançar pedido à mão (007) com a aba "Concluído" aberta, a tela continuou em "Concluído" e o pedido foi para "Novo 1", sem sinal.
Ressalva: o aviso pode depender do canal real de tempo real. Nesta tela só aparece "Ao vivo".

## Passos
1. Abrir Pedidos.
2. Rodar o simulador: pedido --loja "Marmitaria da Cida" --origem whatsapp ... (entrega, dinheiro).
3. Rodar foto e ver em seguida.

## Evidência
- Foto logo após a chegada do pedido 003: .claude/personas-qa/estado/personas-rodada4/cida/fotos/4023731-r4-toast.png (sem aviso).
- ver: apenas "status: Ao vivo".

## Por que isso pesa para mim
Eu cozinho de costas para o celular. Sem aviso que fica na tela, perco a mensagem, como no caderno.

## Sugestão
Aviso que fique até eu tocar, com o nome do cliente, e a aba "Novo" com um ponto ou número que chame a atenção. Se eu estou em outra aba, a tela deve me levar ou avisar.

## Hipótese técnica
O toast pode depender de evento do realtime que o pedido do simulador não dispara, ou ser removido antes da captura. Não confirmado.
