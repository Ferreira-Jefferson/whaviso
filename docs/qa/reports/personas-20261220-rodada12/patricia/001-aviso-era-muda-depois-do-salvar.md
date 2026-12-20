---
id: patricia-r12-001
severidade: P3
persona: patricia
fase: cardapio
rota: /cardapio
lente: Persona
status: novo
---

# O "era" do aviso de preço passa a mostrar o valor digitado, não o preço salvo

**O que eu queria fazer.** Corrigir o preço do brownie que digitei com zero a mais. Eu confio no "era R$ 12,00" para saber o que está salvo.

**O que aconteceu.** Ao digitar "00" depois do 12, o aviso disse "era R$ 12,00 e agora vale R$ 1.200,00". Certo. Cliquei em Salvar (a tela pediu para confirmar). Digitei mais um zero e o aviso passou a dizer "era R$ 1.200,00 e agora vale R$ 12.000,00". O preço salvo continuava R$ 12,00. O alerta "Confira o preço" sumiu ao mexer no campo (o item patricia-r11-002 passou).

**Passos.**
1. Entrar em Cardápio e clicar em Editar Brownie.
2. Clicar no Preço, ir ao fim e digitar "00": aviso "era R$ 12,00 e agora vale R$ 1.200,00".
3. Clicar em Salvar: alerta "Confira o preço: R$ 1.200,00...".
4. Digitar mais um "0" no Preço.
5. Ler o aviso: "era R$ 1.200,00 e agora vale R$ 12.000,00".

**Evidência.** Foto `.claude/personas-qa/estado/personas/patricia-r12/fotos/0176088-era-errado.png`. Trecho do `ver`: `status: "Confira: era R$ 1.200,00 e agora vale R$ 12.000,00."` com o preço salvo em R$ 12,00.

**Por que isso pesa para mim.** Eu uso o "era" como a prova do que está no cardápio. Se ele mostra o valor que acabei de digitar, eu perco a referência e posso "corrigir" para um preço errado achando que voltei ao antigo.

**Sugestão.** Manter o "era" sempre igual ao preço salvo, mesmo depois da tentativa de Salvar.

**Hipótese técnica.** Ao limpar a confirmação antiga (correção da leva 15), o valor de comparação também foi trocado pelo valor da tentativa. Ver o componente do campo de dinheiro do formulário de item, perto do código que guarda o "preço confirmado".
