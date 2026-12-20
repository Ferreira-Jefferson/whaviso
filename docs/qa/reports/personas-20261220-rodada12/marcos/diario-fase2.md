# Diário da fase 2 (operação do dia), marcos, rodada 12

- Entrei como marcos-t12 pela tela do Google falso: abre a Pedidos da Fornada. Quadro limpo, 0 pedidos.
- Simulador: 4 pedidos (3 WhatsApp, 1 iFood) e 2 encomendas (23/12 e 24/12) chegam no quadro, com origem, itens, sinal e taxa certos. Cookie R11 (desligado) é recusado pela api; a Fatia substituiu.
- Pedido do aceite: Mover para Em preparo, Cozinha (Iniciar preparo, Pronto), Entregas (Cliente retirou, Saiu por aplicativo, Entregue). Os 6 chegaram a Entregue ou retirado. pedido_whatsapp e cozinha: concluídas.
- Sem motoboy ativo na loja: usei "Saiu por aplicativo". A tela explica bem.
- Encomenda: sinal e falta receber certos no card, semana mostra por dia. Ao retirar, o saldo vira "Pago por inteiro" sem pergunta. Achado marcos-r12-001 (P2).
- Pedido à mão (Novo pedido): cadastro de cliente, taxa preenchida pela zona (Moema R$ 7,00), fiado explicado na tela, aviso de item desligado ("Cookie R11: desligado no Cardápio"). Concluída.
- Cancelar: pede motivo, pedido vai para "Cancelados (1)" recolhível, fora de Problemas. Problemas e Cancelados contam separado no topo. Detalhe mostra motivo, e-mail de quem marcou e hora. Retomar volta ao fluxo.
- Estoque, aba Itens: liguei o controle do Brownie com 2 unidades. Pedido de 3 foi barrado (409 estoque_insuficiente), de 2 passou, o seguinte deu "Item indisponível". Atendente automático parou de oferecer o Brownie. A tela mostra "Acabou".
- Atendente: conversei como cliente, o cookie desligado e o brownie acabado não aparecem. Assumi a conversa, respondi, devolvi. Criei o Fluxo de domingo, editei a saudação, salvei, validei ("Fluxo válido. Pode publicar."). Não publiquei.
- Salão: abri comanda na Mesa 1, lancei 2 cappuccinos (R$ 28,00). Fechar comanda deu "Não há caixa aberto" com link para o caixa. O caixa é da fase 3: não abri. Fechar comanda fica pendente.
- Clientes: lista mascarada, Gil Mendes mostra fiado em aberto R$ 23,00. "Este acesso fica registrado." aparece ao lado do botão. Revelei 12 vezes pela tela alternando Ocultar e Mostrar sem limite (o número fica guardado na tela). Pela rota direta, 10 revelações passam e a 11ª dá 429. Na tela, o erro diz só "Não foi possível mostrar o número. Tente de novo."
- Fase 2: todas as etapas percorridas, salão parcial (fechar comanda depende do caixa).
