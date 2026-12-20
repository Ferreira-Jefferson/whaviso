---
id: joana-r12-003
severidade: P3
persona: joana
fase: 3
rota: /pedidos
lente: Persona
status: novo
---

# Celular: filtro de origem cortado na borda e dois "Abrir caixa" na mesma tela

**O que eu queria fazer.** Filtrar pedidos por origem no celular e abrir o caixa sem confusão.

**O que aconteceu.**
- Em /pedidos, a linha de filtros mostra "Todos / Entrega / Retirada" e "Toda origem" cortado na borda direita. Não há pista de que a linha rola para o lado, então não sei que existem WhatsApp, iFood e Manual.
- Em /caixa sem caixa aberto, aparecem dois botões iguais "Abrir caixa" (um no topo, um no cartão vazio).
- No fechamento do caixa, o console registrou `net::ERR_ABORTED` em GET `/v1/caixa/<id>/relatorio` (a tela funcionou).

**Evidência.** Foto `.claude/personas-qa/estado/personas/joana/fotos/` `-menu.png` (filtros cortados), `-caixa3.png` (dois botões).

**Por que isso pesa para mim.** Pouco, mas na pressa do almoço eu não ia achar o filtro de origem.

**Sugestão.** Esmaecer a borda ou quebrar a linha de filtros; manter um só "Abrir caixa".
