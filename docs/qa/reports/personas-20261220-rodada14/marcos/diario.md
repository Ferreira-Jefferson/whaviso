# Diário, marcos, rodada 14, fase 2

- O navegador marcos abriu com sessão antiga (marcos-t12). Saí pelo "Sair" e entrei com marcos@fornadadoceria.lab: "Nenhuma loja definida". A conta não tinha loja no banco desta rodada.
- Para ter um e-mail só de letras, rodei a semente da Patrícia com dona `patriciaquatorze@fornadadoceria.lab` (sem trecho). Ela criou uma Fornada nova e convidou marcos@, que aceitou. Entrei de novo e abri a Fornada certa.
- Atendente > Fluxo: criei "Fluxo de domingo". Lista de etapas, mapa e cabeçalho da etapa selecionada só com o nome. Item 009 passou.
- Pedidos: 3 pedidos do simulador. Marquei o 001 como problema: "Marcado por Marcos em 20/12/2026 às 17:16". Cancelei o 002: "Cancelado por Marcos em 20/12/2026 às 17:17". Item 004 passou. O nome sai do e-mail ("Marcos"), não "Marcos Lima".
- Caixa: gerente abre caixa (saldo R$ 100,00). Salão: comanda na Mesa 1, 2 Cappuccino (R$ 28,00), fechei com Pix. Mesa ficou Livre, Caixa mostra Salão R$ 28,00 e Pix R$ 28,00. Fechei o caixa com R$ 100,00 contados, diferença zero.
- Regressão rápida: Mover para Em preparo, Cozinha (Iniciar preparo e Pronto), Entregas, Estoque, Clientes e Novo pedido abrem normais.
- Fase 2: concluída. Sem achado P0 a P2.

## Complemento (encomenda, estoque, clientes_fiado)

- Conferi a conta: marcos@fornadadoceria.lab, uma só loja (Fornada, papel gerente, id f9cf8ff9). Não toquei na loja da Patrícia.
- Encomenda: o simulador não pede encomenda, então fiz como no balcão. Novo pedido, cliente novo (Dona Lúcia), Retirada, Bolo de aniversário 1 kg com Brigadeiro (R$ 120,00), "É uma encomenda" para 23/12 às 10:00, sinal R$ 60,00 em Pix. Card: "Sinal R$ 60,00 · Falta receber R$ 60,00". Em Mover, "Cliente retirou" pede confirmação ("Você recebeu os R$ 60,00 que faltam? ... deixe o pedido onde está"). Voltar não concluiu. Concluir: "Pago por inteiro". Passou.
- Obs.: "Encomendas da semana" mostra 14/12 a 20/12 e "Nenhuma encomenda nesta semana"; a minha é de 23/12 (semana seguinte), então não apareceu ali, certo.
- Estoque: insumo Farinha de trigo, saldo 10, saída de 3 ficou 7 un. Aba Itens: texto sem "api". Liguei o controle do Brownie com 1 unidade e o pedido de 2 deu "Sem estoque suficiente para: Brownie". Desliguei o controle depois. Passou.
- Clientes e fiado: pedido fiado de R$ 14,00 para a Dona Lúcia. O detalhe mostra "Fiado em aberto R$ 14,00", "Gasto R$ 134,00" e "Este acesso fica registrado". Pela rota, 10 revelações passam e a 11ª dá 429; na tela o aviso diz "Tente de novo em cerca de 1 minuto". Passou.
- Foi preciso o caixa? Não. O pedido de encomenda não exigiu caixa aberto. Nenhum passo da fase 3.
- Dica de uso: no Novo pedido, o radio "Retirada" também existe no filtro do quadro atrás; clicar pelo nome pega o filtro (isso é do navegador de teste, não do app).
- Complemento: concluído, sem achado P0 a P2. Navegador fechado.

# Diário, marcos, rodada 14, fase 3

- Conta marcos@fornadadoceria.lab, loja Fornada (f9cf8ff9), gerente. Navegador abriu na conta certa. Não toquei na Fornada Doceria & Café da Patrícia.
- Caixa: abri com R$ 150,00. O caixa avisou que havia 1 pedido entregue antes da abertura (encomenda R$ 120,00) e ofereceu "Incluir no caixa"; incluí. Suprimento R$ 50 (troco), sangria R$ 30 (pagar entregador), venda em dinheiro R$ 35. Esperado R$ 265,00 (conta bate: 150 + 95 + 50 - 30). Fechei contando R$ 260,00: "Diferença -R$ 5,00, Falta em relação ao esperado" e observação gravada. Relatório de fechamento claro. Caixa: concluída.
- Estranho (P3): no fechamento, "2 pedidos com problema (R$ 24,00)" em "Fica para o próximo turno", mas o quadro de Pedidos mostra 1 problema. Não consegui separar qual é o segundo (a sonda corta a resposta). Cancelado não entra nessa conta pelo código.
- Contas a pagar: cadastrei o fornecedor Moinho Paulista, lancei Farinha 25 kg R$ 180,50 para 22/12. "Marcar como pago" pediu confirmação com valor e aviso de que não aceita mais edição. Em Pagos o total ficou certo (Pago R$ 180,50). O texto no topo diz que pagar conta não mexe no caixa. Concluída.
- Relatórios: Vendas mostra Faturamento R$ 120,00 (só a encomenda entregue) e a frase "Este total não é o do caixa..." explicando a diferença para o caixa (R$ 155,00). Item marcos-r8v-16 verificado.
- Isolamento: gravei marcos.json. Com a minha loja ativa, pedido, cliente e zona de Cida e de Kenji dão 404 ("Pedido não encontrado", "Cliente não encontrado", "Zona não encontrada"). Com `--loja` de Cida e de Kenji, pedidos, clientes, caixa/ultimo-fechado, caixa/fiado, zonas, contas-pagar, motoboys-conta e relatórios dão 404. Controle com a minha loja dá 200. Só GET. A URL /pedidos/<id> não existe no front (404 da página), então a prova é pela api. Sem vazamento.
- Fim: convidei apoio-r14@ (Atendente) com o link; aceitei pelo navegador dela. Como atendente, /equipe mostra "Sem permissão" limpo (sem botão Convidar): marcos-r8v-19 verificado. O menu dela mostra Caixa, Dashboard, Lojas e Agenda.
- Rebaixar: a tela não tem a ação (achado 002). Usei a sonda da dona. Menu do Marcos só mudou depois de F5 (achado 001).
- Remoção: a dona tocou em "Tirar acesso" (confirmação clara). Marcos, sem recarregar, vê "Sem permissão" (cargo). Com F5 vê "Você não tem mais acesso a esta loja... O dono removeu o seu acesso... Criar loja própria": marcos-r8v-18 verificado.
- Fase 3: concluída. Navegadores fechados.
