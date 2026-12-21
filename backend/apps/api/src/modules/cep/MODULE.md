# cep

## Propósito
Preenche rua, bairro, cidade e UF a partir do CEP. A tela da loja e o pedido usam esta rota.

## Entry points
- `index.ts` (plugin Fastify registrado em `src/routes.ts`): `GET /v1/cep/:cep`.

## Especialistas consumidos
- `@whaviso/shared/clientes` (`fetchSeguro`: só HTTPS, allowlist `viacep.com.br`, sem rede privada).

## Tabelas
- dono de: nenhuma. Lê de: nenhuma.

## Regras
- O navegador não chama o ViaCEP: a CSP do nginx não deixa. A api consulta e devolve só os 4 campos.
- CEP inexistente: 404. Serviço fora do ar: 422 `cep_indisponivel`. A tela deixa os campos livres nos dois casos.
- Nada é logado: o CEP identifica um endereço.
