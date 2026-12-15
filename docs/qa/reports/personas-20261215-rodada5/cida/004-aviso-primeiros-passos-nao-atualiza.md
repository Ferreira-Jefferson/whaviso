---
id: cida-r5-004
severidade: P2
persona: cida
fase: Deixar a loja pronta
rota: /lojas
lente: Persona
status: novo
---

# O aviso "0 de 5 passos feitos" fica parado enquanto eu faço os passos

## O que eu queria fazer
Ir fazendo os passos (horário, zonas, motoboy, cardápio) e ver o aviso do topo andar, para saber o que falta.

## O que aconteceu
Criei a loja e fiz horário, 3 zonas, motoboy e cardápio. O aviso do topo continuou "0 de 5 passos obrigatórios feitos" em todas as telas por onde passei (Lojas, Motoboys, Cardápio). Só mudou para "3 de 5" depois de recarregar a página inteira, e para "4 de 5" depois de outro recarregamento (depois de entrar pedidos).

## Passos
1. Criar a loja, tocar em "Ver primeiros passos" (0 de 5).
2. Cadastrar horário e zonas em Lojas > Editar. Ir a Motoboys e Cardápio e cadastrar.
3. Ler o aviso do topo em cada tela. Recarregar a página.

## Evidência
- ver em /cardapio antes de recarregar: `0 de 5 passos obrigatórios feitos`; depois de `recarregar`: `3 de 5 passos obrigatórios feitos`.
- Foto: .claude/personas-qa/estado/personas-rodada5/cida/fotos/0761478-aviso.png (aviso ainda em "3 de 5" com o pedido já na tela).

## Por que isso pesa para mim
Acho que errei algum passo e repito o que já fiz. Perde a graça do guia.

## Sugestão
Atualizar o aviso assim que eu salvar um horário, uma zona, um item ou um motoboy.

## Hipótese técnica
A consulta do onboarding provavelmente não é invalidada depois dessas gravações.
