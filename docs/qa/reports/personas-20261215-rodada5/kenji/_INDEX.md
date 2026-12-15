# Índice, Kenji, rodada 5

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| kenji-r5-001 | P1 | Pedidos, entregas | /despacho | "Concluir corrida" deixa os pedidos em "Saiu para entrega" e o motoboy "ocupado" |
| kenji-r5-002 | P2 | Equipe | /llm | Gerente vê o formulário da chave da IA (a api recusa só no envio) |
| kenji-r5-003 | P2 | Motoboys | /motoboys | Motoboy "Bruno" duplicado na mesma loja sem aviso; "Unir" lista nomes iguais |

## P3
- Salão e Caixa não trazem o nome da loja no título (Pedidos, Cozinha e Entregas trazem).
- O código do pedido repete entre lojas (261215-001 nas duas).
- Diálogo "Conectar iFood" não diz em qual loja ele vai; o do WhatsApp diz.
- Modal do WhatsApp segue pedindo código e IDs da Meta, depois de dizer que "uma janela da Meta abre".
- O texto "Não pode" do convite de gerente não cita a chave Pix.
- Grupo de opção com Mínimo 1 e sem a caixa "Escolha obrigatória" é obrigatório na api, mas a tela não marca "(obrigatório)" nem na lista de grupos nem no lançamento.
- Passo do onboarding diz "Em Pessoas, crie uma pessoa com o cargo Motoboy", e a tela certa é Motoboys.
- "Rafa 2 lojas" na lista mesmo com a Vó inativa; "Livre 4 4 lugares" na mesa.
- Mesas só se criam uma a uma (10 mesas = 10 vezes o formulário).
- Zona por raio não dá para provar pelo simulador (só casa bairro).
- Dashboard "Todas as lojas" mantém o subtítulo "Números do dia e do período da sua loja".
