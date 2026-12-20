---
id: diego-r12-002
severidade: P2
persona: diego
fase: Acerto (fase 3)
rota: /caixa
lente: Persona
status: novo
---

# O fechamento do caixa não diz quanto dinheiro está com o motoboy

1. **O que eu queria fazer**: devolver à dona o dinheiro das entregas e ver que ela conferiu.
2. **O que aconteceu**: a dona abriu o caixa com R$ 100,00, despachou e concluiu uma corrida minha com 2 entregas em dinheiro (R$ 64,00) e uma entrega sem forma de pagamento (R$ 30,00). Ao fechar, o caixa disse "Esperado em dinheiro R$ 164,00" (100 + 64). Nada na tela de Caixa nem no diálogo de fechar fala do dinheiro que ficou comigo, nem pede para confirmar que eu devolvi. A segunda corrida (R$ 30,00 em dinheiro, pedido com problema) ainda estava na rua e também não aparece.
3. **Passos**
   1. Caixa, Abrir caixa com 100,00.
   2. Despachar a corrida do Diego, concluir.
   3. Caixa, ler "Esperado em dinheiro", Fechar caixa, informar 164,00.
4. **Evidência**: `ver` de /caixa: "Esperado em dinheiro R$ 164,00 ... Delivery e retirada R$ 94,00 ... 3 pedidos pagos". Diálogo Fechar caixa: só "Há 9 pedidos entregues hoje antes da abertura". Fechou com "O valor conferido bate com o esperado", diferença R$ 0,00.
5. **Por que isso pesa para mim**: o produto dá o dinheiro como "na gaveta" na hora que concluem a corrida, sem eu ter entregue nada. Se eu atraso, a conferência da dona dá diferença e ela desconfia de mim. A tela do meu link mostra "Dinheiro a devolver à loja no fim", mas a dona não tem o par disso no caixa.
6. **Sugestão**: no fechamento, uma linha "Dinheiro ainda com motoboys: R$ X (Diego)" e uma confirmação "Diego devolveu" por corrida concluída.
7. **Hipótese técnica**: o relatório do caixa soma o dinheiro dos pedidos entregues, sem ligação com corridas e motoboys.
