---
id: cida-r21-001
severidade: P3
persona: cida
fase: acerto_motoboy
rota: /contas-pagar (Acerto de motoboys)
lente: Persona
status: novo
---

1. **O que eu queria fazer**: ver os lançamentos do Rui Fixo em ordem de data, para conferir o acerto dia a dia.
2. **O que aconteceu**: em "Esta loja", 10/12 a 20/12/2026, a lista do Rui Fixo sai 10, 11, 18, 20, 19/12. O item cida-r20-002 continua com o defeito. O total R$ 250,00, pago R$ 100,00 e falta R$ 150,00 estão certos, sem linha de estorno.
3. **Passos**: Contas a pagar > Acerto de motoboys > De 10/12/2026, Até 20/12/2026 > Esta loja > Rui Fixo > Ver lançamentos (5).
4. **Evidência**: foto `.claude/personas-qa/estado/personas/cida/fotos/3252362-acerto-rui.png`. A resposta de `GET /v1/contas-pagar/acertos` (sonda, minha loja) também traz as datas 10, 11, 18, 20, 19.
5. **Por que isso pesa**: lista fora de ordem me faz duvidar da conta. Não muda o valor.
6. **Sugestão**: ordenar por data na tela e na resposta da api.
7. **Hipótese técnica**: o código lido já ordena por data (`repo.ts` lancamentosDoPeriodo, `order by l.motoboy_id, l.data, l.id`). O api do laboratório, ligado desde 17/12, pode não ter recarregado a correção be8f87e4. Confirmar se o processo foi reiniciado.
