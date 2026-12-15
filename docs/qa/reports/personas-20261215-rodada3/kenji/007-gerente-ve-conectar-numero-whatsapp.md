---
id: kenji-r3-007
severidade: P1
persona: kenji
fase: Dar acesso à Larissa (o que a gerente vê)
rota: /canais
lente: Seguranca
status: novo
---

# A gerente consegue abrir e enviar o formulário "Conectar número do WhatsApp"

1. **O que eu queria fazer**: garantir que a Larissa, gerente, não mexe nas chaves do WhatsApp. A janela de convite promete: "Não pode: Ver ou trocar as chaves da IA e do WhatsApp".
2. **O que aconteceu**: logada como Larissa (gerente só do sushi), abri Canais > Números de WhatsApp > "Conectar número". A janela abre completa. Preenchi com valores falsos e cliquei "Conectar": a api respondeu `HTTP 503 POST /v1/numeros {"error":{"code":"configuracao_ausente","message":"Este recurso ainda não foi ativado..."}}`. Não foi 403. Ou seja, a recusa veio da falta de configuração do laboratório, não da permissão. Não consegui provar que, com a Meta configurada, ela seria barrada.
3. **Passos**
   1. Entrar como Larissa (convite aceito, gerente do sushi).
   2. Configuração > Canais > Conectar número.
   3. Preencher os 3 passos com valores falsos e Conectar.
4. **Evidência**: foto `.claude/personas-qa/estado/personas-rodada3/kenji-gerente/fotos/4435537-gerente-canais.png` e o 503 acima. Na mesma conta, "Minha fatura" mostra um 403 bem tratado ("Só o dono da conta vê as faturas"), então a regra de dono existe em outras rotas.
5. **Por que pesa**: o número do WhatsApp da loja é o canal de venda. Uma gerente trocar o número sem querer derruba os pedidos.
6. **Sugestão**: esconder "Conectar número" e "Desconectar" da gerente, ou mostrar "Só o dono liga o WhatsApp". A api deve recusar com 403 antes de olhar a configuração.
7. **Hipótese técnica**: a rota `/v1/numeros` (POST) pode não exigir o papel de dono; confirmar no guarda da rota.
