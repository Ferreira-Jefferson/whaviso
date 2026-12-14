---
id: patricia-008
severidade: P2
persona: patricia
fase: 3, 7 e 8
rota: /estoque, /contas-a-pagar, /salao, /caixa
lente: QA
status: novo
---

# Várias telas aparecem sem acento

## O que eu queria fazer
Usar o sistema em português correto.

## O que aconteceu
Textos sem acento em várias telas:
- Estoque: "Estoque minimo", "Duzia", "Secao do estoque".
- Contas a pagar: "Novo lancamento", "Descricao", "Lancar", "Secoes", "Observacoes", "Nao informado".
- Salão: "Lancar item", "Item do cardapio", "Nenhum item lancado ainda", "A comanda sera encerrada".
- Caixa: "Observações" correto, mas o resto das telas vizinhas não.
- Erros da api: `llm_nao_configurada` ("cardapio") e `conteudo_nao_estavel` ("so", "estavel").
Ainda: na Fiscal, "Salvar configuração" está correto, o que mostra a inconsistência.

## Por que isso pesa para mim
Parece produto descuidado, e eu mostro essa tela à minha equipe.

## Sugestão
Revisar os textos das telas e das mensagens de erro. A convenção do projeto exige acentuação.
