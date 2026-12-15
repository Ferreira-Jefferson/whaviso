# Conferência dos achados da rodada 2 e da rodada 1 (Patrícia)

Contagem: 11 corrigidos, 1 parcial, 0 continuam. Os P3 antigos estão no fim.

## Os 7 achados da rodada 2

| id | estado | evidência curta |
| --- | --- | --- |
| patricia-r2-001 cozinha sem data da encomenda | corrigido | Cozinha: "Encomenda para 19/12/2026 às 10:00 · sinal pago R$ 75,00" no card do kit festa e "Encomenda para 18/12/2026 às 15:00 · sinal pago R$ 121,00" no bolo. Foto `fotos/2458258-cozinha.png`. |
| patricia-r2-002 ficha técnica não muda com tamanho | corrigido | Estoque, ficha do bolo: "Custo e lucro por tamanho". 1 kg custo R$ 17,35 (85,5%); com "2 kg gasta 2 vezes a ficha" custo R$ 34,70, lucro R$ 185,30 (84,2%). Baixa do pedido de 2 kg: farinha 20 para 19,2 kg, açúcar 15 para 14,4, ovos 60 para 48, chocolate 5 para 4,6. Relatórios ainda não mostram custo (P3). |
| patricia-r2-003 promoção sem dia da semana e carimbo por item | corrigido | Combo "Terça: fatia + cappuccino" R$ 26,00 com botão "Ter"; cupom QUARTA10 (só quarta) testado numa terça: "A promoção não vale neste dia da semana." Fidelidade, Carimbo: "O que conta carimbo" com "Cada Cappuccino"; "A cada 10 Cappuccino, 1 grátis". |
| patricia-r2-004 campanha pede template em código | corrigido | Rascunho "Volta 30 dias" salvo sem mensagem e sem número ("Rascunho criado"). Falta caminho para cadastrar a mensagem (novo achado patricia-r3-002). |
| patricia-r2-005 fiscal sem caminho para empresa | corrigido | Salvar emissor: HTTP 503 com "A emissão de nota fiscal ainda não foi ativada no servidor. Fale com o suporte do Whaviso para liberar." (sem 500). Cliente: "CPF ou CNPJ não informado ... Usado para pôr o comprador na nota fiscal"; informei e ficou "CNPJ final 0181". Emissão real não testável sem emissor. |
| patricia-r2-006 conta vencida sem destaque | corrigido | Contas a pagar: aluguel de 05/12 com selo "Atrasada", borda vermelha, "Vencido R$ 4.500,00 1 conta atrasada"; lista em ordem de vencimento (05/12, 20/12, 28/12). Foto `fotos/3750853-contas.png`. |
| patricia-r2-007 antecedência e sinal escondidos | corrigido | Lojas, Editar, Horários, "Agendamento": grupo "Encomendas" com "Antecedência mínima (horas)" e "Sinal cobrado (% do total)" visível com agendamento Desligado; 48 e 50 persistem após recarregar. Encomenda para amanhã: 422 "só aceita encomenda com 48 horas". |

## Os 13 achados da rodada 1 (os 5 que tinham ficado parciais ou abertos)

| id | estado | evidência curta |
| --- | --- | --- |
| patricia-005 cards sem detalhe e sem encomendas | corrigido | Cozinha e Pedidos mostram itens, opções, data, sinal e saldo. |
| patricia-007 custo e margem do bolo | corrigido | Ver patricia-r2-002: custo e margem para 1 kg e 2 kg. |
| patricia-008 textos sem acento | parcial | Estoque, contas e quase tudo acentuado. Restam "Enderecos" (cliente), "Mes" (Relatórios) e mensagens da api ("nao"). Novo achado patricia-r3-004. |
| patricia-009 fidelidade e campanha | corrigido | Dia da semana na promoção, carimbo por item, campanha sem template. |
| patricia-013 fiscal sem emissão para empresa | corrigido | Sem HTTP 500; 503 com mensagem clara; CPF ou CNPJ do cliente. |

## Os P3 da rodada 1

- Continua: 403 em `/v1/acessos/minhas` ao abrir Lojas logo depois do primeiro acesso, e 403 em `/v1/motoboys-conta` ao abrir /motoboys direto (ver patricia-r3-001).
- Continua: `ERR_ABORTED` em `/realtime/stream` a cada troca de página.
- Continua: "Mínimo: 2 kgCusto: R$ 5,00 / kg" sem separador na árvore (Estoque, Insumos).
- Corrigido: grupo "Escolha obrigatória" com Mínimo vazio salva sem o 422 antigo.
