---
id: cida-r5-003
severidade: P1
persona: cida
fase: Equipe
rota: /equipe
lente: Persona
status: novo
---

# "Gerar novo link" some com o convite e depois o e-mail fica "revogado pela Whaviso"

## O que eu queria fazer
Perdi o link do convite do atendente. A tela mandou usar "Gerar novo link". Eu queria um link novo para mandar pelo WhatsApp.

## O que aconteceu
Toquei em "Gerar novo link". O convite pendente sumiu da lista ("Nenhum convite pendente") e não apareceu link novo. No console veio HTTP 422 `acesso_revogado`: "O acesso deste e-mail foi revogado pela Whaviso". Depois, "Convidar" com o mesmo e-mail dá a mesma recusa, dentro da janela: "O acesso deste e-mail foi revogado pela Whaviso". Repeti com um segundo e-mail e deu igual. Ou seja, depois de gerar novo link eu perco o convite e não consigo mais convidar aquela pessoa.

## Passos
1. Acessos > Convidar > e-mail novo, cargo Atendente > Criar convite > Concluir.
2. Na lista "Convites pendentes", tocar em "Gerar novo link".
3. Ler a lista e o console. Tocar em Convidar com o mesmo e-mail.

## Evidência
- `HTTP 422 POST /v1/conta/convites {"error":{"code":"acesso_revogado","message":"O acesso deste e-mail foi revogado pela Whaviso"}}`
- Lista depois do passo 2: `Convites pendentes ... Nenhum convite pendente.`
- Fotos: .claude/personas-qa/estado/personas-rodada5/cida/fotos/1370046-gerarnovo.png e 1387306-convite-erro.png.

## Por que isso pesa para mim
O botão novo da rodada passou a ser armadilha. A mensagem culpa a Whaviso ("revogado"), e eu não fiz nada de errado. Eu não consigo trazer o atendente para a equipe.

## Sugestão
"Gerar novo link" deve trocar o link e manter o convite. Se falhar, o convite antigo continua na lista, com mensagem clara ("não deu para gerar, tente de novo").

## Hipótese técnica
O fluxo cancela o convite (que parece revogar o acesso de login do e-mail) e em seguida cria outro, e a criação recusa e-mail revogado. Falta fazer o novo link sem passar pelo cancelamento, ou reabrir o acesso.
