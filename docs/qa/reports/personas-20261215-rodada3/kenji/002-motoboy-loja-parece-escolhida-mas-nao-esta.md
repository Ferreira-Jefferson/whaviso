---
id: kenji-r3-002
severidade: P2
persona: kenji
fase: Configurar as duas (motoboys)
rota: /motoboys
lente: Persona
status: novo
---

# Novo motoboy: a loja aparece preenchida, mas o cadastro diz "Escolha a loja"

1. **O que eu queria fazer**: cadastrar o Rafa, fixo do sushi. A janela já mostra "Kenji Sushi Bar" no campo Loja, então só preenchi nome e telefone.
2. **O que aconteceu**: ao clicar "Cadastrar", apareceu em vermelho "Escolha a loja onde o motoboy atende.", embora o campo mostre "Kenji Sushi Bar". Só funcionou depois de trocar a loja para a Vó Lurdes e voltar para o Sushi.
3. **Passos**
   1. Motoboys > Novo motoboy.
   2. Nome "Rafa", telefone preenchido, Loja já mostrando "Kenji Sushi Bar".
   3. Cadastrar: erro "Escolha a loja onde o motoboy atende."
   4. Trocar Loja para outra e voltar: Cadastrar funciona.
4. **Evidência**: foto `.claude/personas-qa/estado/personas-rodada3/kenji/fotos/1826152-motoboy-escolha-loja.png` (campo com "Kenji Sushi Bar" e o erro juntos).
5. **Por que pesa**: o campo mente. O dono acha que a tela está errada e não entende o que falta. Cadastrar motoboy é tarefa de todo dia.
6. **Sugestão**: ou o campo nasce com a loja ativa de verdade, ou nasce em "Escolha a loja" (vazio, visível).
7. **Hipótese técnica**: o `<select>` mostra a primeira opção, mas o estado do formulário começa vazio; só um `change` grava o valor.
