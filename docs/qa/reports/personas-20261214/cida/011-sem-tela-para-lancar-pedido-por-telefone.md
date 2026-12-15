---
id: cida-011
severidade: P1
persona: cida
fase: Um cliente liga
rota: /pedidos, /clientes, /conversas, /salao
lente: Persona
status: novo
---

## O que eu queria fazer

A Dona Neide, minha cliente antiga, ligou pedindo 1 marmita G de bife e 1 suco. Eu queria lançar o pedido dela à mão, porque ela não usa o WhatsApp para pedir.

## O que aconteceu

Não achei nenhum botão para criar pedido. Procurei em "Pedidos" (a tela só tem filtros e as colunas), "Clientes" (só lista e ficha), "Conversas" (vazia) e "Salão" (só "Nova mesa"). O filtro "Manual" existe em "Origem", mas não existe como criar um pedido manual. Pedido de telefone ou de balcão não entra no sistema.

## Passos

1. "Pedidos": procurar "Novo pedido" ou "+". Nada.
2. "Clientes" > tocar na Dona Neide: a ficha só tem "Editar nome", telefone "Protegido", pedidos, endereços.
3. Mais > Salão: só mesas.

## Evidência

- `ver` de Pedidos: só `radiogroup "Modalidade"`, `radiogroup "Origem"` e as colunas.
- `.claude/personas-qa/estado/personas-rodada1/cida/fotos/7309321-cliente.png`
- `grep` no front por "Novo pedido", "Lançar pedido", "Criar pedido": nenhum resultado.

## Por que isso pesa para mim

Os clientes antigos (os do fiado) pedem por telefone. Se o sistema só recebe pedido do WhatsApp, eu uso o caderno e o sistema ao mesmo tempo. Os números do dia ficam errados.

## Sugestão

Botão "Novo pedido" em Pedidos, com: cliente (buscar ou novo), itens, entrega ou retirada, bairro (a taxa vem sozinha) e forma de pagamento (Pix, dinheiro com troco, fiado).

## Hipótese técnica

A api tem criação manual de pedido (a origem `manual` existe e o simulador a usa), mas o front não expõe essa ação.
