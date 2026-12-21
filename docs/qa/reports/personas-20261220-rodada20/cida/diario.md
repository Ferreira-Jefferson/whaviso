# Diário da Cida, rodada 20, fase 3

Conta cida-r12, loja Marmitaria da Cida. Data do relógio: 20/12/2026 até 23:59, depois 21/12/2026.

- Entrei no navegador já logada na Marmitaria da Cida.
- Acerto do motoboy, Todas as lojas, Rui Fixo: cada lançamento mostra "10/12/2026 · Marmitaria da Cida". Ficou legível. cida-r19-002 verificado.
- Acerto do Rui Fixo, 10/12 a 20/12: Fixo R$ 250,00, ajuste R$ 0,00, pago R$ 100,00, falta R$ 150,00, 5 lançamentos sem estorno. cida-l10-estorno-antigo verificado. Não paguei nada.
- Notei que em "Esta loja" os lançamentos do Rui vêm 10, 11, 18, 20, 19/12. P3 cida-r20-002.
- Virada do mês: rodei o teste acerto_motoboy_parcial.test.ts, 6 testes passam. Cartão Hoje em Motoboys mostra Diego 1 entrega (5 já pagas) R$ 5,00 e Rui Fixo 1 entrega R$ 50,00. cida-l10-virada-mes verificado por teste.
- O atendente respondia "fechada" às 23:40 (fora do horário; a exceção do dia ia até 23:00). Criei uma exceção de 21/12 aberta o dia todo, esperei a meia-noite e desativei depois.
- Atendente: pedido MC-261221-001 pelo simulador, entregue pela tela (Mover). "quero fazer outro pedido" abriu as categorias. Segundo cliente, MC-261221-002: "oi" depois de entregue abriu o cardápio. cida-r19-001 verificado. (Dois fluxos meus se perderam no botão de endereço e foram para humano: erro meu no roteiro, não do app.)
- Caixa: abri com R$ 50,00, aviso dos pedidos entregues antes, incluí, fechei com R$ 102,00, diferença 0. Verde.
- Relatórios 30 dias: R$ 138,00 e 7 pedidos. Verde.
- Dashboard 7 e 30 dias: erro 500, todos os blocos "Não foi possível carregar". P1 cida-r20-001. Só "Hoje" carrega.
- Isolamento: sonda com a loja do Kenji dá 404 em tudo. Verde.
- Celular: Entregas cabe, botões altos. Verde.

Fases: acerto_motoboy e fim, itens verificados; relatorios com o P1 do Dashboard; caixa, isolamento e celular verdes.
