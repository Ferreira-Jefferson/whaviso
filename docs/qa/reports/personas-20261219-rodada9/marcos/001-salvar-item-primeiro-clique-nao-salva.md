---
id: marcos-r9-001
severidade: P2
persona: marcos
fase: 1 (cardapio)
rota: /cardapio
lente: Persona
status: novo
---

# O primeiro clique em Salvar do novo item não salva

1. **O que eu queria fazer.** Cadastrar o suco de laranja que faltava no cardápio: nome, preço, Salvar.
2. **O que aconteceu.** Depois de preencher o Preço, o primeiro clique em Salvar não fez nada: o diálogo "Novo item" continuou aberto, sem erro e sem aviso. O segundo clique salvou. Repeti com outro item (Chá gelado) e o resultado foi o mesmo. Com um Tab depois do Preço (item Água), o primeiro clique salvou.
3. **Passos.**
   1. Entrar como gerente, abrir /cardapio.
   2. Clicar em "Adicionar item" da categoria Café e vitrine.
   3. Preencher Nome e Preço ("9,00") e clicar em Salvar.
   4. `ver`: o diálogo segue aberto, o item não está na lista, sem erro no console nem HTTP >= 400.
   5. Clicar em Salvar de novo: o item aparece.
4. **Evidência.** Foto `.claude/personas-qa/estado/personas/marcos/fotos/7032436-suco.png`: diálogo com o preço "R$ 9,00" já formatado, título "Novo item" cortado no topo e o botão Cancelar cortado embaixo (o diálogo é maior que a janela).
5. **Por que isso pesa para mim.** Eu clico, nada acontece, e não sei se salvou. Posso clicar de novo e criar item duplicado, ou desistir achando que quebrou. Em hora de movimento, perco tempo.
6. **Sugestão.** O primeiro clique tem que salvar, ou o botão tem que mostrar que está trabalhando. O diálogo deve caber na janela, com o botão sempre visível.
7. **Hipótese técnica.** O campo Preço reformata o valor ao perder o foco (de "9,00" para "R$ 9,00") e o diálogo muda de posição ou de rolagem entre o mousedown e o mouseup, e o clique se perde. Não confirmado no código.
