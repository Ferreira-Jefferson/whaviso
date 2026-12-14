# Isolamento da Cida: nenhum dado de outro restaurante vazou

O orquestrador rodou a fase 7 depois que o agente encerrou. O agente não completou a fase:
a sessão do navegador ficou suspensa e as sondas voltaram 401.

Sessão usada: a da Cida, pelo comando `sonda-api` do navegador. Só GET.

## Com `x-loja-id` de outra conta (Kenji Sushi Bar)

Todas voltaram `404 nao_encontrado`: `/pedidos`, `/clientes`, `/cardapio`, `/pessoas`, `/zonas`,
`/caixa`, `/dashboard`, `/lojas/<id>`, `/conversas`, `/relatorios/vendas`, `/despacho/corridas`.

## Com a própria loja e o id de um recurso alheio

Todas voltaram `404`: pedido do Kenji, cliente do Kenji, pedido da Patrícia e loja da Patrícia.

## Leitura

- A api trata a loja alheia como inexistente (404, não 403). Assim, ela não confirma que o id existe.
- Sem achado P0 nesta sonda. O teste de escrita (PATCH, POST) não rodou: as regras proíbem alterar dado alheio.
