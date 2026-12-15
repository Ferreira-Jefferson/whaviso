# Conferência dos achados da rodada 3 (Patrícia, rodada 4)

Contagem (11 itens: 4 achados e 7 P3): 9 corrigidos, 1 parcial (acentos), 1 continua (ERR_ABORTED).

## Os 4 achados da rodada 3

| id | estado | evidência curta |
| --- | --- | --- |
| patricia-r3-001 motoboy sem loja ao abrir a página direto | corrigido | `ir /motoboys` e F5 sem erro 403; "Novo motoboy" cadastra o Rafael e a lista mostra "Rafael Entregas 1 loja". Obs.: com 1 loja o formulário não mostra o nome da loja escolhida (P3 no índice). |
| patricia-r3-002 campanha sem caminho para a mensagem | corrigido | "Nova campanha" explica que a Meta aprova e o Whaviso cadastra, com link "Suporte" e exemplo "voltar a comprar depois de 30 dias". Rascunho "Volta 30 dias" mostra "Nenhum cliente da loja se encaixa neste público ainda". A variante "sem consentimento" não pude provocar (todos os 7 clientes pediram hoje). |
| patricia-r3-003 entrega por aplicativo exige motoboy | corrigido | Entregas: "Saiu por aplicativo" sem motoboy, texto "não gera repasse", pedido vai para "Na rua · Com Entregador de aplicativo". Falta o "Entregue" nessa seção (novo patricia-r4-001). A zona ainda exige "Valor pago ao motoboy", agora com a dica "pode ser R$ 0,00" (P3). |
| patricia-r3-004 textos sem acento | continua (parcial) | Corrigido: "Mês" em Relatórios. Continua: título "Enderecos" no cliente; mensagens da api "Recurso nao encontrado", "Pedido nao encontrado", "Loja ativa nao definida", "Entrada invalida: id". "Recurso não encontrado" já está certo em alguns pontos. Frente à parte, não conta como achado novo. |

## Os 7 P3 da rodada 3

| item | estado | evidência curta |
| --- | --- | --- |
| Campo de dinheiro vira "R$ 1.514,00" | corrigido | Fidelidade, "Valor do brinde": clicar e digitar 14 deixa "14" (seleciona tudo ao focar). Preço R$ 12000 no item e R$ 4500 na conta mostram "Confira: este campo vale R$ ...". |
| 403 em /v1/acessos/minhas ao abrir Lojas | corrigido | Primeiro acesso, Criar loja, Lojas: nenhum 403 no `ver`. |
| ERR_ABORTED em /realtime/stream | continua | Aparece em quase toda troca de página. Ruído do navegador, sem efeito na tela. |
| "Mínimo: 2 kgCusto..." sem separador | corrigido | Estoque: "Mínimo: 2 kg · Custo: R$ 5,00 / kg". |
| Relatórios sem custo e lucro | corrigido | Vendas por item: coluna "Custo (ficha técnica)" e "Lucro"; bolo 2 kg custo R$ 34,40, lucro R$ 200,60; demais "sem custo cadastrado"; aviso "9 unidades sem custo cadastrado ficaram de fora". "Opção: Tamanho" também funciona. |
| Mover pedido promete "voltar uma etapa" | corrigido | O diálogo agora só diz "Para onde vai o pedido?" com o botão de avançar. |
| Grupo de opções sem botão de apagar | corrigido | "Editar grupo", "Apagar grupo" pede confirmação ("Apagar este grupo?") e remove o grupo "Teste". Grupo sem item avisa antes de salvar ("Nenhum item marcado... Salvar mesmo assim"). |

## Os itens da rodada 2 que continuavam
- patricia-008 (acentos): parcial, igual ao r3-004 acima.
- P3 "403 em /v1/motoboys-conta ao abrir /motoboys direto": corrigido (ver r3-001).
- Os 7 achados da rodada 2 seguem corrigidos: cozinha com data e sinal ("Encomenda para 18/12/2026 às 15:00 · sinal pago R$ 121,00"), ficha com tamanho (custo 1 kg R$ 17,20; 2 kg com "2 vezes" R$ 34,40; baixa de farinha 20 para 18,4 kg depois de 4 bolos de 2 kg, certa), promoção com dia da semana ("Só terça"), carimbo por item ("A cada 10 Cappuccino, 1 grátis"), encomenda 422 "só aceita encomenda com 48 horas", conta atrasada com selo "Atrasada" (aluguel de 05/12), campanha sem mensagem salva como rascunho. Fiscal: cadastro de CPF/CNPJ do cliente existe ("Informar"); a emissão real não foi testada.

## Contagem
- Corrigido: 9 (r3-001, r3-002, r3-003 e 6 P3).
- Parcial: 1 (r3-004, acentos).
- Continua: 1 (ERR_ABORTED em /realtime/stream).
