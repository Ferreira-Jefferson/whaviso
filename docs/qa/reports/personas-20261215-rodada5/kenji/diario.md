# Diário, Kenji, rodada 5

- Fase 1, primeiro acesso: concluída. Entrei pelo Google, "Criar loja". O botão visível "Continuar com Google" não clica (é só visual); o seletor abre por "Fazer login com o Google". Criei o sushi. Só depois de criar a loja aparecem Entrega e Horários.
- Fase 2, segunda loja: concluída. Aviso bom ao criar: "Ao criar, esta aba passa a mostrar a nova loja". Cada aba guarda a sua loja; trocar na aba 2 não mexeu na aba 1, nem após recarregar.
- Fase 3, configurar: concluída com ressalvas. Horários salvam sozinhos ("Salvo: 18:00 às 23:30"). Zonas de bairro e de raio (4 km) criadas. Valor ao motoboy é opcional na zona. Cardápio, grupos Arroz e Retirar, "Copiar categoria para outra loja" (Bebidas, "2 itens copiados"). Pix do sushi salvo e mascarado. Mesas: criei 3 por loja, uma a uma (não há criar em lote).
- Motoboys: o formulário diz em qual loja cadastra. Bruno em 2 lojas por "Atende também em". Rafa na Vó por engano do comando; usei "Desativar" e "Reativar" aparece. "Rotas": só achei "Corridas" em Entregas.
- Fase 4, canais: concluída. WhatsApp: modal pede código e 2 IDs; ao conectar: "Este recurso ainda não foi ativado na sua conta. Fale com o suporte do Whaviso". iFood: "Credencial inválida: use ao menos 16 caracteres".
- Fase 5, Larissa: concluída. Convite só do sushi; link gravado em caixa-postal/larissa.txt. Entrou pelo login e viu só o sushi.
- Fase 6, sexta à noite: concluída. 8 pedidos (4 e 4), mais 3 fora da área/extras. Cada fila só mostra a própria loja; canal e loja aparecem no cartão. Taxas certas: sushi Pinheiros 6 e Vila Madalena 8; Vó Vila Madalena 5 e Pinheiros 7. Corrida do Bruno nas duas lojas, mas uma corrida por loja. Achado 001: concluir corrida deixa o pedido "Saiu para entrega".
- Fase 7, fora da área: Sumaré no sushi e Jardim Paulista na Vó entram com "Fora da área de entrega", taxa R$ 0,00 e aviso em Entregas. Bom.
- Fase 8, fechamento: caixa de cada loja aberto, pedidos de antes "Incluir no caixa" (294 e 191 certos), fechei com diferença de R$ 5 no sushi ("Falta em relação ao esperado"). Na Vó, o esperado mostrou R$ 105 no diálogo e R$ 215 depois de fechar; não repeti (teste seguinte veio certo). Dashboard "Todas as lojas": 425 + 284 = 709. Relatório por motoboy com "Mesa 1 (Kenji Sushi Bar)". Acerto do Bruno: R$ 18 (9 + 9) e total R$ 26.
- Fase 9, isolamento: concluída. `sonda-api` GET com loja da Cida e da Patricia e ids de pedido, cliente e zona delas: tudo 404, sem dado. Dentro da conta, pedido da Vó com a loja do sushi: 404. Larissa com a loja da Vó: 404. `PUT /pagamentos/pix` pela Larissa: 403.
- Gerente: vê Atendente com formulário de chave (api recusa 403); achado 002.
- Fase 10, conferência da rodada 4: concluída (ver `_conferencia-rodada4.md`).
- Laboratório: o navegador `kenji-gerente` fechou sozinho uma vez ("Target page ... closed"); reabri. Não é bug do app.
