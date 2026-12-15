# Índice, Patrícia, rodada 4 (20261215)

| id | severidade | fase | rota | título |
| --- | --- | --- | --- | --- |
| patricia-r4-001 | P2 | Pedidos, cozinha, entregas e caixa | /despacho | "Na rua" não tem botão "Entregue"; só dá para fechar em Pedidos |
| patricia-r4-002 | P2 | Cardápio, opções e motoboys | /salao | Grupo do tipo "Tamanho" deixa marcar 2 tamanhos (Máximo em branco) |

Conferência dos achados da rodada 3: ver `_conferencia-rodada3.md` (9 corrigidos, 1 parcial, 1 continua).

## P3 (só aqui)

- Textos sem acento (frente à parte): "Enderecos" no cliente; api responde "Recurso nao encontrado", "Pedido nao encontrado", "Loja ativa nao definida", "Entrada invalida: id".
- Caixa: pedido com problema fica fora do total, mas o sinal de R$ 75,00 já pago (encomenda 261215-006) não aparece à parte; só o texto genérico "se o cliente pagou antes, o dinheiro precisa ser devolvido". Pode ser só pagamento online real; no laboratório o sinal vem do simulador.
- Motoboy: com 1 loja, o formulário "Novo motoboy" não mostra em qual loja o cadastro vai; só a lista mostra "1 loja" depois.
- Zona de entrega ainda exige "Valor pago ao motoboy" mesmo para quem só usa aplicativo (agora com a dica "pode ser R$ 0,00").
- Dashboard: "Faturamento realizado R$ 750,00" inclui o salão, mas "Ticket médio R$ 118,75" é só dos 4 pedidos (475 / 4), sem o salão.
- Relatórios: o bloco "Salão (mesas)" não mostra custo nem lucro, só faturamento (o bolo de 2 kg do salão tem ficha).
- Financeiro, "Custos": é gasto com IA, WhatsApp e mapas. Quem procura custos fixos acha "Contas a pagar" só depois; o nome confunde.
- Horários da loja: as faixas salvam sozinhas ao editar, sem botão "Salvar" nem aviso "Salvo". Só soube que salvou ao reabrir.
- Campo de dinheiro avisa "Confira: este campo vale R$ 4.500,00" mesmo num aluguel de R$ 4.500,00 (aviso certo para o bolo digitado como 12000, mas barulhento para valores normais).
- Cardápio, "Novo grupo": o botão "Cancelar" não respondeu ao clique do navegador de teste (Escape fecha). Pode ser do laboratório.
- Promoção tipo Combo: a lista "Adicionar item ao combo" não aceitou a seleção pelo comando do laboratório (só teclado). Pode ser do laboratório.
- Salão e Estoque: baixa certa com 2 kg (farinha 20 para 18,4 kg depois de 4 bolos de 2 kg).
- ERR_ABORTED em /realtime/stream a cada troca de página (continua).
