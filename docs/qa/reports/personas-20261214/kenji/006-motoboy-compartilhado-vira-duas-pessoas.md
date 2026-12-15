---
id: kenji-006
severidade: P2
persona: kenji
fase: 3 Configurar as duas
rota: /pessoas
lente: Persona
status: novo
---

## O que eu queria fazer

Cadastrar o Bruno uma vez e usá-lo nas duas lojas. Ele roda nas duas no mesmo turno e recebe por entrega das duas.

## O que aconteceu

Cada loja tem a sua equipe. Cadastrei o Bruno no sushi e de novo na Vó Lurdes, com o mesmo telefone. O sistema aceitou sem aviso e criou duas pessoas sem relação entre elas. Não existe "adicionar pessoa de outra loja" nem uma equipe da conta. O Pix e o regime de pagamento ficam em cada cadastro, então teria de manter o mesmo Pix em dois lugares.

## Passos

1. Trocar para o sushi. Pessoas, Nova pessoa: Bruno, cargo Motoboy, telefone. Cadastrar.
2. Trocar para a Vó Lurdes. Repetir o mesmo cadastro.

## Evidência

- Duas linhas "Bruno Motoboy +55 ** *****-0003", uma em cada loja. Foto: `.claude/personas-qa/estado/personas-rodada1/kenji/fotos/6832973-bruno2.png`.

## Por que isso pesa para mim

Para pagar o Bruno eu somo as duas lojas à mão. Se eu mudar o Pix dele, mudo em dois lugares. O sistema não sabe que é a mesma pessoa.

## Sugestão

Cadastro de motoboy no nível da conta, com vínculo às lojas em que ele roda. O fechamento mostra o total do Bruno somando as lojas, com a divisão por loja.

## Hipótese técnica

Pessoa é filha de `loja_id`. Não há entidade de pessoa por conta.
