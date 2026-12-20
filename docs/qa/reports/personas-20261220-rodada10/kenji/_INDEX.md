# Kenji, rodada 10, fase 1 (configuração)

Nenhum achado P0, P1 ou P2. As fases 2 e 3 não foram tocadas.

| id | severidade | fase | rota | título |
| --- | --- | --- | --- | --- |
| (nenhum arquivo de achado) | | | | |

## Itens reverificados

- kenji-r9-001 (loja): verificado. Conta sem loja abre /lojas e a janela "Nova loja" aparece.
- kenji-r9-002 (cardapio): verificado. Salvar com o foco no preço salva no primeiro clique.
- kenji-r9-003 (canais): não reproduziu. O aviso de canal não liberado ficou 4 s na janela.

## P3 (só no índice)

- kenji-r10-p3-01, loja2, /lojas: depois de criar a segunda loja e depois de trocar no seletor, não apareceu o aviso "Loja criada. Esta aba agora mostra ..." (o `ver` 2,5 s depois mostrou o `status` vazio). O seletor do topo já mostra a loja nova. Os avisos "Zona criada." e "Motoboy cadastrado." eram visíveis em 1,5 s. Sugestão: manter o aviso na tela por 5 s ou até o clique.
- kenji-r10-p3-02, canais, /canais: o título "Canais de pedidos" e o título de "Números" não levam o nome da loja, as outras telas por loja levam ("Pagamentos · Kenji Sushi Bar"). O diálogo de conexão nomeia a loja, mas a tela não.
- kenji-r10-p3-03, cardapio, /cardapio: digitar "3200" no preço do Temaki salva R$ 3.200,00 sem pedir confirmação. Um preço 100 vezes maior que o do resto do cardápio passa em silêncio.
