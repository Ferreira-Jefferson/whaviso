---
id: joana-r10-005
severidade: P3
persona: joana
fase: 2 (atendente)
rota: /conversas
lente: Persona
status: novo
---

## O que eu queria fazer
Achar na lista de conversas a cliente que acabou de escrever, pelo nome.

## O que aconteceu
A conversa aparece como "Cliente c4c0" (outra, "Cliente 7817"), um código sem relação com o número. Em /clientes o mesmo contato é "Cliente sem nome" e termina em -0011 ou -0012. Eu não consigo ligar um nome ao outro, e a busca "por nome" não acha nada pelo número.

## Passos
1. Simular conversa de um número novo sem pedido.
2. Comparar a lista de /conversas com a de /clientes.

## Evidência
/conversas: "Cliente c4c0" e "Cliente 7817". /clientes: "Cliente sem nome" (final 0011).

## Por que isso pesa para mim
Com duas conversas abertas eu não sei qual é qual.

## Sugestão
Usar o mesmo nome nas duas telas, com os últimos dígitos do número quando não há nome.
