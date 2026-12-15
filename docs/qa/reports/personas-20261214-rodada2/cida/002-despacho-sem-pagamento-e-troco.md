---
id: cida-r2-002
severidade: P2
persona: cida
fase: Almoço de terça
rota: /despacho
lente: Persona
status: novo
---

# A tela de despacho não mostra pagamento nem troco

1. **O que eu queria fazer:** na hora de passar a entrega para o Diego, ver quanto ele leva de troco e se o cliente já pagou o Pix.
2. **O que aconteceu:** o cartão do pedido em "Prontos para sair" mostra número, endereço, total, zona e quanto o motoboy recebe. Não mostra forma de pagamento nem troco. No quadro de Pedidos aparece "Dinheiro, troco para R$ 100,00 (levar R$ 67,00 de troco)".
3. **Passos:**
   1. Levar o pedido 261214-002 (dinheiro, troco para R$ 100,00) até "Pronto".
   2. Abrir Despacho.
4. **Evidência:** `ver` em /despacho: "Pedido 261214-002 Pronto Rua B, 20 · Limão R$ 33,00" e "Zona: Limão Motoboy recebe: R$ 5,00". Foto: `.claude/personas-qa/estado/personas-rodada2/cida/fotos/0024704-despacho2.png`.
5. **Por que pesa:** a dor dela é esquecer quem pediu troco. Quem monta a corrida é o despacho, e lá a informação some.
6. **Sugestão:** repetir no cartão do despacho a linha de pagamento e "levar R$ X de troco".
