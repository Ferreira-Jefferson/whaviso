# Achados da persona Kenji, rodada 2 (14/12/2026)

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| kenji-r2-001 | P2 | 3 | /lojas > Horários | Sem aviso de salvo; Tab/Esc perde a hora |
| kenji-r2-002 | P1 | 3 | /motoboys | "Atende também em" falha: Não foi possível salvar |
| kenji-r2-003 | P2 | 6 | /salao | Lançar item ignora grupo obrigatório e dia da semana |
| kenji-r2-004 | P1 | 5 | /equipe | Criar convite de gerente falha, sem link |
| kenji-r2-005 | P2 | 6 | /cozinha, /despacho | Código repete entre lojas; título sem loja; sem canal |

Conferência da rodada 1: `_conferencia-rodada1.md` (11 corrigidos, 5 parciais, 0 continuam).

## P3 (sem arquivo próprio)

- Rótulo "Remover período 09:00 às 23:30" fica com a hora velha depois da edição.
- Aviso "Escolha um item do cardápio." continua no Lançar item após escolher.
- Cadastro de Pessoas aceita o mesmo nome e telefone em outra loja sem avisar (gera Bruno duplicado).
- Relatórios "Todas as lojas" agrupado por Motoboy soma as lojas sem coluna de loja.
- Fora da área: o pedido e o despacho avisam, mas a taxa fica R$ 0,00 (parcial do 012 antigo).
- Cardápio: importar lista não mostra confirmação, a janela fica aberta.
- Fechamento do caixa mostra Delivery R$ 0,00 com 5 pedidos entregues antes de abrir o caixa (pode ser regra do turno).
- 403 em /v1/plataforma-painel/eu e /v1/acessos/minhas no primeiro acesso (console).
- Grupo de opções novo vem com "Escolha obrigatória" e lojas todas desmarcadas por padrão; fácil esquecer.
