# Índice, Kenji, rodada 3

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| kenji-r3-001 | P1 | Horários | /lojas | "Mais um período" falha calado (422 horario_sobreposto) |
| kenji-r3-002 | P2 | Motoboys | /motoboys | Select Loja do motoboy parece escolhido mas não está |
| kenji-r3-003 | P1 | Zonas | /pedidos | Zona de raio esconde o aviso de fora da área |
| kenji-r3-004 | P2 | Pessoas | /pessoas | Aceita Bruno duplicado sem aviso |
| kenji-r3-005 | P1 | Relatórios | /dashboard | Tabela "Por loja" não soma o total |
| kenji-r3-006 | P1 | Gerente | /convite/<token> | Convite fica em "Entrando na equipe..." |
| kenji-r3-007 | P1 | Gerente | /canais | Gerente abre e envia "Conectar número" (recusa só por 503) |
| kenji-r3-008 | P2 | Canais | /canais | iFood diz que guarda a credencial e recusa |
| kenji-r3-009 | P2 | Primeiros passos | /onboarding | "4 de 5" com 6 etapas listadas |

## P3
- Tela Motoboys vazia ainda fala em "atribuir entregas no Despacho" (a tela agora é "Entregas").
- Gerente vê "Falta pouco para abrir a sua loja" e "Tirar acesso" nela mesma.
- "Minha fatura" aparece no menu da gerente (a tela explica o 403).
- Salão: Lançar item continua ativo na Feijoada fora do dia.
- Código do pedido (261215-001) repete entre lojas.
- /acessos dá 404; o caminho é /equipe.
- 403 em `/v1/acessos/minhas` ao abrir "Criar loja" no primeiro acesso.
