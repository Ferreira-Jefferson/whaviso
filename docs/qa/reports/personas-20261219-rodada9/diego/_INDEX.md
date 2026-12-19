# Diego, rodada 9

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| diego-r9-001 | P2 | 2 | /motoboy/<link> | O motoboy não vê o total do pedido nem quanto devolver à loja |
| diego-r9-002 | P2 | 2 | /motoboys | Texto do link diz que o motoboy não vê endereço, mas ele vê |
| diego-r9-003 | P2 | 2 | /despacho | Despachar sem número conectado não avisa a dona que o motoboy ficou sem aviso |

P3: o log mostra `net::ERR_ABORTED` em GET /v1/despacho, /v1/pedidos e no link do motoboy a cada recarga automática (ruído de cancelamento, sem efeito na tela).
