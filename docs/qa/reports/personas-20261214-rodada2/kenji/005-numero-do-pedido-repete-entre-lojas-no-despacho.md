---
id: kenji-r2-005
severidade: P2
persona: kenji
fase: Sexta à noite
rota: /cozinha, /despacho, /salao
lente: Persona
status: novo
---

## O que eu queria fazer
Olhar a cozinha e o despacho de uma aba e saber, sem olhar o topo, de qual loja é cada pedido. E não confundir o pedido 001 de uma loja com o 001 da outra.

## O que aconteceu
O quadro de Pedidos agora mostra "Pedidos · <loja>" no título. Já Cozinha e Despacho têm o título "Cozinha" e "Despacho", sem o nome da loja. O código do pedido ainda repete: os dois restaurantes têm 261214-001 a 261214-005. Se eu falar "o 003" por telefone, não sei de qual loja.
Os cartões da Cozinha não dizem o canal (WhatsApp, iFood). O Despacho não diz o canal nem o nome do cliente.

## Passos
1. Crie 5 pedidos em cada loja pelo simulador.
2. Abra /cozinha e /despacho em cada aba.

## Evidência
`heading "Cozinha"` e `heading "Despacho"` sem loja. Cartões: `#261214-001 Entrega`, `Ana`. Na outra loja: `#261214-001 Entrega`, `Beto`.

## Por que isso pesa para mim
Eu trabalho com as duas abas abertas o dia todo. O cartão igual nas duas é o que me faz mandar o Bruno para a loja errada.

## Sugestão
Pôr o nome da loja no título de Cozinha, Despacho, Salão e Caixa (como em Pedidos). Dar um prefixo por loja no código (ex.: SB-001, TV-001). Mostrar o canal no cartão da Cozinha e do Despacho.

## Hipótese técnica
Só a página de Pedidos usa o título com loja. O código vem do dia (`aammdd-NNN`) com contador por loja.
