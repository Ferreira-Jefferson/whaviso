---
id: patricia-r4-001
severidade: P2
persona: patricia
fase: Pedidos, cozinha, entregas e caixa
rota: /despacho
lente: Persona
status: novo
---

## O que eu queria fazer
O entregador de aplicativo levou o bolo da Mariana. Quando ele avisa que entregou, quero marcar "Entregue" na mesma tela de Entregas onde marquei "Saiu por aplicativo".

## O que aconteceu
O botão "Saiu por aplicativo" funciona e o pedido vai para a seção "Na rua" ("Com Entregador de aplicativo"). Mas o cartão em "Na rua" só mostra texto: não tem botão "Entregue". O mesmo vale para o pedido que saiu com o motoboy Rafael ("Com Rafael Entregas"). Para fechar, tive de ir em Pedidos, "Mover pedido", "Entregue Avançar". A tela de Entregas não diz que o caminho é esse.

## Passos
1. Cozinha: iniciar preparo e marcar "Pronto" no pedido de entrega.
2. Entregas: "Saiu por aplicativo" (ou escolher motoboy, "Atribuir", "Saiu para entrega").
3. Olhar a seção "Na rua": só texto, sem botão.
4. Ir em Pedidos, "Mover pedido 261215-001", "Entregue Avançar".

## Evidência
- `ver --completo` da seção: `region "Na rua 1"` com `listitem` de texto (pedido, "Com Entregador de aplicativo", "Pix") e nenhum `button`.
- Foto: `.claude/personas-qa/estado/personas-rodada4/patricia/fotos/4640413-na-rua.png`.

## Por que isso pesa para mim
Eu uso Entregas como a tela do "despacho". Se o pedido fica parado em "Na rua", acho que a entrega está aberta, e o caixa e os relatórios só contam pedido entregue. Esqueço de fechar e o dia não bate.

## Sugestão
Um botão "Entregue" (e, se quiser, "Voltou/problema") em cada cartão de "Na rua", igual ao "Cliente retirou" das retiradas.

## Hipótese técnica
A seção "Na rua" do despacho foi feita só de leitura; o avanço de status mora no quadro de Pedidos.
