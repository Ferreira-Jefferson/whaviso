---
id: kenji-r2-002
severidade: P1
persona: kenji
fase: Configurar as duas
rota: /motoboys
lente: Persona
status: novo
---

## O que eu queria fazer
Fazer o Bruno atender nas duas lojas com um clique, pelo botão "Atende também em Kenji Sushi Bar" da tela Motoboys da conta.

## O que aconteceu
Cliquei no botão (no Bruno da Vó Lurdes e no Rafa do sushi). A tela mostrou "Não foi possível salvar." e nada mudou. O `ver` não listou erro HTTP >= 400 nem erro de console. O botão continua lá.
O caminho que funcionou: cadastrar o Bruno de novo em Pessoas na outra loja (a tela deixa repetir nome e telefone sem avisar) e usar "Unir outro cadastro" em Motoboys da conta. Depois disso o Bruno aparece com "2 lojas" e o botão "Separar".

## Passos
1. Na loja Vó Lurdes: Pessoas > Nova pessoa > Bruno, cargo Motoboy. Repita Rafa no sushi.
2. Abra /motoboys. Clique em "Atende também em Kenji Sushi Bar" no Bruno.
3. Veja o aviso "Não foi possível salvar.".

## Evidência
Texto do `ver`: `status: Não foi possível salvar.` (nenhum HTTP >= 400 listado). Foto: .claude/personas-qa/estado/personas-rodada2/kenji/fotos/9790743-motoboys.png

## Por que isso pesa para mim
É o caminho que a própria tela me indica para ter o Bruno nas duas lojas, e ele falha sem dizer o motivo. Sem o "Unir" eu teria dois Brunos.

## Sugestão
Fazer o botão funcionar para quem tem as duas lojas. Se falhar, dizer o motivo ("falta CPF", "já atende lá"). Avisar no cadastro de Pessoas quando o nome e o telefone já existem em outra loja da conta.

## Hipótese técnica
`frontend/src/modules/motoboys_conta/pages/MotoboysConta.tsx:109` chama `atender` e cai em `onError: falha`. A rota é `POST /v1/motoboys-conta/:id/lojas` (`backend/apps/api/src/modules/motoboys_conta/routes.ts:29`). Pode falhar por um campo que o motoboy sem CPF/Pix não tem. Não confirmei o corpo da resposta (a sonda foi bloqueada).
