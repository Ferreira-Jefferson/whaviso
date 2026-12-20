# Diário da Tânia, rodada 16, fase 3

- Perfil tania-t12, conta kenji-t12 (loja Kenji Sushi Bar e Tempero da Vó Lurdes). Menu enxuto: Caixa, Relatórios, Custos, Contas a pagar, Acerto do motoboy, Notas fiscais. Conta certa.
- Preparação (dono, perfil kenji-t12): pedido KSB-261220-006 (R$ 70, entrega, Bruno) pelo simulador, movido a Pronto, atribuído ao Bruno, Saiu para entrega, Entregue.
- acerto_motoboy: Contas a pagar, aba Acerto de motoboys, Todas as lojas, 01/12 a 20/12: "Total a pagar nas lojas R$ 0,00" e o aviso "Há R$ 10,00 em entregas depois deste período (a partir de 21/12/2026). Elas entram no próximo acerto." com o botão "Incluir até 21/12/2026". Foto: .claude/personas-qa/estado/personas/tania-t12/fotos/9656458-r16-aviso.png.
- Cliquei em "Incluir até 21/12/2026": o "Até" foi para 21/12, o aviso saiu, total R$ 10,00 (Bruno, 5 entregas em 2 lojas, R$ 10,00 de R$ 23,00). Acerto do motoboy (Hoje): Bruno R$ 10,00 (Kenji R$ 10,00, Vó Pago R$ 0,00), total R$ 10,00. Bate. Corrigido.
- Estranheza (P3): no detalhe do Bruno, as 2 entregas de hoje aparecem datadas 21/12/2026; o texto do aviso fala "entregas depois deste período", mas foram feitas hoje.
- caixa (Kenji): último fechado, esperado R$ 74, contado R$ 74, diferença 0; Total recebido R$ 113 = balcão 20 + entrega 81 + fiado 12; formas somam R$ 113. Verde.
- contas_pagar: na Vó, cadastrei fornecedor, lancei R$ 45 (25/12), "Marcar como pago" com aviso "não mexe no caixa do dia", pago. Kenji (Todos) só mostra as contas da Peixaria, nada da Vó. Verde.
- fiscal: só leitura, "Só o dono cadastra", sem formulário. Verde.
- relatorios: Todas as lojas 30 dias: faturamento R$ 219, 8 pedidos, com aviso de que não é o total do caixa. Verde.
- multiloja: troca de loja pelo botão do topo muda título e dados. Verde.
- isolamento: sonda com a minha loja em /contas-pagar/contas dá 200; as 4 lojas de outros (kenji lab, Vó lab, cida-t12, patricia-t12) dão 404 em contas, caixa e relatórios. Verde.
- Fase 3 percorrida inteira: concluída. Navegadores fechados.
