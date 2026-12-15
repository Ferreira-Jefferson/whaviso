---
id: kenji-r3-009
severidade: P2
persona: kenji
fase: Configurar as duas
rota: /onboarding
lente: Persona
status: novo
---

# Primeiros passos diz "4 de 5 etapas" e lista 6 etapas, 5 delas concluídas

1. **O que eu queria fazer**: saber o que falta para a loja começar a receber pedidos.
2. **O que aconteceu**: o topo diz "Falta 1 passo", "80 %" e "4 de 5 etapas concluídas". A lista abaixo tem 6 etapas e 5 delas aparecem "(concluída)": Horário, Cardápio, Bairros, Motoboy (opcional) e Primeiro pedido. Só a etapa 5 (Número de WhatsApp) está pendente. Não bate: 5 de 6 seria 83%.
3. **Passos**
   1. Configurar horário, cardápio, zonas e um motoboy; receber um pedido pelo simulador.
   2. Abrir Configuração > Primeiros passos (e olhar o aviso no topo de qualquer tela: "4 de 5 passos feitos").
4. **Evidência**: `ver` de `/onboarding` na aba do sushi: "4 de 5 etapas concluídas", lista "Etapa 1" a "Etapa 6". A etapa 6 "Primeiro pedido (concluída)" fica fora da conta.
5. **Por que pesa**: com duas lojas eu confiro o andamento de cada uma. Um número que não bate com a lista me faz desconfiar do resto.
6. **Sugestão**: contar as mesmas etapas que a lista mostra (ou tirar "Primeiro pedido" da lista, já que é consequência).
7. **Hipótese técnica**: o cálculo de progresso exclui a etapa "primeiro pedido", mas a lista a exibe.
