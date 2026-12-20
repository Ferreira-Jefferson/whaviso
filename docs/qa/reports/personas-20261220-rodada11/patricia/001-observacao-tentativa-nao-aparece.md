---
id: patricia-r11-001
severidade: P3
persona: patricia
fase: 1 (conta)
rota: /plataforma/acessos-login
lente: Produto
status: novo
---

## O que eu queria fazer
Como a pessoa que aprova quem entra: ver na lista de Logins quem tentou entrar sozinho e quem alguém adicionou à mão, para saber quem aprovar.

## O que aconteceu
A conta da Patrícia aparece como "Pendente" (a correção funciona), mas a coluna "Origem" diz "Manual" e a tela não mostra a observação "Tentou entrar sem acesso". A api devolve a observação (`observacao: "Tentou entrar sem acesso"`, `origem: "admin"`), mas nenhuma coluna a exibe. Quem olha a lista não distingue uma tentativa de login de um e-mail digitado pela equipe.

## Passos
1. Entrar como patricia@fornadadoceria.lab antes da aprovação: "Acesso não permitido. Se você deveria ter acesso, entre em contato com o suporte."
2. Entrar como a operadora e abrir /plataforma/acessos-login.
3. Ler a linha do e-mail da Patrícia.
4. `sonda-api GET /acessos-login` como operadora: a observação vem no JSON.

## Evidência
- Linha no `ver`: `patricia@fornadadoceria.lab Pendente Ainda não Manual Não Aprovar Revogar`.
- Foto: `.claude/personas-qa/estado/personas/operadora/fotos/1229155-acessos.png`.

## Por que isso pesa para mim
Quando aparecem vários pendentes, a operadora não sabe quais são gente real batendo na porta e quais ela mesma cadastrou.

## Sugestão
Mostrar a observação na linha (ou trocar "Manual" por "Tentou entrar") para o pendente que veio de tentativa de login.

## Hipótese técnica
`frontend/src/modules/acessos_login/` não lê `observacao` em nenhum componente; `backend/apps/api/src/modules/acessos_login/repo.ts:51` grava a observação.
