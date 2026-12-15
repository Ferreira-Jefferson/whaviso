# Conferência da rodada 4 (Kenji, rodada 5)

| id | estado | evidência curta |
| --- | --- | --- |
| kenji-r4-001 Salão sem a loja em "Todas as lojas" | corrigido | Relatórios, Todas as lojas, por Motoboy: "Mesa 1 (Kenji Sushi Bar)", "Mesa 2 (Tempero da Vó Lurdes)", "Mesa 2 (Kenji Sushi Bar)"; bloco "Salão (mesas) Faturamento R$ 261,00" (151 + 110); colunas Custo e Lucro presentes |
| kenji-r4-002 Gerente vê "Trocar a chave" Pix | corrigido | Larissa vê "Chave ativa E-mail •••• .lab Protegida" e "Só o dono troca a chave"; `PUT /pagamentos/pix` como gerente: HTTP 403 "Sem permissão para esta ação"; a chave do dono não mudou |
| P3 motoboy criado na loja errada, sem desativar | corrigido | Formulário diz "O motoboy será cadastrado em Tempero da Vó Lurdes"; "Desativar" e "Reativar" por loja (Rafa inativo na Vó) |
| P3 código do pedido repete entre lojas | continua | 261215-001 existe no sushi e na Vó |
| P3 gerente vê "Falta pouco" | corrigido | Larissa não vê o banner no sushi; "Minha fatura" também saiu do menu dela |
| P3 Feijoada lançável fora do dia | corrigido | Salão: opção "Feijoada individual ... indisponível agora (fora do dia ou horário)"; ao escolher, "não é vendido neste dia ou horário" e "Lançar" desabilitado |
| P3 texto do Facebook em /canais | corrigido | "Uma janela da Meta, a empresa do WhatsApp, abre para você escolher o número" (mas o modal ainda pede os 3 IDs da Meta, ver r1-008) |
| r3-001 "Mais um período" | corrigido | Vó com 11:00-15:00 e 18:00-22:00 nos 7 dias, "Salvo" em cada período |
| r3-002 select Loja do motoboy | corrigido | Texto "O motoboy será cadastrado em <loja>" e botão "Atende também em Kenji Sushi Bar" |
| r3-003 raio | parcial | A zona "Raio 4 km" salva ("Até 4 km do ponto central"), mas o simulador só casa bairro: Sumaré no sushi cai em "Fora da área de entrega" sem eu poder provar o raio |
| r3-004 Bruno duplicado | parcial | Em Motoboys o formulário deixou criar "Bruno" duas vezes na mesma loja, sem aviso (kenji-r5-003) |
| r3-005 tabela "Por loja" soma | corrigido | Dashboard: 425 + 284 = 709; ticket 64,45 conta as comandas |
| r3-006 convite entra | corrigido | Larissa entrou e vê só o Kenji Sushi Bar |
| r3-007 gerente envia "Conectar número" | corrigido | Larissa: "Só o dono da conta conecta ou reconecta o número" |
| r3-008 iFood | continua | Conectar iFood: "Credencial inválida: use ao menos 16 caracteres"; sem homologação não valida; o diálogo não diz em qual loja vai |
| r3-009 "4 de 5" etapas | corrigido | "4 de 5 etapas obrigatórias... marcadas com + são opcionais" |
| P3 tela Motoboys vazia fala em "Despacho" | corrigido | "...atribuir entregas na tela Entregas" |
| P3 "Minha fatura" no menu da gerente | corrigido | Financeiro da Larissa: Pagamentos, Custos do Whaviso, Contas a pagar, Fiscal |
| P3 /acessos 404 | corrigido | `ir /acessos` cai em /equipe |
| P3 403 em /v1/acessos/minhas | corrigido | Sem 403 no login da Larissa |
| r1-008 WhatsApp pede ids da Meta | parcial | Texto da tela trocou, mas o modal "Conectar número" segue pedindo código, ID do número e ID da conta |
| r1-015, r2-005 título com loja e código | parcial | Pedidos, Cozinha e Entregas trazem a loja no título; Salão e Caixa não; o código repete entre lojas |
| r4 novo: "Na rua" com botão "Entregue" | corrigido | Pedido 261215-004: "Entregue, pedido 261215-004" fechou. Mas a corrida concluída não passa pelo botão (kenji-r5-001) |
| r4 novo: aviso de pedido novo | corrigido | "Chegou um pedido novo de Kaue." sem recarregar |
| r4 novo: salão recusa item fora do dia; Tamanho aceita uma escolha | corrigido | Feijoada recusada; grupo com Mínimo 1 e Máximo 1 recusa PF sem Acompanhamento (422 grupo_obrigatorio) |

Contagem: 25 linhas. 19 corrigidos, 4 parciais (r3-003, r3-004, r1-008, r1-015/r2-005), 2 continuam (código do pedido repete; r3-008 iFood sem homologação).
