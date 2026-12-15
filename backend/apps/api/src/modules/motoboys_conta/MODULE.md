# motoboys_conta

## Propósito
O dono de várias lojas cadastra o motoboy uma vez e marca as lojas em que ele roda. Cada loja
mantém a sua linha em `motoboys` (histórico, acerto e regime por loja). A identidade
`motoboys_conta` une as linhas da mesma pessoa dentro da mesma conta.

## Entry points
- `index.ts`: `motoboysContaRoutes` (registry em `src/routes.ts`, prefixo `motoboys-conta`).
- Rotas finais (`/v1/motoboys-conta`, loja pelo header `x-loja-id`):
  - `GET /`: motoboys da conta e as lojas que o usuário enxerga (`pessoas:ver`).
  - `POST /:id/lojas` `{ loja_destino_id }`: marca mais uma loja (cria a linha na loja; reativa se existir).
  - `POST /:id/unir` `{ outro_id }`: une dois cadastros que são a mesma pessoa.
  - `POST /:id/lojas/:lojaId/separar`: a pessoa deixa de ser o mesmo motoboy naquela loja.
  - As três escritas exigem `pessoas:gerir` na loja alvo e devolvem a lista nova.

## Tabelas
- Dono de escrita: `motoboys_conta` (0104; sem DELETE).
- Escreve em `motoboys.motoboy_conta_id` e cria linhas em `pessoas` e `motoboys` da loja alvo.
- Triggers do banco: `motoboys_garantir_conta` (cria a identidade e barra identidade de outra
  conta) e `motoboys_propagar_cadastro` (Pix, veículo e placa iguais entre as linhas do grupo).
- Auditoria em `eventos` (`motoboy_conta.loja_vinculada|unido|separado`), só com ids.

## Regras
- Isolamento: só entram lojas da conta e que o usuário enxerga. Loja ou motoboy de outra conta = 404.
- O acerto continua pago por loja. A visão somada (`GET /v1/contas-pagar/acertos/conta`) é só leitura.
- O despacho mostra o motoboy ocupado em outra loja do grupo (`ocupado_em_lojas`), só com lojas visíveis.
- Sem telefone nem Pix na saída.
