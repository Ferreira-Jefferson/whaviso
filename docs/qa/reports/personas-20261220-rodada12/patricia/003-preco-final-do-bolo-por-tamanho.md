---
id: patricia-r12-003
severidade: P3
persona: patricia
fase: cardapio
rota: /cardapio
lente: Persona
status: novo
---

# O item do bolo não mostra o preço final por tamanho quando o item também tem preço

**O que eu queria fazer.** Cadastrar o bolo: 1 kg R$ 120,00 e 2 kg R$ 220,00, com o item em R$ 120,00 como na minha lista.

**O que aconteceu.** Criei as opções do grupo Tamanho com R$ 120,00 e R$ 220,00 (a lista mostra "+ R$ 120,00"). Deixei o item em R$ 120,00. A lista do cardápio mostrou "R$ 120,00", sem aviso de que a opção soma ao item. Com o item em R$ 0,00, a lista mostra "a partir de R$ 120,00". Só a frase da janela da opção diz que o preço "soma ao preço do item". Nenhuma tela mostra o total de 1 kg e de 2 kg.

**Passos.**
1. Importar o bolo por R$ 120,00 e criar o grupo Tamanho obrigatório ligado ao bolo.
2. Criar as opções 1 kg (R$ 120,00) e 2 kg (R$ 220,00).
3. Ver a lista do cardápio: "R$ 120,00".
4. Editar o bolo, deixar o preço em R$ 0,00 e salvar: "a partir de R$ 120,00".

**Evidência.** `ver` da lista com o item em R$ 120,00: `text: R$ 120,00`. Com R$ 0,00: `text: a partir de R$ 120,00`. Opção: `text: 1 kg + R$ 120,00`.

**Por que isso pesa para mim.** Se eu esqueço de zerar o item, o cliente pode ver R$ 240,00 no bolo de 1 kg e eu só descubro no pedido. Não consegui conferir o total pela tela (a fase de pedidos está fechada para mim).

**Sugestão.** No item que tem grupo de tamanho, mostrar a faixa final ("de R$ 240,00 a R$ 340,00") ou avisar "o preço do item soma ao do tamanho: deixe R$ 0,00".

**Hipótese técnica.** O cálculo "a partir de" só aparece com preço base zero. Ver o componente do item do cardápio.
