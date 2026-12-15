---
id: kenji-003
severidade: P2
persona: kenji
fase: 3 Configurar as duas
rota: /lojas (Editar loja > Entrega)
lente: Persona
status: novo
---

## O que eu queria fazer

Cadastrar 4 zonas de entrega do sushi em seguida (3 bairros e 1 raio de 4 km).

## O que aconteceu

Cada vez que clico em "Criar zona", aparece "Zona criada." e a janela inteira de edição da loja fecha. Para a zona seguinte preciso clicar em Editar, aba Entrega, Nova zona de novo. Fazer isso 3 a 4 vezes por loja, vezes duas lojas, cansa.

## Passos

1. /lojas, Editar, aba Entrega, Nova zona.
2. Preencher nome, bairro, taxa e valor do motoboy. Clicar em "Criar zona".
3. Resultado: toast "Zona criada." e a janela Editar loja some.

## Evidência

- Foto logo após criar: `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/4306157-zona3.png` (janela fechada, só o toast).

## Por que isso pesa para mim

Tenho 3 a 4 zonas por loja e os mesmos bairros nas duas. Sem "criar e adicionar outra", a configuração fica lenta e eu não vejo a lista que acabei de montar.

## Sugestão

Fechar só o formulário da zona e voltar para a tabela de zonas, dentro da janela da loja. Oferecer "Criar e adicionar outra".

## Hipótese técnica

O `onSuccess` da criação de zona provavelmente chama o fechamento do dialog da loja, no lugar de fechar só o subformulário.
