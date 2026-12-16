# Perfis que mexem no sistema

Este mapa diz quem pode fazer o quê. A fonte é `backend/apps/api/src/shared/tenant/catalogo.ts` (padrões da
grade de permissões, migrations 0072 e 0073) e os módulos `acessos`, `conta`, `pessoas` e `plataforma_*`.
A grade é editável pelo admin da plataforma e vale para todas as contas. Confira o estado real em
`GET /v1/acessos` antes de uma rodada.

## Dois escopos de papel

| Escopo | Papéis (do menor ao maior) | Onde age |
| --- | --- | --- |
| Loja | `convidado`, `atendente`, `financeiro`, `gerente`, `dono` | Painel da loja, sempre com a loja ativa (`x-loja-id`) |
| Console | `convidado`, `suporte`, `financeiro`, `operador`, `admin` | `/plataforma`, sem loja ativa |

- `dono` e `admin` têm tudo e não são editáveis na grade.
- `acessos:gerir` (editar a grade) é só do `admin`.
- Renomear a conta, assinatura e desativar loja são fixas do `dono`, fora da grade. O `gerente` lista e gere membros e convites só nas lojas dele e nunca toca no dono (`conta/MODULE.md`).
- Um convite de loja cria `atendente`, `financeiro` ou `gerente` (e `convidado`, pelo enum do papel). O dono escolhe o cargo.
- O `gerente` convida e promove só cargos abaixo dele (`atendente`, `financeiro`, `convidado`). Gerente e dono, só o dono cria (403 `apenas_dono`).
- Motoboy não é papel: é um cargo de cadastro (`pessoas`, cargo `motoboy`). Não tem login nem membro.

## Papéis de loja e o que cada um faz (padrão da grade)

| Área | atendente | financeiro | gerente | convidado |
| --- | --- | --- | --- | --- |
| Pedidos | ver e gerir | não | ver e gerir | só ver |
| Conversas | ver e atender | não | ver e atender | não |
| Clientes | ver e gerir | não | ver e gerir | só ver |
| Revelar telefone e Pix em claro (`dados_sensiveis:revelar`) | não | não | sim | não |
| Cardápio | ver e ligar ou desligar item | não | ver e gerir tudo | só ver |
| Estoque de insumos | não | não | ver e gerir | só ver |
| Estoque por item | ver | não | ver e gerir | só ver |
| Salão (mesas e comandas) | ver e operar | não | ver, operar e gerir | não |
| Caixa | ver e operar | ver e operar | ver e operar | não |
| Despacho (roteirização) | ver e operar | não | ver, operar e configurar | não |
| Fidelidade | ver e operar | não | ver, operar e configurar | não |
| Horários, agendamento, zonas | só ver | não | ver e gerir | só ver |
| Relatórios | não | ver | ver | ver |
| Contas a pagar e fornecedores | não | ver e gerir (inclui o acerto do motoboy) | ver e gerir | não |
| Custos da loja | não | ver | ver | não |
| Fiscal | não | ver e emitir | ver e emitir (credencial só dono) | não |
| Promoções e campanhas | não | não | ver e gerir | não |
| Equipe (pessoas e motoboys) | não | não | ver e gerir | não |
| Fluxos do atendente (IA) | ver | não | ver e editar | não |
| Base de conhecimento e consumo de IA | não | não | ver e gerir | não |
| Canais de venda | não | não | ver e ajustar (conectar só dono) | não |
| Número de WhatsApp | não | não | ver, gerir (conectar só dono) | não |
| Pix e cobranças | não | não | ver e gerir (trocar a chave só dono) | não |
| Suporte da loja (chamado e acesso assistido) | não | não | sim | não |
| Config geral da loja, branding, pausa | não | não | sim | não |

O `financeiro` não revela telefone de cliente e não abre pedidos, conversas nem clientes: a entrada dele cai em Caixa.

Só o `dono` faz, fora da grade: renomear a conta, assinatura, desativar loja,
credencial fiscal, chave da IA, conectar canal, conectar número e trocar a chave Pix.

## Papéis de console e o que cada um faz

| Área | convidado | suporte | financeiro | operador | admin |
| --- | --- | --- | --- | --- | --- |
| Usuários (contas e fichas, sem contato) | ver | ver | ver | ver | ver e cadastrar |
| Painel de métricas | ver | ver | ver | ver | ver |
| Assinaturas e faturas | não | ver | ver e gerir | ver e gerir | tudo |
| Catálogo de planos | não | não | gerir | não | gerir |
| Custos da plataforma | não | não | ver | ver | ver |
| Funil e prospectos | não | não | não | ver e gerir | ver e gerir |
| Evals | não | não | não | ver e rodar | ver e rodar |
| Números de WhatsApp de todas as lojas | não | ver | não | ver e gerir | ver e gerir |
| Chamados e acesso assistido | não | ver e atender | não | ver e atender | ver e atender |
| Equipe da plataforma, chaves de API, grade de acessos | não | não | não | não | admin |
| Logins (aprovar e revogar e-mails que criam conta) | não | não | não | não | admin |
| LGPD (anonimizar cliente a pedido do titular) | não | não | não | sim | sim |

Telas do console: painel, usuários, números, suporte, cobrança, planos, funil, evals, configurações e acessos de login e LGPD.

## Limites de LGPD que o código já impõe

- O console vê só metadado: o módulo `plataforma_usuarios` não lê pedido, conversa, cliente, endereço, Pix nem envio
  (guarda estática em `escopo.test.ts`). Os membros aparecem sem contato.
- O operador nunca vê telefone nem Pix em claro: `dados_sensiveis:revelar` é só da loja.
- Revelar telefone grava evento (`cliente.telefone_revelado`, `pessoa.telefone_revelado`,
  `fornecedor.telefone_revelado`), com limite de 10 por minuto e `no-store`.
- Acesso assistido: só a loja concede, com prazo máximo de 7 dias. Cada leitura do operador grava
  `acessos_suporte_log` (append-only).
- Cada mudança na grade grava `plataforma.acesso_alterado`.
- Pedido de titular: a operadora anonimiza o cliente em `/plataforma/lgpd` (`POST /v1/plataforma-lgpd/anonimizar-cliente`).
  Nome, telefone, documento e endereços viram texto neutro, os pedidos ficam e o evento `cliente.anonimizado` não leva dado
  pessoal. Conversas e mensagens do WhatsApp não são tratadas por esse fluxo.

## Persona de cada perfil

| Persona | Perfil | Loja ou lugar | E-mail do laboratório |
| --- | --- | --- | --- |
| `marcos` | gerente | Fornada Doceria & Café (Patrícia) | `marcos@fornadadoceria.lab` |
| `joana` | atendente | Marmitaria da Cida | `joana@marmitariadacida.lab` |
| `tania` | financeiro (cargo `financeiro` desde a leva 9) | Grupo Kenji | `tania@grupokenji.lab` |
| `diego` | motoboy (sem login, ver achado 2) | Marmitaria da Cida | `diego@marmitariadacida.lab` (deve ser barrado) |
| `helena` | admin da plataforma | Console Whaviso | `helena@whaviso.lab` |
| `larissa` | gerente de Kenji, já na semente | Kenji Sushi Bar | `larissa@grupokenji.lab` |

O `convidado` de loja (leitor, como um sócio ou contador só de leitura) não ganhou persona própria: Tânia
cobre o caso de quem só confere números, e o teste de `convidado` fica na etapa `isolamento` dela.
Os papéis de console `suporte`, `financeiro` e `operador` entram como etapas da trilha de Helena.

## Achados do mapeamento

1. Resolvido na leva 9 (P2, `tania`, `equipe`): a loja tem o cargo `financeiro` (migration 0143). Ele abre caixa,
   contas a pagar, acerto do motoboy, relatórios, custos e fiscal, e recebe 403 no resto.
2. P3, `diego`, `equipe`: o motoboy não tem acesso nenhum. Ele não vê o próprio acerto nem a corrida. Isso
   protege a loja (LGPD e Pix), mas o dono precisa avisar o motoboy por fora. Decisão de produto, não defeito.
3. Resolvido na leva 9 (P3, `helena`, `usuarios`): o menu do console segue a grade do cargo. O `convidado` vê
   painel e usuários, não cobrança, planos, suporte nem acessos.
4. Resolvido na leva 9 (P3, `marcos`, `equipe`): o gerente podia convidar e promover outro `gerente`. Agora ele
   convida só `atendente` e `financeiro`. Convite ou promoção a gerente e a dono recebe 403 `apenas_dono`.
5. Resolvido na leva 9 (P3, `helena`, `usuarios`): o contrato `OperadorConvite` agora pede `email`, igual à api,
   e o front gerado foi regenerado.

## Sondas feitas no banco Docker próprio (16/12/2026)

- `joana` (atendente): Pix, contas a pagar e pessoas retornam 403. Console retorna 403. Clientes retorna 200, como a grade manda.
- `diego` (sem membro): `GET /v1/lojas` retorna lista vazia e `GET /v1/pedidos` retorna 403 "Sem acesso a nenhuma loja".
- `helena` (admin): `GET /v1/pedidos`, `/v1/clientes` e `/v1/pagamentos/pix` retornam 403. `GET /v1/plataforma-usuarios/contas` retorna 200.
- `marcos` (gerente): `GET /v1/acessos` retorna 403. Pedidos de uma loja de outra conta retornam 404.
