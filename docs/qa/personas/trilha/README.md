# Trilha das personas

A trilha é o registro único do ciclo de QA das personas. Ela guarda, por persona, cada etapa do ciclo do dono
e cada achado já visto, com o estado atual. O mapa visual lê estes arquivos.

- Um arquivo por persona. Donos: `cida.json`, `kenji.json` e `patricia.json`. Equipe: `marcos.json` (gerente), `joana.json` (atendente), `tania.json` (financeiro), `diego.json` (motoboy). Plataforma: `helena.json` (admin).
- A leva de correção parte da trilha, não só do índice da última rodada.
- A rodada reverifica todo item da trilha e depois anota os achados novos nela.

## Regra do ciclo

1. A leva corrige todo item `aberto`, `parcial` e `decisao`, de P0 a P3. Cada correção traz um teste automático.
2. Depois da correção, o item passa a `corrigido`, com o commit.
3. A rodada seguinte reverifica cada item `corrigido` e `verificado` (regressão) e cada etapa `nao_testado`.
4. O item que passa vira `verificado`, com a rodada. O que falha volta a `aberto`, com uma entrada nova no `historico`.
5. A persona termina quando todas as etapas dela ficam verdes.

## Fases

Cada persona fecha as fases em ordem. A fase N só abre quando a fase N-1 da mesma persona fechou:
todas as etapas verdes e o fechamento gravado. A persona não chega à operação do dia sem ter configurado a loja.

- A regra mora em `backend/scripts/personas/trilha-mapa/fases.mjs`. O mapa, o registro e o orquestrador usam a mesma regra.
- `node backend/scripts/personas/trilha-mapa/fases.mjs` mostra a fase aberta de cada persona.
  Com o nome da persona, mostra também o que falta na fase aberta.
- Para fechar: `node backend/scripts/personas/trilha-mapa/fases.mjs fechar <persona> <fase> --rodada <n>`.
  O comando grava `"fases_fechadas": { "1": 9 }` no JSON. Ele recusa a fase com etapa fora do verde
  e a fase em que a rodada não passou por todas as etapas.
- Etapa de fase bloqueada não recebe verificação. Use `registrarNaEtapa()` e `marcarRodada()`, de
  `historico.mjs`: as duas recusam etapa bloqueada.
- Um verde da fase N conferido antes de a fase N-1 fechar não vale. Ao abrir a fase, a rodada percorre
  todas as etapas dela de novo. Até lá, a etapa fica amarela.
- Se um item de fase fechada volta a `aberto`, a fase reabre e as fases seguintes voltam a bloquear.
- Cada rodada reverifica as fases já fechadas, para pegar a correção que quebrou outra coisa.
- O paralelo é entre personas, não entre fases: cada persona anda na própria fase aberta.

As personas de equipe e o admin seguem as mesmas fases, com as etapas do perfil (ver abaixo).

| Fase | Etapas |
| --- | --- |
| 1, configuração | conta, loja, loja2, primeiros_passos, horarios, zonas, motoboys, cardapio, pix, equipe, canais |
| 2, operação do dia | atendente, pedido_whatsapp, pedido_mao, pedido_plataforma, encomenda, pedido_problema, cozinha, despacho, salao, estoque, clientes_fiado, promocoes |
| 3, fechamento | caixa, acerto_motoboy, contas_pagar, fiscal, relatorios, multiloja, isolamento, celular, fim |

### Fases da equipe e do admin

Cada etapa dos 5 perfis novos traz o campo `fase` (1, 2 ou 3). A leitura é a mesma: configuração e acesso,
operação do dia, fechamento. A fase 1 de cada perfil confere o que ele pode e não pode (a grade de acessos).

| Persona | Fase 1 | Fase 2 | Fase 3 |
| --- | --- | --- | --- |
| `marcos`, gerente | conta, primeiros_passos, equipe, horarios, zonas, cardapio | atendente, pedidos, encomenda, cozinha, salao, estoque, clientes_fiado | caixa, contas_pagar, relatorios, isolamento, fim |
| `joana`, atendente | conta, equipe, cardapio, zonas | atendente, pedidos, cozinha, despacho, clientes_fiado | caixa, isolamento, celular, fim |
| `tania`, financeiro | conta, loja2, equipe | pedido_whatsapp, clientes_fiado | caixa, acerto_motoboy, contas_pagar, fiscal, relatorios, multiloja, isolamento, fim |
| `diego`, motoboy | conta, motoboys, equipe | pedido_whatsapp, despacho, caixa | acerto_motoboy, isolamento, celular, fim |
| `helena`, admin | conta, painel, usuarios, acessos_login | numeros, suporte, cobranca, funil, evals | lgpd, grade_acessos, papeis_console, fim |

As etapas do admin (`painel`, `usuarios`, `acessos_login`, `numeros`, `suporte`, `cobranca`, `funil`, `evals`,
`lgpd`, `grade_acessos`, `papeis_console`) existem só no console. Ver `docs/qa/personas/perfis.md`.

- Um ponto de `nao_testado` pode virar `verificado` por teste automático no repo. A entrada do `historico` cita o teste.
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
| Cinza-escuro, com cadeado | Bloqueada: a fase anterior da persona ainda não fechou. A cor própria da etapa não conta. |

A trava de fase vem antes da cor própria. Uma etapa verde de fase bloqueada aparece com cadeado.

## Formato

```json
{
  "persona": "cida",
  "nome": "Dona Cida",
  "resumo": "Marmitaria só WhatsApp, 1 loja, 1 motoboy",
  "atualizado_em": "2026-12-15",
  "rodada_atual": 6,
  "fases_fechadas": { "1": 9 },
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
          "historico": [
            { "quando": "Rodada 6", "data": "15/12/2026", "tipo": "verificacao", "veredito": "verificado", "texto": "Pedido à mão sai com a zona e o motoboy recebe R$ 7,00." },
            { "quando": "Leva 6", "data": "15/12/2026", "tipo": "correcao", "commit": "ce3ef36", "texto": "O pedido à mão grava a zona. Teste: pedido_manual_zona.test.ts." },
            { "quando": "Rodada 5", "data": "15/12/2026", "tipo": "achado", "texto": "Passos: Pedidos > Novo pedido, bairro Limão. O motoboy recebe R$ 0,00." }
          ],
          "relatorio": "docs/qa/reports/personas-20261215-rodada5/cida/002-....md"
        }
      ]
    }
  ]
}
```

- `fases_fechadas`: fase e rodada em que fechou. Só `fases.mjs fechar` grava este campo.
- `rodadas`: as rodadas que passaram pela etapa.
- `verificado`: o que a persona conferiu e passou, uma linha curta por item, com a rodada.
- `nao_testado`: o que a etapa ainda pede e nenhuma rodada conferiu.
- `correcao`: hash do último commit de correção, ou vazio.
- `historico`: o que aconteceu com o item, do mais novo ao mais antigo. Uma entrada por rodada ou leva.
  - `tipo`: `achado` (problema visto), `correcao` (leva que mudou o código), `verificacao` (laboratório conferiu), `decisao` ou `registro`.
  - `veredito`, só na verificação: `verificado`, `reaberto`, `so_producao` ou `bloqueado`.
  - `texto`: frases curtas. Use `Passos:`, `Esperado:`, `Obtido:` e `Teste:` para abrir linha própria no mapa.
  - Ponha a entrada nova no topo com `registrarNaEtapa()`, de `backend/scripts/personas/trilha-mapa/historico.mjs`. Não junte texto de rodadas diferentes numa entrada só.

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
