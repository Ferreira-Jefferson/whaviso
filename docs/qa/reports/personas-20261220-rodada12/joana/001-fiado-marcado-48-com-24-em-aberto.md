---
id: joana-r12-001
severidade: P2
persona: joana
fase: 3
rota: /caixa
lente: Persona
status: novo
---

# Caixa diz "Fiado marcado neste turno: R$ 48,00", mas só há R$ 24,00 de fiado

**O que eu queria fazer.** Abrir o caixa, incluir os pedidos de hoje e conferir se o resumo bate com o que eu vi no balcão.

**O que aconteceu.** Com o caixa aberto, a tela mostrou "Fiado marcado neste turno: R$ 0,00". Depois de tocar em "Incluir no caixa", passou a "R$ 48,00". Em todo o tempo há um só pedido fiado: MC-261220-008, Dona Rita, R$ 24,00 ("Total que ainda devem: R$ 24,00"). O restante bate: total recebido R$ 150,00 = balcão 15 + delivery e retirada 135; dinheiro 111 + Pix 39; esperado em dinheiro R$ 181,00 = 50 + 20 + 111.

**Passos.**
1. Entrar como a atendente, ir em Mais, Operação, Caixa.
2. Abrir caixa com saldo inicial 50, suprimento 20, venda 15 em dinheiro.
3. Tocar em "Incluir no caixa".
4. Ler o parágrafo abaixo de "De onde veio".

**Evidência.** `ver` depois do passo 3: "Fiado marcado neste turno: R$ 48,00. Total que ainda devem: R$ 24,00." A rota /caixa/fiado devolve 1 item de 2400 centavos. O mesmo texto ficou no caixa fechado.

**Por que isso pesa para mim.** Eu não sei se devo 24 ou 48 de fiado. Número que não fecha no fechamento me faz desconfiar do resto do caixa.

**Sugestão.** Mostrar só o fiado que existe, ou explicar de onde vem o segundo valor.

**Hipótese técnica.** O pedido fiado pode estar somado duas vezes (pelo pedido e pelo evento de fiado) quando entra pelo "Incluir no caixa".
