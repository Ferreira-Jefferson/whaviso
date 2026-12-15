---
id: kenji-012
severidade: P1
persona: kenji
fase: 7 Áreas que se sobrepõem
rota: /pedidos, /despacho
lente: Persona
status: novo
---

## O que eu queria fazer

Ver o que acontece com um pedido do sushi para Sumaré e um da Vó Lurdes para Jardim Paulista. Os dois bairros ficam fora da área de cada loja.

## O que aconteceu

Os dois pedidos entraram normalmente em "Novo", sem bloqueio nem aviso na fila. A taxa de entrega ficou R$ 0,00 (total R$ 36,00 e R$ 38,00, só os itens). No Despacho aparece "Zona: sem zona, Motoboy recebe: R$ 0,00", e o pedido pode ser atribuído a um motoboy mesmo assim. Nada diz "fora da área de entrega" ao dono nem ao cliente.

As taxas de Vila Madalena saíram certas nas duas lojas: sushi R$ 8,00 (total R$ 84,00), Vó Lurdes R$ 5,00 (total R$ 73,00 e R$ 46,00, com os itens). A taxa de Pinheiros também: sushi R$ 6,00 e Vó Lurdes R$ 7,00.

## Passos

1. `clientes_simulados.mjs pedido --loja "Kenji Sushi" ... --bairro Sumaré` e o mesmo na Vó com Jardim Paulista.
2. /pedidos: o pedido aparece em "Novo". /despacho: "Zona: sem zona".

## Evidência

- O simulador avisou no terminal: `bairro "Sumaré" não tem zona cadastrada nesta loja (taxa 0; fora da área?)`. A tela não avisou.
- Foto: `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/8034654-despacho-fora.png`.
- Nota: o pedido veio pela api de pedido manual, o canal que o simulador usa. O WhatsApp real com a IA pode ter outro comportamento, não testável aqui.

## Por que isso pesa para mim

Entrego de graça, e pago o motoboy R$ 0,00 (ele não vai), para um bairro que eu não atendo. A área de entrega perde o sentido.

## Sugestão

Fora de zona: recusar ou marcar o pedido com selo "Fora da área" e pedir confirmação do dono antes de aceitar. Mostrar o selo na fila e no Despacho.

## Hipótese técnica

A busca de zona devolve nulo e o montador do pedido usa taxa 0 sem validar a loja com zonas cadastradas.
