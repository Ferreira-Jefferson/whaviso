---
id: cida-r2-004
severidade: P2
persona: cida
fase: Fechar o dia
rota: /caixa
lente: Persona
status: novo
---

# Caixa só conta pedidos entregues depois que abri o caixa, sem avisar

1. **O que eu queria fazer:** abrir o caixa com o troco, fechar o dia e ver tudo que vendi.
2. **O que aconteceu:** abri o caixa às 23:07, depois de entregar 6 pedidos. O caixa mostrou "0 pedidos pagos" e Esperado R$ 100,00. Só os 2 pedidos entregues depois (R$ 18,00 em dinheiro e R$ 32,00 em Pix) entraram. Os 5 de antes (R$ 153,00, com taxa) ficaram de fora, sem aviso na tela. O texto diz "Ao fechar, o dia soma balcão, salão, delivery e fiado recebido".
3. **Passos:**
   1. Entregar pedidos 001 a 006 com o caixa fechado.
   2. Caixa, "Abrir caixa", saldo "100".
   3. Ver "De onde veio".
4. **Evidência:** `ver` em /caixa: "Delivery e retirada R$ 0,00 · 0 pedidos pagos". Depois dos 2 novos: "Delivery e retirada R$ 50,00 · 2 pedidos pagos". Foto do fechado: `.claude/personas-qa/estado/personas-rodada2/cida/fotos/0734895-fechado.png`.
5. **Por que pesa:** se ela esquece de abrir o caixa de manhã, o total do dia some. Ela confia no número.
6. **Sugestão:** ao abrir, avisar "Há 5 pedidos entregues hoje antes da abertura. Incluir?". Ou contar o dia inteiro.
7. **Hipótese técnica:** o total soma por sessão de caixa (janela de abertura a fechamento).
