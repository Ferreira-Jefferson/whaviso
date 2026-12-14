# Diário do Kenji (14/12/2026)

## Fase 1 Primeiro acesso: concluída (com ressalvas)
- Abri /entrar. Cliquei no botão "Continuar com Google" pelo texto: o clique do navegador falhou. Quem recebe o clique é o botão invisível do Google, que fica por cima e escondido da árvore. Contornei com `css=button[aria-label="Fazer login com o Google"]`. Problema do laboratório, não do app.
- Entrei. A tela "Nenhuma loja definida" com o botão "Criar loja" é clara. Estranhei o menu inteiro (Pedidos, Cozinha, Caixa) e o selo "Offline" antes de ter loja.
- Criei "Kenji Sushi Bar" pela janela Nova loja. Só pede nome e endereço: fácil.

## Fase 2 Segunda loja: pendente (ver adiante)

## Fase 3 Configurar: em andamento
- Zonas do sushi: Pinheiros R$ 6,00, Vila Madalena R$ 8,00, Jardim Paulista R$ 12,00 e uma zona por raio (4 km). A janela de loja fecha inteira depois de cada zona criada: preciso reabrir Editar > Entrega para cada zona.
- Horário: travado, não há botão para abrir o dia (achado 001).
- Segunda loja: criei Tempero da Vó Lurdes. Criar loja troca a loja ativa para a nova sem aviso. Abas: cada aba guarda a sua, mas F5 pega a última escolhida (achado 002).
- Cardápio da Vó Lurdes: 4 pratos, 2 bebidas, grupo Acompanhamento com Fritas e Salada. Não achei como ligar o grupo ao PF de bife (achado 004). Feijoada só no sábado: nenhum campo de dia (achado 005).
- Motoboys: Rafa (sushi), Thiago (Vó Lurdes), Bruno nas duas, como duas pessoas separadas (achado 006). Mesas: 3 por loja, uma por vez (3 de 10 e 3 de 6, para poupar tempo). Pix por loja, em Financeiro > Pagamentos > Chave Pix: fácil de achar. Horário: sem caminho (001).
- Canais: iFood deu 'Erro interno' ao conectar (007; no laboratório falta CANAIS_MASTER_KEY). WhatsApp pede IDs da Meta (008). Não completa no laboratório, como previsto.
- Fase 5: sem tela para convidar a Larissa (009). Nada gravado na caixa postal.
- Fase 6 (sexta à noite): 4 pedidos por loja pelo simulador. Fila, Cozinha e Despacho só mostram a loja ativa (bom). Achados 010 (Bruno), 011 (Pronto pula despacho), 012 (fora da área, taxa 0). Os dois sistemas numeram igual: 261214-001 existe nas duas lojas (014).
- Fase 6 (comandas): abri 2 mesas por loja e lancei itens. Funciona. Achados 015 (código repetido, loja pouco visível).
- Fase 7: pedido de Sumaré (sushi) e Jardim Paulista (Vó) entram com taxa 0 (012). Taxas de Vila Madalena e Pinheiros saíram certas.
- Fase 8: caixa do sushi aberto, venda Pix pela comanda, fechado (016). Sem visão das duas lojas (013). Dashboard e Relatórios fora do menu (014).
- Fase 9: isolamento. Pelo x-loja-id de outra loja da mesma conta, o pedido da outra loja dá 404. Com a loja e os ids da Cida, todos os GET (pedidos, clientes, despacho, pessoas, cardápio, loja) dão 404. A URL /pedidos/<id da Cida> mostra a página 404. Nenhum dado alheio apareceu. Sem achado P0.
- Quirk do laboratório: o botão "Continuar com Google" precisa do seletor css=button[aria-label="Fazer login com o Google"]. O sonda-api já prefixa /v1 (usar /pedidos, não /v1/pedidos).

## Resumo das fases da ficha
1 Primeiro acesso e criar loja: concluída. 2 Horários e áreas: parcial (001, 003). 3 Cardápio e motoboys: parcial (004, 005, 006). 4 Canais: parcial (007, 008, não há número real). 5 Equipe: travada (009, sem tela de convite). 6 Operar pedidos: concluída (010, 011, 015). 7 Áreas que se sobrepõem: concluída (012). 8 Fechamento: parcial (013, 014, 016). 9 Isolamento: concluída, sem vazamento.
