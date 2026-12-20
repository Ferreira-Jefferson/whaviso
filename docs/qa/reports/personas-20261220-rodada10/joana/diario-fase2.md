# Diário da Joana, rodada 10, fase 2 (operação do dia)

Celular, loja Marmitaria da Cida do trecho 11, entrei como atendente.

- atendente: parcial. Com a loja fechada (era 00h de domingo) o atendente só respondeu "fechada" e encerrou. Com a loja aberta, três pedidos de humano não passaram a conversa para mim. Só "blablabla" passou. Assumir, mandar mensagem e Devolver funcionam. Achados 003 e 005.
- pedido_whatsapp: concluída com um achado. Tratei 5 pedidos (entrega com e sem zona, 2 com troco, retirada Pix, observação). Troco e totais batem. No detalhe vi "Emitir nota deste pedido" e ele me leva a "Sem permissão" (001).
- pedido_mao: concluída. Cliente novo, endereço, taxa do Limão automática (R$ 6,00), adicional, fiado, retirada. Sem endereço, a tela avisa "Informe o endereço da entrega".
- pedido_problema: concluída. Problema com motivo e cancelamento com motivo funcionam. O cancelado fica junto de "Problema" (004). Aviso de bairro sem zona aparece no cartão e no detalhe. Não consegui provar o lado "sem permissão" do Cancelar (a grade é do console).
- cozinha: concluída. Fila, iniciar, pronto, e a observação do cliente aparece grande no cartão.
- despacho: concluída. Atribuir Diego, sair, entregar, corrida de 2 paradas (R$ 10,00 de repasse), concluir, retirada e taxa fora da área.
- clientes_fiado: concluída com um achado P1. Número só mascarado, sem botão. Revelar pela api: 14 vezes 403, nenhum 429. O cliente com pedido cancelado mostra Gasto R$ 51,00 em vez de R$ 21,00 (002).
- Mexi no horário da loja do trecho 11 como a Cida (abri o domingo 00:00 às 23:59 para testar a transferência) e desfiz no fim.
- Fora da fase 2: nenhum achado.
