---
id: cida-r18-001
severidade: P3
persona: cida
fase: 2
rota: /pedidos
lente: Persona
status: novo
---

1. **O que eu queria fazer**: ver o pedido da Rua Doutor Zuquim no quadro e ler o endereço sem repetição.
2. **O que aconteceu**: o detalhe do pedido QC-261220-007 está certo ("Limão · São Paulo"). O cartão do mesmo pedido, na coluna "Entregue ou retirado", ainda mostra "Rua Doutor Zuquim 100, Limão · Limão".
3. **Passos**: 1. Abrir /pedidos. 2. Olhar o cartão QC-261220-007. 3. Abrir o detalhe e comparar.
4. **Evidência**: `ver` do quadro: `paragraph: Rua Doutor Zuquim 100, Limão · Limão`. Detalhe: `Rua Doutor Zuquim 100, Limão` e `Limão · São Paulo` (o bairro aparece nas duas linhas).
5. **Por que isso pesa**: é o mesmo defeito da correção da r17, só que no cartão. Parece erro de sistema.
6. **Sugestão**: aplicar a mesma regra do detalhe no cartão e não repetir o bairro que já está na rua.
7. **Hipótese técnica**: o cartão monta o endereço por outra função que a do detalhe.
