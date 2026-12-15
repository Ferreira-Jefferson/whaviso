# Conferência dos achados da rodada 4 (Patrícia, rodada 5)

Contagem (21 linhas: 2 achados, 12 P3 do índice e 7 pendências da rodada 3 e da rodada 2): 18 corrigidos, 1 parcial, 2 continuam (1 é do laboratório).

## Os 2 achados da rodada 4

| id | estado | evidência curta |
| --- | --- | --- |
| patricia-r4-001 "Na rua" sem "Entregue" | corrigido | Entregas: "Saiu por aplicativo" leva o pedido 261215-003 para "Na rua · Com Entregador de aplicativo" e aparece o botão "Entregue, pedido 261215-003". Clicar mostra "Pedido entregue.". Com o motoboy Rafael (pedido 007) também funciona. |
| patricia-r4-002 Tamanho aceita 2 escolhas | corrigido | Novo grupo, tipo "Tamanho": o campo vira "Máximo de escolhas (fixo em 1 no tipo Tamanho)", desabilitado em 1. Trocar de "Personalizado" com Máximo 2 para "Tamanho" força 1; voltar devolve o 2 digitado. |

## Os P3 do índice da rodada 4

| item | estado | evidência curta |
| --- | --- | --- |
| Acentos: "Enderecos" no cliente | corrigido | Detalhe do cliente mostra o título "Endereços". |
| Acentos: mensagens da api | parcial | "Recurso não encontrado", "Pedido não encontrado", "Cliente não encontrado" e "Loja ativa não definida" estão certas. Continua sem acento: "Entrada invalida: id" (GET /v1/pedidos/abc, HTTP 400). |
| Caixa: sinal do pedido com problema | corrigido | Pedido 006 (kit festa, sinal R$ 75,00) marcado como problema: "Pedidos com problema fora da conta: 1 (R$ 150,00)" e "Já pago: R$ 75,00 de sinal. Esse valor precisa ser devolvido ao cliente." |
| Motoboy: formulário sem a loja | corrigido | "Novo motoboy" mostra "Loja do cadastro: Fornada Doceria & Café". A lista tem "Desativar" e "Reativar" por loja (Desativar não pede confirmação, mas é reversível). |
| Zona exige valor do motoboy | corrigido | Zonas Moema, Vila Olímpia e Campo Belo criadas sem o valor; a tabela mostra "Motoboy recebe R$ 0,00". O acerto de motoboys explica "vale R$ 0,00" e aponta Contas a pagar. |
| Dashboard: ticket médio sem salão | corrigido | Faturamento R$ 160,00 (60 + 60 + 40 do salão) e ticket R$ 53,33 = 160 / 3 (2 entregues + 1 comanda). Depois, R$ 214,00 e R$ 42,80 = 214 / 5. |
| Relatórios: salão sem custo e lucro | corrigido | "Vendas por mesa" tem as colunas "Custo (ficha técnica)" e "Lucro". Com ficha do brownie: "Mesa 1 ... R$ 4,00(parcial) R$ 8,00". |
| "Custos" confunde com custo fixo | corrigido | Menu "Custos do Whaviso" e o texto "Aluguel, fornecedores e outras despesas fixas ficam em Contas a pagar." |
| Horários sem aviso de "Salvo" | corrigido | Mudar o sábado para 09:00 às 14:00 mostra "Salvo: 09:00 às 14:00" ao lado do dia. |
| Aviso de valor alto no aluguel | corrigido | Aluguel R$ 4.500,00 em Contas a pagar: sem aviso. Item de cardápio de 120 para 12000: "Confira: era R$ 120,00 e agora vale R$ 12.000,00." |
| "Cancelar" do Novo grupo não respondia | corrigido (era do laboratório) | Com `role=button[name="Cancelar"]` o diálogo fecha. O erro vinha do comando por texto, que casava com um elemento escondido. |
| Combo: lista não aceita seleção | continua (laboratório) | O comando `selecionar` esgota o tempo no campo "Adicionar item ao combo". Pelo teclado (clicar, ArrowDown, Enter, "Adicionar") o combo "Terça doce" (Fatia + Cappuccino R$ 26,00) foi criado. Não é achado do app. |

Também confirmados: baixa certa na ficha do bolo de 2 kg (farinha 20 para 19,2 kg com 1 bolo de 2 kg; ovos 60 para 48; chocolate 5 para 4,4 com o bolo e 2 brownies da comanda).

## Pendências da rodada 3 que ainda estavam abertas

| item | estado | evidência curta |
| --- | --- | --- |
| ERR_ABORTED em /realtime/stream e em GETs ao trocar de página | continua | Aparece em quase toda troca de página, hoje também em `/v1/pedidos`, `/v1/despacho`, `/v1/contas-pagar`. Ruído do navegador, sem efeito visível. |
| Mover pedido promete "voltar uma etapa" | corrigido | O diálogo diz só "Para onde vai o pedido?" com o botão "Em preparo Avançar". |
| Grupo de opções sem apagar | corrigido | "Editar grupo", "Apagar grupo" e a confirmação "Apagar este grupo?" removem o grupo "Teste". Grupo sem item avisa ("Salvar mesmo assim"). |
| Cozinha com data e sinal | corrigido | "Encomenda para 18/12/2026 às 15:00 · sinal pago R$ 121,00". |
| Ficha com tamanho | corrigido | Bolo 1 kg: custo R$ 16,00, lucro R$ 104,00 (86,7%). Bolo 2 kg com "2 vezes": custo R$ 32,00, lucro R$ 188,00. |
| Encomenda sem 48 horas | corrigido | Pedido do simulador para 16/12: 422 "Esta loja só aceita encomenda com 48 horas de antecedência." |
| Conta atrasada, campanha sem mensagem, carimbo por item | corrigido | "Aluguel dez ... Atrasada" (05/12/2026); rascunho "Volta 30 dias" com aviso de público vazio; "A cada 10 Cappuccino, 1 grátis". |

## Contagem

- Corrigido: 18 (2 achados, 10 P3, 6 linhas das pendências; o P3 "Cancelar" conta aqui por ser erro do laboratório).
- Parcial: 1 (acento em "Entrada invalida: id").
- Continua: 2. ERR_ABORTED (ruído do navegador) e o combo pelo comando `selecionar` (do laboratório, não do app).
