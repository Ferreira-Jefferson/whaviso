---
id: cida-r2-001
severidade: P2
persona: cida
fase: Um cliente liga
rota: /pedidos
lente: Persona
status: novo
---

# Novo pedido não tem "Fiado" como forma de pagamento

1. **O que eu queria fazer:** a Dona Lurdes ligou, é cliente antiga e paga no fim do mês. Eu queria lançar o pedido já como fiado.
2. **O que aconteceu:** em "Novo pedido" a forma de pagamento só tem Dinheiro, Cartão de crédito, Cartão de débito, Pix e Outra forma. Não achei "Fiado". Escrevi "Fiado, pagar no fim do mês" na observação. O fiado só se marca depois, em Caixa, "Marcar pedido como fiado", e só com o pedido já entregue.
3. **Passos:**
   1. Pedidos, "Novo pedido", buscar "Lurdes", escolher o cliente.
   2. Abrir "Forma de pagamento".
   3. Lançar o pedido, levar até "Entregue".
   4. Caixa, "Marcar pedido como fiado", "Marcar" no pedido 261214-007.
4. **Evidência:** `ver` do diálogo "Novo pedido": `combobox "Forma de pagamento"` com 5 opções, nenhuma de fiado. Foto: `.claude/personas-qa/estado/personas-rodada2/cida/fotos/0167644-novo2.png`. A marcação no Caixa funcionou (Fiado: quem deve, R$ 30,00).
5. **Por que pesa:** fiado é o jeito de vender para 3 clientes dela. Ela precisa lembrar de ir no Caixa depois, e o pedido fica com a forma "Outra forma" até lá.
6. **Sugestão:** opção "Fiado" no pagamento do pedido, que já entra na lista de quem deve.
7. **Hipótese técnica:** o fiado é um estado do caixa (`/v1/caixa/fiado`), separado de `forma_pagamento`.
