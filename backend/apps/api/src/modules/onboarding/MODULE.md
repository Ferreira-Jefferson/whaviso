# onboarding

## Proposito
Onboarding guiado da loja: checklist (horario, cardapio, zona, motoboy, numero conectado, primeiro pedido) e a
metrica "tempo ate o 1o pedido". Read-model calculado de dados existentes; nada e gravado.

## Entry points
- `index.ts`: `onboardingRoutes` (prefixo `onboarding` em `src/routes.ts`).
- Rota (`/v1/onboarding`): `GET /` da loja ativa (`x-loja-id`), permissao `loja:gerir`.

## Tabelas
- escreve: nenhuma (sem migration).
- le de: `lojas` (endereco, criado_em), `horarios_funcionamento`, `zonas_entrega`, `pessoas`/`cargos` (so existencia), `numeros_whatsapp` (so status/criado_em, nunca `token_cifrado`), `itens`,
  `pedidos` (so status/criado_em).

## Definicao de "etapa feita"
- horario: ao menos uma faixa ativa em `horarios_funcionamento`.
- cardapio: algum item `ativo`.
- zona: alguma zona ativa em `zonas_entrega`.
- motoboy: alguma pessoa ativa com o cargo `motoboy` (`pessoas` + `cargos`).
- numero: algum numero com status `conectado`.
- primeiro_pedido: algum pedido fora de `rascunho`.
- inicio = `lojas.criado_em`; tempo ate 1o pedido = diferenca em minutos.

## Decisoes
- Sem tabela/coluna: etapa nao e dispensavel nem persistida; horario, zona e motoboy nao tem `concluida_em`.
- Metrica agregada da plataforma (mediana por coorte) fica fora; cabe ao console da plataforma.
