---
id: marcos-r12-001
severidade: P2
persona: marcos
fase: Operação do dia
rota: /despacho
lente: Persona
status: novo
---

# Encomenda de 23/12 sai hoje, e o saldo vira "Pago por inteiro" sem eu confirmar nada

## O que eu queria fazer
Entregar ao cliente a encomenda do bolo e ter certeza de que o saldo de 50% foi cobrado antes de ele sair com o bolo.

## O que aconteceu
- A encomenda FDC-261220-004 (bolo de aniversário de R$ 220,00, para 23/12 às 10:00, sinal de R$ 110,00) estava na fila da Cozinha e em Entregas em 20/12.
- Em Entregas, "Cliente retirou" encerrou o pedido na hora, sem aviso de que faltava receber R$ 110,00 e sem aviso de que a data da encomenda era 3 dias depois.
- Antes: o card mostrava "Sinal R$ 110,00 · Falta receber R$ 110,00". Depois: "Sinal R$ 110,00 · Pago por inteiro". O sistema deu o saldo como pago. Eu não digitei forma de pagamento nem valor.
- Na visão "Encomendas da semana" o pedido segue como "Pago por inteiro" e a linha não mostra que já foi retirado.
- Mesmo comportamento na encomenda FDC-261220-005 (kit festa, entrega por aplicativo, sinal de R$ 75,00): saldo de R$ 82,00 virou "Pago por inteiro" ao marcar Entregue.

## Passos
1. `clientes_simulados.mjs pedido --loja <Fornada> --modalidade retirada --itens "Bolo de aniversário [2 kg, Brigadeiro]" --data 23/12/2026 --hora 10:00 --sinal 11000 --pagamento pix`.
2. Em Pedidos, Mover para Em preparo; na Cozinha, Iniciar preparo e Pronto.
3. Em Entregas, "Retiradas prontas", clicar "Cliente retirou" no pedido.
4. Em Pedidos, ler o card em "Entregue ou retirado".

## Evidência
- Antes: `Sinal R$ 110,00 · Falta receber R$ 110,00`.
- Depois: `Elisa Nunes retirou às 09:24` e `Sinal R$ 110,00 · Pago por inteiro`.
- Nenhum diálogo de confirmação entre os dois estados.

## Por que isso pesa para mim
Encomenda é o dinheiro grosso da Fornada. Se o balconista clica "Cliente retirou" por engano ou sem cobrar, o sistema apaga a dívida do saldo e eu só descubro no fechamento do caixa, com a diferença sem rastro. Também não impede entregar um bolo marcado para daqui a 3 dias.

## Sugestão
Ao marcar retirada ou entrega de pedido com saldo, perguntar "Recebeu os R$ X,XX que faltam? Forma de pagamento" e só então marcar como pago. Avisar quando a data da encomenda é depois de hoje. No card final, mostrar "Saldo recebido em dinheiro às 09:24" com quem confirmou.

## Hipótese técnica
Concluir o pedido provavelmente quita o saldo automaticamente (ligado à regra de "pago por inteiro"), sem passar pelo fluxo de recebimento. Não li o código.
