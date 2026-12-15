---
id: kenji-r3-001
severidade: P1
persona: kenji
fase: Conferir horário (Configurar as duas)
rota: /lojas > Editar > Horários
lente: Persona
status: novo
---

# "Mais um período" não faz nada quando o dia já tem um período

1. **O que eu queria fazer**: a Vó Lurdes abre das 11h às 15h e das 18h às 22h. Eu quero dois períodos no mesmo dia.
2. **O que aconteceu**: abri a segunda-feira, deixei 11:00 às 15:00 e cliquei "Mais um período". Nada apareceu na tela, nenhum aviso. O console mostra `HTTP 422 POST /v1/disponibilidade/horarios {"error":{"code":"horario_sobreposto","message":"A faixa se sobrepoe a outra do mesmo dia"}}`.
3. **Passos**
   1. Lojas > Editar (Vó Lurdes) > aba Horários.
   2. Segunda-feira > "Abrir neste dia" (vem 09:00 às 18:00).
   3. Mudar para 11:00 às 15:00 (aparece "Salvo: 11:00 às 15:00").
   4. Clicar "Mais um período". Nada acontece.
4. **Evidência**: foto `.claude/personas-qa/estado/personas-rodada3/kenji/fotos/1539685-mais-periodo-erro.png` (sem mensagem de erro). Contorno que achei: deixar o primeiro período em 18:00 às 22:00, clicar "Mais um período" (entra 09:00 às 18:00, que não se sobrepõe) e então editar esse para 11:00 às 15:00.
5. **Por que pesa**: quase todo restaurante com almoço e jantar tem dois períodos. Sem erro na tela, acho que o botão quebrou. Seria preciso adivinhar o contorno.
6. **Sugestão**: o novo período deve nascer sem sobrepor (por exemplo, começar depois do fim do último) ou, se falhar, mostrar "Esse horário se sobrepõe a outro período".
7. **Hipótese técnica**: o front cria o novo período com o padrão 09:00 às 18:00 e a api recusa por sobreposição; o erro 422 não vira mensagem.
