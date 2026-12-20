# Índice, Joana, rodada 10

Fase 1: nenhum achado novo. Reverificados: joana-r8v-24, 22, 23 e 26 (todos verificados).
Fase 2: reverificados joana-r8v-25, r8v-21 e r8v-27 (verificados); joana-l11-cancelar-sem-cargo ficou "corrigido" (o lado sem permissão não se prova pela atendente).

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| joana-r10-001 | P2 | 2 | /pedidos | Detalhe do pedido oferece "Emitir nota deste pedido", que leva a /fiscal com "Sem permissão" |
| joana-r10-002 | P1 | 2 | /clientes | Cliente mostra Pedidos e Gasto contando pedido cancelado |
| joana-r10-003 | P2 | 2 | /conversas | Cliente pede humano 3 vezes no menu e a conversa só chega à atendente depois de uma mensagem sem sentido |
| joana-r10-004 | P3 | 2 | /pedidos | Cancelado conta como "Problema" no topo e na coluna |
| joana-r10-005 | P3 | 2 | /conversas | Conversa "Cliente c4c0" e Clientes "Cliente sem nome" para o mesmo contato |

Notas soltas (não são achado): o Dashboard está na barra de baixo e mostra "Disponível para dono e gerente"; os ERR_ABORTED de GET /v1/pedidos no `ver` são refetch cancelado, sem efeito na tela.
