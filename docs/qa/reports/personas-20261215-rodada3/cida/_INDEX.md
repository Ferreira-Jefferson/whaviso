# Achados da persona cida, rodada 3 (15/12/2026)

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| cida-r3-001 | P1 | Deixar a loja pronta | /motoboys | Novo motoboy pede "Escolha a loja" sem campo de loja |
| cida-r3-002 | P2 | Almoço de terça | /despacho | Entregas esconde os pedidos que já saíram com o Diego |
| cida-r3-003 | P2 | Deixar a loja pronta | /cardapio | Grupo de opções novo salva sem nenhum item marcado, sem aviso |
| cida-r3-004 | P2 | Almoço de terça | /pedidos | Aviso de pedido novo não apareceu; aba fica em "Entregue" |
| cida-r3-005 | P2 | Fechar o dia | /caixa, /motoboys | Pedido com problema some do caixa e do acerto; entrega fora da área paga R$ 0,00 ao motoboy, sem explicar |

Conferência da rodada 2: [_conferencia-rodada2.md](_conferencia-rodada2.md) (4 corrigidos, 2 parciais da rodada 1, 0 continuam).
Isolamento: parcial. Kenji e patricia não gravaram os ids em 20 min. Com a minha loja ativa: `/lojas` lista só a minha; id inventado de loja, pedido e loja deram 404. Não pude testar ids reais deles.

## P3 (sem arquivo)

- Primeiro acesso: `GET /v1/acessos/minhas` ainda dá 403 "Sem acesso a nenhuma loja" no console ao abrir Criar loja (a correção da rodada 3 não cobriu esse caminho).
- Onboarding diz "5 passos" e "0 de 5", mas lista 6 etapas (o motoboy é opcional); confunde.
- Motoboys vazio diz "atribuir entregas no Despacho", mas a tela agora se chama Entregas.
- Título "Entregas" não mostra a loja (Pedidos mostra "Pedidos · Marmitaria da Cida").
- "Mes" sem acento em Relatórios, "Agrupar vendas por".
- Botão "Continuar com Google" sem toque (`pointer-events-none`); pode ser do laboratório.
- Preço do item: "1800" vira R$ 1.800,00 (campo em reais, sem centavos automáticos); quem digita sem vírgula erra por 100 vezes.
- Mover: o texto diz "Dá para voltar uma etapa", mas só aparece "Avançar".
- Novo pedido à mão abre em "Retirada", embora o telefone costume ser entrega.
- Pedido com "troco para R$ 50,00" e total R$ 60,00 é aceito; o cartão mostra "troco para R$ 50,00" sem o "levar R$ X" (erro meu no teste, mas a tela não avisou).
- Convite de Atendente mostra a faixa "A gerente entra só nas lojas...".
- Cartão "Retirada" na coluna Entregue não diz quem retirou nem a hora; só "Retirada".
- Tela de conectar número: continua pedindo código Meta e 2 IDs (aceitável no laboratório).
