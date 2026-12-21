# caixa

## Proposito
Caixa (PDV) operado fisicamente no balcao: abrir/fechar sessao de caixa, registrar vendas
presenciais e suas formas de pagamento, sangria/suprimento e conferencia de fechamento. Um
sistema so: o dono opera o caixa enquanto o atendente de WhatsApp roda em paralelo. Dinheiro em
centavos; multi-tenant por `loja_id`.

## Entry points
- `index.ts`: `caixaRoutes` (registry) e `criarCaixaRoutes()`.
- Rotas finais (`/v1/caixa`, todas `conteudo_de_loja` + permissao `pedidos:gerir`):
  `POST /abrir` (`{ saldo_inicial_centavos }`) -> 201 sessao,
  `GET /aberto` -> sessao aberta ou `{ caixa: null }`,
  `POST /:id/movimentos` (`{ tipo, forma_pagamento?, valor_centavos, pedido_id?, motivo? }`) -> 201 movimento,
  `POST /:id/fechar` (`{ saldo_informado_centavos, observacoes? }`) -> sessao fechada com calculo,
  `GET /:id/relatorio` -> totais por forma + saldo esperado + movimentos + pedidos pagos + fiado,
  `GET /fiado` (quem deve), `GET /fiado/candidatos`, `POST /fiado/:pedidoId` (marca fiado),
  `POST /fiado/:pedidoId/baixa` (`{ forma_pagamento }`).

## Especialistas consumidos
- `@whaviso/shared/db` (sql, comTransacao, ErroBanco), `@whaviso/shared/contracts`,
  `shared/http_errors`, `shared/tenant` (`escopoLoja`, `exigirPermissao`).

## Tabelas
- dono de escrita: `caixas` (abre/fecha: SELECT/INSERT/UPDATE) e `movimentos_caixa`
  (append-only: SELECT/INSERT, sem UPDATE/DELETE: lancamento nunca some nem se reescreve).
- escreve ainda `eventos` (`caixa.aberto`, `caixa.movimento`, `caixa.fechado`; `detalhes` sem PII:
  user_id, ids, tipo, valores em centavos).
- le `pedidos` (existencia por loja) para vincular a venda a um pedido.

## Regras
- **Uma sessao aberta por loja:** garantido pelo indice parcial unico `caixas (loja_id) where
  status='aberto'`; a api pre-checa e traduz a corrida para 409 `caixa_ja_aberto`.
- **Movimento:** `venda` exige `forma_pagamento` (dinheiro/credito/debito/pix/outro) e `valor > 0`
  e pode vincular `pedido_id` (da loja). `sangria`/`suprimento` sao dinheiro do caixa (sem forma),
  `valor > 0`. `ajuste` exige `motivo`, aceita valor negativo e NAO entra na conta do dinheiro
  esperado (anotacao de conferencia). Forma em movimento que nao e venda = 422 `forma_nao_aplicavel`.
  So se lanca em caixa `aberto` (senao 409 `caixa_fechado`).
- **Fechamento:** `saldo_calculado = saldo_inicial + suprimentos + vendas_em_dinheiro - sangrias`;
  `diferenca = saldo_informado - saldo_calculado` (pode ser negativa). UPDATE condicionado a
  `status='aberto'` (barra duplo fechamento). Sessao fechada e imutavel.
- **Fechamento do dia (turno = aberto_em ate fechado_em/agora):** alem dos movimentos, o relatorio soma os
  pedidos de delivery/retirada pagos no turno e ainda nao lancados no caixa (pago = entregue ou Pix online
  confirmado; forma = a do pedido), por forma; mais o fiado recebido no turno. O dinheiro desses dois grupos
  entra no esperado da gaveta. Pedido ligado a um movimento (`pedido_id`) nao conta duas vezes.
- **Pedido com problema:** fica FORA do total recebido e de `qtd_pedidos` (o dinheiro não é contado como venda).
  O relatório traz `pedidos_com_problema` (`qtd`, `total_centavos`, `pago_online_centavos`) e a tela mostra a linha
  "Pedidos com problema fora da conta". `pago_online_centavos` é o que já tinha pagamento online confirmado.
- **Fiado:** carimbo no pedido (`fiado_em`, `fiado_baixa_em`, `fiado_baixa_forma`, migration 0103). Pedido fiado
  nao conta como recebido na entrega; conta na baixa, na forma escolhida. Nao marca pedido ja pago no caixa
  ou online (409 `pedido_ja_pago`), nem rascunho/problema.
- **Relatorio:** totais por forma de pagamento (vendas), total de vendas/suprimentos/sangrias/ajustes,
  dinheiro esperado na gaveta, contagem e lista de movimentos da sessao.

## Contratos (espelhar no front)
`@whaviso/shared/contracts` (`caixa.ts`): `CaixaAbrirEntrada`, `MovimentoEntrada`, `CaixaFecharEntrada`,
`CaixaSaida`, `SessaoAbertaSaida`, `MovimentoSaida`, `CaixaRelatorioSaida`.

## Fora de escopo
Conciliacao com `pagamentos`/Pix, relatorio consolidado multi-sessao/periodo, folha e fiscal.

## Pedidos de antes da abertura (migration 0109; automático desde o tema 17)
- `POST /abrir` já grava `contar_desde` = fechamento do último caixa da loja (sem caixa anterior, início do dia em America/Sao_Paulo). O que entrou com o caixa fechado entra sozinho, sem o dono lançar. O caixa anterior termina no próprio fechamento, então nenhum valor conta em dois caixas. A tela mostra a linha "Entrou com o caixa fechado" (`antes_da_abertura` com `incluido` verdadeiro).
- `incluir-anteriores` só serve ao caixa aberto antes dessa mudança (sem `contar_desde`).
- O relatório traz `antes_da_abertura {qtd, total_centavos, incluido}`: pedidos entregues ou pagos no mesmo dia (America/Sao_Paulo), antes de `aberto_em`, sem repetir o que um caixa anterior do dia já fechou.
- `POST /v1/caixa/:id/incluir-anteriores` grava `caixas.contar_desde`. A janela do turno passa a começar nesse instante, então os pedidos entram no total, no esperado em dinheiro e no fechamento.
