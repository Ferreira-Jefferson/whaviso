# Trilha das personas

A trilha é o registro único do ciclo de QA das personas. Ela guarda, por persona, cada etapa do ciclo do dono
e cada achado já visto, com o estado atual. O mapa visual lê estes arquivos.

- Um arquivo por persona: `cida.json`, `kenji.json` e `patricia.json`.
- A leva de correção parte da trilha, não só do índice da última rodada.
- A rodada reverifica todo item da trilha e depois anota os achados novos nela.

## Regra do ciclo

1. A leva corrige todo item `aberto`, `parcial` e `decisao`, de P0 a P3. Cada correção traz um teste automático.
2. Depois da correção, o item passa a `corrigido`, com o commit.
3. A rodada seguinte reverifica cada item `corrigido` e `verificado` (regressão) e cada etapa `nao_testado`.
4. O item que passa vira `verificado`, com a rodada. O que falha volta a `aberto`, com nota.
5. A persona termina quando todas as etapas dela ficam verdes.

## Fases

O ciclo fecha por fases, em ordem. A fase seguinte só começa quando a anterior está toda verde nas 3 personas.
Cada rodada reverifica as fases já fechadas, para pegar a correção que quebrou outra coisa.

| Fase | Etapas |
| --- | --- |
| 1, configuração | conta, loja, loja2, primeiros_passos, horarios, zonas, motoboys, cardapio, pix, equipe, canais |
| 2, operação do dia | atendente, pedido_whatsapp, pedido_mao, pedido_plataforma, encomenda, pedido_problema, cozinha, despacho, salao, estoque, clientes_fiado, promocoes |
| 3, fechamento | caixa, acerto_motoboy, contas_pagar, fiscal, relatorios, multiloja, isolamento, celular, fim |

- Um ponto de `nao_testado` pode virar `verificado` por teste automático no repo. A nota do item cita o teste.
- O ponto que depende de serviço externo (Meta, iFood real, IA paga) vira `laboratorio` depois do teste até a fronteira.

## Estados de um item

| Estado | Sentido |
| --- | --- |
| `aberto` | O problema existe e ainda não foi corrigido. |
| `parcial` | A correção resolveu só uma parte. |
| `decisao` | Requisito novo decidido pelo dono, ainda não implementado. |
| `corrigido` | Corrigido no código, com commit. Falta a persona reverificar na tela. |
| `verificado` | A persona conferiu na tela que está certo. |
| `laboratorio` | Limite do laboratório (http, sem Meta real). Não é defeito do produto. |

## Cor de uma etapa

| Cor | Quando |
| --- | --- |
| Cinza | Nenhuma rodada passou pela etapa. |
| Vermelho | Há item `aberto` ou `parcial`. |
| Amarelo | Há item `corrigido` ou `decisao`, ou a lista `nao_testado` tem algo. |
| Verde | A etapa foi percorrida, e todo item está `verificado` ou `laboratorio`. |

## Formato

```json
{
  "persona": "cida",
  "nome": "Dona Cida",
  "resumo": "Marmitaria só WhatsApp, 1 loja, 1 motoboy",
  "atualizado_em": "2026-12-15",
  "rodada_atual": 6,
  "estacoes": [
    {
      "id": "zonas",
      "nome": "Zonas de entrega",
      "rodadas": [1, 2, 3, 4, 5, 6],
      "verificado": ["3 bairros com taxa cadastrados e cobrados certo no pedido (r6)"],
      "nao_testado": ["zona por raio"],
      "itens": [
        {
          "id": "cida-r5-002",
          "rodada": 5,
          "sev": "P1",
          "titulo": "Pedido lançado à mão sai sem zona e o motoboy recebe R$ 0,00",
          "estado": "verificado",
          "correcao": "ce3ef36",
          "verificado_na": 6,
          "nota": "",
          "relatorio": "docs/qa/reports/personas-20261215-rodada5/cida/002-....md"
        }
      ]
    }
  ]
}
```

- `rodadas`: as rodadas que passaram pela etapa.
- `verificado`: o que a persona conferiu e passou, uma linha curta por item, com a rodada.
- `nao_testado`: o que a etapa ainda pede e nenhuma rodada conferiu.
- `correcao`: hash do commit, ou vazio.

## Etapas (catálogo)

Cada persona usa as etapas que o ciclo dela tem, nesta ordem.

| id | Etapa | Quem |
| --- | --- | --- |
| `conta` | Criar a conta (entrar com o Google) | todas |
| `loja` | Criar a loja | todas |
| `loja2` | Segunda loja e troca de loja | Kenji |
| `primeiros_passos` | Primeiros passos | todas |
| `horarios` | Horários | todas |
| `zonas` | Zonas de entrega | todas |
| `motoboys` | Motoboys | todas |
| `cardapio` | Cardápio e produtos | todas |
| `pix` | Pix e pagamentos | todas |
| `equipe` | Equipe, convites e troca de conta | todas |
| `canais` | Canais (WhatsApp e plataformas) | todas |
| `atendente` | Atendente automático (IA) | Patrícia, quem usar |
| `pedido_whatsapp` | Pedido pelo WhatsApp | todas |
| `pedido_mao` | Pedido lançado à mão | todas |
| `pedido_plataforma` | Pedido de plataforma (iFood) | Kenji |
| `encomenda` | Encomenda com prazo | Patrícia |
| `pedido_problema` | Pedido com problema e cancelamento | todas |
| `cozinha` | Cozinha | todas |
| `despacho` | Despacho e entrega | todas |
| `salao` | Salão e comandas | Kenji, Patrícia |
| `estoque` | Estoque | Patrícia |
| `clientes_fiado` | Clientes e fiado | todas |
| `promocoes` | Promoções, fidelidade e campanhas | Patrícia |
| `caixa` | Caixa e fechamento | todas |
| `acerto_motoboy` | Acerto do motoboy | todas |
| `contas_pagar` | Contas a pagar | Patrícia, Kenji |
| `fiscal` | Fiscal | Patrícia |
| `relatorios` | Relatórios e dashboard | todas |
| `multiloja` | Visão das lojas juntas | Kenji |
| `isolamento` | Isolamento entre lojas e contas | todas |
| `celular` | Uso no celular | todas |
| `fim` | Fim do expediente: ciclo completo de ponta a ponta | todas |
