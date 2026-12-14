# Diário da Dona Cida (celular), 14/12/2026

Legenda: concluída, parcial ou travada.

## Fase 1. Primeiro acesso: concluída
- Abri o app no celular. A tela de entrar é limpa: um botão "Continuar com Google". Gostei.
- No começo o botão não respondia ao toque (ficou com `pointer-events-none`) até eu usar o teclado. Anotado como ruído do laboratório (o seletor de conta é falso), sem relatório.
- Escolhi minha conta. Caí em "Nenhuma loja definida" com botão "Criar loja". Direto, mas a tela não me diz o que fazer depois.
- O formulário "Nova loja" é simples: nome da loja e endereço (opcional). Não pediu CNPJ, fuso nem slug. Bom.
- Notei uma faixa "Offline" no topo antes de criar a loja; virou "Ao vivo" depois.
- Aviso de console: toda tela dispara um 403 em `/v1/plataforma-painel/eu` ("Acesso restrito a operadores da plataforma"). Eu não vejo, mas o console enche de erro. Índice P3.

## Fase 2. Deixar a loja pronta: parcial
- Procurei "primeiros passos": não existe (cida-002).
- Zonas de entrega: fácil, 3 bairros com taxa e valor do motoboy. Gostei de "Valor pago ao motoboy". Ao criar a zona, a tela inteira de "Editar loja" fecha e eu tenho de reabrir para a próxima (P3).
- Horário de funcionamento: TRAVADA. Nenhum dia tem botão para abrir (cida-001).
- Cardápio: criei a categoria "Marmitas" e os 5 itens. Fácil.
- "Mistura do dia" obrigatória: criei o grupo e as 3 opções, mas não consegui ligar às marmitas (cida-003).
- Diego: achei por tentativa em Pessoas (cida-006).
- Pix da loja: salvou bem. A aba "Recebimento" me assustou com "taxa de intermediação" (cida-007).

## Fase 3. Ligar o WhatsApp: travada (esperado no laboratório)
- Canais abre em iFood. O WhatsApp está na aba "Números de WhatsApp".
- Pede "Código da Meta", "phone number ID" e "WABA ID" (cida-004). Não sei o que é isso.
- Com valores inventados, voltou "Erro interno" (cida-005).

## Fase 4. Almoço de terça: concluída, com problemas
- 7 pedidos pelo simulador: 3 Pix, 3 dinheiro (troco R$ 50 e R$ 100), 1 fora da área (Santana), 2 retiradas, 1 com problema.
- Totais dos pedidos conferem com a conta (itens + taxa da zona).
- Cozinha, Despacho e quadro Pedidos funcionam. Atribuir ao Diego funciona. Não existe passo "aceitar".
- Não achei o troco em nenhuma tela (cida-008). A mistura também não aparece (consequência de cida-003).
- O pedido de Santana entrou com taxa zero e foi para o Diego sem aviso (cida-009).
- Não dá para marcar problema em pedido já entregue (cida-010). Usei um pedido ainda aberto.

## Fase 5. Um cliente liga: travada
- Não existe botão de novo pedido em lugar nenhum (cida-011).

## Fase 6. Fechar o dia: parcial
- Total vendido: o Dashboard mostra (R$ 243,00 em 6 entregues).
- Pix e dinheiro por forma: não acho. O Caixa e "Pagamentos" ficam em zero (cida-012).
- Diego: R$ 20,00 em "Acerto de motoboys" (certo), caminho escondido.
- Fiado: não existe.
- Fechei o caixa com R$ 124,00; não vi diferença nem resumo.

## Fase 7. Isolamento: veja o fim deste arquivo

## Fase 7. Isolamento: não concluída
- Gravei os meus ids em `.claude/personas-qa/estado/compartilhado/cida.json`.
- Esperei cerca de 10 minutos. Os arquivos de kenji e patricia não apareceram.
- Não testei nenhuma loja de outra persona. Uma sonda com loja inventada e outra com pedido inventado voltaram 401 "Token invalido ou expirado" (o token do laboratório expirou), então não valem como prova.

## Fase 8. Celular
- A tela cabe bem em 360 px. Botões grandes. Os chips "Entregue" (Pedidos) e a aba "Exceções" (Horários) ficam cortados na direita, com rolagem lateral escondida.
- Os diálogos de formulário são longos e a foto de página inteira não mostra o botão Salvar sem rolar.
