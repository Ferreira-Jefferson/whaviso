---
id: kenji-007
severidade: P2
persona: kenji
fase: 4 Canais
rota: /canais
lente: Persona
status: novo
---

## O que eu queria fazer

Conectar o iFood da Vó Lurdes com a credencial e a identificação da loja que o iFood me deu.

## O que aconteceu

A primeira tentativa, com credencial curta, deu uma mensagem boa: "Credencial inválida: use ao menos 16 caracteres, sem espaços." Com uma credencial de 26 caracteres, a janela mostrou só "Erro interno" (aviso vermelho) e o canal continuou "Não conectado". Não diz se o erro é meu ou do sistema, nem o que fazer.

## Passos

1. /canais, iFood, Conectar.
2. Credencial de 26 caracteres, identificação `ifood-vo-001`, apelido. Clicar em Conectar.
3. Resultado: `alert: Erro interno`.

## Evidência

- Foto: `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/7329360-ifood4.png`.
- Log da api do laboratório: `CANAIS_MASTER_KEY ausente ou invalida`. Esse é um ajuste do laboratório, mas o dono real veria o mesmo texto cru se a chave faltasse em produção.

## Por que isso pesa para mim

Não sei se tento de novo, se chamo suporte ou se o iFood recusou. O aviso na página diz que "você já pode guardar a credencial", e a tela não guarda.

## Sugestão

Para falha do servidor, trocar por "Não conseguimos guardar a credencial agora. Tente de novo em alguns minutos ou chame o suporte" e dar um código de suporte.

## Hipótese técnica

A api lança `Error` sem tratamento ao ler `CANAIS_MASTER_KEY`; o envelope cai no 500 genérico "Erro interno".
