---
id: patricia-r5-001
severidade: P2
persona: patricia
fase: Financeiro e fiscal
rota: /contas-a-pagar
lente: Persona
status: novo
---

## O que eu queria fazer

Lançar o aluguel (dia 5), o gás e o boleto quinzenal do chocolate uma vez só e deixar o sistema repetir todo mês. Não quero abrir o aplicativo todo dia 5 para lançar a mesma conta de novo.

## O que aconteceu

O formulário "Novo lançamento" só tem: tipo de credor, fornecedor, descrição, valor e vencimento. Não existe "repetir todo mês", "a cada 15 dias" nem parcelas. Lancei as 3 contas, cada uma com uma data só (aluguel 05/01/2027, gás 20/12/2026, chocolate 28/12/2026). Depois que eu pagar, nada cria a próxima.

## Passos

1. Financeiro, "Contas a pagar", aba "Fornecedores": cadastrar "Imobiliária Moema", "Comgás" e "Chocolates Cacau Sul".
2. Aba "A pagar", "Novo lançamento": escolher o fornecedor, descrever, valor R$ 4.500,00, vencimento 05/01/2027.
3. Procurar um campo de repetição no formulário. Não há.

## Evidência

`ver` do diálogo "Novo lançamento": campos `combobox "Fornecedor"`, `textbox "Descrição"`, `textbox "Valor"`, `textbox "Data (dd/mm/aaaa)"`, botões "Lançar" e "Cancelar". Nenhum campo de recorrência. Lista depois do lançamento: "A pagar R$ 5.830,00 3 contas" (380 + 950 + 4.500, a soma bate).

## Por que isso pesa para mim

Contas fixas são justamente as que se repetem. Sem repetição, eu volto a uma planilha ou a um lembrete no celular, e o "contas a pagar" do Whaviso fica sempre incompleto: o mês que vem só aparece depois que eu lançar na mão. Se eu esquecer, a conta nem aparece como "Atrasada".

## Sugestão

Um campo "Repetir" no lançamento (todo mês no mesmo dia, a cada 15 dias, uma vez só). Ao marcar a conta como paga, o sistema cria a próxima.

## Hipótese técnica

Não li o código. A tabela de contas a pagar provavelmente guarda só um vencimento por linha.
