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
  - `POST /trazer` `{ loja_origem_id }`: marca na loja do header os motoboys ativos de outra loja. Quem já está na
    loja, mesmo desativado, e o homônimo ficam como estão.
  - As outras três escritas exigem `pessoas:gerir` na loja alvo e devolvem a lista nova.

## Tabelas
- Dono de escrita: `motoboys_conta` (0104; sem DELETE).
- Escreve em `motoboys.motoboy_conta_id` e cria linhas em `pessoas` e `motoboys` da loja alvo.
- Triggers do banco: `motoboys_garantir_conta` (cria a identidade e barra identidade de outra
  conta) e `motoboys_propagar_cadastro` (Pix, veículo e placa iguais entre as linhas do grupo;
  desde a 0181, apagar o Pix ou a placa vale só na loja em que foi feito).
- Auditoria em `eventos` (`motoboy_conta.loja_vinculada|unido|separado`), só com ids.

## Regras
- Isolamento: só entram lojas da conta e que o usuário enxerga. Loja ou motoboy de outra conta = 404.
- Desativar vale só na loja. Nenhuma rota desativa em mais de uma.
- Regime e valor fixo não são copiados: a linha nova nasce por entrega, para a diária não ser devida em duas lojas.
- O acerto continua pago por loja. A visão somada (`GET /v1/contas-pagar/acertos/conta`) é só leitura.
- O despacho mostra o motoboy ocupado em outra loja do grupo (`ocupado_em_lojas`), só com lojas visíveis.
- Sem telefone nem Pix na saída.
