---
id: helena-r9-002
severidade: P2
persona: helena
fase: 1
rota: /plataforma/acessos-login
lente: Persona
status: novo
---

# Logins: quem não pode aprovar vê o formulário e a mensagem "peça ao dono da loja"

## O que eu queria fazer
Como financeiro, operador, suporte ou convidado, abrir Logins por link direto e entender que não é a minha área.

## O que aconteceu
A api nega com 403 (certo, a correção r8v-43 vale). Mas a tela mostra o título, "Adicionar e-mail" e o botão "Adicionar" ativos, mais a lista vazia com o alerta "Sem permissão: Seu cargo não dá acesso a esta área. Se você precisa dela, peça ao dono da loja." Ao tentar adicionar, sai o toast "Sem permissão para esta ação". Equipe Whaviso não tem "dono da loja".

## Passos
1. Entre como financeiro@whaviso.lab.
2. `ir /plataforma/acessos-login`, `ver`.
3. Preencha um e-mail e clique "Adicionar": 403.

## Evidência
`POST /v1/acessos-login` e `GET /v1/acessos-login` respondem 403 `proibido`. Foto: `.claude/personas-qa/estado/personas/hfinanceiro/fotos/6897042-fin-logins.png`. O mesmo vale para operador, suporte e convidado.

## Por que isso pesa para mim
O texto manda eu falar com uma pessoa que não existe. O formulário ativo convida a uma ação que sempre falha.

## Sugestão
Esconder o formulário sem permissão. Para o console, trocar a mensagem por "Peça a um administrador da Whaviso".

## Hipótese técnica
A página não checa a permissão `acessos_login:gerir` antes de montar o formulário. A mensagem vem do componente de 403 genérico da loja.
