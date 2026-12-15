# Achados da persona cida, rodada 2 (14/12/2026)

| id | sev | fase | rota | título |
| --- | --- | --- | --- | --- |
| cida-r2-001 | P2 | Um cliente liga | /pedidos | Novo pedido não tem "Fiado" como forma de pagamento |
| cida-r2-002 | P2 | Almoço de terça | /despacho | Despacho não mostra pagamento nem troco |
| cida-r2-003 | P2 | Fechar o dia | /motoboys | Não vejo quanto devo ao Diego |
| cida-r2-004 | P2 | Fechar o dia | /caixa | Caixa ignora pedidos entregues antes de abrir, sem aviso |

Conferência da rodada 1: [_conferencia-rodada1.md](_conferencia-rodada1.md) (9 corrigidos, 2 parciais, 0 continuam).
Isolamento: lojas, pedidos, clientes, zonas, pessoas, caixa e motoboys de kenji e patricia deram 404 com a minha loja ativa e com o id deles. Nada vazou. Rota de tela com id alheio: "Página não encontrada".

## P3 (sem arquivo)

- Botão "Continuar com Google" fica sem toque (`pointer-events-none`); só o botão invisível do GIS por cima recebe o clique. Pode ser do laboratório.
- Horário salva ao sair do campo, sem aviso de "salvo". Preenchi o último campo e recarreguei: voltou o valor antigo.
- Retirada: o botão da etapa final diz "Entregue", não "Cliente retirou". Não há tela com "Cliente retirou".
- Importar cardápio: o diálogo continua aberto depois de "Adicionar ao cardápio".
- "Novo pedido" no celular: "Lançar pedido" fica meio escondido atrás da barra de baixo até rolar.
- Pedidos lembra a última aba (ex.: Entregue) ao voltar; o pedido novo chega e ela não vê.
- Texto "Mes" (sem acento) em Relatórios, "Agrupar vendas por".
- "Mostrar lojas inativas" aparece marcado em Lojas, com 0 lojas inativas.
- Telefone de cliente e do Diego continua mascarado ("+55 ** *****-6666") para a dona.
