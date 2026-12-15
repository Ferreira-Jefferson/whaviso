# Achados da persona cida, 14/12/2026

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| cida-001 | P1 | Deixar a loja pronta | /lojas | Sem botão para abrir um dia no horário de atendimento |
| cida-003 | P1 | Deixar a loja pronta | /cardapio | Grupo de opções não liga ao item |
| cida-004 | P1 | Ligar o WhatsApp | /canais | Conectar número pede código da Meta e IDs |
| cida-008 | P1 | Almoço de terça | /pedidos | Pedido sem detalhe: troco, pagamento, endereço |
| cida-009 | P1 | Almoço de terça | /pedidos, /despacho | Bairro fora da área passa sem aviso, taxa zero |
| cida-011 | P1 | Um cliente liga | /pedidos | Sem tela para lançar pedido por telefone |
| cida-012 | P1 | Fechar o dia | /caixa, /relatorios | Fechar o dia não mostra Pix, dinheiro nem fiado |
| cida-002 | P2 | Deixar a loja pronta | /pedidos | Sem guia de primeiros passos |
| cida-005 | P2 | Ligar o WhatsApp | /canais | "Erro interno" (HTTP 500) ao conectar número |
| cida-006 | P2 | Deixar a loja pronta | /despacho, /pessoas | Motoboy escondido em Pessoas |
| cida-007 | P2 | Deixar a loja pronta | /pagamentos | Recebimento fala em taxa de intermediação |
| cida-010 | P2 | Almoço de terça | /pedidos | Pedido entregue não aceita "problema" |

## P3 (sem arquivo)

- Todo diálogo se chama "Sair da conta?" na árvore de acessibilidade (ex.: "Nova loja", "Nova zona").
- Todo clique em tela dispara `GET /v1/plataforma-painel/eu` com 403 no console para quem não é operador.
- Criar zona fecha também o diálogo "Editar loja".
- Faixa "Offline" aparece no topo enquanto a conta não tem loja.
- Botão "Continuar com Google" fica sem resposta ao toque por alguns segundos (`pointer-events-none`); pode ser do laboratório.
- Textos sem acento: "Enderecos", "Ultimo pedido" (Clientes), "salao", "comecar" (Salão), "Mes" (Relatórios), "Secoes de contas a pagar", "Novo lancamento".
- Termos difíceis para a Cida: "Atendente em silêncio", "Sugerir no atendimento", "Despacho", "Fiscal", "Fidelidade". Menu "Mais" com 25 itens.
- Pedidos abre na coluna "Novo" mesmo vazia, com pedidos em outras colunas.
- Despacho chama de "Prontos para sair" pedidos que só entraram em preparo.
- Retirada vai direto para "Entregue", sem "Pronto para retirar".
- Telefone do cliente aparece "Protegido" (mascarado) na ficha: a dona não vê o número para ligar.
- Dashboard "Faturamento realizado R$ 243,00" e Relatórios "Faturamento R$ 221,00 (receita dos itens)" diferem pela taxa de entrega e confundem.
- Ao fechar o caixa, a tela volta a "Nenhum caixa aberto" sem mostrar a diferença contada.
- Abas "Exceções" e chip "Entregue" cortados no celular.
