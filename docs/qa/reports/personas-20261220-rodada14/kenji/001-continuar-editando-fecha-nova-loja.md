---
id: kenji-r14-001
severidade: P1
persona: kenji
fase: 1
rota: /lojas
lente: Persona
status: novo
---

# "Continuar editando" some com o formulário Nova loja e o botão não reabre

1. **O que eu queria fazer**: comecei a digitar o nome de uma loja nova, apertei Esc sem querer e o app perguntou se eu queria descartar. Eu quis continuar editando.
2. **O que aconteceu**: ao clicar em "Continuar editando", a janela Nova loja sumiu da tela junto com a pergunta. Depois disso, "Nova loja" não abre mais a janela até recarregar a página. O texto digitado se perdeu. "Descartar" funciona (fecha e "Nova loja" reabre vazio). Repeti 4 vezes: 4 falhas, depois de recarregar a página a cada tentativa.
3. **Passos**:
   1. Entrar como kenji-r12, abrir /lojas.
   2. Clicar "Nova loja".
   3. Preencher "Nome da loja" com "Teste descarte".
   4. Teclar Esc. Aparece "Descartar o que você digitou?".
   5. Clicar "Continuar editando".
   6. `ver`: nenhum dialog na árvore. Clicar "Nova loja": nada abre.
4. **Evidência**: fotos em `.claude/personas-qa/estado/personas/kenji/fotos/` (`r14-kenji-continuar2`, `r14-kenji-reabre`): a tela mostra só a lista de lojas, sem janela. Um `preencher "Nome da loja"` logo depois resolveu o input com value "Teste descarte" mas ficou esperando ele ficar visível (o campo está no DOM, escondido).
5. **Por que isso pesa para mim**: o aviso existe para eu não perder o que digitei, e o botão que prometia isso joga fora o formulário. Pior, o botão Nova loja parece quebrado.
6. **Sugestão**: "Continuar editando" deve fechar só a pergunta e deixar o formulário aberto com o que foi digitado. Nova loja deve abrir sempre.
7. **Hipótese técnica**: `frontend/src/modules/lojas/components/FormularioLoja.tsx:252-258`, o ConfirmDialog empilhado sobre o dialog nativo do formulário: o Esc ou o fechamento do dialog de confirmação provavelmente fecha também o dialog pai (evento cancel/close). Regressão da r12, em que "Continuar editando" mantinha o formulário. O MotoboyDialog, com o mesmo padrão, funciona.
