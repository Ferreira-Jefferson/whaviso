---
id: kenji-r2-004
severidade: P1
persona: kenji
fase: Dar acesso à Larissa
rota: /equipe (menu Configuração > Acessos)
lente: Persona
status: novo
---

## O que eu queria fazer
Convidar larissa@grupokenji.lab como gerente só do sushi e copiar o link para mandar no WhatsApp dela.

## O que aconteceu
A tela Acessos existe e explica bem o que o gerente pode e não pode. Marquei só o Kenji Sushi Bar e cliquei em "Criar convite". A janela mostrou "Não foi possível criar o convite." Tentei 3 vezes. Em "Convites pendentes" continuou "Nenhum convite pendente". Não saiu link. O `ver` não listou erro HTTP nem de console.
Outro ponto: as duas lojas começam desmarcadas. Se eu clico "Criar convite" assim, o aviso é "Escolha ao menos uma loja." (claro).

## Passos
1. Menu Configuração > Acessos > Convidar.
2. E-mail larissa@grupokenji.lab, cargo Gerente da loja, marque só "Kenji Sushi Bar".
3. Criar convite.

## Evidência
`alert: Não foi possível criar o convite.` e depois do F5 `Nenhum convite pendente`. A mensagem genérica vem de `frontend/src/modules/equipe/pages/Equipe.tsx:54` (erro que não é ApiError). Foto: .claude/personas-qa/estado/personas-rodada2/kenji/fotos/1382366-convite-erro.png
`GET /v1/conta/convites` pela sonda devolve 200 com lista vazia.

## Por que isso pesa para mim
Sem o convite eu não consigo dar acesso à Larissa. Sem a gerente, eu mesmo fico no sushi a noite toda. Eu não passei o link no WhatsApp: não tem link para passar. A caixa-postal ficou vazia.

## Sugestão
Fazer o convite sair. Quando falhar, dizer o motivo em português e pedir para tentar de novo, e não deixar a janela parada sem causa.

## Hipótese técnica
`useConvidar` em `frontend/src/modules/equipe/api.ts:48-61` faz `POST /conta/convites` uma vez por loja. A falha parece vir antes da resposta (nada foi gravado e a api não devolveu 4xx). Pode ser o corpo ou o schema `ConviteSaida`. Eu não li o corpo da resposta.
