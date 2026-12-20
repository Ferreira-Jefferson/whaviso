---
id: joana-r10-002
severidade: P1
persona: joana
fase: 2 (clientes_fiado)
rota: /clientes
lente: Persona
status: novo
---

## O que eu queria fazer
Seu Osvaldo ligou, lancei o pedido e ele desistiu pelo telefone. Lancei outro, fiado. Abri o cliente para ver quanto ele já gastou e quanto deve.

## O que aconteceu
O cliente mostra "Pedidos 2, Gasto R$ 51,00". Só o pedido de R$ 21,00 vale: o de R$ 30,00 foi cancelado. O cancelado entra no número de pedidos e no gasto. Com a Ana, que tem 1 pedido entregue de R$ 25,00, o gasto bate (R$ 25,00).

## Passos
1. Novo pedido manual para o Seu Osvaldo (entrega, Marmita G, R$ 30,00 com taxa). Lançar.
2. Cancelar o pedido com o motivo "Cliente desistiu ao telefone".
3. Novo pedido manual para o mesmo cliente (retirada, R$ 21,00, fiado). Lançar.
4. Abrir /clientes e tocar em Seu Osvaldo.

## Evidência
`ver` do cliente: "Pedidos 2 Gasto R$ 51,00 Último pedido 20/12/2026". Foto: `.claude/personas-qa/estado/personas/joana-t11/fotos/6977086-cliente.png`. A lista de pedidos do dia traz MC-261220-007 cancelado (R$ 30,00) e MC-261220-008 novo (R$ 21,00).

## Por que isso pesa para mim
Eu olho o cliente para saber se vale fiar mais uma marmita. Um gasto inflado por pedido que nunca existiu me faz confiar em quem talvez não mereça, e o dono vê o mesmo número.

## Sugestão
Contar em "Pedidos" e "Gasto" só pedido que valeu (sem cancelado). Mostrar também o quanto o cliente deve no fiado.

## Hipótese técnica
A soma do cliente provavelmente não filtra o status cancelado (módulo de clientes, consulta de totais por cliente).
