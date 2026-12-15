# Conferência dos achados da rodada 1 (Kenji, 14/12/2026)

Resumo: ver a contagem no fim.

| id | estado | evidência curta |
| --- | --- | --- |
| 001 Horário sem botão abrir dia | corrigido | Botão "Abrir neste dia" em cada dia. Novo problema: sem "Salvo" (kenji-r2-001, P2). |
| 002 F5 troca a loja da aba | corrigido | Aba 1 em Vó Lurdes, aba 2 em Sushi, F5 em ambas manteve cada loja. Janela "Nova loja" avisa que esta aba vai trocar. |
| 003 Janela da loja fecha após zona | corrigido | Criei 3 zonas seguidas sem a janela fechar. |
| 004 Grupo sem vínculo com item | corrigido | Grupo "Arroz" ligado só ao Temaki. Cozinha e card mostram "Arroz: Arroz normal". |
| 005 Cardápio sem copiar/dia | corrigido | Copiar categoria Bebidas ("2 itens copiados"), "Só sábado" na Feijoada, importar colando lista. |
| 006 Motoboy vira duas pessoas | parcial | "Unir outro cadastro" funciona (Bruno "2 lojas"). O botão "Atende também em..." falha: "Não foi possível salvar" (kenji-r2-002, P1). |
| 007 iFood erro interno | corrigido | PUT /v1/canais devolve 503 com texto "Este recurso ainda não foi ativado... Fale com o suporte". |
| 008 WhatsApp pede ids da Meta | parcial | Há passo a passo, validação de tamanho e a loja no texto. Ainda pede código e 2 ids; o texto de fundo fala de "entrar com a conta do Facebook". |
| 009 Sem tela de acesso do gerente | parcial | Tela Acessos existe, com permissões claras e escolha de lojas. "Criar convite" falha (kenji-r2-004, P1). |
| 010 Bruno livre/ocupado | corrigido | Na Vó Lurdes o Bruno mostra "Ocupado em outra loja: Kenji Sushi Bar"; deixa atribuir. |
| 011 Pronto pula despacho | corrigido | Pronto cai em "Prontos para sair"; só sai com motoboy; retirada vai a "Retiradas prontas" > "Cliente retirou". |
| 012 Fora da área com taxa zero | parcial | Aparece "Fora da área de entrega" no pedido e no despacho. A taxa continua R$ 0,00 e o despacho deixa sair. |
| 013 Sem visão das duas lojas | corrigido | Dashboard "Todas as lojas": R$ 408,00 = 251,00 + 157,00 com tabela "Por loja". |
| 014 Dashboard/Relatórios fora do menu | corrigido | Grupo "Números e relatórios" no menu. |
| 015 Código repete e loja pouco visível | parcial | Título "Pedidos · <loja>" ajuda. Código ainda repete; Cozinha/Despacho sem loja (kenji-r2-005, P2). |
| 016 Caixa sem resumo / sem salão | corrigido | Caixa mostra "De onde veio": Balcão, Salão, Delivery e retirada, Fiado recebido; mensagem de fechamento com diferença. |

Contagem final: 11 corrigidos, 5 parciais, 0 continuam.
