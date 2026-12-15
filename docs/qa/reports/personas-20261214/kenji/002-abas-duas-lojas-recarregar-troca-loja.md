---
id: kenji-002
severidade: P2
persona: kenji
fase: 2 Segunda loja
rota: /pedidos (qualquer tela)
lente: Persona
status: novo
---

## O que eu queria fazer

Deixar uma aba no sushi e outra na Vó Lurdes o dia todo, como faço hoje com o PDV.

## O que aconteceu

- Cada aba guarda a loja na memória e não troca a outra aba na hora. Isso funciona.
- A escolha também vai para o navegador, compartilhada entre abas. Recarreguei a aba do sushi depois de trocar a outra aba para a Vó Lurdes: a aba do sushi voltou como "Tempero da Vó Lurdes", sem aviso.
- Só o botão pequeno do canto superior esquerdo diz a loja. O título das telas (Pedidos, Caixa, Cozinha) não cita a loja, e as duas abas têm a mesma cara.

## Passos

1. Criar as duas lojas. Abrir a aba 2 em /pedidos.
2. Aba 2: Trocar de loja para Kenji Sushi Bar. Aba 1: recarregar. Fica no sushi (sorte: foi a última escolha).
3. Aba 2: Trocar de loja para Tempero da Vó Lurdes.
4. Aba 1 (estava no sushi): apertar F5. O botão passa a mostrar Tempero da Vó Lurdes.

## Evidência

- `ver` da aba 1 antes do F5: `button "Kenji Sushi Bar Trocar de loja"`. Depois: `button "Tempero da Vó Lurdes Trocar de loja"`.
- Foto da aba 1 no caixa, com o título sem a loja: `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/4942510-aba1-caixa.png`.

## Por que isso pesa para mim

Já mandei motoboy de uma loja para entregar pedido da outra. Se eu apertar F5 (ou o navegador recarregar a aba) e não olhar o canto, despacho e aceito pedido na loja errada.

## Sugestão

- Guardar a loja por aba (e a última escolha só para abas novas).
- Escrever o nome da loja no título de cada tela operacional, ou pintar a barra de cada loja com uma cor própria.
- Avisar com um aviso visível quando a loja da aba mudar sozinha.

## Hipótese técnica

`frontend/src/shared/tenant/armazenamento.ts:1` grava `whaviso:loja-ativa:<user>` em `localStorage`, e a leitura ao montar a página usa esse valor. `sessionStorage` isola por aba.
