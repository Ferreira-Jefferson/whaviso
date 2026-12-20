---
id: joana-r12-002
severidade: P2
persona: joana
fase: 3
rota: /caixa
lente: Persona
status: novo
---

# O resumo do caixa fechado some quando saio da tela

**O que eu queria fazer.** Fechar o caixa às 14h30 e deixar o fechamento (esperado, contado, diferença) para a Dona Cida ver depois.

**O que aconteceu.** Ao fechar com R$ 150,00 contados (esperado R$ 151,00, diferença -R$ 1,00), a tela mostrou "Caixa fechado" com a conferência. Ao ir para Pedidos e voltar a /caixa, só aparece "Nenhum caixa aberto" e o fiado. O fechamento não aparece em lugar nenhum do que a atendente enxerga. O Dashboard esconde o faturamento ("Disponível para dono e gerente").

**Passos.**
1. Fechar o caixa informando 150.
2. Ver o resumo "Caixa fechado".
3. Ir para /pedidos e voltar para /caixa.

**Evidência.** Foto `.claude/personas-qa/estado/personas/joana/fotos/` `-caixa3.png` (tela vazia depois de fechar).

**Por que isso pesa para mim.** Se a Dona Cida pergunta "quanto deu a diferença hoje?", eu não consigo mostrar. Preciso tirar print na hora ou anotar em papel.

**Sugestão.** Mostrar "Último caixa fechado" com a conferência na própria tela, ou um aviso claro de que só a dona vê o histórico.
