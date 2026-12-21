---
id: patricia-r17-001
severidade: P1
persona: patricia
fase: Fase 3 (caixa)
rota: /caixa
lente: Persona
status: novo
---

# Fechar caixa: "8 pedidos entregues (R$ 765,00)" soma sinais de pedidos não entregues

1. **O que eu queria fazer.** Fechar o caixa do dia e entender quanto entrou de pedido entregue fora da conta.

2. **O que aconteceu.** O aviso ao abrir o caixa está certo: "foi entregue 1 pedido (R$ 40,00) e foram recebidos os sinais de 7 pedidos ainda não entregues (R$ 725,00)". No diálogo "Fechar caixa", o mesmo dado vira: "Há 8 pedidos entregues hoje antes da abertura (R$ 765,00), fora desta conta." São 1 entregue (R$ 40,00) mais 7 só com sinal (R$ 725,00) contados como entregues. É o mesmo erro do item patricia-r8v-09, agora no diálogo de fechamento.

3. **Passos.**
   1. Em Caixa (sem caixa aberto), com 1 pedido entregue e 7 encomendas com sinal pago e não entregues, clique em "Abrir caixa", saldo 100.
   2. Leia o aviso no topo (correto).
   3. Clique em "Fechar caixa".
   4. Leia o aviso dentro do diálogo.

4. **Evidência.** Foto `.claude/personas-qa/estado/personas/patricia/fotos/2973554-caixa-fechar-aviso.png`. Trecho do `ver`: `status: Há 8 pedidos entregues hoje antes da abertura (R$ 765,00), fora desta conta. Para contá-los, cancele e use o botão Incluir no caixa.`

5. **Por que pesa.** Número errado no fechamento: acho que entregou R$ 765,00 e só R$ 40,00 foi entregue. Posso clicar em "Incluir no caixa" achando que é entrega e contar dinheiro que ainda não entrou na gaveta.

6. **Sugestão.** Usar no diálogo a mesma frase do aviso do topo: separar "entregues" de "sinais recebidos de pedidos não entregues".

7. **Hipótese técnica.** O diálogo de fechar usa um texto/contagem própria (total de pedidos fora da conta) em vez do resumo que separa entregues e sinais.
