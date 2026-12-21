---
id: cida-r21-002
severidade: P2
persona: cida
fase: relatorios
rota: /dashboard e /relatorios
lente: Persona
status: novo
---

1. **O que eu queria fazer**: conferir se o Dashboard e os Relatórios dizem o mesmo faturamento do período.
2. **O que aconteceu**: o Dashboard (7 dias) mostra Faturamento realizado R$ 264,00 e 12 pedidos entregues. Os Relatórios (7 e 30 dias, Vendas) mostram R$ 174,00 e 9 pedidos. A lista "Mais vendidos" do Dashboard soma R$ 174,00 (Marmita P R$ 126,00 + Marmita G R$ 48,00), embora diga "a mesma base do faturamento". Na r19 e na r20 os dois batiam (R$ 138,00 e 7 pedidos).
3. **Passos**: Dashboard > 7 dias; depois Relatórios > Esta loja > 7 dias e 30 dias > Vendas.
4. **Evidência**: foto `.claude/personas-qa/estado/personas/cida/fotos/3113500-dash7.png`. Dashboard 30 dias: R$ 324,00 e 14 entregues, contra R$ 174,00 nos Relatórios.
5. **Por que isso pesa**: duas telas com dois faturamentos me fazem não confiar em nenhuma.
6. **Sugestão**: as duas telas usarem a mesma base, ou a tela explicar a diferença de R$ 90,00 e 3 pedidos.
7. **Hipótese técnica**: não confirmada. Os 3 pedidos entregues do cenário Rui Fixo (18 a 20/12) talvez não tenham itens, e os Relatórios contam só itens. Pode ser limite do laboratório.
