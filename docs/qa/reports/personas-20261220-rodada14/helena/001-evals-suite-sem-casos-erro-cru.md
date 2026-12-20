---
id: helena-r14-001
severidade: P2
persona: helena
fase: 2
rota: /plataforma/evals
lente: Persona
status: novo
---

# Evals: suite nova não tem como receber casos, e a execução falha com código cru

1. **O que eu queria fazer**: criar uma suite, rodar contra uma loja e ver o resultado, para medir o atendente.

2. **O que aconteceu**: a suite é criada, mas a tela de criar e a de editar não têm campo nem botão para adicionar casos. Ao clicar em Executar, a execução vira "Falhou" e o alerta mostra só `suite_sem_casos`, um código interno, sem explicar o que fazer.

3. **Passos**
   1. Entrar em /plataforma/evals, aba Suites, "Nova suite", nome "Suite teste r14 Helena", "Criar suite".
   2. "Editar": só Nome, Tipo (travado), Família e Descrição.
   3. "Executar", loja-alvo Pizzaria Exemplo, "Executar".
   4. A execução aparece "Na fila" e logo depois "Falhou".

4. **Evidência**: `ver` mostra `alert: suite_sem_casos` e "Taxa de aprovação Sem dado, 0 de 0 casos". Foto: `.claude/personas-qa/estado/personas/helena/fotos/8364548-h-evals-semcasos.png`.

5. **Por que isso pesa para mim**: erro em código de programador. Eu não sei se a suite está quebrada ou se eu esqueci algo, e não vejo onde cadastrar os casos. A central de evals fica inútil para quem não é desenvolvedora.

6. **Sugestão**: trocar o texto por "Esta suite ainda não tem casos. Adicione casos antes de executar." Desabilitar Executar em suite sem casos, com a mesma explicação. Mostrar onde cadastrar os casos (ou dizer que vêm por importação).

7. **Hipótese técnica**: o código `suite_sem_casos` vem da api e a tela o exibe sem tradução (feature evals do front, tela de execução).
