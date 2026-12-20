---
id: patricia-r12-002
severidade: P3
persona: patricia
fase: primeiros_passos
rota: /onboarding
lente: Persona
status: novo
---

# "Cadastrar bairros" em Primeiros passos leva a Lojas sem abrir a aba Entrega

**O que eu queria fazer.** Seguir o passo "Bairros de entrega" dos Primeiros passos e cair direto onde cadastro as zonas.

**O que aconteceu.** Com a loja nova e só os horários feitos, cliquei em "Cadastrar bairros". A tela foi para /lojas e mostrou só a lista de lojas, sem janela. O mesmo caminho com "Definir horário" abriu a janela Editar loja já na aba Horários. Tive de clicar em Editar e depois em Entrega. Vi uma vez e não consegui repetir: depois das zonas, o link some.

**Passos.**
1. Criar a loja e os horários pela tela.
2. Abrir Primeiros passos e clicar em "Cadastrar bairros".
3. Esperar 800 ms e ler a tela: lista de lojas, sem janela.

**Evidência.** `ver` depois do clique: `heading "Lojas"` e `button "Editar"`, sem `dialog`. O texto do passo promete "Em Lojas, toque em Editar e abra a aba Entrega".

**Por que isso pesa para mim.** É o primeiro dia e eu sigo o guia. Se o atalho não abre a aba, perco tempo e acho que o link quebrou.

**Sugestão.** Abrir a janela da loja já na aba Entrega, como o passo de horário faz.

**Hipótese técnica.** O link de horário e o de bairros podem usar parâmetros de URL diferentes para abrir a janela. Confirmar na tela de Lojas.
