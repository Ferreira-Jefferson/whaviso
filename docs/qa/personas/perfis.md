# Perfis que mexem no sistema

Este mapa diz quem pode fazer o quê. A fonte é `backend/apps/api/src/shared/tenant/catalogo.ts` (padrões da
grade de permissões, migrations 0072 e 0073) e os módulos `acessos`, `conta`, `pessoas` e `plataforma_*`.
A grade é editável pelo admin da plataforma e vale para todas as contas. Confira o estado real em
`GET /v1/acessos` antes de uma rodada.

## Dois escopos de papel

| Escopo | Papéis (do menor ao maior) | Onde age |
| --- | --- | --- |
| Loja | `convidado`, `atendente`, `gerente`, `dono` | Painel da loja, sempre com a loja ativa (`x-loja-id`) |
| Console | `convidado`, `suporte`, `financeiro`, `operador`, `admin` | `/plataforma`, sem loja ativa |

- `dono` e `admin` têm tudo e não são editáveis na grade.
- `acessos:gerir` (editar a grade) é só do `admin`.
- Renomear a conta, assinatura e desativar loja são fixas do `dono`, fora da grade. O `gerente` lista e gere membros e convites só nas lojas dele e nunca toca no dono (`conta/MODULE.md`).
- Um convite de loja só cria `gerente` ou `atendente` (e `convidado`, pelo enum do papel).
- Motoboy não é papel: é um cargo de cadastro (`pessoas`, cargo `motoboy`). Não tem login nem membro.

## Papéis de loja e o que cada um faz (padrão da grade)

| Área | atendente | gerente | convidado |
| --- | --- | --- | --- |
| Pedidos | ver e gerir | ver e gerir | só ver |
| Conversas | ver e atender | ver e atender | não |
| Clientes | ver e gerir | ver e gerir | só ver |
| Revelar telefone e Pix em claro (`dados_sensiveis:revelar`) | não | sim | não |
| Cardápio | ver e ligar ou desligar item | ver e gerir tudo | só ver |
| Estoque de insumos | não | ver e gerir | só ver |
| Estoque por item | ver | ver e gerir | só ver |
| Salão (mesas e comandas) | ver e operar | ver, operar e gerir | não |
| Caixa | ver e operar | ver e operar | não |
| Despacho (roteirização) | ver e operar | ver, operar e configurar | não |
| Fidelidade | ver e operar | ver, operar e configurar | não |
| Horários, agendamento, zonas | só ver | ver e gerir | só ver |
| Relatórios | não | ver | ver |
| Contas a pagar e fornecedores | não | ver e gerir | não |
| Custos da loja | não | ver | não |
| Fiscal | não | ver e emitir (credencial só dono) | não |
| Promoções e campanhas | não | ver e gerir | não |
| Equipe (pessoas e motoboys) | não | ver e gerir | não |
| Fluxos do atendente (IA) | ver | ver e editar | não |
| Base de conhecimento e consumo de IA | não | ver e gerir | não |
| Canais de venda | não | ver e ajustar (conectar só dono) | não |
| Número de WhatsApp | não | ver, gerir (conectar só dono) | não |
| Pix e cobranças | não | ver e gerir (trocar a chave só dono) | não |
| Suporte da loja (chamado e acesso assistido) | não | sim | não |
| Config geral da loja, branding, pausa | não | sim | não |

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

Telas do console: painel, usuários, números, suporte, cobrança, planos, funil, evals, configurações e acessos de login.

## Limites de LGPD que o código já impõe

- O console vê só metadado: o módulo `plataforma_usuarios` não lê pedido, conversa, cliente, endereço, Pix nem envio
  (guarda estática em `escopo.test.ts`). Os membros aparecem sem contato.
- O operador nunca vê telefone nem Pix em claro: `dados_sensiveis:revelar` é só da loja.
- Revelar telefone grava evento (`cliente.telefone_revelado`, `pessoa.telefone_revelado`,
  `fornecedor.telefone_revelado`), com limite de 10 por minuto e `no-store`.
- Acesso assistido: só a loja concede, com prazo máximo de 7 dias. Cada leitura do operador grava
  `acessos_suporte_log` (append-only).
- Cada mudança na grade grava `plataforma.acesso_alterado`.

## Persona de cada perfil

| Persona | Perfil | Loja ou lugar | E-mail do laboratório |
| --- | --- | --- | --- |
| `marcos` | gerente | Fornada Doceria & Café (Patrícia) | `marcos@fornadadoceria.lab` |
| `joana` | atendente | Marmitaria da Cida | `joana@marmitariadacida.lab` |
| `tania` | financeiro (papel `gerente` nas duas lojas, ver achado 1) | Grupo Kenji | `tania@grupokenji.lab` |
| `diego` | motoboy (sem login, ver achado 2) | Marmitaria da Cida | `diego@marmitariadacida.lab` (deve ser barrado) |
| `helena` | admin da plataforma | Console Whaviso | `helena@whaviso.lab` |
| `larissa` | gerente de Kenji, já na semente | Kenji Sushi Bar | `larissa@grupokenji.lab` |

O `convidado` de loja (leitor, como um sócio ou contador só de leitura) não ganhou persona própria: Tânia
cobre o caso de quem só confere números, e o teste de `convidado` fica na etapa `isolamento` dela.
Os papéis de console `suporte`, `financeiro` e `operador` entram como etapas da trilha de Helena.

## Achados do mapeamento

1. P2, `tania`, `equipe`: não existe papel de loja "financeiro". Quem cuida de contas a pagar, relatórios e
   custos recebe `gerente`, que também edita cardápio, equipe, Pix e canais. Falta um papel de menor privilégio
   (ou uma grade por pessoa) para o contador.
2. P3, `diego`, `equipe`: o motoboy não tem acesso nenhum. Ele não vê o próprio acerto nem a corrida. Isso
   protege a loja (LGPD e Pix), mas o dono precisa avisar o motoboy por fora. Decisão de produto, não defeito.
3. P3, `helena`, `usuarios`: o `convidado` do console vê o painel e as contas, mas não as faturas. Confirme
   na tela se o menu esconde o que ele não pode abrir.
4. P3, `marcos`, `equipe`: o gerente lista e cria convites na própria loja (`GET /v1/conta/convites` devolveu 200
   no laboratório). Confirme se ele pode convidar outro `gerente`. Se puder, um gerente cria gerentes sem o dono saber.
5. P3, `helena`, `usuarios`: o contrato `OperadorConvite` em `packages/shared/src/contracts/plataforma_usuarios.ts`
   pede `user_id`, mas a api (`plataforma_usuarios/schemas.ts`) aceita `email`. O front gerado herda o contrato
   errado. A semente usa `email`, que é o que a api aceita.

## Sondas feitas no banco Docker próprio (16/12/2026)

- `joana` (atendente): Pix, contas a pagar e pessoas retornam 403. Console retorna 403. Clientes retorna 200, como a grade manda.
- `diego` (sem membro): `GET /v1/lojas` retorna lista vazia e `GET /v1/pedidos` retorna 403 "Sem acesso a nenhuma loja".
- `helena` (admin): `GET /v1/pedidos`, `/v1/clientes` e `/v1/pagamentos/pix` retornam 403. `GET /v1/plataforma-usuarios/contas` retorna 200.
- `marcos` (gerente): `GET /v1/acessos` retorna 403. Pedidos de uma loja de outra conta retornam 404.
