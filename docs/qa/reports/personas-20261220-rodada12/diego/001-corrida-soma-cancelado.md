---
id: diego-r12-001
severidade: P2
persona: diego
fase: Acerto (fase 3)
rota: /despacho
lente: Persona
status: novo
---

# O cartão da corrida da dona ainda soma o pedido cancelado

1. **O que eu queria fazer**: como motoboy, saber que o que a dona vê da minha corrida é o mesmo que eu vejo no meu link.
2. **O que aconteceu**: a dona despachou 4 pedidos (3 de R$ 32,00 e 1 de R$ 30,00, em 2 corridas) e cancelou um pedido de cada corrida já na rua. O cartão da corrida em Entregas continuou com o pedido cancelado na lista das paradas, sem marca de cancelado, e com os totais antigos.
   - Corrida 1: "4 paradas", "Motoboy recebe R$ 20,00", "Dinheiro com o motoboy: R$ 96,00". O meu link, no mesmo instante, mostrava 3 paradas e "Dinheiro a devolver à loja no fim: R$ 64,00".
   - Corrida 2: "2 paradas", "R$ 10,00", "Dinheiro com o motoboy: R$ 62,00", com um pedido cancelado e outro com problema. Meu link não mostrava corrida nenhuma.
   - Na lista de Motoboys, o mesmo motoboy aparecia com "3 pedidos". Três números diferentes para a mesma corrida.
3. **Passos**
   1. Simulador: 4 pedidos de entrega para a loja, todos em Pronto pela tela.
   2. Entregas: selecionar os 4, motoboy Diego, Nova corrida, Despachar.
   3. Pedidos: Cancelar o último pedido da corrida, com motivo.
   4. Entregas: ler o cartão da corrida. Link do Diego: ler o total a devolver.
4. **Evidência**: foto `.claude/personas-qa/estado/personas/cida-t12/fotos/8452257-despacho-cancelado.png`. Trecho do `ver` de /despacho: "Diego Em rota 4 paradas ... Motoboy recebe R$ 20,00 ... Dinheiro com o motoboy: R$ 96,00" com "4 Pedido MC-261220-016" cancelado na lista.
5. **Por que isso pesa para mim**: a dona vai me cobrar R$ 96,00 no fim da corrida e eu só tenho R$ 64,00. Ela também acha que me deve R$ 20,00 pela corrida, mas o acerto paga R$ 15,00.
6. **Sugestão**: tirar o pedido cancelado da lista da corrida (ou riscar com a marca "cancelado") e recalcular "Motoboy recebe" e "Dinheiro com o motoboy" sem ele.
7. **Hipótese técnica**: o cartão da corrida soma todos os pedidos da corrida sem filtrar o status cancelado, ao contrário do link público e do acerto.
