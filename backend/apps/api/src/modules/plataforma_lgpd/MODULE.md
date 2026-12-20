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
- **Texto digitado pelo cliente (migration 0155):** as mensagens de entrada da conversa dele perdem `conteudo`
  (vira "[removido (LGPD)]"), `transcricao` e `midia_ref`; o `contexto` das conversas vira `{}`; a `observacao`
  livre dos pedidos vira "Observação removida (LGPD)". As linhas ficam. A api não tem UPDATE em `mensagens`
  (registro imutável): a limpeza passa pela função `public.anonimizar_mensagens_cliente(loja, cliente)`
  (security definer, execute só para `whaviso_api`, mexe só em mensagens de entrada). Registrada na matriz de
  privilégios (a api segue sem UPDATE direto em `mensagens.conteudo`).
- **Mensagens de saída e fila de envio (migration 0161, helena-l12-lgpd-saida):** a mesma função agora também troca o
  `conteudo` das mensagens de saída (loja ou IA). Em `envios`, o `payload` perde `texto` e `variaveis` (vira
  `removido_lgpd: true`, e o texto vira "[removido (LGPD)]"), e o envio ainda não enviado passa a `cancelado`.
- **Fora do escopo:** snapshots de pedido que citem nome ou endereço.
- **Testes:** `lgpd.test.ts` (banco real, role `whaviso_api`).
