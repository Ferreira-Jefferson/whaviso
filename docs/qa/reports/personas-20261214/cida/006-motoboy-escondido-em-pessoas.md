---
id: cida-006
severidade: P2
persona: cida
fase: Deixar a loja pronta
rota: /despacho, /pessoas
lente: Persona
status: novo
---

## O que eu queria fazer

Eu queria cadastrar o Diego, meu sobrinho, como motoboy.

## O que aconteceu

Em "Despacho" a tela diz "Nenhum motoboy ativo. Cadastre motoboys para atribuir entregas.", mas não tem botão nem link. Achei o caminho só por tentativa: Mais > Pessoas > Nova pessoa > cargo "Motoboy". Lá o cadastro funcionou. A tela de pessoa pede "Regime de pagamento: Por entrega / Fixo / Fixo + entregas", mas não diz quanto ele ganha por entrega. O valor de R$ 5,00 eu pus em cada zona de entrega, em outra tela.

## Passos

1. Mais > Despacho. Ler "Nenhum motoboy ativo".
2. Procurar botão para cadastrar. Não tem.
3. Mais > Pessoas > Nova pessoa. Nome "Diego", cargo "Motoboy", telefone, Pix. Cadastrar.

## Evidência

- `.claude/personas-qa/estado/personas-rodada1/cida/fotos/5005343-despacho.png`
- `.claude/personas-qa/estado/personas-rodada1/cida/fotos/5088771-nova-pessoa.png`

## Por que isso pesa para mim

Eu perco tempo procurando. E fico em dúvida de quanto o Diego vai receber: o valor está em outra tela, por bairro, e não no cadastro dele.

## Sugestão

Botão "Cadastrar motoboy" em Despacho, que abre a pessoa já com cargo Motoboy. No cadastro, mostrar a frase "O Diego recebe o valor definido em cada zona de entrega".

## Hipótese técnica

O estado vazio de Despacho não leva ação. O pagamento do motoboy vem de `valor_motoboy` da zona.
