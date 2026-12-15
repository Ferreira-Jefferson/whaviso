# Diário da Patrícia, 14/12/2026

Estado das fases: 1 concluída, 2 parcial, 3 concluída, 4 parcial, 5 parcial, 6 parcial, 7 parcial, 8 concluída, 9 concluída.

1. Primeiro acesso (concluída): login pelo botão invisível do Google, loja criada, 3 zonas de entrega. Não consegui cadastrar horário (004).
2. Cardápio (parcial): importação por IA falhou, como esperado no laboratório (002). Cadastrei 6 itens e 2 grupos à mão, sem ligar ao item (003).
3. Estoque e custo (concluída): 4 insumos, ficha do bolo, baixa automática correta. Custo e margem não aparecem (007).
4. Encomendas (parcial): 2 pedidos pelo simulador. Tamanho e recheio ignorados, sem detalhe do pedido (005), sem sinal (006).
5. Atendente (parcial): 3 documentos, 1 aprovado, bloqueios do filtro (010). Sem LLM, sem teste de resposta.
6. Fidelidade, promoção, campanha (parcial): fidelidade por pontos, combo de terça sem restrição de dia. Campanha parada na confirmação, sem número de origem; nada enviado (009).
7. Financeiro e fiscal (parcial): 3 contas lançadas sem vencimento (012), dashboard e relatório de vendas ok, Fiscal sem emissor (013), Avaliações vazia.
8. Salão e caixa (concluída): 4 mesas, comanda com 2 cappuccinos e 1 brownie (R$ 40,00), fechamento falhou até abrir o caixa (011), caixa fechou batendo R$ 140,00.
9. Isolamento (concluída): sem vazamento. Ids gravados em `.claude/personas-qa/estado/compartilhado/patricia.json`.

## Quirks do laboratório (não do app)
- `clicar "Salvar"` e `selecionar` pelo rótulo dão timeout. Funcionam `role=button[name="Salvar"]` e combobox pelo teclado.
- O botão visível "Continuar com Google" tem `pointer-events-none`.
- Rede do navegador suspensa uma vez (`ERR_NETWORK_IO_SUSPENDED`); recarregar resolveu.
- `sonda-api` usa o caminho sem `/v1`.
