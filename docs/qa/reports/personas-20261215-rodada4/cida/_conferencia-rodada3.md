# Conferência dos achados da rodada 3 (cida), rodada 4 em 15/12/2026

| id | estado | evidência curta |
| --- | --- | --- |
| cida-r3-001 Novo motoboy sem campo de loja | corrigido | "Cadastrar" criou o Diego com loja única; lista mostra "Diego 1 loja / Marmitaria da Cida". Com 1 loja o formulário não mostra a loja (aceitável). |
| cida-r3-002 Entregas esconde pedidos em rota | corrigido | Seção "Na rua 5" com cliente, endereço, "Com Diego", pagamento e "troco para R$ 100,00 (levar R$ 56,00)". |
| cida-r3-003 Grupo de opções sem item | corrigido | Aviso "Nenhum item marcado..." e botão "Salvar mesmo assim". Também há "Apagar grupo" com confirmação "Apagar este grupo?". |
| cida-r3-004 Aviso de pedido novo e aba | parcial | Aba inicial certa ao abrir (primeira etapa com pedido). O aviso de pedido novo não apareceu na foto feita logo após a chegada (cida-r4-001). Ao lançar pedido à mão a aba não muda. |
| cida-r3-005 Problema fora do caixa e motoboy R$ 0,00 | corrigido | Caixa: "Pedidos com problema fora da conta: 1 (R$ 28,00)". Acerto: explica 1 entrega sem taxa e 1 pedido com problema, "Regra da conta". Sai fora da área pede "Sair mesmo assim". |

Parciais e P3 da rodada 3:

| item | estado |
| --- | --- |
| cida-001 (r1) conectar número | parcial: continua pedindo código Meta e 2 IDs; com dados válidos mostra "Este recurso ainda não foi ativado na sua conta. Fale com o suporte do Whaviso" (503), sem erro cru. |
| cida-006 (r1) Motoboys | corrigido (ver r3-001) |
| GET /v1/acessos/minhas 403 no primeiro acesso | não vi no console desta vez (corrigido ou não ocorreu) |
| Onboarding "5 passos" com 6 etapas | corrigido ("5 etapas obrigatórias... + são opcionais") |
| Motoboys vazio diz "Despacho" | corrigido ("tela Entregas") |
| Título Entregas sem loja | corrigido ("Entregas · Marmitaria da Cida") |
| "Mes" sem acento | corrigido ("Mês") |
| Botão "Continuar com Google" sem toque | continua (só o texto "Fazer login com o Google" responde; pode ser do laboratório) |
| Preço "1800" vira R$ 1.800,00 | parcial: seleciona tudo ao focar e avisa "Confira: este campo vale R$ 1.800,00", mas "1800" ainda vira R$ 1.800,00 |
| Mover diz "Dá para voltar uma etapa" | continua: o menu só mostra "Avançar" |
| Novo pedido à mão abre em "Retirada" | continua |
| Pedido com troco menor que o total | corrigido: ao lançar, "O troco precisa ser maior ou igual ao total." (o aviso só aparece ao lançar) |
| Convite de Atendente com faixa "A gerente..." | corrigido (faixa diz "Gerente e atendente entram só nas lojas...") |
| Cartão "Retirada" sem quem retirou | corrigido ("Marcos retirou às 08:29") |
| Comanda mostra "Fiado (paga depois)" | não consegui conferir (não achei botão de imprimir na tela do dono); o cartão e os detalhes mostram "Fiado (paga depois)" |
| Zona de raio e aviso de fora da área | só conferi bairro: Entregas mostra "Fora da área" e pede confirmação; não testei zona de raio |
| Quadro de Pedidos pede confirmação para sair fora da área | não consegui: o pedido de entrega em "Pronto" não tem botão Mover; a saída é só por Entregas |

Contagem: 13 corrigidos, 3 parciais (r3-004, cida-001, preço 1800), 3 continuam (Google sem toque, "voltar uma etapa", Novo pedido em Retirada), 3 não conferidos (comanda, zona de raio, saída fora da área pelo quadro).
