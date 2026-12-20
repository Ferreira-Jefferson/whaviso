# Diário da Cida, rodada 14, fase 1 (configuração)

Celular, conta cida-r12@marmitariadacida.lab. Entrou na Marmitaria da Cida (loja certa).

- Cardápio, Grupos de opções, Editar Linguiça: troquei o grupo para Adicionais e salvei. Apareceu "Linguiça agora está no grupo Adicionais." cida-r13-001 verificado.
- Voltei para Mistura do dia: apareceu "Linguiça agora está no grupo Mistura do dia." Salvar sem trocar o grupo: sem aviso, como esperado.
- Regressão rápida: Lojas, aba Horários (10:30 às 14:30), aba Entrega (R$ 4,00, R$ 6,00, R$ 8,00, motoboy R$ 5,00), Motoboys (Diego), Pagamentos (Chave Pix), Equipe e Canais abrem e explicam. Concluída.
- Console: um "GET /v1/onboarding ERR_ABORTED" ao navegar rápido (cancelamento da página, não conta como achado).

# Fase 2 (operação do dia), rodada 14

Celular, conta cida-r12@marmitariadacida.lab, loja Marmitaria da Cida (conferi o seletor da loja no topo). Domingo 17h, a loja estava fechada: o atendente respondeu "No momento a Marmitaria da Cida está fechada". Abri a loja só hoje em Lojas, Horários, Exceções (horário especial 09:00 às 23:00), como a Cida faria. Achei o caminho sem ajuda.

- pedido_whatsapp: conversa pelo simulador: o atendente guia por números (categoria, item, mistura obrigatória, adicional, resumo). Pedidos 001 a 006 criados.
  - r8v-02: ao mover o pedido 002 para Em preparo, o aviso "O pedido MC-261220-002 está em preparo. Falta pouco." entrou na conversa. Passou.
  - l11-aviso-conversa: o aviso aparece no histórico da conversa do painel e na lista ("Você: ..."). Passou. Na conversa aberta, o aviso não leva o rótulo "Automação" que as outras mensagens da loja têm (P3).
  - l11-mista-area: a loja da Cida só tem bairros, não tem raio, então não dá para reproduzir a loja mista sem mexer na fase 1. Conferi o que dá: cliente com último endereço em Santana, o atendente barrou ("Infelizmente ainda não entregamos nesse endereço") e ofereceu os 3 bairros. Parcial.
  - l12-geocodifica-duas-vezes: pedido pelo "Último endereço" (Ana Paula) fechou certo, mas o log do atendente (`atendente.log`) não registra chamada do geocodificador, então não consigo contar. Sem prova pelo log. Parcial.
  - Achado: pagamento escolhido no WhatsApp não chega ao pedido (cida-r14-001, P1). Atendente não pergunta troco.
- pedido_mao: Dona Lourdes (cliente nova), entrega Limão, taxa R$ 6,00 sozinha, Marmita G, fiado. Sem a mistura, o aviso "Escolha as opções de Mistura do dia". Total R$ 30,00. Passou.
- pedido_problema: retirada do Seu Zé: "Seu Zé retirou às 17:30". Pedido 004 entregue marcado como problema com motivo "marmita errada": foi para a coluna Problema com o motivo. Mover mostra "Retomar". O diálogo do Mover de pedido com problema não tem botão de sair (só o Esc fecha) (P3).
- cozinha: fila, Iniciar preparo, Pronto: cada toque move o pedido. Passou.
- despacho: Atribuir Diego, Saiu para entrega, Entregue; corrida com 2 paradas (R$ 10,00 ao Diego), Despachar e Concluir. Pedido de Santana: "Fora da área", "Definir taxa e valor do motoboy" (R$ 10,00 e R$ 5,00), saiu e entregou. Troco "levar R$ 28,00" aparece no despacho. Passou.
- clientes_fiado: Caixa mostra "Fiado: quem deve" R$ 30,00 mesmo com caixa fechado e "Dar baixa" abre a escolha de pagamento (não confirmei: o caixa é da fase 3). Cliente Dona Lourdes mostra "Fiado em aberto R$ 30,00". Passou.
- P3 soltos: o cliente criado com --nome Marcos aparece como "Cliente sem nome" (7101); "Salão" aparece no menu Operação de uma marmitaria sem salão.
- Achado de outra fase (celular): conversa no celular corta mensagens (cida-r14-002, P2).
- Fase 2: parcial a verde, com 2 itens de pedido_whatsapp sem prova completa.
