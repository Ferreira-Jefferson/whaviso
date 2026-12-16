# Módulo plataforma_lgpd

Fluxo de LGPD do console: a operadora anonimiza o cliente final (titular) a pedido (helena-r8v-44).

- **Rota** (`/v1/plataforma-lgpd/*`): `POST /anonimizar-cliente` com `{ loja_alvo_id, telefone, motivo }`.
  Permissão `lgpd:anonimizar` (migration 0147; operador e admin por padrão), limite de 10 por minuto, `no-store`.
- **A operadora não lê dado do cliente.** Ela informa a loja e o telefone que o titular passou. O servidor acha o
  cliente pelo hash do telefone (mesmo kernel `@whaviso/shared/cifra` do módulo `clientes`). Sem cliente: 404.
- **O que muda:** `clientes.nome` vira "Cliente anonimizado"; `telefone_cifrado`, `documento_cifrado` e
  `documento_resumo` viram nulos; `telefone_hash` vira um hash derivado do id (64 hex, único por loja, sem lembrar o
  número). Os endereços do cliente perdem todos os campos, e o logradouro vira texto neutro.
- **O que fica:** os pedidos (obrigação fiscal e financeira), com `cliente_id` apontando para o cliente anonimizado.
- **Log:** evento `cliente.anonimizado` (ator `operador`, `loja_id`, `entidade_id` do cliente) com `{ operador_id, motivo }`.
  Nunca grava telefone, nome nem endereço.
- **Escrita em tabelas de outro módulo:** este módulo escreve em `clientes` e `enderecos` por SQL, só para anonimizar
  (precedente: `plataforma_cobranca` escreve `acessos_permitidos`). Não importa o módulo `clientes`.
- **Fora do escopo:** mensagens de WhatsApp e conversas podem conter texto do titular, e snapshots de pedido podem
  guardar nome ou endereço. Esta rota não trata esses textos.
- **Testes:** `lgpd.test.ts` (banco real, role `whaviso_api`).
