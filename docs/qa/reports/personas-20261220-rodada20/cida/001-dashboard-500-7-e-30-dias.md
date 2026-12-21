---
id: cida-r20-001
severidade: P1
persona: cida
fase: fechamento (fase 3, etapa relatorios)
rota: /dashboard
lente: Persona
status: novo
---

1. **O que eu queria fazer**: ver o resumo da semana no Dashboard, como faço todo fim de dia.

2. **O que aconteceu**: com "7 dias" ou "30 dias" todos os blocos mostram "Não foi possível carregar. O servidor não respondeu. Seus dados estão a salvo." "Tentar de novo" não resolve. Só "Hoje" carrega. Em Relatórios (30 dias) os números aparecem normais. Na rodada 19 o Dashboard 7 dias funcionava.

3. **Passos**
   1. Entrar como cida-r12, loja Marmitaria da Cida.
   2. Abrir /dashboard (padrão "7 dias").
   3. Clicar em "Tentar de novo" e depois em "30 dias".

4. **Evidência**
   - `HTTP 500 GET /v1/dashboard/geral?de=2026-12-14&ate=2026-12-20&lojas=ativa {"error":{"code":"erro_interno","message":"Erro interno"}}`
   - `api.log`: "The value of '#/properties/resumo/properties/tempo_medio_entrega_minutos' does not match schema definition."

5. **Por que isso pesa para mim**: o Dashboard é a primeira tela de números. Sem ele não sei quanto vendi na semana. A mensagem diz "o servidor não respondeu", mas o servidor respondeu com erro.

6. **Sugestão**: o Dashboard deve carregar sempre. Se um pedido tem horário estranho, ele deve ficar fora da média de tempo, sem derrubar a tela.

7. **Hipótese técnica**: `backend/apps/api/src/modules/dashboard/repo.ts:58` faz `avg(entregue_em - criado_em)`. O contrato `packages/shared/src/contracts/dashboard.ts:46` exige `nonnegative()`. Os pedidos do Rui Fixo foram criados por SQL na leva 23 (entregue_em em 10/12 a 20/12, possivelmente antes de criado_em), e a média fica negativa. Pode ser só do cenário de laboratório, mas a api devolve 500 em vez de tratar o dado. Não confirmei os valores no banco (sem psql).
