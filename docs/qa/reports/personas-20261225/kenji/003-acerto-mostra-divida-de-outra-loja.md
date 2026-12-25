---
id: kenji-003
severidade: P2
persona: kenji
fase: reaproveitar cadastro entre lojas
rota: /acerto-motoboy
lente: Persona
status: novo
---

# Acerto do motoboy mostra a dívida do Sushi Bar dentro da Kenji Centro

1. **O que eu queria fazer:** saber quanto a Kenji Centro deve ao Bruno. A resposta certa é nada.
2. **O que aconteceu:** com a Kenji Centro aberta, a tela mostra "Bruno 1 entrega a pagar R$ 85,00" e "Total a pagar: R$ 85,00". A dívida é toda do Sushi Bar, e a tela não diz de qual loja ela é. O texto da regra fala só em taxa por entrega, mas R$ 80,00 são da diária.
3. **Passos:**
   1. No Sushi Bar, dar ao Bruno "Fixo + entregas", R$ 80,00 por dia.
   2. Lançar um pedido para Pinheiros, despachar com o Bruno e entregar.
   3. Trocar para a Kenji Centro e abrir Acerto do motoboy.
4. **Evidência:** Fotos (pasta temporária do laboratório, `lab-estado/personas/kenji/fotos/`): `4070154-centro-acerto.png`. O subtítulo avisa "somando as lojas da conta". Em Contas a pagar, aba "Acerto de motoboys", "Esta loja", a conta está certa: Kenji Centro e Vó Lurdes "Nada a acertar neste período"; Sushi Bar R$ 5,00 de entrega + R$ 80,00 de fixo.
5. **Por que isso pesa para mim:** tenho sócios diferentes. Se eu olhar só essa tela, cobro da loja errada. O link "Pagar ou ajustar em Contas a pagar" leva a uma tela em que a Kenji Centro não deve nada.
6. **Sugestão:** separar o valor por loja em cada motoboy, mostrar a diária à parte e oferecer "Esta loja / Todas as lojas", como no Dashboard.
7. **Hipótese técnica:** o cálculo por loja está certo; falta a quebra na tela `frontend/src/modules/motoboys_conta/pages/AcertoMotoboys.tsx`. O mesmo quadro aparece em `/motoboys`.
