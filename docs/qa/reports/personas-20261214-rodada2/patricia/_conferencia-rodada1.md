# Conferência dos achados da rodada 1 (Patrícia)

Contagem: 8 corrigidos, 4 parciais, 1 continua.

| id | estado | evidência curta |
| --- | --- | --- |
| patricia-001 endereço em branco | corrigido | Erro agora diz "Falta preencher no endereço: Rua, Número, CEP (8 dígitos)". O texto do formulário diz "preencha completo ou deixe tudo em branco". |
| patricia-002 importação só por foto | corrigido | Cardápio, "Importar": "Colar uma lista ou CSV", sem chave de IA. Colei as 6 linhas e entraram 4 categorias e 6 itens. Foto ainda precisa de chave de IA, mas há caminho. |
| patricia-003 grupo sem vínculo ao item | corrigido | O grupo tem "Vale para estes itens". O item mostra "Escolhas do cliente: Tamanho, Recheio (obrigatório)". O pedido 261214-001 saiu com Tamanho 2 kg e Recheio Ninho, total R$ 242,00. |
| patricia-004 horário impossível | corrigido | Lojas, Editar, Horários: "Abrir neste dia" cria 09:00 às 18:00 e guarda após recarregar. |
| patricia-005 cards sem detalhe e sem encomendas | parcial | Card e detalhe mostram itens, opções, endereço, Pix, observação, data e sinal. "Encomendas da semana" lista a de 18/12. Falta a data na Cozinha (patricia-r2-001). |
| patricia-006 sem antecedência e sinal | corrigido | "Novo pedido" com encomenda: data de amanhã dá 422 "só aceita encomenda com 48 horas". Sinal R$ 75,00 aparece e é editável. Caminho escondido (patricia-r2-007). |
| patricia-007 custo e margem do bolo | parcial | Ficha mostra custo R$ 17,35 e margem 85,5% (conta certa). Só vale para 1 kg, nada para 2 kg ou por pedido (patricia-r2-002). |
| patricia-008 textos sem acento | parcial | Estoque e Contas a pagar com acento. Restam "Enderecos" no cliente, "Mes" em Relatórios e erros da api ("nao", "obrigatorio"). |
| patricia-009 fidelidade e campanha | parcial | Carimbo "a cada 10 compras" e "Sem comprar há (dias)" existem. Falta dia da semana na promoção, carimbo por item e campanha exige "template" (patricia-r2-003, 004). |
| patricia-010 filtro do Conhecimento | corrigido | Salvei "Tem bolo hoje?" com "48 horas ... sinal de 50% no Pix". "Testar chave" agora diz "Chave inválida (chave curta demais)", sem erro 500. |
| patricia-011 fechar comanda sem caixa | corrigido | Alerta "Não há caixa aberto. Abra o caixa e volte aqui" com link "Abrir o caixa". Depois de abrir, a comanda fechou e o caixa somou R$ 40,00 em Salão. |
| patricia-012 vencimento só por calendário | corrigido | Campo "Data (dd/mm/aaaa)": digitei 05/01/2027 e entrou. |
| patricia-013 fiscal sem emissão para empresa | continua | Sem CPF/CNPJ do comprador em pedido ou cliente. Salvar emissor dá HTTP 500 "Erro interno" (patricia-r2-005). |

## Os P3 da rodada 1
- Corrigidos: modais com nome certo (sem "Sair da conta?"); criar zona não fecha mais a loja; sem aviso de `<button>` aninhado em Promoções; Criar mesa agora aceita sem "Lugares".
- Continuam: 403 em `/v1/plataforma-painel/eu` e `/v1/acessos/minhas` ao entrar; `ERR_ABORTED` em `/realtime/stream`; "Mínimo: 2 kgCusto: R$ ..." sem separador na árvore; erro 422 "Grupo obrigatorio exige minimo de 1 escolha" ao marcar "Escolha obrigatória" com Mínimo vazio.
