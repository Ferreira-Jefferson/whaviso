# plataforma_templates

## Proposito
A operadora cadastra no console o template de campanha que a Meta aprovou. A loja so escolhe entre
os aprovados ao criar a campanha (`GET /v1/campanhas/templates`, que le `templates` ativos).

## Entry points
- `index.ts`: `plataformaTemplatesRoutes` (registry, prefixo `plataforma-templates`) e
  `criarPlataformaTemplatesRoutes()` (testes).
- Rotas (`/v1/plataforma-templates`): `GET /` lista, `POST /` cadastra, `PATCH /:id` muda o
  status na Meta (`pendente|aprovado|rejeitado`) ou ativa e desativa.

## Escopo / permissoes
- Toda rota: `config.acesso = 'plataforma'` + `[autenticar, escopoOperador, exigirPermissao(...)]`.
  Leitura exige `numeros_plataforma:ver`; escrita exige `numeros_plataforma:gerir` (o template e um
  artefato da conta WhatsApp na Meta). Membro de loja recebe 403.

## Regras
- So chaves `camp.*` (campanha). Template transacional (`auth`, `pedido`, `pagamento`) nao passa por aqui.
- `loja_id` nulo = vale para todas as lojas; preenchido = so aquela loja.
- Aprovado nasce ativo. Um unico ativo por chave e escopo: ativar um desativa o anterior.
- Pendente ou rejeitado nunca fica ativo. Ativar exige status aprovado (422 `template_nao_aprovado`).
- A lista de variaveis precisa ter um nome para cada `{{n}}` do texto (422 `variaveis_inconsistentes`).
- Texto com vocabulario vetado cai na constraint `templates_linguagem_limpa` (422 `texto_vetado`).

## Tabelas
- `templates` (leitura e escrita) e `lojas` (so o nome, leitura). Sem delete.

## Contratos
- `@whaviso/shared/contracts/plataforma_templates`.
