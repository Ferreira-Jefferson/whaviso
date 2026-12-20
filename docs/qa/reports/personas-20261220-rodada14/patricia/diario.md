# Diário da Patrícia, rodada 14, fase 1

- Conta patricia-r12 (a da rodada 13). A loja ativa abriu em Fornada Vila Madalena; troquei para Fornada Doceria & Café.
- Zona Moema, taxa 700,00: "Confira: era R$ 7,00 e agora vale R$ 700,00". Salvar abre "Confirmar os valores?" com "Salvar mesmo assim" e "Voltar". Voltar e Cancelar não gravam. patricia-r13-001 verificado.
- Motoboy e pedido mínimo: de R$ 0,00 para R$ 500,00 e R$ 3.000,00 salvou sem confirmar (não há valor antigo para comparar, razoável). Depois, 5.000,00 e 300.000,00 abriram a confirmação com as duas linhas.
- Mudança pequena (7 para 8) salvou direto. Restaurei Moema: R$ 7,00, sem repasse, sem mínimo.
- Regressão: cardápio (Brownie intacto em R$ 12,00), motoboys, equipe, canais abrem sem erro. Pix e demais etapas: só passada rápida, sem achado.
- Fase 1: concluída. Nenhum achado novo.

## Fase 2

- Aviso da rodada 14 valeu: o perfil `patricia` do navegador abriu a conta antiga patricia@ (a loja tem o mesmo nome). Só notei porque a exceção de horário gravou na loja errada. Desfiz a exceção, saí e entrei de novo pelo perfil `patricia-r14` com patricia-r12. Trabalho todo na conta patricia-r12, loja Fornada Doceria & Café. Perdi uns 10 minutos nisso: o botão da loja mostra o mesmo nome nas duas contas.
- Atendente: sem senha de IA a tela diz "Nenhuma senha cadastrada". Criei o documento do prazo da encomenda, ficou rascunho e aprovei pelo diálogo. Etapa parcial até onde o lab deixa (sem modelo).
- Domingo: a loja estava fechada e o atendente respondia "No momento ... está fechada". Abri uma exceção de horário para hoje (09:00 às 23:00) e desativei no fim. A tela de Lojas dizia "Atendente respondendo" na hora certa.
- Pedido pelo WhatsApp: "tem brownie hoje?" de cliente novo vai ao atendente (log), mas o cliente vê o menu porque o lab não tem IA. r8v-06 verificado com essa ressalva.
- Encomenda: com chave própria o sinal fala "marque como pago em Pagamentos". Depois do asaas-preparar, o Pix vem do Asaas e o texto diz que concilia sozinho. r8v-07 e l11-sinal-asaas-texto verificados. r8v-10 verificado: "Sinal pago R$ 75,00 · Falta receber R$ 75,00".
- Pedido à mão: amanhã dá 422 em português claro; o campo Dia usa o formato aaaa-mm-dd, o que confunde (o navegador mostra o calendário no dono real). Taxa de Moema R$ 7,00 vem sozinha.
- Cancelar o kit festa com sinal de R$ 75,00 não avisa da devolução (patricia-r14-002).
- Cozinha, despacho (aplicativo, Itaim "Sair mesmo assim", retirada) e salão (4 mesas, comanda de R$ 40,00) sem achado. O salão exigiu caixa: abri, fechei a comanda e fechei o caixa no mesmo passo (esperado R$ 74,00, contado R$ 74,00, diferença zero, com a baixa de fiado de R$ 34,00).
- No fechamento do caixa: "2 pedidos com problema (R$ 392,00)", mas tenho 1 pedido com problema (R$ 242,00) e 1 cancelado (R$ 150,00). O cancelado entra na conta. É da fase 3; só anotei.
- Estoque: a conta r12 não tinha insumos; cadastrei farinha, açúcar, ovos e chocolate e a ficha do bolo. Custo 1 kg R$ 16,00, 2 kg R$ 32,00, conta certa à mão.
- Clientes e fiado: baixa pede a forma de pagamento; detalhe do cliente mostra "Endereços (1)".
- Promoções: o combo de terça só se monta pelo teclado (a lista de itens do combo não aceita clique pelo navegador, como na r6). A campanha precisa de template: a operadora não consegue cadastrar pela tela (patricia-r14-001). Pela api o cadastro funcionou, e a loja viu o template com prévia do texto. Criei o rascunho "Volta 30 dias" e parei, sem disparar.
- Fase 2: parcial. Nove etapas verdes; pedido_problema e promocoes ficam vermelhas pelos achados.
