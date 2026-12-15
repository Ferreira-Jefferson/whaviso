---
id: cida-002
severidade: P2
persona: cida
fase: Deixar a loja pronta
rota: /pedidos, /lojas, menu Mais
lente: Persona
status: novo
---

## O que eu queria fazer

Eu acabei de criar a loja. Quero saber o que falta fazer para a marmitaria funcionar, sem adivinhar.

## O que aconteceu

Nenhuma tela mostra um guia ou lista de "primeiros passos". Depois de criar a loja caí em "Lojas". A tela de Pedidos vazia só diz "Quando um cliente pedir pelo WhatsApp, o pedido aparece aqui sozinho." Ela não diz que faltam horário, cardápio, zona de entrega, Pix e número de WhatsApp. O menu "Mais" tem 25 itens (Fidelidade, Fiscal, Despacho, Salão...) sem ordem de uso.

## Passos

1. Criar a loja.
2. Olhar "Lojas", "Pedidos" e o menu "Mais".
3. Procurar "primeiros passos", "começar" ou "ajuda".

## Evidência

- `.claude/personas-qa/estado/personas-rodada1/cida/fotos/4429110-mais.png` (menu Mais)
- `.claude/personas-qa/estado/personas-rodada1/cida/fotos/4449955-pedidos-vazio.png` (Pedidos vazio)
- Lista "Pedidos": "Nenhum pedido por enquanto" sem nenhuma pendência de configuração.

## Por que isso pesa para mim

Com a loja sem horário, sem cardápio e sem WhatsApp, o sistema mostra "Ao vivo" e "Nenhum pedido por enquanto". Eu acharia que está tudo pronto e esperaria pedido que nunca chega.

## Sugestão

Um cartão "Falta pouco para abrir a sua loja" no topo de Pedidos, com 5 passos (horário, cardápio, bairros de entrega, Pix, WhatsApp), cada um com o botão que leva ao lugar e um visto quando feito.

## Hipótese técnica

Não há componente de onboarding no front. Falta um endpoint que diga o que está configurado.
