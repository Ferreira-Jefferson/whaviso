# Índice, Patrícia, rodada 6 (20261215)

| id | severidade | fase | rota | título |
| --- | --- | --- | --- | --- |
| patricia-r6-001 | P2 | Caixa e financeiro | /caixa | O caixa aberto não se atualiza quando a atendente fecha uma comanda no salão |
| patricia-r6-002 | P2 | Atendente automático e canais | /canais | "Conectar com a Meta" fica em "Carregando" para sempre e o Cancelar fica desligado |

Nenhum P0 nem P1 nesta rodada. Todas as 2 correções centrais da rodada 5 e as da lista desta rodada passaram na tela.
Conferência da rodada 5: ver `_conferencia-rodada5.md` (10 corrigidos, 0 parciais, 3 continuam, 2 deles do laboratório).
Isolamento: não testado (o orquestrador não pediu esta fase e a `sonda-api` foi negada pelo classificador de permissão; só `cida.json` existia na pasta compartilhada).

## P3 (só aqui)

- Conta fixa "Repete todo mês": depois de pagar o gás (20/12), a conta de 20/01 não aparece na lista, e a tela não diz quando ela entra. (No código, a próxima só nasce 30 dias antes do vencimento.) Uma frase "A próxima conta aparece 30 dias antes" resolveria.
- "Parar de repetir" cancela a repetição na hora, sem confirmação. Para religar é preciso lançar de novo.
- Campo de dinheiro com valor já preenchido (Fidelidade, "Valor do brinde"): apagar tudo deixa "0,00" e o que digito gruda ("0,0014,00"). O resumo embaixo mostra R$ 14,00, mas o campo parece errado. Com "Confira: era R$ 15,00 e agora vale R$ 1.514,00" o app protegeu, mas o hábito de apagar e digitar confunde.
- Pedido de encomenda recusado por falta de 48 horas ("Teste Cedo") deixa um cliente novo com 0 pedidos na lista de Clientes.
- Convite de gerente: a tela "Convite criado" mostra o link uma vez só e avisa isso (bom). Não consegui testar a visão da gerente porque o segundo perfil do laboratório não entra (botão do Google sem resposta, do laboratório).
- ERR_ABORTED em GETs ao trocar de página continua (ruído do navegador, sem efeito visível).
- Salão e Estoque: baixa certa de novo (farinha 19,2 kg, açúcar 14,4 kg, ovos 48, chocolate 4,4 kg).
- Dashboard confere: faturamento R$ 583,00 = 543,00 dos pedidos + 40,00 do salão; taxas à parte R$ 34,00; "Mais vendidos" bate com os itens entregues e a comanda.
