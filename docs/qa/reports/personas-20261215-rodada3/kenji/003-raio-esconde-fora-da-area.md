---
id: kenji-r3-003
severidade: P1
persona: kenji
fase: Áreas que se sobrepõem
rota: /pedidos, /despacho (Entregas)
lente: Persona
status: novo
---

# Com uma zona de raio ativa, pedido para bairro sem zona não é marcado como fora da área

1. **O que eu queria fazer**: limitar a Vó Lurdes a um raio de 4 km e ainda ser avisado quando o pedido é de um bairro que eu não atendo (Jardim Paulista).
2. **O que aconteceu**: com a zona "Raio 4 km" ativa, o pedido de Jardim Paulista (taxa R$ 0,00, "Zona: sem zona") não mostra "Fora da área de entrega" em Pedidos nem em Entregas. O botão "Saiu para entrega" saiu direto, sem a janela de confirmação. Desativei a zona de raio, criei outro pedido igual e então a tela mostrou "Fora da área de entrega" nos dois pedidos. No sushi, sem zona de raio, o mesmo caso mostrou o aviso e a confirmação "Entrega fora da área e sem taxa".
3. **Passos**
   1. Vó Lurdes: zonas por bairro (Vila Madalena, Pinheiros, Sumaré) mais "Raio 4 km" (taxa R$ 11,00).
   2. Simulador: pedido de entrega para o bairro "Jardim Paulista" (sem zona).
   3. Pedidos e Entregas: nenhum aviso. Atribuir Thiago e "Saiu para entrega": sai sem confirmação, taxa R$ 0,00.
   4. Desativar a zona de raio, repetir o pedido: aparece "Fora da área de entrega".
4. **Evidência**: foto `.claude/personas-qa/estado/personas-rodada3/kenji/fotos/3035318-jp-sem-aviso.png` e `2993105-entregas-vo.png` (Entregas da Vó, pedido 005 sem aviso). Pedido 005 da Vó mostrou o aviso só depois de eu desativar a zona de raio.
5. **Por que pesa**: eu paguei o motoboy e a entrega saiu de graça. O aviso que eu tinha na rodada passada some justamente quando uso raio, que é o recurso que pedi.
6. **Sugestão**: se o pedido não tem coordenadas, o sistema não pode dar a zona de raio como "atende". Trate como "não sei se está no raio" e avise o dono: "Confira o endereço: não achei uma zona para este bairro."
7. **Hipótese técnica**: a regra de "fora da área" provavelmente considera dentro da área qualquer pedido quando existe zona de raio, pois o pedido do WhatsApp/iFood não traz latitude e longitude.
