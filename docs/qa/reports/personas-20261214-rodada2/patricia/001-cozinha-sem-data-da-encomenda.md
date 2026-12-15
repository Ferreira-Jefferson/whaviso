---
id: patricia-r2-001
severidade: P2
persona: patricia
fase: 4. Encomendas
rota: /cozinha
lente: Persona
status: novo
---

## O que eu queria fazer
Ver na cozinha para quando é cada encomenda, para não começar o bolo do dia 18 hoje e não esquecer o do dia 15.

## O que aconteceu
Criei a encomenda 261214-003 (Kit festa) com data 18/12/2026 às 10:00 e sinal de R$ 75,00. No quadro de Pedidos o card mostra a data e o sinal. Na Cozinha, o mesmo pedido entra em "Na fila" hoje, sem data, sem hora e sem sinal. O card só mostra "#261214-003 Retirada", o cliente, os itens e a observação.

## Passos
1. Pedidos, "Novo pedido", cliente novo, Kit festa, marcar "É uma encomenda", dia 18/12/2026, hora 10:00, sinal 75.
2. Abrir Cozinha.

## Evidência
- `ver` em /cozinha: `article: #261214-003 Retirada / Carla Dias / 1 min / 1x Kit festa 100 docinhos / Pedido: Docinhos de brigadeiro e beijinho / Iniciar preparo`.
- Foto: `.claude/personas-qa/estado/personas-rodada2/patricia/fotos/9720755-cozinha.png`.
- Mesmo pedido em /pedidos: `Encomenda para 18/12/2026 às 10:00` e `Sinal pago R$ 75,00 · saldo R$ 75,00`.

## Por que isso pesa para mim
A confeiteira olha a Cozinha, não o quadro. Sem a data lá, uma encomenda de daqui a 4 dias parece pedido de agora.

## Sugestão
Mostrar "Encomenda para dd/mm às hh:mm" no card da cozinha e esconder (ou separar) encomendas que ainda estão longe da data.

## Hipótese técnica
O card da cozinha não usa o campo de data da encomenda que o CardPedido usa (`frontend/src/modules/pedidos/components/CardPedido.tsx`).
