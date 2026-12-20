---
id: patricia-r11-002
severidade: P3
persona: patricia
fase: 1 (cardapio)
rota: /cardapio
lente: Persona
status: novo
---

## O que eu queria fazer
Digitei R$ 1.000,00 no Kit festa, o app pediu para conferir, eu corrigi para R$ 150,00 e quis salvar.

## O que aconteceu
Depois de corrigir o valor para 150, o aviso vermelho "Confira o preço: R$ 1.000,00. Se está certo, clique em Salvar de novo..." continuou na janela, com o valor antigo. Um clique em Salvar gravou R$ 150,00 corretamente.

## Passos
1. Cardápio, Editar "Kit festa 100 docinhos".
2. Preço 1000, Salvar: o aviso aparece (o preço alto agora pede um segundo Salvar, a partir de R$ 1.000,00).
3. Trocar o preço para 150 sem salvar.
4. Ler a janela com `ver`.

## Evidência
`ver` depois da troca: `alert: "Confira o preço: R$ 1.000,00..."` junto com `textbox "Preço": "150"`.

## Por que isso pesa para mim
Fico na dúvida se o app vai salvar o valor velho ou o novo.

## Sugestão
Limpar o aviso quando eu mexo no campo de preço.

## Hipótese técnica
O estado do aviso de confirmação não é zerado no `onChange` do preço no formulário de item do cardápio.
