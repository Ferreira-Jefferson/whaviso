---
id: cida-r3-001
severidade: P1
persona: cida
fase: Deixar a loja pronta
rota: /motoboys
lente: Persona
status: novo
---

# Novo motoboy diz "Escolha a loja onde o motoboy atende", mas não há campo de loja

## O que eu queria fazer
Cadastrar o Diego, meu sobrinho, como motoboy. Tenho uma loja só.

## O que aconteceu
Em Motoboys, "Novo motoboy", preenchi Nome e Telefone e toquei em "Cadastrar". A tela mostrou o aviso vermelho "Escolha a loja onde o motoboy atende." O formulário não tem nenhum campo de loja (só Nome, Telefone, Veículo e Placa). O motoboy não foi criado e a lista continua "Nenhum motoboy ainda".

## Passos
1. Entrar como Cida, criar a loja "Marmitaria da Cida" (única loja da conta).
2. Mais > Configuração > Motoboys > "Novo motoboy".
3. Nome "Diego", telefone (11) 98888-7777, deixar Moto.
4. Tocar em "Cadastrar".

## Evidência
- Foto: `.claude/personas-qa/estado/personas-rodada3/cida/fotos/2351974-r3-motoboy-apos.png`
- `ver`: `alert: Escolha a loja onde o motoboy atende.` logo antes do botão "Cadastrar".

## Por que isso pesa para mim
Eu não sei o que fazer: não existe nada para escolher. Sem motoboy não consigo mandar pedido de entrega para o Diego. Eu desistiria e voltaria ao caderno.

## Sugestão
Com uma loja só, usar essa loja sem perguntar. Com várias lojas, mostrar o campo de escolha da loja (ou usar a loja ativa).

## Hipótese técnica
O formulário exige `loja_id`, mas o seletor de loja só aparece quando há mais de uma loja, ou não pré-preenche com a loja ativa.
