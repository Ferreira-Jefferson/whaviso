---
id: kenji-r3-008
severidade: P2
persona: kenji
fase: Canais
rota: /canais
lente: Persona
status: novo
---

# iFood: a tela diz "você já pode guardar a credencial", mas ao guardar vem "recurso não ativado"

1. **O que eu queria fazer**: ligar o iFood da loja e deixar pronto, mesmo que a sincronização ainda não funcione.
2. **O que aconteceu**: a página Canais diz "A integração com cada canal está sendo liberada aos poucos. Você já pode guardar a credencial; quando o canal estiver disponível, a sincronização passa a funcionar sem novo cadastro." Preenchi credencial e identificação e cliquei "Conectar". A janela mostrou "Este recurso ainda não foi ativado na sua conta. Fale com o suporte do Whaviso para liberar." (HTTP 503 `configuracao_ausente`). Nada foi guardado, e a tela continua em "Não conectado".
3. **Passos**
   1. Canais > aba "Canais" > iFood > Conectar.
   2. Credencial "token-falso-123456", identificação "loja-ifood-001".
   3. Conectar.
4. **Evidência**: foto `.claude/personas-qa/estado/personas-rodada3/kenji/fotos/4608322-ifood-conectar.png`; `PUT /v1/canais` 503.
5. **Por que pesa**: o texto me promete uma coisa e o botão faz outra. Eu não sei se devo esperar, repetir ou ligar para o suporte.
6. **Sugestão**: ou o app guarda a credencial de fato, ou o aviso do topo diz a verdade: "Este canal ainda não está liberado para a sua conta. Fale com o suporte." O mesmo vale para "Conectar número" (WhatsApp).
7. **Hipótese técnica**: o aviso do topo foi escrito para um estado futuro; o servidor sem a chave de criptografia do canal recusa o guardar.
