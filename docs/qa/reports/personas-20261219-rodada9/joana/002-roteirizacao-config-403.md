---
id: joana-r9-002
severidade: P2
persona: joana
fase: 2 (despacho, fora da fase 1)
rota: /despacho
lente: Persona
status: novo
---

# Atendente abre a aba Configuração da roteirização e o app chama a api sem permissão

1. **O que eu queria fazer**: ver o mapa de entregas.
2. **O que aconteceu**: Entregas > Mapa > aba Configuração mostra preparo, corridas e origem como se eu pudesse mexer. Ao abrir, o app faz `POST /v1/roteirizacao/geocodificar-endereco` e recebe 403.
3. **Passos**: Joana > /despacho > Mapa > Configuração.
4. **Evidência**: `ver` mostrou `HTTP 403 POST /v1/roteirizacao/geocodificar-endereco {"error":{"code":"proibido","message":"Sem permissão para esta ação"}}`. Foto: .claude/personas-qa/estado/personas/joana/fotos/6970612-j-mapacfg.png.
5. **Por que pesa**: configuração de entrega não é minha; tela aberta mais erro de fundo confunde.
6. **Sugestão**: esconder ou deixar em leitura a aba Configuração para quem só tem roteirizacao:ver/operar.
