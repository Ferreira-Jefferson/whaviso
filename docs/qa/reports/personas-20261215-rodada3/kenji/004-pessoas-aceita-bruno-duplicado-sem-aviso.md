---
id: kenji-r3-004
severidade: P2
persona: kenji
fase: Gestão (conferência do aviso de duplicado)
rota: /pessoas
lente: Persona
status: novo
---

# Pessoas cria um segundo "Bruno" com o mesmo telefone, sem avisar

1. **O que eu queria fazer**: conferir se, ao cadastrar o Bruno de novo na Vó Lurdes (mesmo nome e mesmo telefone do Bruno que já roda nas duas lojas), a tela me avisa que é a mesma pessoa.
2. **O que aconteceu**: Nova pessoa, nome "Bruno", telefone igual, Cadastrar. Nenhum aviso. A lista de Pessoas passou a mostrar dois "Bruno" com o mesmo telefone final -0003. Na tela Motoboys apareceu um segundo cartão "Bruno 1 loja", separado do "Bruno 2 lojas". Nenhuma mensagem de motoboy duplicado em nenhuma das duas telas.
3. **Passos**
   1. Aba da Vó Lurdes > Pessoas > Nova pessoa.
   2. Nome "Bruno", cargo Motoboy, mesmo telefone do Bruno existente.
   3. Cadastrar.
   4. Abrir Pessoas e Motoboys.
4. **Evidência**: foto `.claude/personas-qa/estado/personas-rodada3/kenji/fotos/4041943-pessoas-duplicado.png` (duas linhas "Bruno" com o mesmo telefone).
5. **Por que pesa**: o acerto "quanto devo ao Bruno" fica dividido em dois cadastros. Eu pagaria menos ou mais ao Bruno sem perceber.
6. **Sugestão**: ao cadastrar nome ou telefone que já existe na conta, perguntar "Já existe um Bruno com este telefone. Usar o cadastro dele nesta loja?".
7. **Hipótese técnica**: o aviso de duplicado combinado para a rodada 3 pode ter sido feito só em outro caminho (ex.: janela de Novo motoboy). A tela Pessoas não o tem.
