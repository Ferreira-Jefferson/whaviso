---
id: kenji-r6-002
severidade: P2
persona: kenji
fase: Configurar as duas lojas
rota: /pagamentos
lente: Persona
status: novo
---

## O que eu queria fazer
Cadastrar a chave Pix das duas lojas e saber, em cada aba, de qual loja é a chave.

## O que aconteceu
Cadastrei a chave com a aba do Kenji Sushi Bar ativa. Na aba da Tempero da Vó Lurdes, Pagamentos, "Chave Pix", aparece só "Sem chave". Nenhuma das duas telas diz que a chave é por loja. O título é só "Pagamentos" (Salão, Caixa, Pedidos, Cozinha e Entregas já trazem o nome da loja no título). A resposta da api para a gerente do sushi traz `loja_id` do sushi, então a chave é por loja.

## Passos
1. Aba 1 (Kenji Sushi Bar): Financeiro, Pagamentos, "Chave Pix", cadastrar a chave e "Salvar chave".
2. Aba 2 (Tempero da Vó Lurdes): Financeiro, Pagamentos, "Chave Pix".

## Evidência
`ver` na aba da Vó: `heading "Pagamentos"`, `text: Sem chave`, banner "Tempero da Vó Lurdes Trocar de loja". Sem a palavra "loja" no corpo da tela.

## Por que isso pesa para mim
Eu posso achar que cadastrei o Pix da conta toda e a Vó Lurdes ficar sem Pix. O sócio da Vó receberia cobrança sem chave, ou eu usaria a mesma chave sem querer.

## Sugestão
Título "Pagamentos · Tempero da Vó Lurdes" e a frase "A chave Pix vale só para esta loja" na aba Chave Pix. Se a chave for igual nas duas, oferecer "Usar a mesma chave em outra loja".

## Hipótese técnica
O módulo de pagamentos não usa o título com a loja que Pedidos, Cozinha, Entregas, Salão e Caixa já usam.
